// Etapa 1: os quadros parados. Uso: node quadros.cjs <pasta de saída> <intro.mp4>   (a intro é o arquivo oficial, só enquadrado)
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path'), { execFileSync: roda } = require('child_process');
const D = path.join(__dirname, '..'), NM = fs.realpathSync(path.join(D, 'node_modules/three')), S = process.argv[2], INTRO = process.argv[3]; fs.mkdirSync(S, { recursive: true });
(async () => {
  const s = http.createServer((q, r) => { const f = path.join(D, q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png' }[f.split('.').pop()] || 'model/gltf-binary' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', r => r.fulfill({ path: NM + r.request().url().split('0.180.0')[1], contentType: 'text/javascript' }));
  await p.goto(`http://localhost:${s.address().port}/propaganda/index.html#0`); await p.waitForFunction('window.pronto', null, { timeout: 60000 });
  for (const n of [1, 2, 3, 4]) { const u = await p.evaluate(async n => { await CENAS[n](palco); return palco.r.domElement.toDataURL('image/png'); }, n); fs.writeFileSync(path.join(S, `cena-${n}.png`), Buffer.from(u.split(',')[1], 'base64')); }
  if (INTRO) roda('ffmpeg', ['-v', 'error', '-y', '-sseof', '-0.1', '-i', INTRO, '-vf', 'scale=1200:-2,crop=1080:674,pad=1080:1920:0:623:0x3BDE57', '-frames:v', '1', path.join(S, 'cena-5.png')]);
  await b.close(); process.exit();
})();
