// PNGs com fundo transparente. Uso: node fotografar.cjs [parte] [partes]   (precisa do Playwright)
const { chromium } = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const D = path.join(__dirname, 'etapa-3'), S = path.join(__dirname, 'entrega/png'), NM = fs.realpathSync(path.join(__dirname, 'node_modules/three')), LADO = 2000;
const N = 'neutro', L = [['vista-frente', N, '', 0, 0], ['vista-tres-quartos', N, '', 0, -32], ['vista-lado', N, '', 0, -90], ['vista-costas', N, '', 0, 180], ...['neutro', 'feliz', 'curioso', 'assustado', 'orgulhoso', 'sono'].map(e => ['expressao-' + e, e, '', e === 'feliz' ? .1 : 0, -24]), ['pose-acenando', N, 'acenar', 1.2, -14], ['pose-tombo', N, 'tropecar', 2, -32, 12.4], ['pose-disfarcando', N, 'tropecar', 4.9, -24], ['pose-colocando-o-fone', N, 'colocar_fone', 1.4, -24], ['pose-ouvindo-musica', N, 'colocar_fone', 3.3, -24]];
(async () => {
  const [k, n] = [+process.argv[2] || 0, +process.argv[3] || 1]; fs.mkdirSync(S, { recursive: true });
  const s = http.createServer((q, r) => { const f = path.join(D, q.url === '/' ? 'index.html' : q.url); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': { html: 'text/html', js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png' }[f.split('.').pop()] || 'model/gltf-binary' }); fs.createReadStream(f).pipe(r); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.route('https://cdn.jsdelivr.net/npm/three@0.180.0/**', r => r.fulfill({ path: NM + r.request().url().split('0.180.0')[1], contentType: 'text/javascript' }));
  await p.goto('http://localhost:' + s.address().port + '/#parado'); await p.waitForFunction('window.pronto');
  for (const [nome, e, g, t, a, d = 9.4] of L.filter((_, i) => i % n === k)) { const u = await p.evaluate(([e, g, t, a, d, LADO]) => { const { vida, pinta } = window.croc, c = document.createElement('canvas'); vida.reinicia(e); if (g) vida.toca(g); for (let i = 0; i < t * 120; i++) vida.passo(1 / 120, false); vida.aplica(); pinta(c, a, { w: LADO, h: LADO, d, y0: 1.15 }); return c.toDataURL('image/png'); }, [e, g, t, a, d, LADO]); fs.writeFileSync(path.join(S, nome + '.png'), Buffer.from(u.split(',')[1], 'base64')); }
  await b.close(); process.exit();
})();
