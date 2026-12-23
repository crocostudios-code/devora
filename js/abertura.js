// Abertura do estúdio: só na primeira vez que o app abre neste aparelho. Roda antes de tudo, por isso não é módulo.
(() => {
  const tela = document.getElementById('intro'); let pronto, carregada = false;
  const appPronto = new Promise(ok => { pronto = ok; });
  function rodar() {
    return new Promise(ok => {
      tela.hidden = false; tela.classList.remove('sai');
      const teclas = e => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); tela.click(); } };
      addEventListener('keydown', teclas, true);
      addEventListener('introfim', async () => {
        removeEventListener('keydown', teclas, true); await appPronto; // se o app ainda carrega, segura o último quadro
        tela.classList.add('sai'); setTimeout(() => { tela.hidden = true; ok(); }, 220);
      }, { once: true });
      if (carregada) return playIntro();
      const s = document.createElement('script'); s.src = 'js/intro.js'; s.onload = () => { carregada = true; }; s.onerror = () => dispatchEvent(new Event('introfim')); document.body.append(s);
    });
  }
  let viu = false; try { viu = !!JSON.parse(localStorage.getItem('croco-prefs') || '{}').viuIntro; } catch {}
  window.abertura = { rodar, pronto, primeira: viu ? null : rodar() };
})();
