// Guarda livros, arquivos e preferências no próprio aparelho (IndexedDB).
// Se o navegador bloquear o armazenamento, cai para a memória e avisa.
const mem = { livros: new Map(), arquivos: new Map() };
let conexao;
export let soMemoria = false;

function abrir() {
  return (conexao ??= new Promise(ok => {
    const falhou = () => { soMemoria = true; ok(null); };
    try {
      const r = indexedDB.open('croco-leitor', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('livros', { keyPath: 'id' });
        r.result.createObjectStore('arquivos', { keyPath: 'id' });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = falhou;
    } catch { falhou(); }
  }));
}

async function operar(lojas, modo, fn) {
  const db = await abrir();
  if (!db) return fn(null);
  return new Promise((ok, erro) => {
    const t = db.transaction(lojas, modo);
    const r = fn(t);
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => erro(t.error || new Error('Falha ao gravar'));
  });
}

export const listar = () => operar(['livros'], 'readonly', t =>
  t ? t.objectStore('livros').getAll() : [...mem.livros.values()]).then(l => l || []);

// Toda mudança feita pela pessoa ganha hora e avisa a biblioteca da conta. gravar() é para quem só anota, sem mudar nada.
let avisa = () => {}; export const aoMudar = f => { avisa = f; };
export const salvarLivro = livro => { livro.mudouEm = Date.now(); avisa(); return gravar(livro); };
export const gravar = livro => operar(['livros'], 'readwrite', t =>
  t ? t.objectStore('livros').put(livro) : void mem.livros.set(livro.id, livro));

export const adicionar = (livro, arquivo, quieto) => { if (!quieto) { livro.mudouEm = Date.now(); avisa(); } return por(livro, arquivo); };
const por = (livro, arquivo) => operar(['livros', 'arquivos'], 'readwrite', t => {
  if (!t) { mem.livros.set(livro.id, livro); mem.arquivos.set(livro.id, arquivo); return; }
  t.objectStore('arquivos').put({ id: livro.id, ...arquivo });
  t.objectStore('livros').put(livro);
});

export const pegarArquivo = id => operar(['arquivos'], 'readonly', t =>
  t ? t.objectStore('arquivos').get(id) : mem.arquivos.get(id)).then(a => a || mem.arquivos.get(id));

export const tirarArquivo = id => operar(['arquivos'], 'readwrite', t => { if (!t) { mem.arquivos.delete(id); return; } t.objectStore('arquivos').delete(id); });

export const remover = id => operar(['livros', 'arquivos'], 'readwrite', t => {
  if (!t) { mem.livros.delete(id); mem.arquivos.delete(id); return; }
  t.objectStore('livros').delete(id);
  t.objectStore('arquivos').delete(id);
});

const padrao = {
  tamanho: 20, fonte: 'literata', tema: 'auto', espaco: 1.6, colunas: true,
  modo: 'pagina', dupla: true, tocarBalao: true, voz: 1, volume: 0.4, dicaLivro2: false, dicaHq3: false, exemplos: false, viuIntro: false, viuTutorial: false,
  modoApp: 'escuro', paleta: 'croc', temaHq: 'igual', brilhoHq: 1, abreEm: 'inicio', esconde: [], tatil: true,
  virada: 'folha', sons: true, somPagina: true, cabecalho: true, justo: true,
  luz: 0, luzAuto: false, dormir: '22:30', acesa: true, esticar: false, relogio: true, bordas: true,
};
export const prefs = { ...padrao };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('croco-prefs') || '{}')); } catch {}
export function mudarPref(chave, valor) {
  prefs[chave] = valor;
  try { localStorage.setItem('croco-prefs', JSON.stringify(prefs)); } catch {}
}
// Aumentar balões está guardado até ficar bom. Para mexer nele: abra o app com ?baloes no endereço.
export const BALOES = new URLSearchParams(location.search).has('baloes');
