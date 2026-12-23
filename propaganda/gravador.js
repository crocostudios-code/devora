// Abre o Devora de verdade num navegador, com relógio controlado, e grava as telas em alta resolução.
// Nada aqui fala com o servidor do app: a parte social recebe pessoas inventadas.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(__dirname, '..'), TIPOS = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', woff2: 'font/woff2', wasm: 'application/wasm', webmanifest: 'application/json', md: 'text/markdown', mp3: 'audio/mpeg' };
const servir = () => new Promise(ok => { const s = http.createServer((q, r) => { const f = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(RAIZ) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TIPOS[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', () => ok(s)); });
// Relógio: solto ao abrir; preso() congela e passo(ms) anda um quadro, com transições e animações de CSS juntas.
const RELOGIO = () => {
  const R = { now: performance.now.bind(performance), date: Date.now, raf: requestAnimationFrame.bind(window), st: setTimeout.bind(window), ct: clearTimeout.bind(window), si: setInterval.bind(window), ci: clearInterval.bind(window) };
  let preso = false, t = 0, base = 0, n = 1e6, rafs = new Map(), tempos = new Map(); const D = Date, hora = window.__hora;
  const inicio = D.now(), agora = () => preso ? t : R.now(), data = () => hora ? hora + (agora() | 0) : inicio + agora();
  performance.now = agora; window.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(data()); } static now() { return Math.floor(data()); } };
  window.requestAnimationFrame = f => { if (!preso) return R.raf(() => f(agora())); rafs.set(++n, f); return n; };
  const poe = (f, ms, a, rep) => { tempos.set(++n, { f, em: t + Math.max(1, ms || 0), ms: Math.max(1, ms || 0), a, rep }); return n; };
  window.setTimeout = (f, ms, ...a) => preso ? poe(f, ms, a) : R.st(f, ms, ...a); window.setInterval = (f, ms, ...a) => preso ? poe(f, ms, a, 1) : R.si(f, ms, ...a);
  window.clearTimeout = i => { tempos.delete(i); R.ct(i); }; window.clearInterval = i => { tempos.delete(i); R.ci(i); };
  const vistos = new WeakMap();
  window.__prende = () => { t = R.now(); preso = true; document.getAnimations().forEach(a => { vistos.set(a, a.currentTime || 0); a.pause(); }); };
  window.__passo = async ms => {
    t += ms; for (const [k, x] of [...tempos]) if (x.em <= t && tempos.has(k)) { x.rep ? x.em += x.ms : tempos.delete(k); x.f(...x.a); }
    const fila = [...rafs.values()]; rafs.clear(); fila.forEach(f => f(t)); await null;
    for (const a of document.getAnimations()) { if (!vistos.has(a)) { a.pause(); vistos.set(a, 0); a.currentTime = 0; continue; } const v = vistos.get(a) + ms, fim = a.effect.getComputedTiming().endTime; vistos.set(a, v); if (v >= fim) a.finish(); else a.currentTime = v; }
    await new Promise(ok => R.st(ok, 0));
  };
};
// Sem FAMILIA=<json com [{nome, foto}]>, as pessoas são inventadas. O arquivo de verdade fica fora do repositório.
const PESSOAS = process.env.FAMILIA ? JSON.parse(fs.readFileSync(process.env.FAMILIA)) : ['Lia', 'Téo', 'Bia', 'Ravi', 'Caju', 'Duda'].map(nome => ({ nome }));
const EU = '00000000-0000-4000-8000-000000000001', GENTE = PESSOAS.map((p, i) => ({ id: `00000000-0000-4000-8000-00000000001${i}`, nome: p.nome, cor: (i + 1) % 6, codigo: 'EXEMPLO' + i }));
const LENDO = [['da-terra-a-lua', 'Da Terra à Lua', .42], ['minas-de-salomao', 'As Minas de Salomão', .77], ['o-alienista', 'O Alienista', .31], ['dom-casmurro', 'Dom Casmurro', .61], ['bras-cubas', 'Memórias Póstumas de Brás Cubas', .24], ['o-cortico', 'O Cortiço', .88]];
const croc = 'data:image/png;base64,' + fs.readFileSync(path.join(RAIZ, 'icones/icone-192.png')).toString('base64');
async function abrir({ w = 412, h = 892, dpr = 4, prefs = {}, diario = {}, conta = false, toque = true, hora = Date.parse('2026-12-24T20:30:00-03:00') } = {}) {
  const srv = await servir(), nav = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-lcd-text'] });
  const ctx = await nav.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: toque, isMobile: toque, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block' }), p = await ctx.newPage(), url = `http://127.0.0.1:${srv.address().port}`;
  await ctx.route('**/*', async r => {
    const u = r.request().url(); if (u.startsWith(url)) return r.continue();
    if (!/supabase\.co/.test(u)) return r.abort(); const j = v => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(v) });
    if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (/devora_perfis\?select=nome/.test(u)) return j([{ nome: 'Croc', cor: 0, codigo: 'EXEMPLO9', mostra_leitura: true, na_busca: true }]);
    if (/devora_perfis\?select=id/.test(u)) return j(GENTE);
    if (/devora_amizades/.test(u)) return j(GENTE.map(g => ({ de: EU, para: g.id, aceita: true })));
    if (/rpc\/devora_fotos/.test(u)) return j([{ id: EU, foto: croc }, ...PESSOAS.map((g, i) => ({ id: GENTE[i].id, foto: g.foto || '' }))]);
    if (/rpc\/devora_achar_pessoas/.test(u)) return j([{ ...GENTE[0], laco: '', itens: [0, 2, 4].map(i => ({ k: 'c:' + LENDO[i][0], t: LENDO[i][1] })) }]);
    if (/rpc\/devora_pedir_para/.test(u)) return j('pedido');
    if (/devora_momentos/.test(u)) return j([{ id: EU }, ...GENTE].map((g, i) => ({ id: 'm' + i, pessoa: g.id, obra: LENDO[i % 6][0], titulo: 'x', autor: '', trecho: 'Exemplo', legenda: '', estilo: 'devora', criado: new Date(hora - 36e5).toISOString(), tem_cena: false })));
    if (/devora_lendo/.test(u)) return j(GENTE.slice(0, 6).map((g, i) => ({ pessoa: g.id, obra: LENDO[i][0], titulo: LENDO[i][1], autor: '', progresso: LENDO[i][2], quando: new Date(hora).toISOString() })));
    return j([]);
  });
  await p.addInitScript(({ prefs, diario, conta, hora, EU }) => {
    window.__hora = hora - performance.now();
    localStorage.setItem('croco-prefs', JSON.stringify({ viuIntro: true, viuTutorial: true, dicaLivro2: true, dicaHq3: true, dicaBalao: true, cheia: false, procurar: false, exemplos: true, somPagina: false, sons: false, passaDestaque: false, ...prefs }));
    localStorage.setItem('croco-leitura', JSON.stringify({ nome: conta ? 'Croc' : '', nomeado: conta ? 'croc@example.com' : '', gosta: ['aventura'], cor: 0, dias: {}, ...(conta && { dono: EU }), ...diario }));
    if (conta) localStorage.setItem('croco-conta', JSON.stringify({ email: 'croc@example.com', id: EU, ficha: 'x', renova: 'x', vence: 9e15 }));
    // Aqui não há voz instalada. O app faz o resto igual: escolhe a frase, destaca e vira a página.
    const fala = { fila: null, speak(u) { this.fila = u; }, cancel() {}, getVoices: () => [] }; Object.defineProperty(window, 'speechSynthesis', { value: fala }); window.__fala = fala;
  }, { prefs, diario, conta, hora, EU });
  // Sem conta de exemplo, usa a chave que o próprio app tem para funcionar sem entrar.
  if (!conta) await ctx.route('**/js/servidor.js', r => r.fulfill({ contentType: 'text/javascript', body: "export const SERVIDOR = { url: '', chave: '', semConta: true };" }));
  await p.addInitScript(RELOGIO); p.on('pageerror', e => console.error('ERRO', e.message));
  await p.goto(url + '/'); await p.waitForSelector('#destaque article'); await p.waitForFunction(() => document.getElementById('intro').hidden, null, { timeout: 20000 }); await p.addStyleTag({ content: ':focus-visible{outline:none!important}' }); await p.waitForTimeout(600);
  const cdp = await ctx.newCDPSession(p);
  const foto = async arq => { const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true }); fs.mkdirSync(path.dirname(arq), { recursive: true }); fs.writeFileSync(arq, Buffer.from(data, 'base64')); };
  const jpg = async arq => { const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true }); fs.writeFileSync(arq, Buffer.from(data, 'base64')); };
  return { p, foto, jpg, prende: () => p.evaluate(() => __prende()), passo: (ms = 1000 / 60) => p.evaluate(ms => __passo(ms), ms),
    async traz(...arqs) { for (const a of arqs) { const antes = await p.evaluate(() => document.querySelectorAll('#recentes>li').length); await p.setInputFiles('#arquivos', a); await p.waitForFunction(n => document.querySelectorAll('#recentes>li').length > n, antes, { timeout: 30000 }); } await p.waitForTimeout(500); await p.evaluate(() => { document.getElementById('aviso').hidden = true; }); },
    async fecha() { await nav.close(); srv.close(); } };
}
module.exports = { abrir, GENTE };
