// Desenha o filme quadro a quadro. Uso: node filmar.js <pasta de trabalho> <saida> [de] [ate] [passo]; "intro" no lugar de [de] grava a abertura do estúdio.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), [, , W, SAI, de = 0, ate, passo = 1] = process.argv;
const RAIZ = path.resolve(__dirname, '..'), onde = { app: RAIZ, prop: __dirname, o: W + '/o', v: W + '/v', eng: W + '/eng', w: W }, tipo = { js: 'text/javascript', html: 'text/html', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', woff2: 'font/woff2', css: 'text/css' };
const INTRO = `<!doctype html><meta charset=utf-8><style>@font-face{font-family:Unbounded;src:url(/app/FONTE);font-weight:200 900}body{margin:0;background:#000}canvas{display:block;width:1200px;height:675px}</style><canvas id=intro></canvas><script>window.requestAnimationFrame=()=>0</script><script src=/app/js/intro.js></script>`;
fs.mkdirSync(SAI, { recursive: true });
const s = http.createServer((q, r) => {
  const [, a, ...b] = decodeURIComponent(q.url.split('?')[0]).split('/'); if (a === 'quadro') return void q.pipe(fs.createWriteStream(path.join(SAI, path.basename(b[0])))).on('finish', () => r.end('ok'));
  if (a === 'intro.html') { const css = fs.readFileSync(RAIZ + '/estilo.css', 'utf8'), m = css.match(/font-family:\s*["']?Unbounded["']?[^}]*?url\(["']?([^"')]+)/); r.writeHead(200, { 'content-type': 'text/html' }); return r.end(INTRO.replace('FONTE', m[1])); }
  const f = onde[a] && path.join(onde[a], b.join('/')); if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': tipo[f.split('.').pop()] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0, '127.0.0.1', async () => {
  const nav = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await nav.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: de === 'intro' ? 1.6 : 1 }), url = `http://127.0.0.1:${s.address().port}`; let ruim = 0;
  p.on('pageerror', e => { ruim++; console.error('ERRO', e.message); }); const t0 = Date.now(); let n = 0;
  if (de === 'intro') { await p.goto(url + '/intro.html'); await p.waitForTimeout(1800); for (let f = 0; f < 480; f++, n++) await p.evaluate(async f => { introFrame(Math.min(7.219, f / 60)); const b = await new Promise(ok => document.getElementById('intro').toBlob(ok, 'image/jpeg', .985)); await fetch('/quadro/' + String(f).padStart(5, '0') + '.jpg', { method: 'POST', body: b }); }, f); }
  else { await p.goto(url + '/prop/filme.html'); await p.waitForFunction(() => window.pronto, null, { timeout: 60000 }); const fim = Math.min(+ate || 1e9, Math.round(await p.evaluate(() => DURA * 60))); for (let f = +de; f < fim; f += +passo, n++) await p.evaluate(f => manda(f), f); }
  console.log(`${de}: ${n} quadros, ${Math.round((Date.now() - t0) / n)} ms cada`); await nav.close(); s.close(); process.exit(ruim ? 1 : 0);
});
