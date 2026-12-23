// As obras que o dono publica, do plano normal e do Devora+. A vitrine todo mundo vê; o arquivo só sai do servidor para quem o dono liberou. Quem confere é o servidor: o cadeado daqui é só o aviso.
import { api, chamarArquivo, enviarArquivo, contaAberta, contaAtual, SERVIDOR } from './conta.js';
import { porMais } from './catalogo.js';
import { embrulhar } from './pacote.js';
export const PLUS = !!SERVIDOR.plus; // desligado: o Devora+ não aparece e tudo é de quem tem conta
const GUARDA = 'croco-mais', PARTE = 8 * 1048576, rpc = (n, corpo = {}) => api('rpc/devora_' + n, { metodo: 'POST', corpo });
export const DIREITOS = [['meu', 'É meu ou da Crocô Studios'], ['autorizado', 'O autor me autorizou'], ['livre', 'Licença livre (Creative Commons)'], ['publico', 'Domínio público']];
const frase = { meu: 'Exclusivo da Crocô Studios.', autorizado: 'Publicado com autorização do autor.', livre: 'Obra com licença livre.', publico: 'Obra em domínio público.' };
export const mais = { dono: false, tem: false, ate: 0, quem: '', linhas: [], limites: { normal: 104857600, mais: 314572800 }, capaDe: l => SERVIDOR.url.replace(/\/$/, '') + '/storage/v1/object/public/devora-vitrine/' + l.capa };
export const temMais = () => mais.dono || !!contaAtual() && mais.quem === contaAtual().id && mais.tem && (!mais.ate || mais.ate > Date.now());
export const trancada = c => !!c?.plus && !temMais();
export const ehMais = id => /^m-/.test(id || '');
const noCatalogo = l => ({ id: l.id, titulo: l.titulo, autor: l.autor || (l.direito === 'meu' ? 'Crocô Studios' : 'Autor não informado'), ano: l.ano || '', serie: l.serie || undefined, tipo: l.tipo, formato: l.formato, generos: l.generos || [], temas: [], sobre: l.sinopse, sinopse: l.sinopse, total: l.total, bytes: +l.bytes, partes: l.partes, enviada: true, plus: PLUS && l.plano === 'plus', capaReal: true, licenca: l.direito,
  capa: l.capa ? mais.capaDe(l) : 'icones/devora-p.svg', credito: [l.credito, frase[l.direito]].filter(Boolean).join(' ') });
const guarda = () => { try { localStorage.setItem(GUARDA, JSON.stringify(mais)); } catch {} };
// Ao abrir, vale o que já se sabia; o servidor confirma em seguida.
export function lembrar() { try { Object.assign(mais, JSON.parse(localStorage.getItem(GUARDA) || '{}')); } catch {} if (mais.quem !== contaAtual()?.id) Object.assign(mais, { dono: false, tem: false, ate: 0, quem: '' }); porMais(mais.linhas.map(noCatalogo)); }
export async function atualizarMais() {
  if (!contaAberta()) return false; const antes = JSON.stringify(mais), id = contaAtual()?.id;
  const [linhas, eu, lim] = await Promise.all([api('devora_mais_obras?select=*&no_ar=is.true&order=criado.desc&limit=1000'), id ? rpc('meu_mais') : [{}], api('devora_ajustes?select=normal,mais')]); if (contaAtual()?.id !== id) return false;
  Object.assign(mais, { linhas, limites: lim[0] || mais.limites, dono: !!eu[0]?.dono, tem: !!eu[0]?.tem, ate: eu[0]?.ate ? Date.parse(eu[0].ate) : 0, quem: id || '' });
  if (JSON.stringify(mais) === antes) return false; porMais(linhas.map(noCatalogo)); guarda(); return true;
}

/* ---------- Só para o dono ---------- */
export const espacoMais = async () => (await rpc('mais_espaco'))[0];
export const limitar = v => api('devora_ajustes?so=is.true', { metodo: 'PATCH', corpo: v });
export const gente = busca => rpc('mais_gente', { busca });
export const darAcesso = (quem, dias) => rpc('mais_dar', { quem, dias });
export const tirarAcesso = quem => rpc('mais_tirar', { quem });
async function capaPronta(b) {
  const i = await createImageBitmap(b), w = Math.min(800, i.width), c = document.createElement('canvas'); c.width = w; c.height = Math.round(i.height * w / i.width); const x = c.getContext('2d'); x.fillStyle = '#0E1213'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); i.close?.();
  return new Promise(r => c.toBlob(r, 'image/jpeg', .86));
}
async function porCapa(id, b) { const nome = `${id}-${Date.now().toString(36)}.jpg`; await enviarArquivo('devora-vitrine/' + nome, await capaPronta(b)); return nome; }
const tirarArquivos = (onde, nomes) => nomes.length ? chamarArquivo('DELETE', onde, { prefixes: nomes }).catch(() => {}) : null;
const pecas = l => Array.from({ length: l.partes }, (_, i) => `${l.id}/${i + 1}`);
// Sobe em pedaços de 8 MB: se a internet falhar, repete só o pedaço. A obra só entra no ar quando tudo chegou.
export async function publicar(dados, arquivo, capa, andou = () => {}) {
  const b = arquivo.paginas ? embrulhar(arquivo.paginas) : arquivo.arq, partes = Math.ceil(b.size / PARTE); if (partes > 64) throw new Error('Esse arquivo passa de 512 MB. Divida em volumes.');
  if (b.size > (await espacoMais()).sobra) throw new Error('Não cabe mais no servidor. Tire alguma obra ou aumente o plano.');
  const l = { ...dados, id: 'm-' + crypto.randomUUID(), bytes: b.size, partes, no_ar: false }; await api('devora_mais_obras', { metodo: 'POST', corpo: l });
  try {
    for (let i = 0; i < partes; i++) for (let vez = 1; ; vez++) {
      const r = await chamarArquivo('POST', `devora-mais/${l.id}/${i + 1}`, b.slice(i * PARTE, (i + 1) * PARTE)).catch(e => e); if (r.ok || r.status === 409) { andou((i + 1) / partes); break; }
      if (vez > 2) throw r instanceof Error ? r : new Error('O servidor não aceitou o arquivo (' + r.status + ').'); await new Promise(k => setTimeout(k, vez * 1500));
    }
    if (capa) l.capa = await porCapa(l.id, capa).catch(() => null); await api('devora_mais_obras?id=eq.' + l.id, { metodo: 'PATCH', corpo: { no_ar: true, capa: l.capa || null } });
  } catch (e) { await tirarArquivos('devora-mais', pecas(l)); await api('devora_mais_obras?id=eq.' + l.id, { metodo: 'DELETE' }).catch(() => {}); throw e; }
}
export async function editar(l, dados, capa) {
  const velha = l.capa; if (capa) dados = { ...dados, capa: await porCapa(l.id, capa) };
  await api('devora_mais_obras?id=eq.' + l.id, { metodo: 'PATCH', corpo: dados }); if (capa && velha) await tirarArquivos('devora-vitrine', [velha]);
}
export async function retirar(l) { await api('devora_mais_obras?id=eq.' + l.id, { metodo: 'DELETE' }); await tirarArquivos('devora-mais', pecas(l)); if (l.capa) await tirarArquivos('devora-vitrine', [l.capa]); }
