// Gera quadros parados do filme. Uso: node quadros.js <pasta de trabalho> <saida> [cenas]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), [, , W, SAI, ...so] = process.argv;
const onde = { app: path.resolve(__dirname, '..'), prop: __dirname, o: W + '/o', eng: W + '/eng', w: W }, tipo = { js: 'text/javascript', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2' };
const s = http.createServer((q, r) => { const [, a, ...b] = decodeURIComponent(q.url.split('?')[0]).split('/'), f = onde[a] && path.join(onde[a], b.join('/')); if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipo[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1', async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await nav.newPage({ viewport: { width: 1920, height: 1080 } });
  p.on('pageerror', e => console.error('ERRO', e.message)); p.on('console', m => m.type() === 'error' && console.error(m.text())); await p.goto(`http://127.0.0.1:${s.address().port}/prop/filme.html`); await p.waitForFunction(() => window.pronto); fs.mkdirSync(SAI, { recursive: true });
  const nomes = ['livros', 'quadros', 'jeito', 'escute', 'traga', 'final']; for (const n of so.length ? so : nomes) { const t = Date.now(); await p.evaluate(n => quadro(n), n); await p.screenshot({ path: `${SAI}/${nomes.indexOf(n) + 1}-${n}.png` }); console.log(n, Date.now() - t, 'ms'); }
  await nav.close(); s.close();
});
