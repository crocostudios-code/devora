// O que o próprio arquivo conta: escritor, arte, editora, ano e sinopse. CBZ e CBR usam o ComicInfo.xml; o EPUB tem o OPF.
import { abrirZip } from './zip.js';
import { acharIsbn } from './isbn.js';
export const limpo = (t, n = 200) => { t = (t || '').trim(); if (/<\w|&\w+;/.test(t)) t = new DOMParser().parseFromString(t.replace(/<\/(p|div)>|<br\s*\/?>/gi, '\n'), 'text/html').body.textContent; return t.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, n); };
const ano = t => +((t || '').match(/\b(1[5-9]\d\d|20\d\d)\b/)?.[1] || 0) || undefined;
const cheio = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v && (!Array.isArray(v) || v.length)));
export function doComicInfo(xml) {
  const x = new DOMParser().parseFromString(xml, 'application/xml'), c = (n, q) => limpo(x.querySelector(n)?.textContent, q); if (x.querySelector('parsererror')) return {};
  const mes = +c('Month'), a = ano(c('Year'));
  return cheio({ serie: c('Series'), numero: c('Number', 12), nome: c('Title'), escritor: c('Writer'), arte: c('Penciller') || c('Inker'), cores: c('Colorist'), editora: c('Publisher'), ano: a, quando: a && mes >= 1 && mes <= 12 ? `${mes}/${a}` : '', sinopse: c('Summary', 2000), generos: c('Genre').split(/[,;]/).map(g => g.trim()).filter(Boolean).slice(0, 4), manga: /YesAndRightToLeft/i.test(c('Manga')) });
}
export function doOpf(opf) {
  const t = n => [...opf.getElementsByTagNameNS('*', n)], um = (n, q) => limpo(t(n)[0]?.textContent, q);
  return cheio({ isbn: t('identifier').map(i => acharIsbn('ISBN ' + i.textContent.replace(/^urn:isbn:/i, ''))).find(Boolean), escritor: t('creator').map(c => limpo(c.textContent)).join(', '), editora: um('publisher'), ano: ano((t('date').find(d => /original|publication/i.test(d.getAttribute('opf:event') || '')) || t('date')[0])?.textContent), sinopse: um('description', 2000), generos: t('subject').map(s => limpo(s.textContent, 40)).filter(Boolean).slice(0, 4) });
}
// "Guerras #03 (2015)": o ano entre parênteses no nome vale quando o arquivo não diz nada.
export const doNome = t => cheio({ ano: ano((t || '').match(/[([]\D{0,12}((?:19|20)\d\d)\D{0,8}[)\]]/)?.[0]) });
export async function lerInfo(l, arquivo) {
  let i = {};
  try {
    if (arquivo?.arq && l.formato === 'cbz') { const z = await abrirZip(arquivo.arq), n = z.nomes.find(n => /(^|\/)ComicInfo\.xml$/i.test(n)); if (n) i = doComicInfo(await z.texto(n)); }
    else if (arquivo?.arq && l.formato === 'epub') { const z = await abrirZip(arquivo.arq), n = z.nomes.find(n => /\.opf$/i.test(n)); if (n) i = doOpf(new DOMParser().parseFromString(await z.texto(n), 'application/xml')); }
  } catch (e) { console.warn('Informações:', e.message); }
  return { ...doNome(l.titulo), ...i };
}
