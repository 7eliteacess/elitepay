
# Deploy (Render + Neon)

## 1) Banco (Neon)
1. Crie uma conta no https://neon.tech e um projeto Postgres.
2. Copie a `DATABASE_URL` (use a URL com `sslmode=require`).
3. Rode a migração inicial (opções):
   - Pela UI do Neon (SQL Editor): cole o conteúdo de `migrations/001_init.sql` e execute.
   - Ou via psql: `psql "$DATABASE_URL" -f migrations/001_init.sql`.

## 2) Variáveis de ambiente (.env)
Crie `.env` com base em `.env.example`:
```
NODE_ENV=production
SESSION_SECRET=uma-senha-segura
DATABASE_URL=postgres://user:pass@host:5432/dbname?sslmode=require
SMTP_SERVICE=gmail
SMTP_USER=seu-email@gmail.com
SMTP_PASS=senha-ou-app-password
```

## 3) Render (Web Service)
1. Conecte o repositório no Render e crie um **Web Service**.
2. **Build Command**: `npm install`
3. **Start Command**: `npm start`
4. Variáveis de ambiente: cole as do `.env` (não faça commit do `.env`).
5. Habilite **Auto-Deploy** opcionalmente.

## 4) Sessões
Este app usa `connect-pg-simple`: as sessões ficam na tabela `session` do Postgres.
No Render (https), os cookies são `SameSite=Lax` + `secure` em produção.

## 5) Observações
- Se você vier de SQLite (`users.db`), a migração não importa dados antigos.
  Se quiser, exporte e importe manualmente para `users` (colunas: email, password hash, verified, code, code_expires).
- `public/` é servido como está (SPA). Endpoints estão em `server.js`.
