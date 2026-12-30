import * as THREE from 'three';
import type { Turma } from '../config';

/** A placa da carta, de madeira pintada e gasta, com rebaixos de verdade para a janela, o nome e os números. */

/** x, y, largura, altura e quina, em pontos da carta, a partir do canto de cima. */
export type Area = [number, number, number, number, number];
export interface Planta {
  w: number;
  h: number;
  quina: number;
  janela: Area;
  /** Rebaixos: escuros, ou claros para texto comprido. */
  escuros: Area[];
  claros: Area[];
  /** Centro e raio da moeda do custo. */
  moeda: [number, number, number];
  dente?: [number, number, number];
  coracao?: [number, number, number];
}

export const TINTAS: Record<Turma, { placa: string; funda: string; filete: number }> = {
  Feira: { placa: '#e08a2c', funda: '#4a2412', filete: 0xf0cf8a },
  Baile: { placa: '#c23f80', funda: '#33132e', filete: 0xf0b9a0 },
  Oficina: { placa: '#5b8699', funda: '#1c2d37', filete: 0xe0b27a },
  'Fundo do Rio': { placa: '#26897a', funda: '#0c3336', filete: 0xe6d79a },
};

const U = 0.01;

function sorteio(semente: number) {
  let n = semente;
  return () => (n = (n * 16807) % 2147483647) / 2147483647;
}

/** Tinta de barco: veio da madeira aparecendo, desbotado e lascas perto das beiradas. */
function texturaGasta(planta: Pick<Planta, 'w' | 'h'>, cor: string, semente: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  const e = 2;
  c.width = planta.w * e;
  c.height = planta.h * e;
  const p = c.getContext('2d')!;
  p.scale(e, e);
  const { w, h } = planta;
  const s = sorteio(semente);
  p.fillStyle = cor;
  p.fillRect(0, 0, w, h);
  // Desbotados largos.
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [s() * w, s() * h, 30 + s() * 60];
    const g = p.createRadialGradient(x, y, 0, x, y, r);
    const tom = i % 2 ? '255 240 205' : '20 10 20';
    g.addColorStop(0, `rgb(${tom}/.12)`);
    g.addColorStop(1, `rgb(${tom}/0)`);
    p.fillStyle = g;
    p.fillRect(0, 0, w, h);
  }
  // Veio.
  for (let i = 0; i < w * 0.9; i++) {
    const x = s() * w;
    const y = s() * h;
    const longo = 20 + s() * 90;
    p.strokeStyle = s() < 0.6 ? `rgb(25 10 10/${0.05 + s() * 0.12})` : `rgb(255 238 205/${0.04 + s() * 0.1})`;
    p.lineWidth = 0.4 + s() * 0.8;
    p.beginPath();
    p.moveTo(x, y);
    p.bezierCurveTo(x + s() * 3, y + longo * 0.3, x - s() * 3, y + longo * 0.6, x + s() * 2, y + longo);
    p.stroke();
  }
  // Lascas: a madeira crua aparece onde a mão pega.
  const lasca = (x: number, y: number, r: number) => {
    const pontos = Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      const d = r * (0.45 + s() * 0.75);
      return [x + Math.cos(a) * d, y + Math.sin(a) * d * 1.7];
    });
    for (const [cor2, dx] of [['rgb(35 15 10/.55)', 0.7], ['#a67847', 0], ['rgb(222 184 128/.55)', -0.5]] as const) {
      p.fillStyle = cor2;
      p.beginPath();
      pontos.forEach(([a, b]) => p.lineTo(dx < 0 ? x + (a - x) * 0.55 : a + dx, dx < 0 ? y + (b - y) * 0.6 : b + dx));
      p.fill();
    }
  };
  for (let i = 0; i < 38; i++) {
    const r = 0.7 + s() ** 2 * 3.6;
    const lado = Math.floor(s() * 4);
    const fundo = s() ** 2 * 7;
    lasca(lado === 0 ? fundo : lado === 1 ? w - fundo : s() * w, lado === 2 ? fundo : lado === 3 ? h - fundo : s() * h, r);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  // As faixas da forma já vêm em pontos: só falta caber em 0 a 1.
  t.repeat.set(1 / (w * U), 1 / (h * U));
  t.offset.set(0.5, 0.5);
  return t;
}

