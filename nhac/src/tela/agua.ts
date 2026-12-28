import * as THREE from 'three';
import { CONFIG } from '../config';
import { CANOS, CONTORNOS, JUNCOS, margemEm, perfilDaAreia, POSTES, TABOAS } from './contorno';
import { ruido } from './ruido';

const LARGURA = 80;
/** Região em que a água sabe a que distância está a terra e a que altura está a areia. */
const REGIAO = { x: 14, z: 32 };
const PONTOS = 11;
const MAXIMO = 2;
/** A areia vai desta altura até 0 no mapa. */
const FUNDO = 1.2;

/** Vermelho: distância até as paredes das ilhas. Verde: altura da areia. */
function mapaDoFundo() {
  const l = REGIAO.x * PONTOS;
  const a = REGIAO.z * PONTOS;
  const dados = new Uint8Array(l * a * 4);
  const areia = CONFIG.arena.caminhos.filter((c) => c.lateral);
  const ilhas = Object.values(CONTORNOS);
  const furos = [...JUNCOS, ...TABOAS, ...POSTES, ...CANOS];
  for (let j = 0; j < a; j++) {
    for (let i = 0; i < l; i++) {
      const x = ((i + 0.5) / l - 0.5) * REGIAO.x;
      const z = ((j + 0.5) / a - 0.5) * REGIAO.z;
      let ilha = margemEm(z, Math.sign(x)) - Math.abs(x);
      for (const k of ilhas) {
        const { forma } = k;
        // Longe da ilha não adianta medir: passa do máximo guardado.
        if (Math.abs(x - forma.x) > forma.raioX + MAXIMO || Math.abs(z - forma.z) > forma.raioZ + MAXIMO) continue;
        ilha = Math.min(ilha, k.distancia(x, z));
      }
      for (const [jx, jz] of furos) ilha = Math.min(ilha, Math.hypot(x - jx, (z - jz) * 1.3) - 0.13);
      let banco = 9;
      for (const c of areia) {
        for (let n = 1; n < c.pontos.length; n++) {
          const [ax, az] = c.pontos[n - 1];
          const [bx, bz] = [c.pontos[n][0] - ax, c.pontos[n][1] - az];
          const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)));
          banco = Math.min(banco, Math.hypot(x - ax - bx * t, z - az - bz * t));
        }
      }
      const byte = (v: number) => Math.round(Math.max(0, Math.min(1, v)) * 255);
      dados.set([byte(ilha / MAXIMO), byte(1 + perfilDaAreia(banco) / FUNDO), 0, 255], (j * l + i) * 4);
    }
  }
  const textura = new THREE.DataTexture(dados, l, a);
  textura.magFilter = textura.minFilter = THREE.LinearFilter;
  textura.needsUpdate = true;
  return textura;
}

