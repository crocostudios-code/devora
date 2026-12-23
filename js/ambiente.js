// Sons de fundo criados na hora pelo próprio navegador: não baixa nada e funciona sem internet.
import { prefs } from './db.js';
let ctx, saida, fontes = [], estalos;

function ruido() {
  const b = ctx.createBuffer(2, ctx.sampleRate * 5, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let u = 0;
    for (let i = 0; i < d.length; i++) { u = (u + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = u * 3.5; }
    // Emenda suave: o fim se mistura ao começo, sem clique a cada volta.
    const n = ctx.sampleRate >> 1; for (let i = 0; i < n; i++) d[i] = d[i] * i / n + d[d.length - n + i] * (1 - i / n);
  }
  return b;
}
function camada(buffer, tipo, freq, ganho) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buffer; s.loop = true; s.loopEnd = buffer.duration - 0.5; f.type = tipo; f.frequency.value = freq; g.gain.value = ganho;
  s.connect(f).connect(g).connect(saida); s.start(0, Math.random() * 3); fontes.push(s);
}
function estalo() {
  const n = Math.round(ctx.sampleRate * (0.004 + Math.random() * 0.02)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = 0.08 + Math.random() * 0.35;
  s.connect(g).connect(saida); s.start(); estalos = setTimeout(estalo, 40 + Math.random() ** 2 * 900);
}
export const ambiente = {
  atual: '',
  tocar(qual) {
    clearTimeout(estalos); fontes.forEach(s => s.stop()); fontes = []; this.atual = qual;
    if (!qual) { ctx?.suspend(); return; }
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); saida = ctx.createGain(); saida.connect(ctx.destination); }
    ctx.resume(); this.volume(prefs.volume);
    const b = ruido();
    if (qual === 'chuva') { camada(b, 'highpass', 900, 3.2); camada(b, 'lowpass', 500, 0.5); }
    else { camada(b, 'lowpass', 260, 1.5); estalo(); }
  },
  volume(v) { if (saida) saida.gain.value = v; },
};
