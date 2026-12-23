// Telas paradas que o filme usa. Uso: node telas.js <pasta dos arquivos> <saida> [nomes]
const { abrir } = require('./gravador.js'), path = require('path'), [, , ENT, SAI, ...so] = process.argv, A = (...n) => n.map(x => path.join(ENT, x));
const abre = async (g, i = 0) => { await g.p.evaluate(i => document.querySelectorAll('#recentes .capa')[i].click(), i); await g.p.waitForFunction(() => !document.getElementById('leitor').hidden); await g.p.waitForTimeout(1300); };
const espera = (g, ms = 700) => g.p.waitForTimeout(ms);
const T = {
  // Início com três histórias começadas: abre cada uma e vira algumas páginas, como uma pessoa faria.
  async inicio() {
    const g = await abrir({ dpr: 4 }); await g.traz(...A('naruto.cbz', 'hobbit.epub', 'croc.cbz', 'principe.epub', 'onepiece.cbz', 'hp1.epub'));
    for (const n of ['O Pequeno Príncipe', 'One Piece', 'Harry Potter']) { await g.p.evaluate(n => document.querySelector(`#recentes .capa[aria-label*="${n}"]`).click(), n); await g.p.waitForFunction(() => !document.getElementById('leitor').hidden); await espera(g, 900); for (let i = 0; i < 2; i++) { await g.p.keyboard.press('ArrowRight'); await espera(g, 800); } await g.p.keyboard.press('Escape'); await espera(g, 600); await g.p.evaluate(() => document.getElementById('leitor').hidden || document.getElementById('voltar').click()); await espera(g, 500); }
    for (let i = 0; i < 3; i++) { await g.p.evaluate(i => { const d = document.getElementById('destaque'); d.style.scrollBehavior = 'auto'; d.scrollLeft = i * d.clientWidth; }, i); await espera(g, 600); await g.foto(`${SAI}/inicio${i}.png`); }
    await g.p.evaluate(() => { const r = document.getElementById('rolo'), s = document.getElementById('s-recentes'); r.style.scrollBehavior = 'auto'; r.scrollTop += s.getBoundingClientRect().top - 250; }); await espera(g, 600); await g.foto(`${SAI}/capas.png`);
    await g.fecha();
  },
  async quadros() { const g = await abrir({ w: 892, h: 412, dpr: 4, toque: false, prefs: { modo: 'quadros' } }); await g.traz(...A('croc.cbz')); await abre(g); await g.p.keyboard.press('ArrowRight'); for (let i = 0; i < 6; i++) { if (i) await g.p.keyboard.press('ArrowRight'); await espera(g, 1100); await g.foto(`${SAI}/quadro${i}.png`); } await g.fecha(); },
  ...Object.fromEntries([['claro', 20], ['claro', 24], ['claro', 30], ['claro', 38], ['papel', 38], ['noite', 38]].map(([tema, n]) => [`livro_${tema}_${n}`, async () => {
    const g = await abrir({ w: 1600, h: 900, dpr: 2, toque: false, prefs: { tema, tamanho: n } }); await g.traz(...A('missa-do-galo.epub')); await abre(g); await g.foto(`${SAI}/livro_${tema}_${n}.png`); await g.fecha(); }])),
  async voz() {
    const g = await abrir({ dpr: 4, prefs: { tema: 'noite', tamanho: 24 } }); await g.traz(...A('missa-do-galo.epub')); await abre(g);
    await g.p.evaluate(() => document.getElementById('b-ajustes').click()); await espera(g); await g.p.evaluate(() => document.getElementById('b-ouvir').click()); await espera(g, 900);
    for (let i = 0; i < 4; i++) { await g.foto(`${SAI}/voz${i}.png`); await g.p.evaluate(() => __fala.fila.onend()); await espera(g, 400); } await g.fecha();
  },
  async traga() {
    const g = await abrir({ dpr: 4 }); await g.traz(...A('naruto.cbz', 'principe.epub', 'croc.cbz', 'dom-casmurro.pdf')); await g.p.evaluate(() => { const r = document.getElementById('rolo'), s = document.getElementById('s-recentes'); r.style.scrollBehavior = 'auto'; r.scrollTop += s.getBoundingClientRect().top - 118; });
    await g.p.setInputFiles('#arquivos', A('hp1.epub')); await g.p.waitForFunction(() => /está na estante/.test(document.getElementById('aviso').textContent)); await espera(g, 900); await g.foto(`${SAI}/traga.png`); await g.fecha();
  },
  async gente() { const g = await abrir({ dpr: 4, conta: true }); await g.traz(...A('hobbit.epub', 'principe.epub', 'croc.cbz')); await g.p.evaluate(() => document.querySelector('[data-aba=gente]').click()); await espera(g, 1500); await g.foto(`${SAI}/gente.png`); await g.p.evaluate(() => document.getElementById('b-estantes').click()); await espera(g, 900); await g.foto(`${SAI}/estantes.png`); await g.fecha(); },
};
(async () => { const nomes = so.length ? so : Object.keys(T), fila = [...nomes]; let ruim = 0; await Promise.all([1, 2, 3, 4].map(async () => { for (let n; (n = fila.shift());) try { await T[n](); console.log('ok', n); } catch (e) { ruim++; console.log('FALHOU', n, e.message.slice(0, 300)); } })); process.exit(ruim ? 1 : 0); })();
