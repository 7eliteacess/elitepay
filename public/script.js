// =================== Toggle mostrar/ocultar senha (robusto e único) ===================
(function () {
  function findPwdInput(btn) {
    const group = btn.closest('.input-group');
    if (group) {
      const cand = group.querySelector('input[type="password"], input[type="text"]');
      if (cand) return cand;
    }
    return document.getElementById('password');
  }

  // captura antes de outros handlers, evita conflitos
  document.addEventListener('pointerdown', function (e) {
    const btn = e.target.closest('#togglePass');
    if (!btn) return;

    const pwd = findPwdInput(btn);
    if (!pwd) {
      console.warn('Nenhum input de senha encontrado perto do botão.');
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const show = pwd.type === 'password';
    try { pwd.type = show ? 'text' : 'password'; } catch {}

    // mantém o emoji 👁️; apenas acessibilidade
    const label = show ? 'Ocultar senha' : 'Mostrar senha';
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }, true);
})();

// =================== Adicionar Saldo (5 valores fixos + PIX) ===================
(() => {
  const $ = (id) => document.getElementById(id);

  // MAPEIE AQUI seus QR codes e payloads PIX por valor
  const PIX_DATA = {
    10: {
      qr: "https://media.discordapp.net/attachments/1374483080643088384/1404260632508764272/Imagem_do_WhatsApp_de_2025-08-10_as_20.10.34_4647e2e0.jpg?ex=689a8b20&is=689939a0&hm=f9d6977f7a6840574a6a395f8a3996dcc80bdff5e4c46bb9b6594e4570cf10f1&=&format=webp",
      payload: "00020101021126580014br.gov.bcb.pix013651c88506-7990-4836-8ccd-19894695edb1520400005303986540510.005802BR5920EDIANE LIMA OLIVEIRA6009SAO PAULO62070503***63047189"
    },
    20: {
      qr: "https://media.discordapp.net/attachments/1374483080643088384/1404260804710236181/Imagem_do_WhatsApp_de_2025-08-10_as_20.11.16_6e61eb50.jpg?ex=689a8b49&is=689939c9&hm=72ebaba3652720a028328846c95ba92649aa1f91f25a5396bac0285c9e2b1f03&=&format=webp",
      payload: "00020101021126580014br.gov.bcb.pix013651c88506-7990-4836-8ccd-19894695edb1520400005303986540520.005802BR5920EDIANE LIMA OLIVEIRA6009SAO PAULO62070503***6304458D"
    },
    30: {
      qr: "https://media.discordapp.net/attachments/1374483080643088384/1404260914990944389/Imagem_do_WhatsApp_de_2025-08-10_as_20.11.56_942e1ded.jpg?ex=689a8b64&is=689939e4&hm=ac8ef45e4e7917534b45db8119fd9d860beb36c36f920332bf1cfa747475c117&=&format=webp",
      payload: "00020101021126580014br.gov.bcb.pix013651c88506-7990-4836-8ccd-19894695edb1520400005303986540530.005802BR5920EDIANE LIMA OLIVEIRA6009SAO PAULO62070503***63045671"
    },
    40: {
      qr: "https://media.discordapp.net/attachments/1374483080643088384/1404261223876526090/image.png?ex=689a8bad&is=68993a2d&hm=622814219cba9fc53aa3811c44a35e1ad023490f852b34434288068bb2ac8e41&=&format=webp&quality=lossless",
      payload: "00020101021126580014br.gov.bcb.pix013651c88506-7990-4836-8ccd-19894695edb1520400005303986540540.005802BR5920EDIANE LIMA OLIVEIRA6009SAO PAULO62070503***63042D85"
    },
    50: {
      qr: "https://media.discordapp.net/attachments/1374483080643088384/1404261342080274502/Imagem_do_WhatsApp_de_2025-08-10_as_20.12.54_99483869.jpg?ex=689a8bc9&is=68993a49&hm=187e173b6276015f147bedcae057f2f4c47a1149629c5d6378b967e41834f5cc&=&format=webp",
      payload: "00020101021126580014br.gov.bcb.pix013651c88506-7990-4836-8ccd-19894695edb1520400005303986540550.005802BR5920EDIANE LIMA OLIVEIRA6009SAO PAULO62070503***63043E79"
    }
  };

  // Fechar modal (X) — remove classe especial
  const closeBtn = $('closeModal');
  const modal = $('modal');
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => {
      modal.style.display = 'none';
      modal.classList.remove('modal-saldo');
    });
  }

  // Abre a seleção de valores
  function openAddSaldoModal() {
    const modal = $('modal');
    const modalTitle = $('modalTitle');
    const modalBody = $('modalBody');

    if (!modal || !modalTitle || !modalBody) {
      console.error('Modal não encontrado (precisa de #modal, #modalTitle e #modalBody).');
      return;
    }

    modal.classList.add('modal-saldo');
    modalTitle.textContent = 'Adicionar saldo';
    modalBody.innerHTML = `
      <div style="display:grid;gap:10px">
        <p>Selecione um valor para adicionar</p>
        <div class="valor-grid">
          ${[10,20,30,40,50].map(v => `
            <button class="btn valor-btn" data-valor="${v}">R$ ${v}</button>
          `).join('')}
        </div>
      </div>
    `;

    modal.style.display = 'grid';

    // Ao clicar num valor, abre a tela de pagamento PIX
    modal.querySelectorAll('.valor-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const valor = Number(btn.dataset.valor || 0);
        showPixScreen(valor);
      });
    });
  }

  // Mostra a tela de pagamento PIX para um valor específico
  function showPixScreen(valor) {
    const modal = $('modal');
    const modalTitle = $('modalTitle');
    const modalBody = $('modalBody');

    const data = PIX_DATA[valor];
    if (!data) {
      (typeof window.toast === 'function' ? toast : alert)(`Valor R$ ${valor.toFixed(2)} não configurado.`);
      return;
    }

    modalTitle.textContent = 'Pagamento via PIX';
    modalBody.innerHTML = `
      <div class="pix-wrap">
        <div class="pix-valor">R$ ${valor.toFixed(2)}</div>

        <img class="pix-qr" src="${data.qr}" alt="QR Code PIX R$ ${valor}" />

        <div class="pix-hint">Escaneie o QR no seu banco ou copie o código abaixo:</div>

        <div class="pix-copy">
          <input id="pixPayload" class="pix-input" value="${data.payload}" readonly />
          <button id="btnCopy" class="btn pix-btn">Copiar</button>
        </div>

        <div class="pix-actions">
          <button id="btnVoltar" class="btn btn-ghost">Voltar</button>
          <button id="btnConcluir" class="btn">Já paguei</button>
        </div>
      </div>
    `;

    // Ações
    const input = document.getElementById('pixPayload');
    document.getElementById('btnCopy')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(input.value);
        (typeof window.toast === 'function' ? toast : alert)('Código PIX copiado!');
      } catch {
        input.select();
        document.execCommand('copy');
        (typeof window.toast === 'function' ? toast : alert)('Código PIX copiado!');
      }
    });

    document.getElementById('btnVoltar')?.addEventListener('click', openAddSaldoModal);

    document.getElementById('btnConcluir')?.addEventListener('click', () => {
      (typeof window.toast === 'function' ? toast : alert)('Pagamento em processamento…');
      modal.style.display = 'none';
      modal.classList.remove('modal-saldo');
    });
  }

  // Delegação: abre pelo #abrir ou por data-open="saldo"
  document.addEventListener('click', (e) => {
    const trigger = e.target.closest('#abrir, [data-open="saldo"]');
    if (!trigger) return;
    e.preventDefault();
    openAddSaldoModal();
  });

  // Debug opcional
  window.addEventListener('load', () => {
    const temAbrir = !!document.querySelector('#abrir, [data-open="saldo"]');
    const temModal = !!($('modal') && $('modalTitle') && $('modalBody'));
    console.log('Add Saldo + PIX pronto:', { temAbrir, temModal });
  });
})();