function arredondado(alvo: THREE.Shape | THREE.Path, [x, y, w, h, r]: Area, planta: Pick<Planta, 'w' | 'h'>) {
  const [x0, y1] = [(x - planta.w / 2) * U, (planta.h / 2 - y) * U];
  const [x1, y0] = [x0 + w * U, y1 - h * U];
  const q = r * U;
  alvo.moveTo(x0 + q, y0);
  alvo.lineTo(x1 - q, y0);
  alvo.absarc(x1 - q, y0 + q, q, -Math.PI / 2, 0, false);
  alvo.lineTo(x1, y1 - q);
  alvo.absarc(x1 - q, y1 - q, q, 0, Math.PI / 2, false);
  alvo.lineTo(x0 + q, y1);
  alvo.absarc(x0 + q, y1 - q, q, Math.PI / 2, Math.PI, false);
  alvo.lineTo(x0, y0 + q);
  alvo.absarc(x0 + q, y0 + q, q, Math.PI, Math.PI * 1.5, false);
  return alvo;
}

const relevo = (forma: THREE.Shape, fundo: number, chanfro: number) => {
  const geo = new THREE.ExtrudeGeometry(forma, { depth: fundo, bevelEnabled: true, bevelSize: chanfro, bevelThickness: chanfro, bevelOffset: -chanfro, bevelSegments: 4, curveSegments: 14 });
  // A pintura desce reta também nas beiradas, sem repuxar.
  const { position, uv } = geo.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getY(i));
  return geo;
};

function malha(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Fio de latão em volta de uma área. */
function filete(area: Area, planta: Pick<Planta, 'w' | 'h'>, mat: THREE.Material, grossura: number, z: number) {
  const pontos = arredondado(new THREE.Path(), area, planta).getSpacedPoints(140).slice(0, -1).map((p) => new THREE.Vector3(p.x, p.y, z));
  return malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pontos, true), 220, grossura * U, 8, true), mat);
}

/** Uma crocma: moeda grossa, com três dentadas na beira. raio em pontos. */
function modeloDaMoeda(raio: number) {
  const g = new THREE.Group();
  const ouro = new THREE.MeshStandardMaterial({ color: 0xf3a21c, roughness: 0.38 });
  const r = raio * U;
  /** Contorno de um disco mordido. Quanto menor o disco, maior a dentada, para a beira ficar com a mesma largura. */
  const mordida = (alvo: number) => {
    const dentadas = [-0.3, -0.72, -1.14].map((a) => ({ x: Math.cos(a) * r * 1.02, y: Math.sin(a) * r * 1.02, t: r * 0.29 + (r - alvo) * 0.75 }));
    // Onde dois círculos se cruzam.
    const cruzar = (a: { x: number; y: number; t: number }, b: { x: number; y: number; t: number }) => {
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      const k = (a.t ** 2 - b.t ** 2 + d ** 2) / (2 * d);
      const h = Math.sqrt(Math.max(0, a.t ** 2 - k ** 2));
      const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
      return [1, -1].map((l) => ({ x: a.x + ux * k - uy * h * l, y: a.y + uy * k + ux * h * l }));
    };
    const disco = { x: 0, y: 0, t: alvo };
    const angulo = (c: { x: number; y: number }, p: { x: number; y: number }) => Math.atan2(p.y - c.y, p.x - c.x);
    const meio = (ps: { x: number; y: number }[]) => ps.reduce((a, b) => (Math.hypot(a.x, a.y) < Math.hypot(b.x, b.y) ? a : b));
    const entra = cruzar(disco, dentadas[2]).reduce((a, b) => (angulo(disco, a) < angulo(disco, b) ? a : b));
    const sai = cruzar(disco, dentadas[0]).reduce((a, b) => (angulo(disco, a) > angulo(disco, b) ? a : b));
    const quinas = [entra, meio(cruzar(dentadas[2], dentadas[1])), meio(cruzar(dentadas[1], dentadas[0])), sai];
    const forma = new THREE.Shape();
    forma.absarc(0, 0, alvo, angulo(disco, sai), angulo(disco, entra) + Math.PI * 2, false);
    [dentadas[2], dentadas[1], dentadas[0]].forEach((m, k) => forma.absarc(m.x, m.y, m.t, angulo(m, quinas[k]), angulo(m, quinas[k + 1]), true));
    return forma;
  };
  g.add(malha(relevo(mordida(r), r * 0.16, r * 0.07), ouro));
  // O miolo é rebaixado: um disco mais claro, com um aro alto em volta.
  g.add(malha(relevo(mordida(r * 0.8), r * 0.02, r * 0.03), new THREE.MeshStandardMaterial({ color: 0xffcb3d, roughness: 0.45 }), 0, 0, r * 0.22));
  return g;
}

