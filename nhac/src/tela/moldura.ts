import * as THREE from 'three';
import type { CrocId, Tipo } from '../config';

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

export const TINTAS: Record<Tipo, { placa: string; funda: string; filete: number }> = {
  Terra: { placa: '#c9772e', funda: '#42230f', filete: 0xf0cf8a },
  Ar: { placa: '#4b9fdc', funda: '#173a5c', filete: 0xffe9b0 },
  Mar: { placa: '#1f8577', funda: '#0c3336', filete: 0xe6d79a },
  Magia: { placa: '#8a45c4', funda: '#2a1346', filete: 0xf3b7f0 },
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

const circulo = (raio: number, x = 0, y = 0) => {
  const f = new THREE.Shape();
  f.absarc(x, y, raio, 0, Math.PI * 2, false);
  return f;
};
const fosco = (cor: THREE.ColorRepresentation, roughness = 0.45) => new THREE.MeshStandardMaterial({ color: cor, roughness });

/** Cara de croc vista de frente, em relevo: dois olhos em cima e o focinho com dentes. Cabe em um raio 1. */
function caraDeCroc(cor: number, escura: number) {
  const g = new THREE.Group();
  const claro = fosco(cor, 0.35);
  const fundo = fosco(escura, 0.6);
  const cabeca = new THREE.Shape();
  cabeca.moveTo(-0.66, 0.3);
  cabeca.absarc(-0.38, 0.42, 0.29, Math.PI * 0.95, Math.PI * 0.12, true);
  cabeca.absarc(0.38, 0.42, 0.29, Math.PI * 0.88, Math.PI * 0.05, true);
  cabeca.bezierCurveTo(0.72, 0.05, 0.62, -0.1, 0.66, -0.3);
  cabeca.absarc(0.38, -0.42, 0.29, 0.3, -Math.PI / 2, true);
  cabeca.lineTo(-0.38, -0.71);
  cabeca.absarc(-0.38, -0.42, 0.29, -Math.PI / 2, Math.PI - 0.3, true);
  cabeca.bezierCurveTo(-0.62, -0.1, -0.72, 0.05, -0.66, 0.3);
  g.add(malha(new THREE.ExtrudeGeometry(cabeca, { depth: 0.04, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelOffset: -0.07, bevelSegments: 3, curveSegments: 12 }), claro));
  for (const l of [-1, 1]) {
    g.add(malha(new THREE.CircleGeometry(0.125, 20), fundo, l * 0.38, 0.43, 0.116), malha(new THREE.CircleGeometry(0.055, 14), fundo, l * 0.17, -0.16, 0.116));
    for (const x of [0.16, 0.42]) {
      const d = malha(new THREE.ShapeGeometry(new THREE.Shape([[-0.1, 0], [0.1, 0], [0, -0.2]].map(([a, b]) => new THREE.Vector2(a, b)))), fundo, l * x, -0.4, 0.117);
      g.add(d);
    }
  }
  return g;
}

/**
 * Uma crocma: moeda grossa de beira serrilhada, aro alto e miolo fundo e claro.
 * Lisa, para levar um número em cima, ou com a cara do croc. raio em pontos.
 */
function modeloDaMoeda(raio: number, lisa = true) {
  const g = new THREE.Group();
  const r = raio * U;
  const serrilha = new THREE.Shape();
  const dentes = 22;
  for (let i = 0; i <= dentes * 8; i++) {
    const a = (i / (dentes * 8)) * Math.PI * 2;
    const d = r * (0.972 + Math.max(-0.6, Math.cos(a * dentes)) * 0.028);
    if (i) serrilha.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    else serrilha.moveTo(d, 0);
  }
  g.add(malha(relevo(serrilha, r * 0.14, r * 0.06), fosco(0xc9720f, 0.5)));
  const aro = circulo(r * 0.87);
  aro.holes.push(circulo(r * 0.7));
  g.add(malha(relevo(aro, r * 0.1, r * 0.05), fosco(0xffc02b, 0.3), 0, 0, r * 0.18));
  g.add(malha(new THREE.CircleGeometry(r * 0.73, 48), fosco(0xffd95a, 0.5), 0, 0, r * 0.245));
  // Risco de luz no aro, para parecer polida.
  const luz = new THREE.MeshBasicMaterial({ color: 0xfffbe0, transparent: true, opacity: 0.85 });
  for (const [de, quanto] of [[1.95, 0.75], [2.82, 0.16], [5.35, 0.35]]) g.add(new THREE.Mesh(new THREE.RingGeometry(r * 0.765, r * 0.815, 24, 1, de, quanto).translate(0, 0, r * 0.4), luz));
  if (!lisa) {
    const cara = caraDeCroc(0xf0a01e, 0x9a5208);
    cara.scale.setScalar(r * 0.68);
    cara.position.set(0, -r * 0.01, r * 0.25);
    g.add(cara);
  }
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
/** Dente de duas raízes, o do placar: esse todo mundo reconhece de longe. */
function molar(): THREE.Shape {
  const f = new THREE.Shape();
  f.moveTo(0, 0.78);
  f.bezierCurveTo(0.3, 1.08, 0.98, 1.02, 0.96, 0.4);
  f.bezierCurveTo(0.95, 0, 0.72, -0.2, 0.7, -0.6);
  f.bezierCurveTo(0.68, -1.12, 0.28, -1.2, 0.24, -0.72);
  f.bezierCurveTo(0.2, -0.32, -0.2, -0.32, -0.24, -0.72);
  f.bezierCurveTo(-0.28, -1.2, -0.68, -1.12, -0.7, -0.6);
  f.bezierCurveTo(-0.72, -0.2, -0.95, 0, -0.96, 0.4);
  f.bezierCurveTo(-0.98, 1.02, -0.3, 1.08, 0, 0.78);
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

export function criarPlaca(planta: Planta, tipo: Tipo, semente: number): Placa {
  const cores = TINTAS[tipo];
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
  // Magia não tem vida.
  if (planta.coracao && tipo !== 'Magia') pecas.push(icone(coracao(), planta.coracao, 0xd9372c));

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
export const cenaDaMoeda = (lisa: boolean) => estudio(modeloDaMoeda(50, lisa));

/** Dente de ouro: o que se ganha por derrubar uma guarita ou o Croc. Vale o que vale a coroa em outros jogos. */
export function cenaDoDente(apagado = false) {
  const g = new THREE.Group();
  const forma = (tamanho: number, fundo: number, mat: THREE.Material, z: number) => {
    const m = malha(new THREE.ExtrudeGeometry(molar(), { depth: fundo, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.24, bevelOffset: -0.16, bevelSegments: 6, curveSegments: 14 }), mat, 0, 0.04 * tamanho, z);
    m.scale.setScalar(tamanho);
    g.add(m);
  };
  if (apagado) {
    forma(0.43, 0.05, fosco(0x9fb3b4, 1), 0);
    forma(0.345, 0.05, fosco(0x24474b, 1), 0.12);
    return estudio(g);
  }
  forma(0.43, 0.1, fosco(0x8a4a08, 0.7), -0.1);
  forma(0.385, 0.2, fosco(0xffc02b, 0.28), 0.04);
  const luz = new THREE.MeshBasicMaterial({ color: 0xfffce8, transparent: true, opacity: 0.9 });
  const brilho = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.16, 4, 10), luz);
  brilho.position.set(-0.2, 0.17, 0.5);
  brilho.rotation.z = -0.12;
  const pingo = new THREE.Mesh(new THREE.CircleGeometry(0.03, 14), luz);
  pingo.position.set(-0.21, -0.01, 0.5);
  g.add(brilho, pingo);
  return estudio(g);
}

/** Símbolo de cada skill, em relevo, desenhado em um raio 1. */
const SIMBOLOS: Record<CrocId, { fundo: number; desenhar(g: THREE.Group): void }> = {
  /** Repeteco: duas setas que correm em roda, com um dente no meio. */
  croc: {
    fundo: 0x2f8a34,
    desenhar(g) {
      const creme = fosco(0xfff1cf);
      for (const meia of [0, Math.PI]) {
        const seta = new THREE.Shape();
        seta.absarc(0, 0, 0.7, 0.35, 2.45, false);
        const ponta = (a: number, r: number) => new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
        for (const [a, r] of [[2.45, 0.88], [2.98, 0.6], [2.45, 0.27], [2.45, 0.46]]) seta.lineTo(...(ponta(a, r).toArray() as [number, number]));
        seta.absarc(0, 0, 0.46, 2.45, 0.35, true);
        const m = malha(new THREE.ExtrudeGeometry(seta, GORDO), creme);
        m.rotation.z = meia;
        g.add(m);
      }
      const d = malha(new THREE.ExtrudeGeometry(dente(), { ...GORDO, bevelSize: 0.16 }), fosco(0xffc22e, 0.35), 0, 0, 0.02);
      d.scale.set(0.27, 0.27, 0.5);
      g.add(d);
    },
  },
  /** Bocarra: a boca aberta vista de frente, com duas fileiras de dentes. */
  harry: {
    fundo: 0xe08a1c,
    desenhar(g) {
      g.add(malha(new THREE.ExtrudeGeometry(circulo(0.74), GORDO), fosco(0x4f7d2e)));
      g.add(malha(new THREE.CircleGeometry(0.6, 36), fosco(0x5a0f16, 0.9), 0, 0, 0.17));
      const lingua = malha(new THREE.SphereGeometry(0.3, 18, 12), fosco(0xf0607a), 0, -0.26, 0.17);
      lingua.scale.set(1.1, 0.75, 0.3);
      g.add(lingua);
      for (const l of [-1, 1]) {
        for (const [a, t] of [[0, 1], [-0.52, 0.95], [0.52, 0.95], [-1.02, 0.75], [1.02, 0.75]]) {
          const d = malha(new THREE.ConeGeometry(0.135 * t, 0.42 * t, 5), fosco(0xfff6df, 0.3), Math.sin(a) * 0.52, Math.cos(a) * 0.52 * l, 0.23);
          d.rotation.z = l > 0 ? Math.PI - a : a;
          g.add(d);
        }
      }
    },
  },
  /** Grave: o alto-falante e as ondas saindo dos dois lados. */
  mike: {
    fundo: 0x7a2fb0,
    desenhar(g) {
      const caixa = arredondado(new THREE.Shape(), [0, 0, 0.78 / U, 1.24 / U, 0.14 / U], { w: 0.78 / U, h: 1.24 / U }) as THREE.Shape;
      g.add(malha(new THREE.ExtrudeGeometry(caixa, GORDO), fosco(0x2a1838)));
      for (const [y, r] of [[-0.2, 0.31], [0.36, 0.17]]) {
        g.add(malha(new THREE.TorusGeometry(r, 0.055, 10, 32), fosco(0xffc22e, 0.35), 0, y, 0.2), malha(new THREE.CircleGeometry(r, 28), fosco(0xff5fc4), 0, y, 0.19), malha(new THREE.SphereGeometry(r * 0.42, 16, 10), fosco(0xfff1cf), 0, y, 0.2));
      }
      for (const l of [0, Math.PI]) {
        for (const [r, t] of [[0.62, 0.055], [0.82, 0.05]]) {
          const m = malha(new THREE.TorusGeometry(r, t, 8, 20, 1.15), fosco(0x7ff0ff, 0.3), 0, 0, 0.1);
          m.rotation.z = l - 0.575;
          g.add(m);
        }
      }
    },
  },
  /** Manobra: o skate no ar, com faísca e vento. */
  tony: {
    fundo: 0x1f8f86,
    desenhar(g) {
      const skate = new THREE.Group();
      const prancha = new THREE.CatmullRomCurve3([[-0.78, 0.2], [-0.52, 0.02], [0, -0.02], [0.52, 0.02], [0.78, 0.2]].map(([x, y]) => new THREE.Vector3(x, y, 0.16)));
      skate.add(malha(new THREE.TubeGeometry(prancha, 40, 0.1, 10), fosco(0xffa64a)), malha(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prancha.points.map((p) => p.clone().add(new THREE.Vector3(0, 0.07, 0.03)))), 40, 0.055, 8), fosco(0x2b1c17, 0.8)));
      for (const p of [prancha.points[0], prancha.points[4]]) skate.add(malha(new THREE.SphereGeometry(0.1, 12, 10), fosco(0xffa64a), p.x, p.y, p.z));
      for (const x of [-0.42, 0.42]) skate.add(malha(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 22).rotateX(Math.PI / 2), fosco(0xfff1cf), x, -0.24, 0.17), malha(new THREE.CircleGeometry(0.075, 16), fosco(0xd3432b), x, -0.24, 0.235));
      skate.rotation.z = 0.5;
      skate.position.set(0.04, 0.1, 0);
      g.add(skate);
      for (const [x, y, c] of [[-0.42, -0.42, 0.5], [-0.12, -0.6, 0.62], [-0.62, -0.2, 0.26]]) {
        const v = malha(new THREE.CapsuleGeometry(0.045, c, 4, 10), fosco(0xd8fff2, 0.4), x, y, 0.1);
        v.rotation.z = 0.5 + Math.PI / 2;
        g.add(v);
      }
    },
  },
  /** Bote: dois olhos no escuro e três garras rasgando. */
  nina: {
    fundo: 0x2c3a5c,
    desenhar(g) {
      for (const l of [-1, 1]) {
        const olho = malha(new THREE.SphereGeometry(0.21, 20, 12), fosco(0xe9f6ff, 0.25), l * 0.36, 0.44, 0.1);
        olho.scale.set(1.35, 0.72, 0.5);
        olho.rotation.z = l * 0.42;
        const pupila = malha(new THREE.SphereGeometry(0.1, 12, 10), fosco(0x10131f), l * 0.34, 0.43, 0.18);
        pupila.scale.set(0.42, 1.25, 0.6);
        g.add(olho, pupila);
      }
      for (const [x, c] of [[-0.42, 0.72], [0.02, 0.9], [0.44, 0.72]]) {
        const corte = new THREE.Shape();
        corte.moveTo(0.12, c / 2);
        corte.quadraticCurveTo(0.13, 0, -0.1, -c / 2);
        corte.quadraticCurveTo(-0.16, 0.05, 0.12, c / 2);
        const m = malha(new THREE.ExtrudeGeometry(corte, { ...GORDO, bevelSize: 0.035, bevelOffset: 0 }), fosco(0xff4d5e, 0.35), x, -0.32, 0);
        g.add(m);
      }
    },
  },
};
const GORDO = { depth: 0.08, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelOffset: -0.06, bevelSegments: 3, curveSegments: 18 };

/** Botão da skill: medalhão esmaltado com aro de latão. O anel que enche fica por conta da página. */
export function cenaDaSkill(croc: CrocId) {
  const { fundo, desenhar } = SIMBOLOS[croc];
  const g = new THREE.Group();
  const cor = new THREE.Color(fundo);
  g.add(malha(new THREE.ExtrudeGeometry(circulo(0.84), GORDO), fosco(cor, 0.35), 0, 0, -0.1));
  // Miolo mais escuro, para o desenho saltar.
  g.add(malha(new THREE.RingGeometry(0.62, 0.76, 48), fosco(cor.clone().lerp(new THREE.Color(0xffffff), 0.22), 0.4), 0, 0, 0.045));
  g.add(malha(new THREE.TorusGeometry(0.87, 0.075, 12, 60), fosco(0xe8bf7c, 0.35), 0, 0, 0.04));
  const simbolo = new THREE.Group();
  desenhar(simbolo);
  simbolo.scale.setScalar(0.78);
  simbolo.position.z = 0.05;
  g.add(simbolo);
  return estudio(g);
}
