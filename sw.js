// Gerado por ferramentas/sw.mjs. Não edite à mão.
const VERSAO = 'croco-3b3c9c2578';
const ARQUIVOS = ["./","catalogo/a-cartomante.jpg","catalogo/a-causa-secreta.jpg","catalogo/a-igreja-do-diabo.jpg","catalogo/a-mao-e-a-luva.jpg","catalogo/bras-cubas.jpg","catalogo/casa-velha.jpg","catalogo/catalogo.json","catalogo/conto-de-escola.jpg","catalogo/dom-casmurro.jpg","catalogo/esau-e-jaco.jpg","catalogo/helena.jpg","catalogo/iaia-garcia.jpg","catalogo/iracema.jpg","catalogo/mimi-e-eunice.jpg","catalogo/minas-de-salomao.jpg","catalogo/mini-fantasy.jpg","catalogo/missa-do-galo.jpg","catalogo/noite-de-almirante.jpg","catalogo/o-alienista.jpg","catalogo/o-cortico.jpg","catalogo/o-espelho.jpg","catalogo/pai-contra-mae.jpg","catalogo/pepper-01.jpg","catalogo/pepper-02.jpg","catalogo/pepper-03.jpg","catalogo/pepper-04.jpg","catalogo/pepper-05.jpg","catalogo/pepper-06.jpg","catalogo/pepper-07.jpg","catalogo/pepper-08.jpg","catalogo/pepper-09.jpg","catalogo/pepper-10.jpg","catalogo/policarpo-quaresma.jpg","catalogo/quincas-borba.jpg","catalogo/ressurreicao.jpg","catalogo/um-apologo.jpg","estilo.css","exemplos/guia.jpg","icones/croc-gibi.svg","icones/croco-cor.svg","icones/croco-studios-mini.svg","icones/croco-studios.svg","icones/devora-p.svg","icones/devora.svg","icones/icone-180.png","icones/icone-192.png","icones/icone-512.png","icones/icone-cheio-512.png","icones/icone.svg","index.html","intro/trilha.mp3","intro/unbounded.woff2","js/abertura.js","js/ambiente.js","js/app.js","js/baloes-mao.js","js/baloes.js","js/capa.js","js/cartao.js","js/catalogo.js","js/cena.js","js/comentarios.js","js/conta.js","js/convites.js","js/db.js","js/dom.js","js/entrada.js","js/epub.js","js/famosos.js","js/formatos.js","js/foto.js","js/frases.js","js/gosto.js","js/info.js","js/intro.js","js/isbn.js","js/leitor-paginas.js","js/leitor-texto.js","js/leitura.js","js/letreiro.js","js/luz.js","js/mais.js","js/momento.js","js/notas.js","js/nuvem.js","js/pacote.js","js/painel-mais.js","js/pdf.js","js/personalizar.js","js/porta.js","js/procura.js","js/quadros.js","js/saga.js","js/servidor.js","js/social.js","js/sons.js","js/texto.js","js/tipo.js","js/tutorial.js","js/virada.js","js/voz.js","js/zip.js","manifest.webmanifest","vendor/arquivo/libarchive.js","vendor/arquivo/libarchive.wasm","vendor/arquivo/worker-bundle.js","vendor/fflate.js","vendor/fontes/atkinson-i.woff2","vendor/fontes/atkinson.woff2","vendor/fontes/bangers.woff2","vendor/fontes/literata-i.woff2","vendor/fontes/literata.woff2","vendor/fontes/opendyslexic-400.woff2","vendor/fontes/opendyslexic-700.woff2","vendor/fontes/sora.woff2","vendor/pdf/iccs/CGATS001Compat-v2-micro.icc","vendor/pdf/pdf.js","vendor/pdf/pdf.worker.js","vendor/pdf/wasm/jbig2.wasm","vendor/pdf/wasm/openjpeg.wasm","vendor/pdf/wasm/qcms_bg.wasm"];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('croco-') && k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  if (e.request.method === 'POST' && u.pathname.endsWith('/receber')) return e.respondWith(receber(e.request));
  if (e.request.method !== 'GET') return;
  e.respondWith((async () => {
    const c = await caches.open(VERSAO);
    const achado = await c.match(e.request, { ignoreSearch: true });
    if (achado) return achado;
    const r = await fetch(e.request);
    if (r.ok && /\/vendor\/|-fundo\.jpg$|\/catalogo\/[^/]+\.jpg$/.test(u.pathname)) c.put(e.request, r.clone());
    return r;
  })());
});
// Arquivo compartilhado de outro app (WhatsApp, Downloads...) no Android.
async function receber(req) {
  const c = await caches.open('recebidos'); let n = 0;
  for (const f of (await req.formData()).getAll('arquivos')) if (f instanceof File)
    await c.put('./recebido-' + Date.now() + '-' + n++, new Response(f, { headers: { 'x-nome': encodeURIComponent(f.name), 'content-type': f.type || 'application/octet-stream' } }));
  return Response.redirect('./?recebido=1', 303);
}
