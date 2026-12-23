// Procura os balões fora da tela principal, para virar página e dar zoom não travarem.
import { acharNaImagem } from './baloes.js';
onmessage = ({ data: { id, px, w, h, quadros, manga } }) => {
  try { const g = acharNaImagem(new Uint8ClampedArray(px), w, h, quadros, manga, ja => postMessage({ id, ja })); let r; do r = g.next(); while (!r.done); postMessage({ id, bs: r.value }); }
  catch (e) { postMessage({ id, erro: String(e) }); }
};
