// Intro aprovada da Crocô Studios (v2). Tempos, cores e desenho são os do arquivo original; só a letra e a trilha viraram arquivos à parte.
{
/* Mexa aqui: cores da Crocô Studios e tempos em segundos */
const BLACK = '#0A0A0A', WHITE = '#FFFFFF', GREEN = '#3FE05A';
const T = { textIn: 0.15, panic: 0.85, panicLen: 1.3, roar: 0.5, bite: 0.28, fly: 0.62 };
let ACCENT = true;   // true = Crocô, false = Croco

const LETTERS = ['r', 'o', 'c', 'o'];
const snap = T.panic + T.panicLen, eatStart = snap + T.roar;
const eatEnd = eatStart + T.bite * LETTERS.length;
const popAt = eatEnd - T.bite * 0.5, landAt = popAt + T.fly;
/* O mergulho: pulo, splash, silêncio, só o olho, cabeça inteira */
const hopAt = landAt + 0.07, apexAt = hopAt + 0.36, splashAt = apexAt + 0.2, goneAt = apexAt + 0.36;
const peekAt = splashAt + 0.55, riseAt = peekAt + 0.62, blinkAt = riseAt + 0.62;
const END = blinkAt + 0.55;
const FONT = 'Unbounded';

const cv = document.getElementById('intro'), c = cv.getContext('2d');
const clamp = (v) => Math.max(0, Math.min(1, v));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const out = (t) => 1 - Math.pow(1 - clamp(t), 3);
/* valor no tempo t numa lista de [tempo, valor] */
const keys = (t, k) => {
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) if (t < k[i][0]) return mix(k[i - 1][1], k[i][1], ease((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])));
  return k[k.length - 1][1];
};
/* O desespero: cada espasmo é maior que o anterior. Tempo contado a partir de T.panic */
const MORPH = [[0.24, 0], [0.32, 0.22], [0.4, 0], [0.56, 0], [0.64, 0.42], [0.73, 0.04], [0.84, 0.08], [0.92, 0.65], [1.02, 0.12], [1.2, 0.05], [1.3, 1.16], [1.44, 1]];
const SCALE = [[0, 1], [0.32, 1.06], [0.4, 0.96], [0.56, 1], [0.64, 1.12], [0.73, 0.92], [0.92, 1.2], [1.02, 0.88], [1.2, 0.74], [1.32, 1.3], [1.55, 1.12], [1.8, 1]];
const SHAKE = [[0, 0], [0.24, 0.05], [0.42, 0.02], [0.64, 0.12], [0.76, 0.05], [0.92, 0.2], [1.2, 0.24], [1.3, 0.05], [1.7, 0.03], [1.8, 0]];
const JAW = [[0.56, 0], [0.64, -0.1], [0.73, 0.06], [0.92, -0.24], [1.02, 0.1], [1.2, 0.12], [1.34, -0.36], [1.62, -0.32], [1.8, 0]];
const EYE = [[0.1, 0], [0.2, 1.25], [0.28, 1]];
let W, H, G;

