/** A música, feita na hora, sem arquivo nenhum. Os efeitos sonoros ficaram para depois. */
let audio: AudioContext | null = null;
let musica: GainNode;
let chiado: AudioBuffer;

let ligada = true;

export function mudarSom(ligar: boolean) {
  ligada = ligar;
  if (!audio) return;
  musica.gain.setTargetAtTime(ligar ? 0.34 : 0, audio.currentTime, 0.05);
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
      musica = audio.createGain();
      musica.connect(teto);
      chiado = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
      const dados = chiado.getChannelData(0);
      for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
      mudarSom(ligada);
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

/** Chiado filtrado, de uma frequência a outra: os chocalhos. */
function ruido(quando: number, duracao: number, de: number, volume: number, { ate = de, tipo = 'lowpass' as BiquadFilterType, q = 0.7, ataque = 0.004, saida = musica } = {}) {
  if (!audio || !ligada) return;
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

function nota(quando: number, de: number, ate: number, duracao: number, volume: number, tipo: OscillatorType, { ataque = 0.004, saida = musica } = {}) {
  if (!audio || !ligada) return;
  const t = audio.currentTime + quando;
  const oscilador = audio.createOscillator();
  oscilador.type = tipo;
  oscilador.frequency.setValueAtTime(de, t);
  oscilador.frequency.exponentialRampToValueAtTime(ate, t + duracao);
  oscilador.connect(envelope(t, duracao, volume, saida, ataque));
  oscilador.start(t);
  oscilador.stop(t + duracao);
}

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
  if (!audio || !ligada || audio.state !== 'running') return;
  const agora = audio.currentTime;
  // Começo, ou volta de outro aplicativo.
  if (proximo < agora - 0.2) proximo = agora + 0.05;
  while (proximo < agora + 0.14) {
    const falta = proximo - agora;
    const n = passo % 16;
    const compasso = Math.floor(passo / 16) % 4;
    const b = DESENHO_DO_BAIXO[n];
    if (b !== null) nota(falta, tom(BAIXO[compasso] + b), tom(BAIXO[compasso] + b), 0.24, 0.6, 'triangle');
    const m = MARIMBA[compasso][n];
    if (m !== null) {
      nota(falta, tom(m), tom(m), 0.28, 0.24, 'sine');
      nota(falta, tom(m) * 4, tom(m) * 4, 0.05, 0.07, 'sine');
    }
    if (nivelDaFuria ? n % 4 === 0 : n === 0 || n === 8 || n === 11) nota(falta, 130, 42, 0.13, 0.7, 'sine');
    if (n % 2 === 0) ruido(falta, 0.04, 7000, n % 4 === 2 ? 0.2 : 0.09, { tipo: 'highpass' });
    if (n === 4 || n === 12) ruido(falta, 0.1, 1900, 0.3, { tipo: 'bandpass' });
    passo++;
    proximo += 60 / (nivelDaFuria ? Math.min(150, 124 + nivelDaFuria * 4) : 100) / 4;
  }
}

export function recomecarMusica() {
  passo = 0;
  proximo = 0;
}
