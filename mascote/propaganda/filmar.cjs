// Filma cenas 1 a 4. Uso: node filmar.cjs <pasta> <fps> <escala> [parte] [partes] [tempos,separados]
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const D = path.join(__dirname, '..'), NM = fs.realpathSync(path.join(D, 'node_modules/three')), [S, fps, esc, k = 0, n = 1, lista] = process.argv.slice(2); fs.mkdirSync(S, { recursive: true });
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(D, q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png' }[f.split('.').pop()] || 'model/gltf-binary' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); p.on('console', m => m.type() === 'error' && console.log(m.text().slice(0, 500))); await p.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', r => r.fulfill({ path: NM + r.request().url().split('0.180.0')[1], contentType: 'text/javascript' }));
  await p.goto(`http://localhost:${s.address().port}/propaganda/index.html?escala=${esc}#0`); await p.waitForFunction('window.pronto', null, { timeout: 60000 }); await p.evaluate(async () => { window.f = await Filme.abre(palco); });
  const T = lista ? lista.split(',').map(Number) : Array.from({ length: Math.round(17.2 * fps) }, (_, i) => i / fps), so = new Set(lista ? T.map((_, i) => i) : T.map((_, i) => i).filter(i => Math.floor(i / (T.length / n)) === +k));
  const ult = Math.max(...so); for (let i = 0; i <= ult; i++) { const u = await p.evaluate(([t, d]) => { f.avanca(t); if (!d) { f.corpo(); for (const n in f.pecas) f.peca(n); return; } f.desenha(); return palco.r.domElement.toDataURL('image/jpeg', .95); }, [T[i], so.has(i)]); if (u) fs.writeFileSync(path.join(S, String(i).padStart(5, '0') + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); process.exit();
})();
