
require('dotenv').config();

const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const path = require('path');

// ===== Postgres (Neon/Render) =====
const { Pool } = require('pg');
const pgSession = require('connect-pg-simple')(session);

const app = express();

// ----- DB: pool -----
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'disable' ? false : { rejectUnauthorized: false }
});

async function initDb() {
  // users table
  await pool.query(`CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    code TEXT,
    code_expires BIGINT
  );`);

  // session table for connect-pg-simple
  await pool.query(`CREATE TABLE IF NOT EXISTS "session" (
    "sid" varchar NOT NULL COLLATE "default",
    "sess" json NOT NULL,
    "expire" timestamp(6) NOT NULL
  ) WITH (OIDS=FALSE);
  CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");`);
}

// ===== MIDDLEWARES =====
app.use(bodyParser.urlencoded({ extended: true }));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// session with Postgres store
app.use(session({
  store: new pgSession({
    pool,
    tableName: 'session',
    createTableIfMissing: true
  }),
  secret: process.env.SESSION_SECRET || 'segredo123',
  resave: false,
  saveUninitialized: false,
  cookie: {
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  }
}));

/* ===== EMAIL ===== */
function createTransporter() {
  if (process.env.SMTP_SERVICE) {
    return nodemailer.createTransport({
      service: process.env.SMTP_SERVICE, // ex.: gmail
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || 'true') === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
}

/* ===== SPA (serve index.html) ===== */
app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ===== HELPERS ===== */
async function getUserByEmail(email) {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1 LIMIT 1', [email]);
  return rows[0];
}
async function insertUser(email, passwordHash, code, codeExpires) {
  await pool.query(
    'INSERT INTO users (email, password, verified, code, code_expires) VALUES ($1, $2, $3, $4, $5)',
    [email, passwordHash, false, code, codeExpires]
  );
}
async function setVerified(email) {
  await pool.query('UPDATE users SET verified = TRUE, code = NULL, code_expires = NULL WHERE email = $1', [email]);
}
async function setCode(email, code, expires) {
  await pool.query('UPDATE users SET code = $1, code_expires = $2 WHERE email = $3', [code, expires, email]);
}
async function updatePassword(email, hash) {
  await pool.query('UPDATE users SET password = $1, code = NULL, code_expires = NULL WHERE email = $2', [hash, email]);
}

/* ===== REGISTER ===== */
app.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) return res.json({ ok: false, error: 'Preencha todos os campos.' });

    const existing = await getUserByEmail(email);
    if (existing) return res.json({ ok: false, error: 'E-mail já cadastrado.' });

    const hash = await bcrypt.hash(password, 10);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = Date.now() + 5 * 60 * 1000; // 5 min

    await insertUser(email, hash, code, expires);

    const transporter = createTransporter();
    const mailOptions = {
      from: process.env.SMTP_USER,
      to: email,
      subject: 'Código de Verificação - ElitePay',
      html: `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <meta name="x-apple-disable-message-reformatting">
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
  <title>ElitePay – Código de verificação</title>
  <style>
    html, body { margin:0 !important; padding:0 !important; height:100% !important; width:100% !important; }
    * { -ms-text-size-adjust:100%; -webkit-text-size-adjust:100%; }
    table, td { border-collapse: collapse !important; }
    img { -ms-interpolation-mode:bicubic; border:0; outline:none; text-decoration:none; display:block; }
    a { text-decoration:none; }
    .preheader { display:none !important; visibility:hidden; opacity:0; color:transparent; height:0; width:0; overflow:hidden; mso-hide:all; }
    .container { width:100%; background:#f6f7fb; }
    .main { width:100%; max-width:600px; margin:0 auto; }
    .card { background:#ffffff; border-radius:12px; box-shadow:0 2px 6px rgba(16,24,40,0.06); }
    .px { padding-left:24px; padding-right:24px; }
    .py { padding-top:28px; padding-bottom:28px; }
    .btn { background:#1f6fff; color:#ffffff !important; border-radius:8px; padding:14px 20px; font-weight:700; display:inline-block; }
    .muted { color:#667085; }
    .code { font-family: monospace; font-weight:800; letter-spacing:0.18em; font-size:28px; background:#0b1220; color:#ffffff; border-radius:10px; padding:14px 18px; text-align:center; }
    .hr { border-top:1px solid #eaecf0; height:1px; line-height:1px; }
    .footer-link { color:#667085 !important; text-decoration:underline; }
  </style>
</head>
<body style="background:#f6f7fb; margin:0;">
  <div class="preheader">Seu código de verificação: ${code} (válido por 5 minutos). Não compartilhe.</div>
  <center class="container">
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
      <tr><td style="height:40px">&nbsp;</td></tr>
      <tr>
        <td class="main">
          <table role="presentation" width="100%" class="card">
            <tr>
              <td class="px py" style="padding-bottom:14px;">
                <table role="presentation" width="100%">
                  <tr>
                    <td align="left">
                      <img src="https://media.discordapp.net/attachments/1374483080643088384/1404215404896718929/logo.png?format=webp&quality=lossless&width=648&height=648" width="140" height="32" alt="ElitePay" style="height:32px; width:auto;">
                    </td>
                    <td align="right" class="muted" style="font:14px/1.4 Arial, sans-serif;">Autenticação Segura</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr><td class="hr px" aria-hidden="true"></td></tr>
            <tr>
              <td class="px py" style="font:16px/1.6 Arial, sans-serif;">
                <p style="margin:0 0 12px; color:#111827; font-size:18px; font-weight:700;">Olá,</p>
                <p style="margin:0 0 18px; color:#334155;">Para concluir seu acesso com segurança, utilize o <strong>código de verificação</strong> abaixo. Ele é único e expira em <strong>5 minutos</strong>.</p>
                <div class="code" style="margin:14px 0 6px;">${code}</div>
                <p class="muted" style="margin:6px 0 20px; font-size:14px;">Copie o código acima e insira na tela de verificação.</p>
                <p style="margin:18px 0 0; color:#111827; font-weight:600;">Orientações de segurança</p>
                <ul class="muted" style="margin:8px 0 0 18px; padding:0; font-size:14px;">
                  <li>Não compartilhe este código sob nenhuma circunstância.</li>
                  <li>Solicite um novo código caso o tempo expire.</li>
                  <li>Se você não reconhece esta solicitação, ignore esta mensagem e informe nossa equipe.</li>
                </ul>
              </td>
            </tr>
            <tr><td class="hr px" aria-hidden="true"></td></tr>
            <tr>
              <td class="px py" style="padding-top:18px !important; font:13px/1.55 Arial, sans-serif;" class="muted">
                <p class="muted" style="margin:0 0 10px;">Esta é uma mensagem automática. Por favor, não responda este e-mail.</p>
                <p class="muted" style="margin:0 0 10px;">Suporte: <a class="footer-link" href="mailto:suporte@elitepay.com">suporte@elitepay.com</a> • Ajuda: <a class="footer-link" href="https://elitepay.com/ajuda" target="_blank" rel="noopener">Central de Ajuda</a></p>
                <p class="muted" style="margin:0;">© ${new Date().getFullYear()} ElitePay. Todos os direitos reservados.</p>
              </td>
            </tr>
          </table>
          <table role="presentation" width="100%"><tr><td style="height:46px">&nbsp;</td></tr></table>
        </td>
      </tr>
    </table>
  </center>
</body>
</html>`
    };

    try {
      await transporter.sendMail(mailOptions);
      req.session.tempEmail = email;
      return res.json({ ok: true, msg: 'Código enviado! Verifique seu e-mail.' });
    } catch (error) {
      console.error('Erro ao enviar e-mail:', error);
      return res.json({ ok: false, error: 'Erro ao enviar e-mail.' });
    }
  } catch (e) {
    console.error(e);
    return res.json({ ok: false, error: 'Falha no registro.' });
  }
});