function dente(): THREE.Shape {
  const f = new THREE.Shape();
  f.moveTo(-0.62, 0.8);
  f.quadraticCurveTo(0, 1.12, 0.62, 0.8);
  f.bezierCurveTo(1, 0.45, 0.62, -0.35, 0.12, -1.1);
  f.quadraticCurveTo(0, -1.24, -0.12, -1.1);
  f.bezierCurveTo(-0.62, -0.35, -1, 0.45, -0.62, 0.8);
  return f;
}
function coracao(): THREE.Shape {
  const f = new THREE.Shape();
  f.moveTo(0, -0.95);
  f.bezierCurveTo(-1.7, 0.2, -0.85, 1.35, 0, 0.55);
  f.bezierCurveTo(0.85, 1.35, 1.7, 0.2, 0, -0.95);
  return f;
}

function estudio(...objetos: THREE.Object3D[]) {
  const cena = new THREE.Scene();
  const luz = new THREE.DirectionalLight(0xfff2dc, 2.7);
  luz.position.set(-2.6, 4, 5);
  luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048);
  luz.shadow.radius = 3;
  luz.shadow.normalBias = 0.01;
  Object.assign(luz.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 14 });
  cena.add(new THREE.HemisphereLight(0xffffff, 0x9a8a92, 2.2), luz, ...objetos);
  return cena;
}

export interface Placa {
  /** A carta sem a janela, que fica transparente. */
  base: THREE.Scene;
  /** Só a moeda e o encaixe dela, que ficam na frente do personagem. */
  canto: THREE.Scene;
}

export function criarPlaca(planta: Planta, turma: Turma, semente: number): Placa {
  const cores = TINTAS[turma];
  const madeira = new THREE.MeshStandardMaterial({ map: texturaGasta(planta, cores.placa, semente), roughness: 0.78 });
  const latao = new THREE.MeshStandardMaterial({ color: cores.filete, roughness: 0.45 });
  const forma = arredondado(new THREE.Shape(), [0, 0, planta.w, planta.h, planta.quina], planta) as THREE.Shape;
  for (const a of [planta.janela, ...planta.escuros, ...planta.claros]) forma.holes.push(arredondado(new THREE.Path(), a, planta) as THREE.Path);
  const pecas: THREE.Object3D[] = [malha(relevo(forma, 0.13, 0.042), madeira)];
  // Fundo dos rebaixos.
  const rebaixo = (areas: Area[], cor: THREE.ColorRepresentation) => {
    const mat = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.95 });
    for (const [x, y, w, h, r] of areas) {
      pecas.push(malha(new THREE.ShapeGeometry(arredondado(new THREE.Shape(), [x - 3, y - 3, w + 6, h + 6, r], planta) as THREE.Shape), mat, 0, 0, 0.03));
    }
  };
  rebaixo(planta.escuros, cores.funda);
  rebaixo(planta.claros, '#e9d5ab');
  const [jx, jy, jw, jh, jr] = planta.janela;
  pecas.push(filete([jx - 1.5, jy - 1.5, jw + 3, jh + 3, jr + 1.5], planta, latao, planta.w * 0.0075, 0.17));
  const icone = (f: THREE.Shape, [x, y, r]: [number, number, number], cor: number) => {
    const m = malha(new THREE.ExtrudeGeometry(f, { depth: 0.25, bevelEnabled: true, bevelSize: 0.22, bevelThickness: 0.25, bevelOffset: -0.22, bevelSegments: 5, curveSegments: 12 }),
      new THREE.MeshStandardMaterial({ color: cor, roughness: 0.4 }), (x - planta.w / 2) * U, (planta.h / 2 - y) * U, 0.06);
    m.scale.setScalar(r * U);
    return m;
  };
  if (planta.dente) pecas.push(icone(dente(), planta.dente, 0xfff0d0));
  if (planta.coracao) pecas.push(icone(coracao(), planta.coracao, 0xd9372c));

  const [mx, my, mr] = planta.moeda;
  const canto = new THREE.Group();
  const prato = new THREE.Shape();
  prato.absarc(0, 0, (mr + planta.w * 0.022) * U, 0, Math.PI * 2, false);
  const encaixe = malha(relevo(prato, 0.05, 0.02), new THREE.MeshStandardMaterial({ color: cores.funda, roughness: 0.9 }), 0, 0, 0.12);
  const aro = malha(new THREE.TorusGeometry((mr + planta.w * 0.02) * U, planta.w * 0.0075 * U, 8, 60), latao, 0, 0, 0.19);
  const moeda = modeloDaMoeda(mr);
  moeda.position.z = 0.18;
  canto.add(encaixe, aro, moeda);
  canto.position.set((mx - planta.w / 2) * U, (planta.h / 2 - my) * U, 0);
  return { base: estudio(...pecas), canto: estudio(canto) };
}

