/** Sons feitos na hora, sem arquivo nenhum. */
let audio: AudioContext | null = null;

/** O navegador só libera som depois de um toque. Chamar dentro do clique. */
export function ligarSom() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

function ruido(quando: number, duracao: number, grave: number, volume: number) {
  if (!audio) return;
  const amostras = audio.createBuffer(1, Math.ceil(audio.sampleRate * duracao), audio.sampleRate);
  const dados = amostras.getChannelData(0);
  for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / dados.length) ** 2;
  const fonte = audio.createBufferSource();
  fonte.buffer = amostras;
  const filtro = audio.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = grave;
  const ganho = audio.createGain();
  ganho.gain.value = volume;
  fonte.connect(filtro).connect(ganho).connect(audio.destination);
  fonte.start(audio.currentTime + quando);
}

function nota(quando: number, de: number, ate: number, duracao: number, volume: number, tipo: OscillatorType) {
  if (!audio) return;
  const t = audio.currentTime + quando;
  const oscilador = audio.createOscillator();
  oscilador.type = tipo;
  oscilador.frequency.setValueAtTime(de, t);
  oscilador.frequency.exponentialRampToValueAtTime(ate, t + duracao);
  const ganho = audio.createGain();
  ganho.gain.setValueAtTime(volume, t);
  ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
  oscilador.connect(ganho).connect(audio.destination);
  oscilador.start(t);
  oscilador.stop(t + duracao);
}

export const som = {
  /** Boca fechando e duas mastigadas. */
  nhac() {
    nota(0, 420, 70, 0.14, 0.5, 'square');
    ruido(0.05, 0.12, 2600, 0.9);
    ruido(0.26, 0.09, 1500, 0.5);
    ruido(0.42, 0.09, 1200, 0.4);
  },
  skill() {
    nota(0, 160, 720, 0.28, 0.25, 'sawtooth');
  },
  /** Sirene curta: a maré vai subir. */
  alerta() {
    for (const t of [0, 0.3]) nota(t, 520, 780, 0.22, 0.22, 'triangle');
  },
  vitoria() {
    [392, 523, 659, 784].forEach((n, i) => nota(i * 0.13, n, n * 1.01, i === 3 ? 0.5 : 0.16, 0.28, 'triangle'));
  },
  derrota() {
    [330, 262, 196].forEach((n, i) => nota(i * 0.2, n, n * 0.94, i === 2 ? 0.6 : 0.2, 0.28, 'triangle'));
  },
  splash() {
    ruido(0, 0.35, 1800, 0.8);
  },
  grave() {
    for (const t of [0, 0.22, 0.44]) nota(t, 110, 38, 0.2, 0.7, 'sine');
  },
};
