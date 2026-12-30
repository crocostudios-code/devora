import type { CrocId } from '../config';

/** Sons e música feitos na hora, sem arquivo nenhum. */
let audio: AudioContext | null = null;
/** Por onde passa cada coisa, para poder calar a música ou tudo. */
let efeitos: GainNode;
let musica: GainNode;
let chiado: AudioBuffer;

export type ModoDeSom = 'tudo' | 'efeitos' | 'mudo';
export const MODOS_DE_SOM: ModoDeSom[] = ['tudo', 'efeitos', 'mudo'];
let modo: ModoDeSom = 'tudo';

export function mudarSom(novo: ModoDeSom) {
  modo = novo;
  if (!audio) return;
  efeitos.gain.setTargetAtTime(novo === 'mudo' ? 0 : 0.9, audio.currentTime, 0.02);
  musica.gain.setTargetAtTime(novo === 'tudo' ? 0.34 : 0, audio.currentTime, 0.05);
}

/** O navegador só libera som depois de um toque. Chamar dentro do clique. */
export function ligarSom() {
  try {
    if (!audio) {
      audio = new AudioContext();
      // Segura o volume quando muita coisa toca junta, para não estourar.
      const teto = audio.createDynamicsCompressor();
      teto.threshold.value = -14;
      teto.ratio.value = 8;
      const geral = audio.createGain();
      geral.gain.value = 0.62;
      teto.connect(geral).connect(audio.destination);
      efeitos = audio.createGain();
      musica = audio.createGain();
      efeitos.connect(teto);
      musica.connect(teto);
      chiado = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const dados = chiado.getChannelData(0);
      for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
      mudarSom(modo);
    }
    void audio.resume();
  } catch {
    audio = null;
  }
}

function envelope(t: number, duracao: number, volume: number, saida: AudioNode, ataque = 0.004) {
  const ganho = audio!.createGain();
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.linearRampToValueAtTime(volume, t + ataque);
  ganho.gain.exponentialRampToValueAtTime(0.0008, t + duracao);
  ganho.connect(saida);
  return ganho;
}

/** Chiado filtrado, de uma frequência a outra: pancada, água, vento. */
function ruido(quando: number, duracao: number, de: number, volume: number, { ate = de, tipo = 'lowpass' as BiquadFilterType, q = 0.7, ataque = 0.004, saida = efeitos } = {}) {
  if (!audio || modo === 'mudo') return;
  const t = audio.currentTime + quando;
  const fonte = audio.createBufferSource();
  fonte.buffer = chiado;
  const filtro = audio.createBiquadFilter();
  filtro.type = tipo;
  filtro.Q.value = q;
  filtro.frequency.setValueAtTime(de, t);
  filtro.frequency.exponentialRampToValueAtTime(ate, t + duracao);
  fonte.connect(filtro).connect(envelope(t, duracao, volume, saida, ataque));
  fonte.start(t, Math.random() * (1 - Math.min(0.9, duracao)), duracao);
}

function nota(quando: number, de: number, ate: number, duracao: number, volume: number, tipo: OscillatorType, { ataque = 0.004, saida = efeitos } = {}) {
  if (!audio || modo === 'mudo') return;
  const t = audio.currentTime + quando;
  const oscilador = audio.createOscillator();
  oscilador.type = tipo;
  oscilador.frequency.setValueAtTime(de, t);
  oscilador.frequency.exponentialRampToValueAtTime(ate, t + duracao);
  oscilador.connect(envelope(t, duracao, volume, saida, ataque));
  oscilador.start(t);
  oscilador.stop(t + duracao);
}

/** Impede que dez iguais toquem no mesmo instante. */
const ultimos = new Map<string, number>();
function podeTocar(nome: string, intervalo: number): boolean {
  if (!audio || audio.currentTime - (ultimos.get(nome) ?? -1) < intervalo) return false;
  ultimos.set(nome, audio.currentTime);
  return true;
}
const varia = (n: number, quanto = 0.12) => n * (1 + (Math.random() - 0.5) * 2 * quanto);

