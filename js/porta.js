// A porta do app: quem ainda não entrou na conta vê a entrada antes de tudo, sem esperar o resto carregar.
import { el, icone } from './dom.js';
import { abrirEntrada } from './entrada.js';
import { SERVIDOR, contaAberta, contaAtual, chegada } from './conta.js';
let ligar, pulou = false; const app = new Promise(ok => { ligar = ok; });
export const ligarApp = ligar; // o app entrega aqui o que fazer quando a pessoa entra
export const entrada = (tela, aoFim) => abrirEntrada({ el, icone, tela, aoFim, aoEntrar: async () => (await app)() });
try { pulou = !!sessionStorage.getItem('croco-depois'); } catch {} // tocou em "Agora não": só volta na próxima vez que abrir
const tela = { senha: 'nova', venceu: 'venceu' }[chegada] || 'inicio';
export const soComConta = contaAberta() && !SERVIDOR.previa && !SERVIDOR.semConta;
if (soComConta) pulou = false;
const precisa = tela !== 'inicio' || contaAberta() && !contaAtual() && !pulou && !new URLSearchParams(location.search).has('recebido');
const mostra = () => document.documentElement.classList.remove('porta');
if (!precisa) mostra();
abertura.porta(precisa);
export const passou = (async () => {
  if (!precisa) return abertura.primeira;
  if (abertura.primeira) await abertura.fim;
  const entrou = await new Promise(ok => entrada(tela, ok)); mostra();
  if (!entrou) try { sessionStorage.setItem('croco-depois', '1'); } catch {}
})();