// ============ Esqueceu a senha (2 etapas) ============
(() => {
  const $ = (id) => document.getElementById(id);
  const forgotLink = document.querySelector('.auth-foot a[href="#"]') || $('#forgotLink');

  if (!forgotLink) return;

  forgotLink.addEventListener('click', (e) => {
    e.preventDefault();
    openForgotModal();
  });

  function openForgotModal() {
    const modal = $('modal');
    const modalTitle = $('modalTitle');
    const modalBody = $('modalBody');

    if (!modal || !modalTitle || !modalBody) {
      console.error('Modal não encontrado: precisa de #modal, #modalTitle e #modalBody.');
      return;
    }

    // garante que não herde estilo do modal de saldo
    modal.classList.remove('modal-saldo');

    let emailSalvo = '';

    // --------- ETAPA 1: pedir e-mail ---------
    modalTitle.textContent = 'Redefinir senha';
    modalBody.innerHTML = `
      <div style="display:grid;gap:10px">
        <label>E-mail
          <input id="fpEmail" class="input" type="email" placeholder="voce@exemplo.com">
        </label>
        <button class="btn" id="fpSend">Enviar código</button>
        <p id="fpMsg" style="color:var(--muted);margin:6px 0 0 0"></p>
      </div>
    `;
    modal.style.display = 'grid';

    const setLoading = (flag) => {
      modal.querySelectorAll('button, input').forEach(el => el.disabled = flag);
    };

    $('fpSend')?.addEventListener('click', async () => {
      const email = String($('fpEmail')?.value || '').trim();
      if (!email) {
        (typeof window.toast === 'function' ? toast : alert)('Informe o e-mail');
        return;
      }
      setLoading(true);
      try {
        const r = await fetch('/forgot-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await r.json();
        if (!data.ok) {
          $('fpMsg').textContent = data.error || 'Erro ao enviar código. Tente novamente.';
          return;
        }
        emailSalvo = email;
        etapa2();
      } catch (e) {
        $('fpMsg').textContent = 'Falha de rede. Tente novamente.';
      } finally {
        setLoading(false);
      }
    });

    // --------- ETAPA 2: código + nova senha ---------
    function etapa2() {
      modalTitle.textContent = 'Verificar código';
      modalBody.innerHTML = `
        <div style="display:grid;gap:10px">
          <p style="margin:0;color:var(--muted)">Enviamos um código para <strong>${emailSalvo}</strong>.</p>
          <label>Código (6 dígitos)
            <input id="fpCode" class="input" inputmode="numeric" placeholder="000000">
          </label>
          <label>Nova senha
            <input id="fpNew" class="input" type="password" placeholder="••••••••">
          </label>
          <label>Confirmar nova senha
            <input id="fpNew2" class="input" type="password" placeholder="••••••••">
          </label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button class="btn" id="fpReset">Redefinir senha</button>
            <button class="btn btn-ghost" id="fpResend">Reenviar código</button>
          </div>
          <p id="fpMsg2" style="color:var(--muted);margin:6px 0 0 0"></p>
        </div>
      `;

      $('fpReset')?.addEventListener('click', async () => {
        const code = String($('fpCode')?.value || '').trim();
        const p1 = String($('fpNew')?.value || '');
        const p2 = String($('fpNew2')?.value || '');

        if (!code) {
          (typeof window.toast === 'function' ? toast : alert)('Informe o código');
          return;
        }
        if (!p1 || p1.length < 6) {
          (typeof window.toast === 'function' ? toast : alert)('Senha deve ter no mínimo 6 caracteres');
          return;
        }
        if (p1 !== p2) {
          (typeof window.toast === 'function' ? toast : alert)('As senhas não coincidem');
          return;
        }

        const setLoading = (flag) => {
          modal.querySelectorAll('button, input').forEach(el => el.disabled = flag);
        };

        setLoading(true);
        try {
          const r = await fetch('/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, newPassword: p1 })
          });
          const data = await r.json();
          if (data.ok) {
            (typeof window.toast === 'function' ? toast : alert)('Senha redefinida! Faça login.');
            modal.style.display = 'none';
          } else {
            $('fpMsg2').textContent = data.error || 'Erro ao redefinir. Tente novamente.';
          }
        } catch (e) {
          $('fpMsg2').textContent = 'Falha de rede. Tente novamente.';
        } finally {
          setLoading(false);
        }
      });

      $('fpResend')?.addEventListener('click', async () => {
        const setLoading = (flag) => {
          modal.querySelectorAll('button, input').forEach(el => el.disabled = flag);
        };
        setLoading(true);
        try {
          const r = await fetch('/forgot-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: emailSalvo })
          });
          const data = await r.json();
          $('fpMsg2').textContent = data.ok
            ? 'Código reenviado. Verifique seu e-mail.'
            : (data.error || 'Não foi possível reenviar o código.');
        } catch {
          $('fpMsg2').textContent = 'Falha de rede ao reenviar.';
        } finally {
          setLoading(false);
        }
      });
    }

    // fechar no X remove classe especial (se tiver)
    const closeBtn = $('closeModal');
    if (closeBtn) {
      closeBtn.onclick = () => {
        modal.style.display = 'none';
        modal.classList.remove('modal-saldo');
      };
    }
  }
})();