/** Tábua dos botões: madeira pintada, fio de latão e um rebite em cada canto. A página estica o meio e guarda os cantos. */
export function criarTabua(w: number, h: number, cor: string, semente: number) {
  const medidas = { w, h };
  const madeira = new THREE.MeshStandardMaterial({ map: texturaGasta(medidas, cor, semente), roughness: 0.7 });
  const latao = new THREE.MeshStandardMaterial({ color: 0xe8bf7c, roughness: 0.4 });
  const pecas: THREE.Object3D[] = [malha(relevo(arredondado(new THREE.Shape(), [0, 0, w, h, 26], medidas) as THREE.Shape, 0.14, 0.06), madeira)];
  pecas.push(filete([9, 9, w - 18, h - 18, 18], medidas, latao, 1.7, 0.2));
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      const r = malha(new THREE.SphereGeometry(5.2 * U, 14, 10), latao, x * (w / 2 - 22) * U, y * (h / 2 - 22) * U, 0.2);
      r.scale.z = 0.6;
      pecas.push(r);
    }
  }
  return estudio(...pecas);
}

/** Onde fica cada encaixe da calha de crocmas, em pontos. A página põe as moedas nos mesmos lugares. */
export const CALHA = { w: 640, h: 88, primeiro: 100, passo: 55.5, raio: 23 };

/** Calha de crocmas: uma tábua com um buraco de aro de latão para cada moeda. */
export function criarCalha(quantas: number, semente: number) {
  const { w, h, primeiro, passo, raio } = CALHA;
  const madeira = new THREE.MeshStandardMaterial({ map: texturaGasta(CALHA, '#7a4526', semente), roughness: 0.75 });
  const latao = new THREE.MeshStandardMaterial({ color: 0xe8bf7c, roughness: 0.4 });
  const escuro = new THREE.MeshStandardMaterial({ color: 0x2c1710, roughness: 1 });
  const forma = arredondado(new THREE.Shape(), [0, 0, w, h, 34], CALHA) as THREE.Shape;
  const pecas: THREE.Object3D[] = [];
  for (let i = 0; i < quantas; i++) {
    const x = (primeiro + i * passo - w / 2) * U;
    pecas.push(malha(new THREE.CircleGeometry((raio + 1) * U, 40), escuro, x, 0, 0.172));
    pecas.push(malha(new THREE.TorusGeometry((raio + 1.5) * U, 2.2 * U, 8, 40), latao, x, 0, 0.17));
  }
  pecas.push(malha(relevo(forma, 0.13, 0.04), madeira), filete([6, 6, w - 12, h - 12, 29], CALHA, latao, 2, 0.18));
  return estudio(...pecas);
}

/** Câmera reta, que enquadra a carta inteira. */
export function cameraDaPlaca(w: number, h: number) {
  const c = new THREE.OrthographicCamera((-w / 2) * U, (w / 2) * U, (h / 2) * U, (-h / 2) * U, 0.1, 20);
  c.position.z = 8;
  return c;
}

/** Só a moeda, para a barra de crocmas. */
export const cenaDaMoeda = () => estudio(modeloDaMoeda(50));
