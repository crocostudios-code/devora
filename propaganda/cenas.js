// Telas em movimento, a 60 quadros por segundo, com o relógio do app na mão. Uso: node cenas.js <pasta dos arquivos> <saida> [nomes]
const { abrir } = require('./gravador.js'), fs = require('fs'), path = require('path'), [, , ENT, SAI, ...so] = process.argv, A = (...n) => n.map(x => path.join(ENT, x));
const lim = v => Math.max(0, Math.min(1, v)), suave = v => (v = lim(v)) < .5 ? 4 * v ** 3 : 1 - (2 - 2 * v) ** 3 / 2;
const espera = (g, ms = 700) => g.p.waitForTimeout(ms);
const abre = async (g, i = 0) => { await g.p.evaluate(i => document.querySelectorAll('#recentes .capa')[i].click(), i); await g.p.waitForFunction(() => !document.getElementById('leitor').hidden); await espera(g, 1300); };
// faz(i) roda antes de cada quadro
async function grava(g, nome, n, faz = () => {}) {
  const d = `${SAI}/${nome}`; fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); await g.prende();
  for (let i = 0; i < n; i++) { await faz(i); await g.passo(); await g.jpg(`${d}/${String(i).padStart(4, '0')}.jpg`); }
}
// O toque do dedo: uma bolinha clara por cima de tudo. O clique vai no próprio botão do app.
const dedo = (g, sel) => g.p.evaluate(sel => {
  const alvo = [...document.querySelectorAll(sel.split('|')[0])].find(e => !sel.includes('|') || e.textContent.trim().startsWith(sel.split('|')[1])), r = alvo.getBoundingClientRect();
  let d = document.getElementById('dedo'); if (!d) { d = document.createElement('div'); d.id = 'dedo'; d.popover = 'manual'; document.body.append(d); } else d.hidePopover();
  d.style.cssText = `position:fixed;inset:auto;left:${r.x + r.width / 2 - 24}px;top:${r.y + r.height / 2 - 24}px;width:48px;height:48px;border:0;padding:0;margin:0;border-radius:50%;background:rgba(255,255,255,.55);box-shadow:0 0 0 1px rgba(0,0,0,.15);pointer-events:none`; d.showPopover();
  d.animate([{ transform: 'scale(1.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: .35 }, { transform: 'scale(.86)', opacity: 1, offset: .5 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 420, fill: 'both', easing: 'ease-out' });
  window.__alvo = alvo;
}, sel);
const clica = async g => { await g.p.evaluate(() => __alvo.click()); await espera(g, 120); };
const dias = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`2026-12-${13 + i}`, { p: 14 + (i * 7) % 19, s: 900 + (i * 431) % 1500 }]));
const T = {
  async inicio() {
    const g = await abrir({ dpr: 3, diario: { dias } }); await g.traz(...A('naruto.cbz', 'hobbit.epub', 'croc.cbz', 'principe.epub', 'onepiece.cbz', 'hp1.epub'));
    for (const n of ['O Pequeno Príncipe', 'One Piece', 'Harry Potter']) { await g.p.evaluate(n => document.querySelector(`#recentes .capa[aria-label*="${n}"]`).click(), n); await g.p.waitForFunction(() => !document.getElementById('leitor').hidden); await espera(g, 900); for (let i = 0; i < 2; i++) { await g.p.keyboard.press('ArrowRight'); await espera(g, 800); } await g.p.keyboard.press('Escape'); await espera(g, 600); await g.p.evaluate(() => document.getElementById('leitor').hidden || document.getElementById('voltar').click()); await espera(g, 500); }
    const alto = await g.p.evaluate(() => { const r = document.getElementById('rolo'), d = document.getElementById('destaque'); r.style.scrollBehavior = d.style.scrollBehavior = 'auto'; d.style.scrollSnapType = 'none'; d.scrollLeft = 0; r.scrollTop = 0; const t = document.querySelector('#recentes'); t.style.scrollBehavior = 'auto'; t.style.scrollSnapType = 'none'; return document.getElementById('s-recentes').getBoundingClientRect().top - 250; }); await espera(g, 600);
    await grava(g, 'inicio', 246, i => g.p.evaluate(([y, x]) => { document.getElementById('rolo').scrollTop = y; document.getElementById('recentes').scrollLeft = x; }, [alto * suave((i - 40) / 85), 470 * suave((i - 120) / 130)])); await g.fecha();
  },
  async virada() { const g = await abrir({ dpr: 3, prefs: { modo: 'pagina', virada: 'folha' } }); await g.traz(...A('croc.cbz')); await abre(g); await grava(g, 'virada', 126, async i => { if (i === 34) { await g.p.keyboard.press('ArrowRight'); await espera(g, 200); } }); await g.fecha(); },
  // O NHAC! cai no compasso.
  async quadros() { const g = await abrir({ w: 892, h: 412, dpr: 3, toque: false, prefs: { modo: 'quadros' } }); await g.traz(...A('croc.cbz')); await abre(g); await g.p.keyboard.press('ArrowRight'); await espera(g, 1200); await grava(g, 'quadros', 246, async i => { if ([24, 69, 114, 162].includes(i)) { await g.p.keyboard.press('ArrowRight'); await espera(g, 200); } }); await g.fecha(); },
  async clima() {
    const g = await abrir({ dpr: 3, diario: { dias } }); await g.traz(...A('hobbit.epub', 'hp1.epub')); await abre(g); await g.p.keyboard.press('ArrowRight'); await espera(g, 900); await g.p.evaluate(() => document.getElementById('voltar').click()); await espera(g, 900); await g.p.evaluate(() => { document.getElementById('destaque').style.scrollBehavior = 'auto'; }); await espera(g, 500);
    await grava(g, 'clima', 96, async i => { if (i === 2) await dedo(g, '#b-som'); if (i === 14) await clica(g); if (i === 48) await dedo(g, '#painel button|Lareira'); if (i === 60) await clica(g); }); await g.fecha();
  },
  async luz() {
    const g = await abrir({ dpr: 3, prefs: { tema: 'claro', tamanho: 24 } }); await g.traz(...A('missa-do-galo.epub')); await abre(g);
    await grava(g, 'luz', 96, i => g.p.evaluate(v => { const f = document.getElementById('filtro'); f.hidden = !v; f.style.opacity = v * .85; }, .6 * suave((i - 14) / 56))); await g.fecha();
  },
  async estantes() {
    const g = await abrir({ dpr: 3, diario: { dias, depois: ['da-terra-a-lua', 'o-alienista', 'dom-casmurro'], curtidos: ['minas-de-salomao', 'o-cortico', 'bras-cubas'], estantes: [{ id: 'a', nome: 'Magia' }, { id: 'b', nome: 'Mangás' }, { id: 'c', nome: 'Para o Natal', itens: ['o-alienista'] }] } });
    await g.traz(...A('naruto.cbz', 'onepiece.cbz', 'narnia.epub', 'hobbit.epub', 'hp1.epub', 'principe.epub', 'missa-do-galo.epub', 'croc.cbz'));
    for (const [e, ...ls] of [['Magia', 'Harry', 'Hobbit', 'Nárnia'], ['Mangás', 'Naruto', 'One Piece'], ['Para o Natal', 'Croc', 'Missa', 'Pequeno']]) {
      await g.p.evaluate(() => document.getElementById('b-estantes').click()); await espera(g, 400); await g.p.evaluate(e => [...document.querySelectorAll('#estantes button')].find(b => b.querySelector('strong').textContent === e).click(), e); await espera(g, 400);
      await g.p.evaluate(() => document.getElementById('b-estante').click()); await espera(g, 400); await g.p.evaluate(() => [...document.querySelectorAll('#painel button')].find(b => b.textContent === 'Escolher títulos').click()); await espera(g, 400);
      for (const l of ls) { await g.p.evaluate(l => [...document.querySelectorAll('#painel .marcar .capa')].find(b => b.getAttribute('aria-label').includes(l)).click(), l); await espera(g, 200); } await g.p.evaluate(() => document.getElementById('painel').close()); await espera(g, 400);
    }
    await g.p.evaluate(() => document.getElementById('b-estantes').click()); await espera(g, 900); await grava(g, 'estantes', 66, i => g.p.evaluate(y => { const r = document.getElementById('rolo'); r.style.scrollBehavior = 'auto'; r.scrollTop = y; }, 150 * suave(i / 66))); await g.fecha();
  },
  // Procura alguém, abre o perfil e pede amizade.
  async amizade() {
    const { GENTE } = require('./gravador.js'), nome = GENTE[0].nome, g = await abrir({ dpr: 3, conta: true }); await g.p.evaluate(() => document.querySelector('[data-aba=busca]').click()); await espera(g, 900);
    await g.p.evaluate(() => [...document.querySelectorAll('.generos button')].find(b => b.textContent === 'Pessoas').click()); await espera(g, 700);
    await grava(g, 'amizade', 186, async i => {
      if (i % 5 === 2 && i / 5 < nome.length) await g.p.evaluate(t => { const b = document.getElementById('busca'); b.value = t; b.dispatchEvent(new Event('input')); }, nome.slice(0, (i - 2) / 5 + 1));
      if (i < 70) await espera(g, 12); if (i === 66) await dedo(g, '.gente .alvo'); if (i === 78) await clica(g); if (i === 122) await dedo(g, '.pessoa button.forte'); if (i === 134) { await clica(g); await espera(g, 300); }
    }); await g.fecha();
  },
  async familia() {
    const g = await abrir({ dpr: 3, conta: true }); await g.p.evaluate(() => document.querySelector('[data-aba=gente]').click()); await espera(g, 1800);
    await grava(g, 'familia', 246, i => g.p.evaluate(x => { const t = document.querySelector('.trilho.amigos'); t.style.scrollBehavior = 'auto'; t.style.scrollSnapType = 'none'; t.scrollLeft = x; }, 400 * suave((i - 24) / 170))); await g.fecha();
  },
  // A estante antes e depois de cada arquivo chegar.
  async traga() {
    const g = await abrir({ dpr: 3 }); await g.traz(...A('naruto.cbz', 'principe.epub', 'hp1.epub')); await g.p.evaluate(() => { const r = document.getElementById('rolo'), s = document.getElementById('s-recentes'); r.style.scrollBehavior = 'auto'; r.scrollTop += s.getBoundingClientRect().top - 118; }); await espera(g); await g.foto(`${SAI}/traga0.png`);
    let k = 0; for (const a of ['hobbit.epub', 'dom-casmurro.pdf', 'croc.cbz']) { const n = await g.p.evaluate(() => { document.getElementById('aviso').hidden = true; return document.querySelectorAll('#recentes>li').length; }); await g.p.setInputFiles('#arquivos', A(a)); await g.p.waitForFunction(n => document.querySelectorAll('#recentes>li').length > n && /está na estante/.test(document.getElementById('aviso').textContent) && !document.getElementById('aviso').hidden, n); await espera(g, 900); await g.foto(`${SAI}/traga${++k}.png`); } await g.fecha();
  },
};
(async () => { const fila = so.length ? [...so] : Object.keys(T); let ruim = 0; await Promise.all([1, 2, 3, 4].map(async () => { for (let n; (n = fila.shift());) { const t = Date.now(); try { await T[n](); console.log('ok', n, Date.now() - t, 'ms'); } catch (e) { ruim++; console.log('FALHOU', n, e.message.slice(0, 400)); } } })); process.exit(ruim ? 1 : 0); })();