const SKILLS: Record<CrocId, () => void> = {
  /** Barriga borbulhando e um arroto. */
  croc() {
    for (let i = 0; i < 5; i++) nota(i * 0.07, varia(190 + i * 40), varia(420 + i * 60), 0.09, 0.3, 'sine');
    nota(0.38, 130, 62, 0.42, 0.34, 'sawtooth');
    ruido(0.38, 0.4, 700, 0.4, { ate: 260 });
  },
  /** Rosnado e uma mordida enorme. */
  harry() {
    nota(0, 70, 105, 0.3, 0.45, 'sawtooth', { ataque: 0.05 });
    nota(0.28, 300, 45, 0.2, 0.7, 'square');
    ruido(0.29, 0.2, 3200, 1, { ate: 500 });
  },
  /** O grave cai, com três batidas. */
  mike() {
    nota(0, 900, 60, 0.3, 0.16, 'sawtooth');
    for (const t of [0.26, 0.5, 0.74]) {
      nota(t, 150, 34, 0.24, 0.95, 'sine');
      ruido(t, 0.05, 1800, 0.35);
    }
  },
  /** Batida da prancha, rodinhas e vento. */
  tony() {
    ruido(0, 0.06, 2600, 0.9);
    nota(0, 240, 90, 0.08, 0.5, 'square');
    ruido(0.05, 0.55, 700, 0.7, { ate: 3400, tipo: 'bandpass', q: 1.4, ataque: 0.15 });
    nota(0.05, 260, 780, 0.4, 0.12, 'triangle');
  },
  /** Tudo some para dentro da água. */
  nina() {
    ruido(0, 0.7, 2600, 0.6, { ate: 120, ataque: 0.1 });
    nota(0, 220, 48, 0.8, 0.4, 'sine', { ataque: 0.05 });
    nota(0.1, 1480, 1400, 0.7, 0.05, 'sine', { ataque: 0.2 });
  },
};

export const som = {
  /** Dente de ouro no placar: brilha se for seu, e cai se for do rival. */
  dente(meu: boolean) {
    if (meu) [784, 1047, 1319, 1568].forEach((n, i) => nota(i * 0.06, n, n, 0.3, 0.2, 'triangle'));
    else [523, 392].forEach((n, i) => nota(i * 0.11, n, n * 0.96, 0.26, 0.22, 'triangle'));
  },
  /** O Croc acorda com um rugido. */
  acordou() {
    ruido(0.1, 0.7, 420, 1.2, { ate: 160, ataque: 0.12 });
    nota(0.1, 92, 58, 0.7, 0.5, 'sawtooth');
  },

  /** Boca fechando e duas mastigadas. */
  nhac() {
    nota(0, 420, 70, 0.14, 0.5, 'square');
    ruido(0.05, 0.13, 3200, 1.3);
    ruido(0.26, 0.1, 2200, 1);
    ruido(0.42, 0.1, 1900, 0.8);
  },
  skill(croc: CrocId) {
    SKILLS[croc]();
  },
  /** A barra encheu: a skill está pronta. */
  pronta() {
    [660, 880, 1320].forEach((n, i) => nota(i * 0.07, n, n, 0.22, 0.17, 'triangle'));
  },
  /** Carta caindo na arena. */
  carta() {
    ruido(0, 0.16, 500, 0.35, { ate: 2200, tipo: 'bandpass', ataque: 0.06 });
    nota(0.24, 170, 60, 0.12, 0.5, 'sine');
    ruido(0.24, 0.07, 1400, 0.4);
  },
  golpe(noCroc: boolean) {
    if (!podeTocar(noCroc ? 'croc' : 'golpe', 0.07)) return;
    if (noCroc) {
      nota(0, varia(170), 60, 0.15, 0.9, 'triangle');
      ruido(0, 0.08, varia(2200), 1);
    } else {
      nota(0, varia(300, 0.2), 130, 0.08, 0.4, 'triangle');
      ruido(0, 0.06, varia(2800), 0.55);
    }
  },
  /** Tiro da guarita. */
  tiro() {
    if (!podeTocar('tiro', 0.12)) return;
    nota(0, varia(210), 70, 0.09, 0.4, 'square');
    ruido(0, 0.09, 1500, 0.5, { ate: 400 });
  },
  /** Tábua quebrando e a torre no chão. */
  desabou() {
    for (const t of [0, 0.09, 0.2]) ruido(t, 0.1, varia(1700), 1, { ate: 500 });
    nota(0.1, 150, 36, 0.5, 0.9, 'sine');
    ruido(0.3, 0.6, 1200, 0.6, { ate: 120 });
  },
  desviou() {
    if (podeTocar('desviou', 0.1)) ruido(0, 0.14, 900, 0.9, { ate: 3000, tipo: 'bandpass', ataque: 0.03 });
  },
  /** O Tatu chegando com tudo. */
  trombada() {
    nota(0, 190, 32, 0.35, 0.95, 'sine');
    ruido(0, 0.22, 4200, 0.9, { ate: 500 });
    for (const [t, n] of [[0.02, 1250], [0.09, 1720], [0.17, 1430]]) nota(t, n, n * 0.97, 0.18, 0.11, 'square');
  },
  /** Dente da Nina. */
  mordida() {
    ruido(0, 0.1, 5200, 0.5, { ate: 1200, tipo: 'bandpass' });
    nota(0.02, 380, 60, 0.12, 0.5, 'square');
  },
  caiu(croc: boolean) {
    if (croc) {
      nota(0, 240, 28, 0.9, 0.9, 'sawtooth');
      ruido(0, 0.8, 2400, 0.9, { ate: 90 });
    } else if (podeTocar('caiu', 0.08)) {
      nota(0, varia(520), 140, 0.2, 0.42, 'triangle');
      ruido(0.03, 0.14, 1400, 0.55);
    }
  },
  curou() {
    if (podeTocar('curou', 0.25)) [784, 1047].forEach((n, i) => nota(i * 0.06, n, n, 0.2, 0.17, 'sine'));
  },
  /** Crocma a mais. */
  moeda() {
    if (podeTocar('moeda', 0.1)) [1180, 1570].forEach((n, i) => nota(i * 0.06, n, n, 0.16, 0.14, 'square'));
  },
  gancho() {
    if (podeTocar('gancho', 0.1)) {
      nota(0, 1900, 1800, 0.12, 0.13, 'square');
      ruido(0.04, 0.28, 2600, 1, { ate: 700, tipo: 'bandpass', q: 3 });
    }
  },
  recusou() {
    for (const t of [0, 0.1]) nota(t, 180, 165, 0.08, 0.16, 'square');
  },
  /** Sirene curta: a maré vai subir. */
  alerta() {
    for (const t of [0, 0.3]) nota(t, 520, 780, 0.22, 0.22, 'triangle');
  },
  mare() {
    ruido(0, 1.3, 400, 0.8, { ate: 1500, ataque: 0.5 });
  },
  furia() {
    for (const t of [0, 0.14, 0.28, 0.42]) nota(t, 120, 44, 0.16, 0.8, 'sine');
    nota(0.5, 220, 440, 0.6, 0.22, 'sawtooth', { ataque: 0.1 });
    nota(0.5, 330, 660, 0.6, 0.16, 'sawtooth', { ataque: 0.1 });
  },
  vitoria() {
    [392, 523, 659, 784].forEach((n, i) => nota(i * 0.13, n, n * 1.01, i === 3 ? 0.5 : 0.16, 0.28, 'triangle'));
    nota(0.39, 196, 196, 0.6, 0.25, 'triangle');
  },
  derrota() {
    [330, 262, 196].forEach((n, i) => nota(i * 0.2, n, n * 0.94, i === 2 ? 0.6 : 0.2, 0.28, 'triangle'));
  },
  splash() {
    if (podeTocar('splash', 0.08)) ruido(0, 0.4, 2600, 1.2, { ate: 500 });
  },
};