function layout() {
  const dpr = Math.min(3, devicePixelRatio || 1);
  W = cv.clientWidth; H = cv.clientHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const stacked = W < H * 0.85;   // celular em pé: Crocô em cima, Studios. embaixo
  const build = (F) => {
    const font = `700 ${F}px ${FONT}, sans-serif`;
    c.font = font;
    const cap = c.measureText('H').actualBoundingBoxAscent, xh = c.measureText('x').actualBoundingBoxAscent;
    const w = cap * 0.25, R = (cap * 1.04 - w) / 2, tr = -F * 0.02;
    let x = w + R * 1.86 + F * 0.05;
    const ls = LETTERS.map((ch) => { const cw = c.measureText(ch).width, l = { ch, x, cx: x + cw / 2 }; x += cw + tr; return l; });
    const line1 = x, sx = stacked ? 0 : x + F * 0.28; x = sx;
    const st = [...'Studios'].map((ch) => { const l = { ch, x }; x += c.measureText(ch).width + tr; return l; });
    const dot = w * 0.56, dx = x + F * 0.03 + dot;
    const g = { F, font, cap, xh, w, R, ls, st, sx, dot, dx, full: dx + dot, crocW: w + R * 2.75, x0: 0, cy: H / 2, cy2: H / 2, big: 1 };
    const mid = w / 2 + R;
    if (!stacked) {
      const k = cap * 1.8 / 226, lw = 410 * k, lx = sx - F * 0.3 - lw / 2;
      return { ...g, k, lx, left: lx - lw / 2, waterY: g.cy + 9 * k, restY: g.cy, endX: lx - g.crocW / 2 };
    }
    // cada linha centralizada; no fim o croco cresce em cima de Studios
    const full = Math.max(line1, g.full), o1 = (full - line1) / 2, o2 = (full - g.full) / 2, gap = cap + F * 0.5;
    ls.forEach((l) => { l.x += o1; l.cx += o1; }); st.forEach((l) => { l.x += o2; });
    const big = 1.7, k = full * 0.74 / 410;
    const cy2 = H / 2 + cap * 1.05, waterY = cy2 - cap / 2 - F * 0.42 - 104 * k;
    return { ...g, dx: dx + o2, full, x0: o1, big, cy: cy2 - gap, cy2, k, lx: full / 2, left: 0, waterY, restY: waterY - big * cap * 0.52, endX: full / 2 - mid - big * (g.crocW / 2 - mid) };
  };
  G = build(100);
  G = build(100 * Math.min(1000, W * (stacked ? 0.82 : 0.88)) / G.full);
}

/* Uma mandíbula: arco + focinho. m = 0 é a letra C, m = 1 é o croco */
function jaw(x0, cy, m, a, dir) {
  const { w, R } = G, hx = x0 + w / 2, pts = [];
  const put = (px, py, h) => pts.push({ x: px, y: py, h });
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * Math.PI / 2;
    put(hx + R - R * Math.cos(t), -R * Math.sin(t), Math.PI / 2 - t);
  }
  const base = pts.length - 1, N = 26, L = mix(R * 0.95, R * 1.6, m), k = mix(1 / R, 0, m);
  let px = hx + R, py = -R, h = 0;
  for (let i = 1; i <= N; i++) {
    h -= k * L / N; px += Math.cos(h) * L / N; py -= Math.sin(h) * L / N; put(px, py, h);
  }
  const half = (i) => (w / 2) * (1 - 0.2 * m * clamp((i - base) / N));
  const rot = (x, y) => {
    const d = x - hx, s = Math.sin(a), q = Math.cos(a);
    return [hx + d * q - y * s, cy + dir * (d * s + y * q)];
  };
  const edge = (i, side, extra = 0) => {
    const p = pts[i], r = half(i) + extra;
    return rot(p.x - Math.sin(p.h) * r * side, p.y - Math.cos(p.h) * r * side);
  };
  const path = new Path2D();
  pts.forEach((_, i) => path.lineTo(...edge(i, 1)));
  const e = pts[pts.length - 1], r = half(pts.length - 1);
  for (let j = 1; j < 10; j++) {
    const t = Math.PI / 2 - j * Math.PI / 10, u = Math.cos(t) * r * clamp(m), v = Math.sin(t) * r;
    path.lineTo(...rot(e.x + Math.cos(e.h) * u - Math.sin(e.h) * v, e.y - Math.sin(e.h) * u - Math.cos(e.h) * v));
  }
  for (let i = pts.length - 1; i >= 0; i--) path.lineTo(...edge(i, -1));
  path.closePath();
  const teeth = new Path2D();
  (dir > 0 ? [5, 11, 17, 23] : [8, 14, 20]).forEach((i) => {
    teeth.moveTo(...edge(base + i - 2, -1, -0.6));
    teeth.lineTo(...edge(base + i, -1, w * 0.58 * m));
    teeth.lineTo(...edge(base + i + 2, -1, -0.6));
    teeth.closePath();
  });
  return { path, teeth, edge, base };
}