/* ===== VERIFY ===== */
app.post('/verify', async (req, res) => {
  const { code } = req.body || {};
  const email = req.session.tempEmail;

  if (!code) return res.json({ ok: false, error: 'Informe o código.' });
  if (!email) return res.json({ ok: false, error: 'Sessão expirada. Registre novamente.' });

  try {
    const row = await getUserByEmail(email);
    if (!row) return res.json({ ok: false, error: 'E-mail não encontrado.' });

    if (row.code === code && Date.now() <= Number(row.code_expires || 0)) {
      await setVerified(email);
      return res.json({ ok: true, msg: 'Conta verificada com sucesso!' });
    }
    return res.json({ ok: false, error: 'Código inválido ou expirado.' });
  } catch (e) {
    console.error(e);
    return res.json({ ok: false, error: 'Erro ao verificar.' });
  }
});

/* ===== LOGIN ===== */
app.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.json({ ok: false, error: 'Informe e-mail e senha.' });

  try {
    const row = await getUserByEmail(email);
    if (!row) return res.json({ ok: false, error: 'Usuário não encontrado.' });

    const match = await bcrypt.compare(password, row.password);
    const isVerified = row.verified === true || row.verified === 1 || row.verified === 't';
    if (match && isVerified) {
      req.session.user = email;
      return res.json({ ok: true, msg: 'Login efetuado com sucesso!', email });
    }
    return res.json({ ok: false, error: 'Senha incorreta ou conta não verificada.' });
  } catch (e) {
    console.error(e);
    return res.json({ ok: false, error: 'Erro no login.' });
  }
});

