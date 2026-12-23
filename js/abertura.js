// Abertura do estúdio: inteira na primeira vez neste aparelho; no celular, a curta toda vez que o app abre. Roda antes de tudo, por isso não é módulo.
(() => {
  const tela = document.getElementById('intro'); let pronto, porta, fim, precisa = false, carregada = false;
  // Sem conta neste aparelho, o app fica escondido até a entrada abrir, para o Início não piscar antes dela.
  const raiz = document.documentElement; let conta = null; try { conta = localStorage.getItem('croco-conta'); } catch {} if (!conta) raiz.classList.add('porta');
  const appPronto = new Promise(ok => { pronto = ok; }), portaPronta = new Promise(ok => { porta = p => { precisa = p; ok(); }; }), acabou = new Promise(ok => { fim = ok; });
  setTimeout(() => { if (!precisa) raiz.classList.remove('porta'); }, 8000);
  function rodar(curta) {
    return new Promise(ok => {
      tela.hidden = false; if (curta) tela.dataset.curta = '1'; else delete tela.dataset.curta; tela.classList.remove('sai');
      const teclas = e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); tela.click(); } };
      addEventListener('keydown', teclas, true);
      addEventListener('introfim', async () => {
        removeEventListener('keydown', teclas, true); await portaPronta; fim(); if (!precisa) await appPronto; precisa = false; // segura o último quadro até ter o que mostrar
        tela.classList.add('sai'); setTimeout(() => { tela.hidden = true; ok(); }, 220);
      }, { once: true });
      if (carregada) return playIntro();
      const s = document.createElement('script'); s.src = 'js/intro.js'; s.onload = () => { carregada = true; }; s.onerror = () => dispatchEvent(new Event('introfim')); document.body.append(s);
    });
  }
  let viu = false; try { viu = !!JSON.parse(localStorage.getItem('croco-prefs') || '{}').viuIntro; } catch {}
  // Celular é tela de toque com o lado menor pequeno. Recarregar a página não é entrar de novo.
  const celular = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600, recarregou = performance.getEntriesByType('navigation')[0]?.type === 'reload';
  window.abertura = { rodar, inicial: !viu, pronto, porta, fim: acabou, primeira: !viu ? rodar() : celular && !recarregou ? rodar(true) : null };
})();
