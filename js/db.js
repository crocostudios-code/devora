// Guarda livros, arquivos e preferências no próprio aparelho (IndexedDB).
// Se o navegador bloquear o armazenamento, cai para a memória e avisa.
import { pequena } from './capa.js';
const mem = { livros: new Map(), arquivos: new Map() };
let conexao, jaAbriu = false;
export let soMemoria = false;

function abrir() {
  return (conexao ??= new Promise((ok, erro) => {
    // Quem já tinha livros guardados não pode cair para a memória sem saber: aí é erro, e a próxima vez tenta de novo.
    const falhou = () => { if (jaAbriu) return erro(null); soMemoria = true; ok(null); };
    try {
      const r = indexedDB.open('croco-leitor', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('livros', { keyPath: 'id' });
        r.result.createObjectStore('arquivos', { keyPath: 'id' });
      };
      r.onsuccess = () => { const db = r.result; jaAbriu = true; db.onclose = () => { conexao = null; }; db.onversionchange = () => { db.close(); conexao = null; }; ok(db); };
      r.onerror = falhou;
    } catch { falhou(); }
  }));
}

// O iPhone fecha o banco sozinho quando o app fica um tempo parado ou falta memória. Aí é só abrir de novo e repetir.
const FECHOU = 'O aparelho travou na hora de guardar. Feche o Devora, abra de novo e tente outra vez.';
const caiu = e => !e || /^(InvalidStateError|UnknownError|AbortError)$/.test(e.name) || /clos|connection|lost/i.test(e.message || '');
// Na volta do bolso, às vezes o banco do iPhone nem responde: depois de 5 segundos, abre outro.
const noTempo = p => { let r; return Promise.race([p, new Promise((_, nao) => { r = setTimeout(() => nao(null), 5000); })]).finally(() => clearTimeout(r)); };
async function operar(lojas, modo, fn) {
  for (let vez = 1; ; vez++) {
    let db;
    try {
      db = await (jaAbriu ? noTempo(abrir()) : abrir());
      if (!db) return fn(null);
      const feito = new Promise((ok, erro) => {
        const t = db.transaction(lojas, modo), r = fn(t);
        t.oncomplete = () => ok(r?.result);
        t.onabort = () => erro(t.error);
      });
      return await (modo === 'readonly' ? noTempo(feito) : feito); // gravar arquivo grande pode demorar de verdade
    } catch (e) {
      if (!caiu(e)) throw e;
      if (vez > 2) throw new Error(FECHOU);
      console.warn('Reabrindo onde os livros ficam guardados', e); conexao = null; try { db?.close(); } catch {} await new Promise(r => setTimeout(r, vez * 150));
    }
  }
}

// As capas ficam guardadas como números, não como arquivo: o iPhone perde a imagem quando o mesmo registro é gravado de novo.
const nums = new WeakMap(), IMAGENS = ['capa', 'mini'];
async function paraGuardar(l) {
  if (!l.capa) { l.mini = null; delete l.miniDe; } else if (l.miniDe !== l.capa.size || !l.mini) { const c = l.capa, m = await pequena(c); if (l.capa === c) { l.mini = m; l.miniDe = c.size; } }
  const o = { ...l }; for (const k of IMAGENS) if (o[k] instanceof Blob) { const b = o[k]; if (!nums.has(b)) try { nums.set(b, { bytes: await b.arrayBuffer(), type: b.type }); } catch { o[k] = null; if (k === 'capa') { o.capaV = 0; } continue; } o[k] = nums.get(b); } return o;
}
const daGuarda = async l => { for (const k of IMAGENS) { const v = l[k]; if (!v) continue; try { const n = v instanceof Blob ? { bytes: await v.arrayBuffer(), type: v.type } : v; if (!n.bytes?.byteLength) throw 0; l[k] = new Blob([n.bytes], { type: n.type }); nums.set(l[k], n); } catch { l[k] = null; if (k === 'capa') l.capaV = 0; } } return l; };
// Preparar a capa demora um pouco; a fila garante que as gravações entrem na ordem em que foram pedidas.
let fila = Promise.resolve(); const naFila = f => { const r = fila.then(f); fila = r.catch(() => {}); return r; };
export const listar = () => naFila(() => operar(['livros'], 'readonly', t =>
  t ? t.objectStore('livros').getAll() : [...mem.livros.values()])).then(l => soMemoria ? l || [] : Promise.all((l || []).map(daGuarda)));

// Toda mudança feita pela pessoa ganha hora e avisa a biblioteca da conta. gravar() é para quem só anota, sem mudar nada.
let avisa = () => {}; export const aoMudar = f => { avisa = f; };
export const salvarLivro = livro => { livro.mudouEm = Date.now(); avisa(); return gravar(livro); };
export const gravar = livro => naFila(async () => { const o = await paraGuardar(livro); return operar(['livros'], 'readwrite', t =>
  t ? t.objectStore('livros').put(o) : void mem.livros.set(livro.id, livro)); });

export const adicionar = (livro, arquivo, quieto) => { if (!quieto) { livro.mudouEm = Date.now(); avisa(); } return por(livro, arquivo); };
const por = (livro, arquivo) => naFila(async () => { const o = await paraGuardar(livro); return operar(['livros', 'arquivos'], 'readwrite', t => {
  if (!t) { mem.livros.set(livro.id, livro); mem.arquivos.set(livro.id, arquivo); return; }
  t.objectStore('arquivos').put({ id: livro.id, ...arquivo });
  t.objectStore('livros').put(o);
}); });

export const pegarArquivo = id => operar(['arquivos'], 'readonly', t =>
  t ? t.objectStore('arquivos').get(id) : mem.arquivos.get(id)).then(a => a || mem.arquivos.get(id));

export const tirarArquivo = id => operar(['arquivos'], 'readwrite', t => { if (!t) { mem.arquivos.delete(id); return; } t.objectStore('arquivos').delete(id); });

export const remover = id => naFila(() => operar(['livros', 'arquivos'], 'readwrite', t => {
  if (!t) { mem.livros.delete(id); mem.arquivos.delete(id); return; }
  t.objectStore('livros').delete(id);
  t.objectStore('arquivos').delete(id);
}));

const padrao = {
  tamanho: 20, fonte: 'literata', tema: 'auto', espaco: 1.6, colunas: true,
  modo: 'pagina', dupla: true, tocarBalao: true, voz: 1, volume: 0.4, dicaLivro2: false, dicaHq3: false, dicaBalao: false, exemplos: false, viuIntro: false, viuTutorial: false,
  modoApp: 'escuro', paleta: 'croc', temaHq: 'igual', brilhoHq: 1, abreEm: 'inicio', esconde: [], tatil: true,
  virada: 'folha', sons: true, somPagina: true, cabecalho: true, justo: true,
  procurar: true, luz: 0, luzAuto: false, dormir: '22:30', acesa: true, esticar: false, relogio: true, bordas: true,
};
export const prefs = { ...padrao };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('croco-prefs') || '{}')); } catch {}
export function mudarPref(chave, valor) {
  prefs[chave] = valor;
  try { localStorage.setItem('croco-prefs', JSON.stringify(prefs)); } catch {}
}