/** Vermelho: riscos de luz na água. Verde: manchas suaves. Os dois se repetem sem emenda. */
function reflexos(sorte: () => number) {
  const n = 256;
  const sementes = Array.from({ length: 26 }, () => [sorte() * n, sorte() * n]);
  const dados = new Uint8Array(n * n * 4);
  const mancha = (x: number, y: number) => {
    const [fx, fy] = [x / n, y / n];
    const r = (i: number, j: number) => ruido((fx + i) * 8, (fy + j) * 8, 3);
    return r(0, 0) * (1 - fx) * (1 - fy) + r(-1, 0) * fx * (1 - fy) + r(0, -1) * (1 - fx) * fy + r(-1, -1) * fx * fy;
  };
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
      dados.set([Math.max(0, 1 - (dois - um) / 7) * 255, mancha(x, y) * 255, 0, 255], (y * n + x) * 4);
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

/** Um plano de água que sobe e desce. Espuma onde toca as ilhas e a areia; rasa, deixa ver a areia por baixo. */
export function criarAgua(sorte: () => number) {
  const uniforms = {
    uTempo: { value: 0 },
    uAltura: { value: 0 },
    uFundo: { value: mapaDoFundo() },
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
        uniform float uAltura;
        uniform sampler2D uFundo;
        uniform sampler2D uReflexos;`,
      )
      .replace(
        '#include <color_fragment>',
        `vec2 mapa = texture2D(uFundo, vChao / vec2(${REGIAO.x.toFixed(1)}, ${REGIAO.z.toFixed(1)}) + 0.5).rg;
        float parede = mapa.r * ${MAXIMO.toFixed(1)};
        // Quanto de água há por cima da areia, da mesma altura que decide a passagem.
        float funda = uAltura - (mapa.g - 1.0) * ${FUNDO.toFixed(1)};
        float m1 = texture2D(uReflexos, vChao * 0.13 + vec2(uTempo * 0.05, -uTempo * 0.03)).g;
        float m2 = texture2D(uReflexos, vChao * 0.31 - vec2(uTempo * 0.075, uTempo * 0.05)).g;
        vec2 torce = vec2(m1, m2) * 0.35;
        float risco = min(
          texture2D(uReflexos, vChao * vec2(0.1, 0.15) + torce + vec2(uTempo * 0.045, uTempo * 0.03)).r,
          0.35 + texture2D(uReflexos, vChao * vec2(0.13, 0.19) - torce).g
        );
        float raso = smoothstep(0.6, 0.0, min(parede * 0.8, funda * 1.1));
        vec3 agua = mix(vec3(0.004, 0.16, 0.18), vec3(0.01, 0.265, 0.275), m1 * 0.75 + m2 * 0.25);
        agua = mix(agua, vec3(0.035, 0.38, 0.36), raso * 0.6);
        // Sombra da parede na água, colada na ilha.
        agua *= 1.0 - smoothstep(0.28, 0.0, parede) * 0.35;
        agua += vec3(0.08, 0.24, 0.24) * smoothstep(0.5, 1.0, risco) * smoothstep(0.3, 0.55, m1);
        // Ondas largas que atravessam a água, tortas pelas manchas.
        float onda = sin(vChao.y * 3.1 + vChao.x * 1.1 + m1 * 7.0 - uTempo * 1.9);
        float crista = smoothstep(0.55, 1.0, onda) * smoothstep(0.35, 0.6, m2);
        agua = agua * (1.0 + onda * 0.13) + vec3(0.03, 0.12, 0.12) * crista;

        // Espuma: um fio grosso colado na beira e outro solto, mais fora, que vai e vem.
        float m3 = texture2D(uReflexos, vChao * 0.62 + vec2(uTempo * 0.045, -uTempo * 0.035)).g;
        float quebra = m2 * 0.55 + m3 * 0.45;
        float vai = sin(uTempo * 1.7 + m1 * 9.0) * 0.05;
        float d1 = parede - 0.03 - quebra * 0.07;
        float fio = smoothstep(0.015 + 0.13 * m3 * m3, 0.01, abs(d1 + vai)) * smoothstep(0.4, 0.5, quebra + 0.03);
        float d2 = parede - 0.02 - quebra * 0.46 + vai * 2.0;
        float solto = smoothstep(0.012 + 0.09 * m1 * m3, 0.006, abs(d2)) * smoothstep(0.46, 0.56, texture2D(uReflexos, vChao * 0.21 + 0.4 - uTempo * 0.02).g);
        float coberta = max(0.0, uAltura - (${CONFIG.mare.altura.areia.toFixed(3)}));
        float cheia = smoothstep(0.0, 0.05, coberta);
        float a1 = funda - coberta - mix(0.02, 0.1, cheia) - quebra * 0.05;
        float naAreia = smoothstep(0.045, 0.01, abs(a1 + vai)) * smoothstep(0.34, 0.52, quebra + 0.08);
        float a2 = funda - coberta - 0.13 - quebra * 0.12 + vai * 2.0;
        naAreia = max(naAreia, smoothstep(0.03, 0.01, abs(a2)) * smoothstep(0.46, 0.56, m1) * 0.8);
        // Com a areia já coberta, a espuma fica só nas beiradas do banco.
        float espuma = clamp(max(max(fio, solto * 0.85), naAreia * smoothstep(0.0, 0.3, parede)), 0.0, 1.0);
        diffuseColor.rgb = mix(agua, vec3(0.62, 0.86, 0.86), espuma);
        diffuseColor.a = max(espuma * 0.95, mix(0.5, 0.96, smoothstep(0.02, 0.5, funda)));`,
      );
  };
  const malha = new THREE.Mesh(new THREE.PlaneGeometry(LARGURA, LARGURA).rotateX(-Math.PI / 2), material);
  malha.receiveShadow = true;
  malha.renderOrder = 1;
  return {
    malha,
    animar(tempo: number, altura: number) {
      uniforms.uTempo.value = tempo;
      uniforms.uAltura.value = altura;
      malha.position.y = altura;
    },
  };
}
