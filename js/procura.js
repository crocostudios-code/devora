// Procura na internet a capa e a sinopse do que a pessoa trouxe. Vai só o título, o autor e o ISBN; nada sobre quem está lendo.
import { limpo } from './info.js';
const plano = t => (t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
const SOBRA = /\b(pdf|epub|cbz|cbr|mobi|ebook|e book|livro digital|z ?lib(rary)?|lelivros?|le livros|oceanofpdf|libgen|www|com|org|scan|digital|completo|traduzido|portugues|pt br|ptbr|hq|hqs|quadrinhos?|vers[aã]o final|final|copia|copy|ocr|baixar|download)\b/g;
const MIUDAS = new Set('a o as os um uma de do da dos das e em no na nos nas the of and in to for el la los las'.split(' '));
// "Autor - Titulo (2015) [Scan].pdf" vira o que dá para procurar.
export function limparTitulo(t) { return (t || '').replace(/\.[a-z0-9]{3,4}$/i, '').replace(/[([{][^)\]}]*[)\]}]/g, ' ').replace(/[_+]+/g, ' ').replace(/(\w)\.(?=\w{2})/g, '$1 ').replace(new RegExp(SOBRA.source, 'gi'), ' ').replace(/\s+-\s*$|^\s*-\s+/g, '').replace(/\s{2,}/g, ' ').trim(); }
const numero = t => { const m = plano(t).match(/(?:^| )(?:vol(?:ume)?|livro|edicao|ed|n|tomo|parte)? ?0*(\d{1,3})(?= |$)/); return m ? +m[1] : null; };
const partes = t => plano(t).split(' ').filter(x => x && !MIUDAS.has(x) && !/^0*\d{1,3}$/.test(x));
// De 0 a 1: quanto o resultado parece ser a mesma obra. Volume diferente não serve.
export function parecido(meu, achado, autor = '', autorAchado = '') {
  const a = partes(meu), b = partes(achado), curto = partes(achado.split(/[:(–]| - /)[0]); if (!a.length || !b.length) return 0; const n = numero(meu), m = numero(achado); if (n != null && m != null && n !== m) return 0;
  const nota = (x, y) => { const s = new Set(y); let k = 0; for (const p of new Set(x)) if (s.has(p)) k++; return 2 * k / (new Set(x).size + s.size); }; let v = Math.max(nota(a, b), curto.length > 1 && nota(a, curto) === 1 ? .96 : 0);
  if (n != null && m == null || n == null && m > 1) v -= .12; const x = partes(autor), y = partes(autorAchado); if (x.length && y.length) v += x.some(p => p.length > 2 && y.includes(p)) ? .15 : -.12; return Math.max(0, Math.min(.99, v));
}
// A Apple do Brasil também vende em alemão, inglês e espanhol: sinopse só entra sozinha se for em português.
export function portugues(t) { const p = ' ' + t.toLowerCase().replace(/[^\p{L}]+/gu, ' ') + ' ', n = ws => ws.split(' ').reduce((s, w) => s + p.split(` ${w} `).length - 1, 0), pt = n('não uma um que do da dos das em com seu sua são os ao pela pelo é e à mais'); return pt > 0 && [n('the of and to in is with his her for'), n('der die das und ist ein eine mit von den'), n('el los las una y con su del en la es por'), n('il che gli di una per con è della nel'), n('le les des et une du est dans pour qui')].every(o => pt > o); }
const pega = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error('busca ' + r.status); return await r.json(); } finally { clearTimeout(t); } };
const daApple = r => ({ fonte: 'Apple Books', link: r.trackViewUrl, titulo: r.trackName || '', autor: r.artistName || '', ano: +(r.releaseDate || '').slice(0, 4) || undefined, sinopse: limpo(r.description, 2000), generos: (r.genres || []).filter(g => !/^(livros|books|ebooks?)$/i.test(g)).slice(0, 3), capa: (r.artworkUrl100 || '').replace(/\/\d+x\d+(bb)?\.(jpg|png)$/, '/1000x1500bb.jpg'), ...(r.description && !portugues(limpo(r.description, 2000)) && { gringo: true }) });
const apple = async (q, pais) => ((await pega(`https://itunes.apple.com/search?media=ebook&entity=ebook&country=${pais}&limit=15&term=${encodeURIComponent(q)}`)).results || []).map(daApple);
const appleIsbn = async (n, pais) => ((await pega(`https://itunes.apple.com/lookup?country=${pais}&isbn=${n}`)).results || []).filter(r => /ebook/i.test(r.kind || r.wrapperType || '')).map(daApple);
const wiki = async q => Object.values((await pega(`https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exlimit=5&gsrsearch=${encodeURIComponent(q)}`)).query?.pages || {}).filter(p => /\b(livros?|romances?|novela|contos?|quadrinhos|graphic novel|minissérie|mangá|HQ|obra|publicad[oa])\b/i.test((p.extract || '').slice(0, 500))).map(p => ({ fonte: 'Wikipédia', link: p.fullurl, titulo: p.title, autor: '', sinopse: limpo(p.extract, 1400), generos: [], capa: '' }));
const daOpen = d => ({ fonte: 'Open Library', link: 'https://openlibrary.org' + d.key, titulo: d.title || '', autor: (d.author_name || []).slice(0, 2).join(', '), ano: d.first_publish_year, sinopse: '', generos: [], capa: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg` : '' });
const open = async q => ((await pega('https://openlibrary.org/search.json?limit=8&fields=key,title,author_name,first_publish_year,cover_i&' + q)).docs || []).map(daOpen);
// Todos os achados, do mais parecido para o menos. Sem a Apple, que é a mais completa, dá erro para tentar outro dia.
export async function procurar({ titulo, autor = '', isbn = '' }) {
  const t = limparTitulo(titulo), q = t.replace(/[#:–-]/g, ' ').replace(/\s+/g, ' ').trim(); let boas = 0; const tenta = p => p.then(r => { boas++; return r; }, () => []), nota = r => ({ ...r, nota: Math.max(parecido(t, r.titulo, autor, r.autor), ...t.split(' - ').map((x, i, ps) => ps.length === 2 && partes(r.autor).some(p => p.length > 2 && partes(ps[1 - i]).includes(p)) ? parecido(x, r.titulo, ps[1 - i], r.autor) : 0)) });
  const certos = isbn ? (await tenta(appleIsbn(isbn, 'br'))).concat(await tenta(open('isbn=' + isbn))).map(r => ({ ...r, nota: 1 })) : [];
  const achados = q ? (await Promise.all([apple([q, autor].filter(Boolean).join(' '), 'br').then(r => { boas++; return r; }), tenta(wiki(q)), tenta(open('q=' + encodeURIComponent(q)))])).flat().map(nota) : [];
  if (q && !achados.some(r => r.nota >= CERTO && r.fonte === 'Apple Books')) achados.push(...(await tenta(apple(q, 'us'))).map(nota).map(r => ({ ...r, nota: r.nota - .02, gringo: true })));
  if (!boas) throw new Error('Não consegui procurar agora.'); return [...certos, ...achados].filter(r => r.nota > .3).sort((a, b) => b.nota - a.nota);
}
export const CERTO = .78;
// Só entra sozinho o que é, com folga, a mesma obra. Sinopse em português vale mais.
// Nome que serve para vários livros de gente diferente ("Star Wars") é dúvida: aí quem escolhe é a pessoa.
export const escolherAchado = achados => { let bons = achados.filter(r => r.nota >= CERTO); const topo = bons.filter(r => r.fonte !== 'Wikipédia' && r.nota > bons[0].nota - .1), donos = new Map(); for (const r of topo) { const d = partes(r.autor.split(/[&,]/)[0]).pop(); if (d) donos.set(d, (donos.get(d) || 0) + 1); }
  const [um, dois] = [...donos].sort((a, b) => b[1] - a[1]); if (dois && bons[0].nota < 1) bons = um[1] >= 2 * dois[1] && (um[1] > 2 || partes(topo[0].autor).includes(um[0])) ? bons.filter(r => !r.autor || partes(r.autor).includes(um[0])) : []; return { sinopse: bons.find(r => r.sinopse.length > 80 && !r.gringo), capas: bons.filter(r => r.capa && (r.autor || r.nota === 1)).slice(0, 3), dados: bons.find(r => r.fonte !== 'Wikipédia') }; };
export async function baixarCapa(url) { const r = await fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error('capa ' + r.status); const b = await r.blob(); if (!b.type.startsWith('image/') || b.size < 4000) throw new Error('capa vazia'); return b; }