/* ===== FORGOT PASSWORD ===== */
app.post('/forgot-password', async (req, res) => {
  const { email } = req.body || {};
  if (!email) return res.json({ ok: false, error: 'Informe o e-mail.' });

  try {
    const row = await getUserByEmail(email);
    if (!row) return res.json({ ok: false, error: 'E-mail não encontrado.' });

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expires = Date.now() + 5 * 60 * 1000;

    await setCode(email, code, expires);

    const transporter = createTransporter();
    const mailOptions = {
      from: process.env.SMTP_USER,
      to: email,
      subject: 'Redefinição de Senha - ElitePay',
      text: `Seu código para redefinir a senha é: ${code}`
    };

    try {
      await transporter.sendMail(mailOptions);
      req.session.resetEmail = email;
      return res.json({ ok: true, msg: 'Código enviado para seu e-mail.' });
    } catch (error) {
      console.error(error);
      return res.json({ ok: false, error: 'Erro ao enviar e-mail.' });
    }
  } catch (e) {
    console.error(e);
    return res.json({ ok: false, error: 'Erro ao gerar código.' });
  }
});

/* ===== RESET PASSWORD ===== */
app.post('/reset-password', async (req, res) => {
  try {
    const { code, newPassword } = req.body || {};
    const email = req.session.resetEmail;

    if (!code || !newPassword) return res.json({ ok: false, error: 'Preencha todos os campos.' });
    if (!email) return res.json({ ok: false, error: 'Sessão expirada ou e-mail inválido.' });

    const row = await getUserByEmail(email);
    if (!row) return res.json({ ok: false, error: 'Sessão expirada ou e-mail inválido.' });

    if (row.code === code && Date.now() <= Number(row.code_expires || 0)) {
      const hash = await bcrypt.hash(newPassword, 10);
      await updatePassword(email, hash);
      return res.json({ ok: true, msg: 'Senha redefinida com sucesso!' });
    }
    return res.json({ ok: false, error: 'Código inválido ou expirado.' });
  } catch (e) {
    console.error(e);
    return res.json({ ok: false, error: 'Falha ao redefinir senha.' });
  }
});

/* ===== LOGOUT ===== */
app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

/* ===== CATCH-ALL (Express 5) ===== */
app.get(/.*/, (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ===== BOOT ===== */
const PORT = process.env.PORT || 3000;
initDb().then(() => {
  app.listen(PORT, () => {
    console.log(`Servidor rodando em http://localhost:${PORT}`);
  });
}).catch(err => {
  console.error('Falha ao iniciar DB', err);
  process.exit(1);
});
