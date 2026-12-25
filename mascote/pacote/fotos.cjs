// PNGs transparentes com antisserrilhado por acúmulo. Uso: node fotos.cjs <pasta> [altura=3000] [amostras=16] [nomes,separados]
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path'), { spawnSync } = require('child_process');
const D = path.join(__dirname, '..'), NM = fs.realpathSync(path.join(D, 'node_modules/three')), [S, ALT = 3000, AM = 16, SO = ''] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(S, { recursive: true }); const s = http.createServer((q, r) => { const f = path.join(D, q.url.split('?')[0]); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png' }[f.split('.').pop()] || 'model/gltf-binary' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log(e.message)); await p.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', r => r.fulfill({ path: NM + r.request().url().split('0.180.0')[1], contentType: 'text/javascript' }));
  await p.goto(`http://localhost:${s.address().port}/pacote/estudio.html`); await p.waitForFunction('window.pronto', null, { timeout: 60000 });
  console.log('medidor com a mão direita enfiada de propósito:', JSON.stringify(await p.evaluate('testaMedidor()')));
  console.log((await p.evaluate('malhas')).join(' | '));
  for (const n of [...await p.evaluate('Object.keys(POSES)'), 'pose-abracando-algo-grande+braco-da-frente']) { if (SO && !SO.split(',').some(q => n.includes(q))) continue;
    const arq = n.replace('+', '-'); const o = await p.evaluate(([n, h, a]) => foto(n.split('+')[0], h, a, n.includes('+')), [n, +ALT, +AM]); fs.writeFileSync(path.join(S, arq + '.rgba'), Buffer.from(o.px, 'base64'));
    const r = spawnSync('python3', ['-c', `import sys;from PIL import Image;f,w,h=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);Image.frombytes('RGBA',(w,h),open(f+'.rgba','rb').read()).save(f+'.png',optimize=False)`, path.join(S, arq), o.w, o.h]); if (r.status) console.log(String(r.stderr)); fs.unlinkSync(path.join(S, arq + '.rgba'));
    console.log(n, o.w + 'x' + o.h, 'mão dentro do corpo:', JSON.stringify(o.dentro)); }
  await b.close(); process.exit();
})();
