import * as THREE from 'three';
import { CONFIG } from '../config';

const LARGURA = 80;
/** Região em volta da arena em que a água sabe a que distância está a terra. */
const REGIAO = { x: 20, z: 28 };
const PONTOS = 7;
const MAXIMO = 2.2;

/** Guarda em uma imagem a distância até a terra: vermelho para as ilhotas, verde para os bancos de areia. */
function mapaDeDistancia() {
  const l = REGIAO.x * PONTOS;
  const a = REGIAO.z * PONTOS;
  const dados = new Uint8Array(l * a * 4);
  const areia = CONFIG.arena.caminhos.filter((c) => c.lateral);
  for (let j = 0; j < a; j++) {
    for (let i = 0; i < l; i++) {
      const x = ((i + 0.5) / l - 0.5) * REGIAO.x;
      const z = ((j + 0.5) / a - 0.5) * REGIAO.z;
      let ilha = MAXIMO;
      for (const e of CONFIG.arena.ilhotas) {
        const [dx, dz] = [x - e.x, z - e.z];
        const k0 = Math.hypot(dx / e.raioX, dz / e.raioZ);
        const k1 = Math.hypot(dx / e.raioX ** 2, dz / e.raioZ ** 2);
        ilha = Math.min(ilha, k1 ? (k0 * (k0 - 1)) / k1 : 0);
      }
      let banco = MAXIMO;
      for (const c of areia) {
        for (let n = 1; n < c.pontos.length; n++) {
          const [ax, az] = c.pontos[n - 1];
          const [bx, bz] = [c.pontos[n][0] - ax, c.pontos[n][1] - az];
          const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
          banco = Math.min(banco, Math.hypot(x - ax - bx * t, z - az - bz * t) - c.largura / 2);
        }
      }
      const byte = (d: number) => Math.round((Math.max(0, Math.min(MAXIMO, d)) / MAXIMO) * 255);
      dados.set([byte(ilha), byte(banco), 0, 255], (j * l + i) * 4);
    }
  }
  const textura = new THREE.DataTexture(dados, l, a);
  textura.magFilter = textura.minFilter = THREE.LinearFilter;
  textura.needsUpdate = true;
  return textura;
}

/** Desenho de luz na água, que se repete sem emenda. */
function reflexos(sorte: () => number) {
  const n = 128;
  const sementes = Array.from({ length: 22 }, () => [sorte() * n, sorte() * n]);
  const dados = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let [um, dois] = [Infinity, Infinity];
      for (const [sx, sy] of sementes) {
        const dx = Math.min(Math.abs(x - sx), n - Math.abs(x - sx));
        const dy = Math.min(Math.abs(y - sy), n - Math.abs(y - sy));
        const d = Math.hypot(dx, dy);
        if (d < um) [um, dois] = [d, um];
        else if (d < dois) dois = d;
      }
      const brilho = Math.max(0, 1 - (dois - um) / 5) * 255;
      dados.set([brilho, brilho, brilho, 255], (y * n + x) * 4);
    }
  }
  const textura = new THREE.DataTexture(dados, n, n);
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.magFilter = THREE.LinearFilter;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.needsUpdate = true;
  return textura;
}

/** Água de desenho animado: rasa e clara perto da terra, funda e escura longe, com espuma na beira. */
export function criarAgua(sorte: () => number) {
  const uniforms = {
    uTempo: { value: 0 },
    uCheia: { value: 0 },
    uDistancia: { value: mapaDeDistancia() },
    uReflexos: { value: reflexos(sorte) },
  };
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vChao;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvChao = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vChao;
        uniform float uTempo;
        uniform float uCheia;
        uniform sampler2D uDistancia;
        uniform sampler2D uReflexos;`,
      )
      .replace(
        '#include <color_fragment>',
        `vec2 lugar = vChao / vec2(${REGIAO.x.toFixed(1)}, ${REGIAO.z.toFixed(1)}) + 0.5;
        vec2 dist = texture2D(uDistancia, lugar).rg * ${MAXIMO.toFixed(1)};
        // Com a maré alta, o banco de areia fica no fundo: a água clareia, mas sem espuma.
        float beira = min(dist.r, dist.g + uCheia * 0.55);
        float treme = sin(vChao.x * 3.1 + uTempo * 1.3) * sin(vChao.y * 2.7 - uTempo) * 0.05;
        float raso = smoothstep(1.7, 0.0, beira);
        vec3 agua = mix(vec3(0.022, 0.155, 0.17), vec3(0.075, 0.44, 0.38), raso);
        float luz = min(
          texture2D(uReflexos, vChao * 0.17 + vec2(uTempo * 0.012, uTempo * 0.008)).r,
          texture2D(uReflexos, vChao * 0.14 - vec2(uTempo * 0.01, -uTempo * 0.011)).r
        );
        agua += vec3(0.16, 0.34, 0.28) * luz * (0.35 + raso * 0.65);
        float onda = fract(beira * 1.7 - uTempo * 0.16);
        float espuma = smoothstep(0.17, 0.12, beira + treme);
        espuma = max(espuma, smoothstep(0.1, 0.04, abs(onda - 0.5)) * smoothstep(0.75, 0.15, beira) * 0.55);
        diffuseColor.rgb = mix(agua, vec3(0.72, 0.93, 0.84), espuma);
        diffuseColor.a = mix(0.93, 0.8, raso);`,
      );
  };
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, LARGURA).rotateX(-Math.PI / 2), material);
  malha.receiveShadow = true;
  return {
    malha,
    animar(tempo: number, cheia: number) {
      uniforms.uTempo.value = tempo;
      uniforms.uCheia.value = cheia;
    },
  };
}