function croc(x0, cy, s, col) {
  const { w, R } = G, { m, a, eye: e, calm, blink, look } = s;
  const up = jaw(x0, cy, m, a, 1), lo = jaw(x0, cy, m, a, -1);
  const ball = (p, r) => { const b = new Path2D(); b.arc(p[0], p[1], Math.max(0, r), 0, 7); return b; };
  if (m > 0.02) { c.fillStyle = WHITE; c.fill(up.teeth); c.fill(lo.teeth); }
  const at = up.edge(up.base + 2, 1);
  c.fillStyle = col.ink;
  [up.path, lo.path, ball([x0 + w / 2, cy], w / 2)].forEach((p) => c.fill(p));
  if (m > 0.02) c.fill(ball(up.edge(up.base + 23, 1, -w * 0.12), w * 0.3 * m));
  if (e <= 0) return;
  c.fill(ball(at, w * 0.6 * e));
  c.save(); c.translate(...at); c.fillStyle = col.bg;
  if (calm) {                       // olho de croco, meio fechado
    c.rotate(a + 0.22); c.scale(1, Math.max(0.12, 1 - blink));
    c.beginPath(); c.arc(0, -w * 0.05, w * 0.35, 0, Math.PI); c.fill();
  } else {                          // olho arregalado, pupila perdida
    c.beginPath(); c.arc(0, 0, w * 0.42 * e, 0, 7); c.fill();
    c.fillStyle = col.ink; c.beginPath(); c.arc(look * w * 0.18, w * 0.04, w * 0.16 * e, 0, 7); c.fill();
  }
  c.restore();
}

/* O chapéu do ô, que vira o ponto final. k = 0 é acento, k = 1 é ponto */
function hat(x, y, k, turn, s, ink) {
  const { w, dot } = G, hw = w * 0.85 * (1 - k), hh = w * 0.62 * (1 - k);
  c.save(); c.translate(x, y); c.rotate(turn); c.scale(s, s);
  c.strokeStyle = ink; c.lineWidth = mix(w * 0.62, dot * 2, k); c.lineCap = c.lineJoin = k > 0.05 ? 'round' : 'miter';
  c.beginPath(); c.moveTo(-hw, hh / 2); c.lineTo(0, -hh / 2); c.lineTo(hw + 0.01, hh / 2); c.stroke(); c.restore();
}