// A música: um baixo e uma marimba em cima de quatro compassos, cada letra um tempo curto.
const LA = 55;
const tom = (semitons: number) => LA * 2 ** (semitons / 12);
const BAIXO = [0, 0, 5, 3];
const DESENHO_DO_BAIXO = [0, null, null, 0, null, null, 7, null, 0, null, 10, null, 7, null, null, null];
const MARIMBA = [
  [24, null, 27, null, null, 31, null, 27, null, null, 34, null, 31, null, 27, null],
  [24, null, 27, null, null, 31, null, 36, null, 34, null, null, 31, null, null, null],
  [29, null, 32, null, null, 36, null, 32, null, null, 39, null, 36, null, 32, null],
  [27, null, 31, null, null, 34, null, 31, null, 29, null, 27, null, null, 22, null],
];
let proximo = 0;
let passo = 0;

/** Chamar a cada quadro enquanto a partida corre. Na Fúria a música acelera e ganha bumbo em todo tempo. */
export function tocarMusica(nivelDaFuria: number) {
  if (!audio || modo !== 'tudo' || audio.state !== 'running') return;
  const agora = audio.currentTime;
  // Começo, ou volta de outro aplicativo.
  if (proximo < agora - 0.2) proximo = agora + 0.05;
  while (proximo < agora + 0.14) {
    const falta = proximo - agora;
    const n = passo % 16;
    const compasso = Math.floor(passo / 16) % 4;
    const saida = { saida: musica };
    const b = DESENHO_DO_BAIXO[n];
    if (b !== null) nota(falta, tom(BAIXO[compasso] + b), tom(BAIXO[compasso] + b), 0.24, 0.6, 'triangle', saida);
    const m = MARIMBA[compasso][n];
    if (m !== null) {
      nota(falta, tom(m), tom(m), 0.28, 0.24, 'sine', saida);
      nota(falta, tom(m) * 4, tom(m) * 4, 0.05, 0.07, 'sine', saida);
    }
    if (nivelDaFuria ? n % 4 === 0 : n === 0 || n === 8 || n === 11) nota(falta, 130, 42, 0.13, 0.7, 'sine', saida);
    if (n % 2 === 0) ruido(falta, 0.04, 7000, n % 4 === 2 ? 0.2 : 0.09, { tipo: 'highpass', ...saida });
    if (n === 4 || n === 12) ruido(falta, 0.1, 1900, 0.3, { tipo: 'bandpass', ...saida });
    passo++;
    proximo += 60 / (nivelDaFuria ? Math.min(150, 124 + nivelDaFuria * 4) : 100) / 4;
  }
}

export function recomecarMusica() {
  passo = 0;
  proximo = 0;
}
