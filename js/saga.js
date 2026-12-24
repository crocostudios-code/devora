// Quando a edição não tem página própria na internet, procura a saga: autor, ano, gêneros e sinopse em português.
import { procurar, parecido, limparTitulo, portugues, CERTO } from './procura.js';
import { reconhecer } from './famosos.js';
import { limpo } from './info.js';
const GENEROS = ['Aventura', 'Conto', 'Fantasia', 'Ficção científica', 'Humor', 'Infantil', 'Mistério', 'Poesia', 'Romance', 'Teatro', 'Viagem'];
const plano = t => (t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
const pistas = { 'Ficção científica': /ficcao cientifica|science fiction|sci-?fi|espacia|alienigena|futurista|distopi/, Fantasia: /fantasia|fantasy|magia|bruxa|dragao|dragoes|feiticeir/, 'Mistério': /misterio|suspense|policial|detetive|thriller|crime|terror|horror/, Humor: /humor|comedia|satir|parodia|comic[ao]s? de humor/, Infantil: /infantil|criancas|juvenil/, Poesia: /poesia|poemas|poetry/, Teatro: /teatro|peca teatral|drama em/, Conto: /\bcontos?\b|short stories/, Romance: /romance (?!grafic)|romantic/, Viagem: /viagem|viagens/, Aventura: /aventura|adventure|super-?her|acao\b|action|guerra/ };
function generosDe(a, conhecido) { const t = plano([...(a?.generos || []), a?.sinopse || ''].join(' . ')); return [...new Set([...(conhecido?.generos || []), ...Object.keys(pistas).filter(g => pistas[g].test(t))])].filter(g => GENEROS.includes(g)).slice(0, 3); }
// "Invencível 03.cbz" e "Invencível #04 (2019)" são a mesma saga: uma busca serve para todas.
export const saga = t => limparTitulo(t).replace(/[#º]/g, ' ').replace(/\b(vol(ume)?|ed(i[cç][aã]o)?|n|parte|tomo|cap([ií]tulo)?)\.?\s*(?=\d)/gi, '').replace(/\b\d{1,3}(\s*(de|\/)\s*\d{1,3})?\s*$/, '').replace(/\s*[-–:]\s*$/, '').replace(/\s{2,}/g, ' ').trim();
const pega = async u => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); try { const r = await fetch(u, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' }); if (!r.ok) throw new Error('busca ' + r.status); const j = await r.json(); if (j.error) throw new Error('busca ocupada'); return j; } finally { clearTimeout(t); } };
const nomeDe = t => t.replace(/\b(e|para|com|em|no|na|publicad[ao].*|originalmente.*|lançad[ao].*)\s*$/i, '').trim();
// "…escrita por Alan Moore e ilustrada por Dave Gibbons, publicada…" diz quem fez.
export function autorDoTexto(t) {
  const gente = '((?:[A-ZÀ-Ý][\\p{L}.\'’-]*|d[aeo]s?|von|van|e)(?: (?:[A-ZÀ-Ý][\\p{L}.\'’-]*|d[aeo]s?|von|van|e(?= [A-ZÀ-Ý])))*)', p = v => nomeDe(t.match(new RegExp(`(?:${v})(?: e \\p{L}+)? (?:pelos?|pelas?|por)(?: (?:\\p{Ll}+ ){0,4})? ?${gente}`, 'u'))?.[1] || ''), a = p('escrit[ao]s?|roteirizad[ao]s?|criad[ao]s?'), b = p('ilustrad[ao]s?|desenhad[ao]s?');
  return [...new Set([a, b].filter(Boolean))].join(', ').slice(0, 120);
}
async function daWiki(nome, tipo) {
  const paginas = Object.values((await pega(`https://pt.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=6&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exlimit=6&gsrsearch=${encodeURIComponent(nome + (tipo === 'hq' ? ' quadrinhos' : ' livro'))}`)).query?.pages || {});
  const serve = tipo === 'hq' ? /quadrinhos|banda desenhada|graphic novel|romance gr[aá]fico|mang[aá]|minissérie|HQ\b|tirinha/i : /\b(livros?|romances?|novela|contos?|obra|poemas?|peça)\b/i;
  return paginas.filter(p => !/\((filme|série|personagem|jogo|banda|álbum|telenovela|canção)|^lista d|^anexo/i.test(p.title) && serve.test((p.extract || '').slice(0, 600))).map(p => { const t = limpo(p.extract, 1400).replace(/\(\s*(pt-BR|pt-PT\??|prt|bra)\s*\)/gi, '').replace(/\s*\[[^\]]*ˈ[^\]]*\]/g, ''), corte = t.length > 700 ? t.slice(0, 700).replace(/[^.!?]*$/, '') || t.slice(0, 700) : t;
    return { fonte: 'Wikipédia', link: p.fullurl, titulo: p.title.replace(/ \([^)]*\)$/, ''), autor: autorDoTexto(t), ano: +(t.match(/\b(1[5-9]\d\d|20\d\d)\b/)?.[1] || 0) || undefined, sinopse: corte.trim(), generos: [], nota: parecido(nome, p.title.replace(/ \([^)]*\)$/, '')) }; });
}
const feitas = new Map();
// "Invencível 03" é de uma saga; "Turma da Mônica Laços" e livro solto, não.
const semNumero = t => limparTitulo(t).replace(/[#º]/g, ' ').replace(/\s{2,}/g, ' ').trim();
export const eDeSaga = l => l.tipo === 'hq' && !!saga(l.titulo) && saga(l.titulo) !== semNumero(l.titulo);
// Devolve só o que é, com folga, a mesma obra; na dúvida, null e a pessoa escolhe na ficha.
export async function achar({ titulo, autor = '', serie = '', tipo = 'livro' }) {
  const nome = saga(titulo) || serie || titulo, k = [plano(nome), plano(autor), tipo].join('|');
  if (!feitas.has(k)) { feitas.set(k, procuraSaga(nome, autor, serie, tipo)); feitas.get(k).then(d => { if (d?.falhou) feitas.delete(k); }, () => feitas.delete(k)); }
  return feitas.get(k);
}
async function procuraSaga(nome, autor, serie, tipo) {
  let certas = 0, semWiki = false; const tenta = p => p.then(r => { certas++; return r; }, () => []), [w, o] = await Promise.all([tenta(daWiki(nome, tipo).catch(e => { semWiki = true; throw e; })), tenta(procurar({ titulo: nome, autor }))]); if (!certas) throw new Error('Não consegui procurar agora.');
  const conhecido = tipo === 'hq' ? reconhecer(nome, serie) : null, hq = r => (r.generos || []).some(g => /quadrinhos|comics|graphic|mang/i.test(g)), mesma = r => !conhecido?.autor || !r.autor || plano(conhecido.autor).split(/[^a-z]+/).some(x => x.length > 3 && plano(r.autor).includes(x));
  const certo = [...w, ...o.filter(r => r.fonte !== 'Wikipédia')].filter(r => r.nota >= CERTO && !(r.sinopse && !portugues(r.sinopse)) && mesma(r) && (r.fonte !== 'Apple Books' || (tipo === 'hq') === hq(r))).sort((a, b) => b.nota - a.nota);
  // Mesmo nome, gente diferente e nada na Wikipédia: não chuta.
  const donos = new Set(certo.filter(r => r.autor && r.fonte !== 'Wikipédia').map(r => plano(r.autor).split(/[,&]| e /)[0].trim().split(' ').pop())); if (!certo.length && !conhecido || donos.size > 1 && !certo.some(r => r.fonte === 'Wikipédia')) { if (semWiki) throw new Error('A Wikipédia está ocupada.'); return null; }
  const s = certo.find(r => r.sinopse.length > 80), falhou = semWiki && !s, anos = certo.filter(r => r.fonte !== 'Apple Books' && r.ano && (r.autor || r.fonte === 'Wikipédia')).map(r => r.ano); // o ano da Apple é o do e-book, não o da obra
  return { autor: (s?.autor || certo.find(r => r.autor)?.autor || conhecido?.autor || '').slice(0, 120), ano: anos.length ? Math.min(...anos) : undefined, sinopse: s?.sinopse || '', fonte: s?.fonte, link: s?.link, generos: generosDe(s, conhecido), falhou };
}
