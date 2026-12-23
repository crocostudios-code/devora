// Efeitos sonoros curtos, criados na hora pelo navegador: nada para baixar.
import { prefs } from './db.js';
let ctx, saida, chiado;
function pronto() {
  if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ctx = new A(); saida = ctx.createGain(); saida.gain.value = .5; saida.connect(ctx.destination);
    chiado = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = chiado.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  if (ctx.state === 'suspended') ctx.resume(); return true;
}
function nota(freq, t, dur, vol, tipo = 'sine', ate) {
  const o = ctx.createOscillator(), g = ctx.createGain(), i = ctx.currentTime + t; o.type = tipo; o.frequency.setValueAtTime(freq, i); if (ate) o.frequency.exponentialRampToValueAtTime(ate, i + dur);
  g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(vol, i + .008); g.gain.exponentialRampToValueAtTime(.0001, i + dur); o.connect(g).connect(saida); o.start(i); o.stop(i + dur + .02);
}
function sopro(t, dur, vol, de, ate, q = .8, pico = .35) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), i = ctx.currentTime + t; s.buffer = chiado; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(de, i); f.frequency.exponentialRampToValueAtTime(ate, i + dur);
  g.gain.setValueAtTime(.0001, i); g.gain.linearRampToValueAtTime(vol, i + dur * pico); g.gain.exponentialRampToValueAtTime(.0001, i + dur); s.connect(f).connect(g).connect(saida); s.start(i, Math.random() * .4); s.stop(i + dur + .02);
}
const efeitos = {
  pagina: () => { const k = .9 + Math.random() * .25; sopro(0, .2, .16, 1500 * k, 4200 * k, .7, .5); sopro(.15, .12, .1, 3000 * k, 900 * k, .9, .15); },
  aba: () => nota(520, 0, .07, .09, 'triangle', 700),
  abrir: () => { sopro(0, .34, .16, 500, 2400, .6, .6); nota(140, .3, .16, .22, 'sine', 70); },
  fechar: () => { sopro(0, .16, .1, 2000, 600, .7); nota(120, .1, .12, .2, 'sine', 62); },
  curtir: () => { nota(660, 0, .1, .12, 'triangle'); nota(990, .07, .16, .12, 'triangle'); },
  liga: () => nota(740, 0, .05, .08, 'triangle'),
  pronto: () => { nota(587, 0, .16, .12, 'triangle'); nota(880, .1, .3, .13, 'triangle'); },
  fim: () => [523, 659, 784, 1047].forEach((f, i) => nota(f, i * .1, .42, .12, 'triangle')),
  nhac: () => { for (const t of [0, .13]) { sopro(t, .06, .34, 2600, 900, 1.6, .1); nota(210, t, .06, .2, 'square', 90); } },
};
export let ultimoSom = '';
export function som(qual) { ultimoSom = ''; if (qual === 'pagina' ? !prefs.somPagina : !prefs.sons) return; if (!navigator.userActivation || navigator.userActivation.hasBeenActive) try { if (pronto()) { efeitos[qual](); ultimoSom = qual; document.documentElement.dataset.som = qual; } } catch (e) { console.warn(e); } }
