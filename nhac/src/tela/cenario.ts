import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Encaixe } from './camera';
import enderecoDoMapa from './mapa.webp';

const { mapa } = CONFIG.tela;

/** A imagem do mapa, atrás de tudo. Onde ela acaba, ela continua espelhada. */
export function criarCenario() {
  const textura = new THREE.TextureLoader().load(enderecoDoMapa);
  textura.colorSpace = THREE.SRGBColorSpace;
  const uniforms = {
    uMapa: { value: textura },
    uTela: { value: new THREE.Vector2(1, 1) },
    uCanto: { value: new THREE.Vector2() },
    uEscala: { value: 1 },
  };
  const fundo = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 vTela;
        void main() {
          vTela = vec2(uv.x, 1.0 - uv.y);
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D uMapa;
        uniform vec2 uTela;
        uniform vec2 uCanto;
        uniform float uEscala;
        varying vec2 vTela;
        const vec2 TAMANHO = vec2(${mapa.largura.toFixed(1)}, ${mapa.altura.toFixed(1)});
        const float SO_AGUA = ${mapa.soAgua.toFixed(1)};
        void main() {
          vec2 p = (vTela * uTela - uCanto) / uEscala;
          float fora = max(-p.x, p.x - TAMANHO.x);
          if (p.x < 0.0) p.x = -p.x;
          if (p.x > TAMANHO.x) p.x = 2.0 * TAMANHO.x - p.x;
          p.y = abs(p.y);
          if (p.y > TAMANHO.y) {
            float faixa = TAMANHO.y - SO_AGUA;
            p.y = SO_AGUA + abs(mod(p.y - TAMANHO.y, 2.0 * faixa) - faixa);
          }
          vec2 lugar = clamp(p / TAMANHO, 0.0, 1.0);
          gl_FragColor = vec4(texture2D(uMapa, vec2(lugar.x, 1.0 - lugar.y)).rgb, 1.0);
          // Em tela larga, o espelho escurece antes de repetir os caminhos.
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.006, 0.04, 0.04), smoothstep(10.0, 110.0, fora));
          #include <colorspace_fragment>
        }`,
    }),
  );
  fundo.frustumCulled = false;
  fundo.renderOrder = -100;
  return {
    objeto: fundo,
    encaixar(e: Encaixe, largura: number, altura: number) {
      uniforms.uTela.value.set(largura, altura);
      uniforms.uCanto.value.set(e.x, e.y);
      uniforms.uEscala.value = e.escala;
    },
  };
}