/* A logo oficial: croc espreitando na água. Mesmo desenho do logo-croco-studios.svg */
const HEAD = new Path2D('M52 312C84 262 118 248 146 248A58 58 0 0 1 262 248L376 268A32 32 0 0 1 436 280C454 288 462 300 462 312Z');
const SLIT = new Path2D('M0 -32Q24 0 0 32Q-24 0 0 -32Z');
function logo(t, col) {
  const { k, lx, waterY } = G, u = (x, y) => [lx + (x - 257) * k, waterY + (y - 312) * k];
  if (t < hopAt) return;
  // água: as linhas abrem no pulo, balançam no splash e quando ele volta
  const wob = (at, a, f) => (t > at ? a * Math.sin((t - at) * f) * Math.exp(-(t - at) * 4.5) : 0);
  const wave = 1 + wob(splashAt, 0.3, 17) + wob(peekAt, 0.08, 14) + wob(riseAt, 0.1, 14);
  const bar = (y, half, at, amp) => {
    const s = out((t - at) / 0.3) * (1 + (wave - 1) * amp); if (s <= 0) return;
    const [cx, top] = u(257, y), hw = Math.max(14, half * s) * k, h = 28 * k;
    c.beginPath(); c.roundRect(cx - hw, top + wob(splashAt, 9, 22) * amp * k, hw * 2, h, h / 2); c.fill();
  };
  c.fillStyle = col.ink; bar(336, 153, hopAt + 0.12, 1); bar(388, 85, hopAt + 0.2, -1.2);
  // cabeça subindo de trás da linha d'água
  if (t >= peekAt) {
    const up = keys(t, [[peekAt, 0], [peekAt + 0.24, 0.45], [riseAt, 0.43], [riseAt + 0.24, 1.05], [riseAt + 0.36, 1]]);
    c.save(); c.beginPath(); c.rect(-9999, -9999, 29999, 9999 + waterY); c.clip();
    c.translate(lx - 257 * k, waterY - 312 * k + (1 - up) * 130 * k); c.scale(k, k);
    c.fillStyle = col.ink; c.fill(HEAD);
    c.fillRect(52, 311.5, 410, up > 1 ? 14 : 0.5);
    const open = keys(t, [[peekAt, 0.12], [peekAt + 0.3, 0.12], [peekAt + 0.42, 1], [blinkAt, 1], [blinkAt + 0.08, 0.06], [blinkAt + 0.2, 1]]);
    c.translate(204, 244); c.scale(open, 1); c.fillStyle = col.bg; c.fill(SLIT); c.restore();
  }
  // gotas do splash
  const f = t - splashAt;
  if (f > 0 && f < 0.75) {
    c.save(); c.beginPath(); c.rect(-9999, -9999, 29999, 9999 + waterY); c.clip(); c.fillStyle = col.ink;
    const rnd = (i, n) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < 26; i++) {
      const dir = (i + 0.5) / 26 * 2 - 1 + (rnd(i, 1) - 0.5) * 0.25, force = 0.45 + 0.75 * rnd(i, 2);
      const vx = dir * 520 * force * k, vy = -(1180 - 420 * Math.abs(dir)) * force * k;
      const x = lx + dir * 90 * k + vx * f, y = waterY + vy * f + 1800 * k * f * f, rad = (4 + 10 * rnd(i, 3) ** 2) * k;
      const fall = vy + 3600 * k * f, len = 1 + Math.min(1.1, Math.hypot(vx, fall) / (900 * k));
      c.beginPath(); c.ellipse(x, y, rad * len, rad, Math.atan2(fall, vx), 0, 7); c.fill();
    }
    c.restore();
  }
}

