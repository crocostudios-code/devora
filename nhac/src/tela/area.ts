import * as THREE from 'three';
import { CONFIG, type CartaId } from '../config';
import { podeEntrar } from '../logica/briga';
import type { Mare } from '../logica/mare';

/** Pedaço da arena que a máscara cobre, em unidades, e quantos pontos por unidade. */
const [ESQUERDA, TOPO, LADO] = [-5.5, -1, 11];
const PONTOS = 12;
const N = LADO * PONTOS;
/** O escuro passa das bordas da arena, para cobrir a tela toda. */
const [LARGURA, COMPRIMENTO] = [26, 40];

/** Média com os vizinhos: a borda da máscara vira uma rampa, e o desenho tira dela uma linha lisa. */
function amaciar(m: Float32Array): Float32Array {
  const [r, meio] = [2, new Float32Array(m.length)];
  const passar = (de: Float32Array, ate: Float32Array, pulo: number, outro: number) => {
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      let soma = 0;
      for (let k = -r; k <= r; k++) soma += de[a * outro + Math.max(0, Math.min(N - 1, b + k)) * pulo];
      ate[a * outro + b * pulo] = soma / (2 * r + 1);
    }
  };
  passar(m, meio, 1, N);
  const fim = new Float32Array(m.length);
  passar(meio, fim, N, 1);
  return fim;
}

/** Onde a carta escolhida pode entrar: ali fica claro e contornado, e o resto da arena escurece. */
export function criarArea() {
  const mascaras = new Map<string, THREE.DataTexture>();
  const mascaraDe = (tipo: CartaId, mare: Mare) => {
    const { nada, voa } = CONFIG.cartas[tipo];
    const chave = voa ? 'ar' : `${nada ? 'mar' : 'terra'} ${mare}`;
    let t = mascaras.get(chave);
    if (!t) {
      const pontos = new Float32Array(N * N);
      for (let l = 0; l < N; l++) for (let c = 0; c < N; c++) {
        const p = { x: ESQUERDA + (c + 0.5) / PONTOS, z: TOPO + (l + 0.5) / PONTOS };
        pontos[l * N + c] = podeEntrar('jogador', p, tipo, mare) ? 1 : 0;
      }
      t = new THREE.DataTexture(Uint8Array.from(amaciar(pontos), (v) => v * 255), N, N, THREE.RedFormat);
      t.minFilter = t.magFilter = THREE.LinearFilter;
      t.unpackAlignment = 1;
      t.needsUpdate = true;
      mascaras.set(chave, t);
    }
    return t;
  };

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { mascara: { value: null }, tempo: { value: 0 }, forca: { value: 0 }, negado: { value: 0 } },
    vertexShader: `
      varying vec2 onde;
      void main() {
        onde = position.xz;
        vec4 daqui = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * daqui;
        // Finge estar um pouco mais perto: assim o mato e as pedras da beira não cortam a linha.
        daqui.z += 0.45;
        vec4 perto = projectionMatrix * daqui;
        gl_Position.z = perto.z / perto.w * gl_Position.w;
      }`,
    fragmentShader: `
      uniform sampler2D mascara;
      uniform float tempo, forca, negado;
      varying vec2 onde;
      void main() {
        vec2 uv = (onde - vec2(${ESQUERDA.toFixed(1)}, ${TOPO.toFixed(1)})) / ${LADO.toFixed(1)};
        float cabe = step(0.0, min(uv.x, uv.y)) * step(max(uv.x, uv.y), 1.0);
        float m = texture2D(mascara, uv).r * cabe;
        float dentro = smoothstep(0.46, 0.54, m);
        float linha = smoothstep(0.12, 0.3, m) * (1.0 - smoothstep(0.7, 0.88, m));
        float faixa = smoothstep(0.42, 0.5, abs(fract((onde.x + onde.y) * 0.9 - tempo * 0.35) - 0.5));
        float doRival = 1.0 - smoothstep(-0.05, 0.05, onde.y);
        vec4 fora = mix(vec4(0.02, 0.08, 0.13, 0.5), vec4(0.36, 0.04, 0.05, 0.46), doRival);
        fora = mix(fora, vec4(0.95, 0.16, 0.08, 0.62), negado);
        vec4 claro = vec4(0.55, 0.95, 1.0, 0.13 + faixa * 0.16);
        vec4 cor = mix(fora, claro, dentro);
        cor = mix(cor, vec4(1.0, 1.0, 1.0, 0.86 + 0.14 * sin(tempo * 5.0)), linha);
        gl_FragColor = vec4(cor.rgb, cor.a * forca);
      }`,
  });
  const folha = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, COMPRIMENTO).rotateX(-Math.PI / 2), material);
  folha.position.y = 0.035;
  folha.renderOrder = 1;
  folha.visible = false;
  const u = material.uniforms;
  return {
    folha,
    /** tipo null apaga. Depois de um toque onde não pode, o resto pisca em vermelho. */
    mostrar(tipo: CartaId | null, mare: Mare, tempo: number, dt: number, negado: number) {
      if (tipo) u.mascara.value = mascaraDe(tipo, mare);
      u.forca.value = Math.max(0, Math.min(1, u.forca.value + (tipo || negado > 0 ? dt : -dt) * 8));
      u.tempo.value = tempo;
      u.negado.value = negado;
      folha.visible = u.forca.value > 0 && !!u.mascara.value;
    },
  };
}
