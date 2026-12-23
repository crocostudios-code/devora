// Abre EPUB: metadados, sumário e capítulos já limpos (sem scripts nem links externos ativos).
import { abrirZip, tipoImagem } from './zip.js';

const xml = t => new DOMParser().parseFromString(t.replace(/^\uFEFF/, ''), 'application/xml');
const todos = (n, nome) => [...n.getElementsByTagNameNS('*', nome)];
const um = (n, nome) => todos(n, nome)[0];
const pasta = c => c.slice(0, c.lastIndexOf('/') + 1);
function resolver(base, href) {
  const limpo = href.split('#')[0].split('?')[0];
  let r = limpo; try { r = decodeURIComponent(limpo); } catch {}
  const partes = (r.startsWith('/') ? r.slice(1) : base + r).split('/'), out = [];
  for (const p of partes) p === '..' ? out.pop() : p !== '.' && p !== '' && out.push(p);
  return out.join('/');
}

export async function abrirEpub(blob) {
  const zip = await abrirZip(blob);
  const cripto = await zip.texto('META-INF/encryption.xml');
  if (cripto && todos(xml(cripto), 'EncryptionMethod').some(m => !/obfuscation|RC$/i.test(m.getAttribute('Algorithm') || '')))
    throw new Error('Este livro tem proteção da loja (DRM) e só abre no app onde foi comprado.');
  const cont = await zip.texto('META-INF/container.xml');
  const opfNome = cont && um(xml(cont), 'rootfile')?.getAttribute('full-path') || zip.nomes.find(n => n.endsWith('.opf'));
  const opfTexto = opfNome && await zip.texto(opfNome);
  if (!opfTexto) throw new Error('Este EPUB está incompleto.');
  const opf = xml(opfTexto), base = pasta(opfNome);
  const manifesto = new Map(todos(opf, 'item').map(i => [i.getAttribute('id'), {
    href: resolver(base, i.getAttribute('href') || ''), tipo: i.getAttribute('media-type') || '', props: i.getAttribute('properties') || '',
  }]));
  const itens = [...manifesto.values()];
  const espinha = todos(opf, 'itemref').filter(r => r.getAttribute('linear') !== 'no')
    .map(r => manifesto.get(r.getAttribute('idref'))).filter(i => i && zip.tamanho(i.href));
  if (!espinha.length) throw new Error('Não encontrei nenhum capítulo neste EPUB.');
  const indice = new Map(espinha.map((s, i) => [s.href, i]));

  let sumario = [];
  const alvo = (b, href) => ({ cap: indice.get(resolver(b, href)), id: href.split('#')[1] || '' });
  try {
    const nav = itens.find(i => /\bnav\b/.test(i.props));
    const ncx = itens.find(i => i.tipo === 'application/x-dtbncx+xml');
    if (nav) {
      const d = new DOMParser().parseFromString(await zip.texto(nav.href), 'text/html');
      const n = [...d.querySelectorAll('nav')].find(x => /toc/.test(x.getAttribute('epub:type') || x.getAttribute('role') || '')) || d.querySelector('nav');
      sumario = [...n.querySelectorAll('a[href]')].map(a => {
        let nivel = -1; for (let p = a; p && p !== n; p = p.parentElement) if (p.localName === 'ol') nivel++;
        return { titulo: a.textContent.trim().replace(/\s+/g, ' '), nivel: Math.max(0, nivel), ...alvo(pasta(nav.href), a.getAttribute('href')) };
      });
    }
    if (!sumario.length && ncx) {
      sumario = todos(xml(await zip.texto(ncx.href)), 'navPoint').map(p => {
        let nivel = -1; for (let q = p; q; q = q.parentElement) if (q.localName === 'navPoint') nivel++;
        return { titulo: um(p, 'text')?.textContent.trim() || '', nivel, ...alvo(pasta(ncx.href), um(p, 'content')?.getAttribute('src') || '') };
      });
    }
  } catch {}
  sumario = sumario.filter(s => s.cap != null && s.titulo);
  if (!sumario.length) sumario = espinha.map((_, i) => ({ titulo: `Parte ${i + 1}`, nivel: 0, cap: i, id: '' }));

  const capaId = todos(opf, 'meta').find(m => m.getAttribute('name') === 'cover')?.getAttribute('content');
  const capaItem = itens.find(i => /cover-image/.test(i.props)) || manifesto.get(capaId)
    || itens.find(i => i.tipo.startsWith('image/') && /cover|capa/i.test(i.href));
  const urls = new Map();
  async function urlDe(nome) {
    if (!urls.has(nome)) urls.set(nome, zip.ler(nome).then(b => b ? URL.createObjectURL(new Blob([b], { type: tipoImagem(nome) || 'image/jpeg' })) : ''));
    return urls.get(nome);
  }

  // Só aproveita do CSS do livro o que muda o sentido: itálico, negrito, centralizado.
  const classes = new Map();
  for (const css of itens.filter(i => i.tipo === 'text/css').slice(0, 6)) {
    for (const [, sel, corpo] of ((await zip.texto(css.href)) || '').replace(/\/\*[^]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const marca = [/font-style\s*:\s*(italic|oblique)/.test(corpo) && 'c-i', /font-weight\s*:\s*(bold|[6-9]00)/.test(corpo) && 'c-b',
        /text-align\s*:\s*center/.test(corpo) && 'c-c', /text-align\s*:\s*right/.test(corpo) && 'c-d'].filter(Boolean);
      if (marca.length) for (const s of sel.split(',')) { const m = s.trim().match(/^[\w-]*\.([\w-]+)$/); if (m) classes.set(m[1], [...(classes.get(m[1]) || []), ...marca]); }
    }
  }

  // EPUB de quadrinhos: quase todo capítulo é só uma imagem. Devolve a lista delas, ou null.
  async function soImagens() {
    const lista = []; let texto = 0;
    for (const s of espinha) {
      const t = (await zip.texto(s.href)) || '', b = pasta(s.href);
      const imgs = [...t.matchAll(/<(?:img|(?:svg:)?image)\b[^>]*?(?:src|href)\s*=\s*["']([^"']+)["']/gi)].map(m => resolver(b, m[1])).filter(n => tipoImagem(n) && zip.tamanho(n));
      if (t.replace(/<(head|style|script)[^]*?<\/\1>/gi, '').replace(/<[^>]+>|&\w+;|\s+/g, '').length > 60) texto++;
      lista.push(...imgs);
    }
    return espinha.length >= 3 && texto <= espinha.length * 0.15 && lista.length >= espinha.length * 0.8 ? [...new Set(lista)] : null;
  }

  async function capitulo(i) {
    const item = espinha[i], b = pasta(item.href);
    const texto = await zip.texto(item.href);
    let d = new DOMParser().parseFromString(texto, 'application/xhtml+xml');
    if (d.querySelector('parsererror') || !d.querySelector('body')) d = new DOMParser().parseFromString(texto, 'text/html');
    return limpar(d.querySelector('body'), href => urlDe(resolver(b, href)), classes, href => alvo(b, href.startsWith('#') ? item.href.split('/').pop() + href : href));
  }
  return {
    titulo: um(opf, 'title')?.textContent.trim() || '', autor: todos(opf, 'creator').map(c => c.textContent.trim()).join(', '),
    idioma: um(opf, 'language')?.textContent.trim() || 'pt-BR',
    capa: async () => { const b = capaItem && await zip.ler(capaItem.href); return b ? new Blob([b], { type: tipoImagem(capaItem.href) || 'image/jpeg' }) : null; },
    primeiraFigura: async () => { for (const s of espinha.slice(0, 4)) { const t = (await zip.texto(s.href)) || '', b = pasta(s.href); for (const m of t.matchAll(/<(?:img|(?:svg:)?image)\b[^>]*?(?:src|href)\s*=\s*["']([^"']+)["']/gi)) { const n = resolver(b, m[1]); if (tipoImagem(n) && zip.tamanho(n) > 15000) return new Blob([await zip.ler(n)], { type: tipoImagem(n) }); } } return null; },
    pesos: espinha.map(s => zip.tamanho(s.href)), sumario, capitulo, soImagens, zip,
    fechar: () => urls.forEach(p => p.then(u => u && URL.revokeObjectURL(u))),
  };
}

const PERMITIDAS = new Set(('p div section article aside header footer main h1 h2 h3 h4 h5 h6 span a em i strong b u s small sub sup br hr ' +
  'blockquote q cite pre code ul ol li dl dt dd table thead tbody tfoot tr td th caption figure figcaption img ruby rt rp mark abbr del ins').split(' '));
const FORA = new Set('script style link meta title iframe object embed form input button textarea select audio video template noscript math'.split(' '));

// Copia só o que é permitido para nós novos: nada do livro chega ao app sem passar por aqui.
export async function limpar(raiz, imagem, classes = new Map(), alvo = null) {
  const saida = document.createDocumentFragment(), esperas = [];
  const andar = (de, para) => {
    for (const n of de.childNodes) {
      if (n.nodeType === 3 || n.nodeType === 4) { para.append(document.createTextNode(n.data)); continue; }
      if (n.nodeType !== 1) continue;
      const nome = n.localName.toLowerCase();
      if (FORA.has(nome)) continue;
      const src = nome === 'img' ? n.getAttribute('src') : nome === 'image' ? n.getAttribute('href') || n.getAttribute('xlink:href') : null;
      if (src) {
        const img = document.createElement('img');
        img.alt = n.getAttribute('alt') || '';
        if (!/^(https?:|data:|\/\/)/i.test(src)) esperas.push(imagem(src).then(async u => { if (u) { img.src = u; await img.decode().catch(() => {}); } }));
        para.append(img); continue;
      }
      if (!PERMITIDAS.has(nome)) { andar(n, para); continue; }
      const e = document.createElement(nome);
      if (n.id) e.dataset.id = n.id;
      for (const c of (n.getAttribute('class') || '').split(/\s+/)) for (const m of classes.get(c) || []) e.classList.add(m);
      const st = n.getAttribute('style') || '';
      if (/font-style:\s*italic/.test(st)) e.classList.add('c-i');
      if (/font-weight:\s*(bold|[6-9]00)/.test(st)) e.classList.add('c-b');
      if (/text-align:\s*center/.test(st) || n.getAttribute('align') === 'center') e.classList.add('c-c');
      for (const a of ['colspan', 'rowspan']) if (+n.getAttribute(a) > 1) e.setAttribute(a, +n.getAttribute(a));
      if (nome === 'a') {
        const h = n.getAttribute('href') || '';
        if (/^https?:/i.test(h)) { e.href = h; e.target = '_blank'; e.rel = 'noopener noreferrer'; }
        else if (h && alvo) { const t = alvo(h); if (t.cap != null) { e.dataset.cap = t.cap; e.dataset.alvo = t.id; e.tabIndex = 0; e.setAttribute('role', 'link'); } }
      }
      para.append(e); andar(n, e);
    }
  };
  andar(raiz, saida);
  await Promise.all(esperas);
  return saida;
}