function scene(t, col) {
  const { F, cap, xh, w, R, ls, st, dot, dx, full, x0, endX, big, restY, waterY, left } = G;
  c.fillStyle = col.bg; c.fillRect(0, 0, W, H);
  const by = G.cy + cap / 2, by2 = G.cy2 + cap / 2, u = t - T.panic;
  const show = (n) => out((t - T.textIn - n * 0.025) / 0.45);
  const m = keys(u, MORPH), shake = keys(u, SHAKE), grow = ease((t - eatEnd) / 0.5), sc = keys(u, SCALE) * mix(1, big, grow);
  const cy = G.cy;
  const p = (t - eatStart) / T.bite, i = Math.floor(p), q = p - i;
  const stop = (n) => (n < 0 ? x0 : ls[n].cx - w / 2 - R * 1.75);
  let x = x0, a = keys(u, JAW);
  if (p >= 0 && i < ls.length) {
    x = mix(stop(i - 1), stop(i), ease(q / 0.75));
    a = q < 0.5 ? -0.16 * Math.sin(q * Math.PI) : q < 0.78 ? mix(-0.16, 0.33, ease((q - 0.5) / 0.28)) : mix(0.33, 0, ease((q - 0.78) / 0.22));
  } else if (p >= ls.length) x = mix(stop(ls.length - 1), endX, out((t - eatEnd) / 0.5));
  const cam = big > 1 ? -full / 2 : mix(-full / 2, -(left + full) / 2, ease((t - eatStart) / (eatEnd - eatStart + 0.5)));

  c.save(); c.translate(W / 2 + cam, 0);
  c.font = G.font; c.textBaseline = 'alphabetic';
  // as letras tremem de medo e são empurradas pelo rugido
  const roar = keys(u, [[1.24, 0], [1.36, 1], [1.6, 0.8], [1.8, 0]]);
  const scared = keys(u, [[0.5, 0], [0.9, 0.35], [1.2, 0.5], [1.36, 1], [1.8, 0.45]]) * (p < ls.length ? 1 : 0);
  const glyph = (l, n, fear, base = by) => {
    const s = show(n), f = fear * F * 0.022;
    const ox = Math.sin(t * 83 + n * 2.1) * f + roar * F * 0.16 / (1 + n * 0.25), oy = Math.cos(t * 71 + n * 1.7) * f;
    c.save(); c.globalAlpha = s; c.fillStyle = col.ink;
    const sh = t - splashAt - 0.03 - n * 0.018, jump = sh > 0 ? Math.abs(Math.sin(sh * 11)) * Math.exp(-sh * 7) * F * 0.16 : 0;
    c.translate(l.x + ox, base + oy - jump + (1 - s) * F * 0.12); c.transform(1, 0, -0.16 * roar / (1 + n * 0.3), 1, 0, 0);
    c.fillText(l.ch, 0, 0);
    if (n === 4 && ACCENT) hat(ls[3].cx - ls[3].x, -xh - w * 0.72, 0, 0, 1, col.ink);
    c.restore();
  };
  ls.forEach((l, n) => {
    const eaten = clamp((p - n - 0.5) / 0.25);
    if (eaten >= 1) return;
    if (eaten <= 0) return glyph(l, n + 1, scared);
    const s = 1 - ease(eaten);
    c.save(); c.translate(l.cx - ease(eaten) * R * 0.8, cy); c.scale(s, s);
    c.fillStyle = col.ink; c.fillText(l.ch, l.x - l.cx, by - cy); c.restore();
  });
  st.forEach((l, n) => glyph(l, n + 6, scared * 0.5, by2));

  // acento (ou só o ponto) voando até o fim da palavra
  if (t >= popAt) {
    const f = clamp((t - popAt) / T.fly), after = t - landAt;
    const hy = by - xh - w * 0.72, gy = by2 - dot;
    const y = mix(hy, gy, f * f) - Math.sin(f * Math.PI) * cap * 0.95;
    const hop = after > 0 ? Math.abs(Math.sin(after * 13)) * Math.exp(-after * 8) * cap * 0.3 : 0;
    hat(mix(ls[3].cx, dx, f), y - hop, ACCENT ? ease((f - 0.35) / 0.5) : 1, f * Math.PI * 4, ACCENT ? 1 : clamp(f * 5), col.ink);
  }

  logo(t, col);
  if (t >= goneAt) { c.restore(); return; }
  const s0 = show(0), mid = x + w / 2 + R;
  const h = clamp((t - hopAt) / (apexAt - hopAt)), d = clamp((t - apexAt) / (goneAt - apexAt));
  const apexY = waterY - sc * cap * 0.72, crouch = Math.sin(clamp(h / 0.35) * Math.PI) * 0.16 * (h < 0.35 ? 1 : 0);
  const rise = 1 - Math.pow(1 - clamp((h - 0.35) / 0.65), 2);
  const yy = mix(mix(mix(cy, restY, grow), apexY, rise), waterY + sc * cap * 1.5, d * d);
  const tilt = -0.3 * Math.sin(rise * Math.PI * 0.6) * (1 - d) + mix(0, 1.05, ease(d * 1.5));
  if (h > 0) a = mix(-0.02, -0.2, rise) + 0.3 * ease(d * 2.5);
  if (h >= 1) { c.beginPath(); c.rect(-9999, -9999, 29999, 9999 + waterY); c.clip(); }
  const j = Math.sin(t * 92) * shake;
  c.globalAlpha = s0;
  c.translate(mid + Math.sin(t * 117) * shake * F * 0.12, yy + (1 - s0) * F * 0.12 + Math.cos(t * 101) * shake * F * 0.08);
  const ox = (G.crocW / 2 - w / 2 - R) * sc;   // gira pelo meio do corpo
  c.translate(ox, 0); c.rotate(j + tilt); c.translate(-ox, 0);
  c.scale(sc * (1 + crouch), (grow > 0 ? sc : mix(sc, 2 - sc, 0.35)) * (1 - crouch)); c.translate(-mid, -cy);
  croc(x, cy, { m, a, eye: keys(u, EYE), calm: u > 1.28, look: Math.sin(t * 24), blink: 0 }, col);
  c.restore();
}

function draw(t) {
  const wipe = (t - snap + 0.06) / 0.42;
  if (wipe < 1) scene(t, { bg: BLACK, ink: WHITE });
  if (wipe <= 0) return;
  c.save();
  if (wipe < 1) {                   // a tela fica verde a partir do croco
    c.beginPath(); c.arc(W / 2 - G.full / 2 + G.x0 + G.R, G.cy, Math.hypot(W, H) * wipe * wipe, 0, 7); c.clip();
  }
  scene(t, { bg: GREEN, ink: BLACK });
  c.restore();
}

let start = 0, raf = 0, running = false;

/* Som: uma trilha só, já casada com os tempos acima. Se mudar T, ela sai do lugar */
let SOUND = true, actx = null, track = null, voice = null;
try {
  actx = new (window.AudioContext || window.webkitAudioContext)();
  track = fetch('intro/trilha.mp3').then((r) => r.arrayBuffer()).then((b) => actx.decodeAudioData(b)).catch(() => null);
} catch (e) { /* sem áudio, a intro roda muda */ }
function hush(fade = 0.12) {
  if (!voice) return;
  const { src, gain } = voice, now = actx.currentTime; voice = null;
  gain.gain.setValueAtTime(gain.gain.value, now); gain.gain.linearRampToValueAtTime(0, now + fade); src.stop(now + fade);
}
let turn = 0;
async function sing(from) {
  hush(0.02);
  const mine = ++turn;
  if (!SOUND || !actx) return;
  // o navegador só libera som depois de um toque; enquanto isso, segue mudo
  await Promise.race([actx.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 250))]);
  const buffer = await track, at = (performance.now() - from) / 1000;
  if (mine !== turn || !running || !SOUND || !buffer || actx.state !== 'running') return;
  const src = actx.createBufferSource(), gain = actx.createGain();
  src.buffer = buffer; src.connect(gain).connect(actx.destination);
  src.start(0, Math.max(0, at)); voice = { src, gain };
}
const finish = () => { running = false; cancelAnimationFrame(raf); draw(END); dispatchEvent(new Event('introfim')); };   // aqui o app pode abrir a tela inicial
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/* play() = completa, play(true) = curta (só o mergulho e a logo) */
function play(short = false) {
  cancelAnimationFrame(raf);
  if (calm.matches) return finish();
  running = true;
  start = performance.now() - (short ? (hopAt - 0.05) * 1000 : 0);
  sing(start);
  const tick = (now) => {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= END) return finish();
    draw(t); raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}
window.playIntro = play;
window.introSom = (on) => { SOUND = on; if (!on) hush(); };
cv.addEventListener('click', () => { if (running) { hush(); finish(); } });   // tocar na tela pula
window.introFrame = (t) => { cancelAnimationFrame(raf); draw(t); };
addEventListener('resize', () => { layout(); if (!running) draw(END); });
const wait = new Promise((r) => setTimeout(r, 1500));
Promise.race([document.fonts.load(`700 100px ${FONT}`), wait]).catch(() => {}).then(() => { layout(); play(!!cv.dataset.curta); });
}
