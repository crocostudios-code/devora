import * as THREE from 'three';
import { CONFIG, type CartaId } from '../config';
import type { Mare } from '../logica/mare';
import { emAgua, type Ponto } from '../logica/terreno';
import { criarCoco, criarMeioCoco } from './aliados';

/** O que a arena empresta para as magias. */
interface Arena {
  camera: THREE.Camera;
  soltar(objeto: THREE.Object3D, duracao: number, mover: (t: number, dt: number) => void): void;
  tremer(quanto: number): void;
}

const CHAO = 0;
export const COR_DA_MAGIA: Partial<Record<CartaId, number>> = { choque: 0x45d8ff, cocos: 0xffb04a, trovoada: 0xffdf3f };
const acaso = (de: number, ate: number) => de + Math.random() * (ate - de);
/** 0 antes de a, 1 depois de b. */
const entre = (x: number, a: number, b: number) => Math.min(1, Math.max(0, (x - a) / (b - a)));

/** Texturas pintadas uma vez só. A marca fixa evita que sejam descartadas com o efeito. */
const texturas = new Map<string, THREE.Texture>();
function pintar(nome: string, w: number, h: number, pincel: (g: CanvasRenderingContext2D) => void) {
  let t = texturas.get(nome);
  if (!t) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    pincel(c.getContext('2d')!);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.userData.fixa = true;
    texturas.set(nome, t);
  }
  return t;
}
const radial = (g: CanvasRenderingContext2D, paradas: [number, string][], raio = 64) => {
  const d = g.createRadialGradient(64, 64, 0, 64, 64, raio);
  for (const [onde, cor] of paradas) d.addColorStop(onde, cor);
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
};
const brilho = () => pintar('brilho', 128, 128, (g) => radial(g, [[0, 'rgb(255 255 255/1)'], [0.18, 'rgb(255 255 255/.75)'], [0.5, 'rgb(255 255 255/.2)'], [1, 'rgb(255 255 255/0)']]));
const sombra = () => pintar('sombra', 128, 128, (g) => radial(g, [[0, 'rgb(255 255 255/.85)'], [0.6, 'rgb(255 255 255/.6)'], [1, 'rgb(255 255 255/0)']]));
const aro = () => pintar('aro', 128, 128, (g) => radial(g, [[0, 'rgb(255 255 255/0)'], [0.68, 'rgb(255 255 255/0)'], [0.86, 'rgb(255 255 255/1)'], [0.92, 'rgb(255 255 255/.9)'], [1, 'rgb(255 255 255/0)']]));
/** Miolo aceso que some para os dois lados da fita. */
const faixa = () => pintar('faixa', 4, 64, (g) => {
  const d = g.createLinearGradient(0, 0, 0, 64);
  for (const [onde, a] of [[0, 0], [0.3, 0.35], [0.5, 1], [0.7, 0.35], [1, 0]]) d.addColorStop(onde, `rgb(255 255 255/${a})`);
  g.fillStyle = d;
  g.fillRect(0, 0, 4, 64);
});
/** Rolo de fumaça de desenho: bolotas com luz em cima e sombra embaixo. */
const fumo = () => pintar('fumo', 128, 128, (g) => {
  const bolas = [[64, 70, 36], [38, 72, 24], [90, 74, 24], [50, 46, 25], [80, 48, 24], [64, 90, 22]];
  const cor = (tom: string, dx: number, dy: number, menos: number) => {
    g.fillStyle = tom;
    for (const [x, y, r] of bolas) {
      g.beginPath();
      g.arc(x + dx, y + dy, r - menos, 0, 7);
      g.fill();
    }
  };
  g.filter = 'blur(1.5px)';
  cor('#a9a9b4', 0, 0, 0);
  cor('#d6d6dd', -1, -4, 4);
  cor('#ffffff', -5, -10, 13);
});
/** Marca de queimado, com riscos saindo do meio. */
const queimado = () => pintar('queimado', 128, 128, (g) => {
  radial(g, [[0, 'rgb(20 12 14/.95)'], [0.4, 'rgb(30 18 16/.75)'], [0.75, 'rgb(40 24 18/.2)'], [1, 'rgb(40 24 18/0)']], 50);
  g.strokeStyle = 'rgb(22 13 14/.8)';
  g.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + (i % 3) * 0.12;
    const l = 40 + (i * 37) % 22;
    g.lineWidth = 5 - (i % 3);
    g.beginPath();
    g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14);
    g.lineTo(64 + Math.cos(a + 0.14) * l * 0.6, 64 + Math.sin(a + 0.14) * l * 0.6);
    g.lineTo(64 + Math.cos(a - 0.04) * l, 64 + Math.sin(a - 0.04) * l);
    g.stroke();
  }
});
/** Borda tracejada da mira. */
const tracejado = () => pintar('tracejado', 256, 256, (g) => {
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.lineWidth = 9;
  for (let i = 0; i < 16; i++) {
    g.beginPath();
    g.arc(128, 128, 120, (i / 16) * Math.PI * 2, ((i + 0.58) / 16) * Math.PI * 2);
    g.stroke();
  }
});

const deitado = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
deitado.userData.fixa = true;

/** Círculo que mostra até onde a magia pega: miolo claro e borda tracejada, que gira. */
export function criarAlcance(tipo: CartaId) {
  const g = new THREE.Group();
  const cor = COR_DA_MAGIA[tipo]!;
  const camada = (map: THREE.Texture, opacity: number, escala: number, tom = cor) => {
    const m = new THREE.Mesh(deitado, new THREE.MeshBasicMaterial({ map, color: tom, transparent: true, opacity, depthTest: false }));
    m.scale.setScalar(escala);
    m.renderOrder = 4;
    g.add(m);
    return m;
  };
  const raio = CONFIG.cartas[tipo].magia!.raio;
  camada(sombra(), 0.42, raio * 1.12);
  camada(tracejado(), 0.5, raio * 1.1, 0x1d1510).position.y = -0.01;
  camada(tracejado(), 1, raio * 1.07).name = 'borda';
  g.position.y = 0.06;
  return g;
}

export function criarMagias({ camera, soltar, tremer }: Arena) {
  const olhar = new THREE.Vector3();

  /** Efeito que só começa depois de uma espera. */
  const depois = (objeto: THREE.Object3D, espera: number, duracao: number, mover: (t: number, dt: number) => void) => {
    objeto.visible = espera <= 0;
    soltar(objeto, espera + duracao, (t, dt) => {
      const x = (t * (espera + duracao) - espera) / duracao;
      objeto.visible = x >= 0;
      if (x >= 0) mover(x, dt);
    });
  };

  const placa = (map: THREE.Texture, color: number, soma: boolean, ordem = 21) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.renderOrder = ordem;
    return s;
  };
  const noChao = (map: THREE.Texture, color: number, soma = false) => {
    const m = new THREE.Mesh(deitado, new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending }));
    m.renderOrder = 3;
    return m;
  };

  /** Luz que estoura e apaga. */
  function clarao(p: THREE.Vector3, tamanho: number, cor: number, duracao = 0.22, espera = 0) {
    const s = placa(brilho(), cor, true, 25);
    const miolo = placa(brilho(), 0xffffff, false, 26);
    const g = new THREE.Group();
    g.add(s, miolo);
    g.position.copy(p);
    depois(g, espera, duracao, (t) => {
      s.scale.setScalar(tamanho * (0.7 + t * 0.6));
      miolo.scale.setScalar(tamanho * 0.42 * (1 - t));
      s.material.opacity = (1 - t) ** 1.5;
      miolo.material.opacity = 1 - t;
    });
  }

  function anel(p: THREE.Vector3, cor: number, ate: number, duracao: number, espera = 0, forca = 1) {
    const m = noChao(aro(), cor);
    m.position.copy(p).setY(p.y + 0.1);
    depois(m, espera, duracao, (t) => {
      m.scale.setScalar(ate * (1 - (1 - t) ** 3) * 1.1 + 0.01);
      m.material.opacity = forca * (1 - t);
    });
  }

  function marca(p: THREE.Vector3, tamanho: number, espera = 0, brasa = 0) {
    const m = noChao(queimado(), 0xffffff);
    m.position.copy(p).setY(p.y + 0.045);
    m.rotation.y = acaso(0, 6);
    m.scale.setScalar(tamanho);
    depois(m, espera, 2.2, (t) => (m.material.opacity = 0.85 * (1 - entre(t, 0.45, 1))));
    if (!brasa) return;
    const b = noChao(brilho(), brasa, true);
    b.position.copy(p).setY(p.y + 0.06);
    b.scale.setScalar(tamanho * 0.75);
    depois(b, espera, 0.9, (t) => (b.material.opacity = (1 - t) ** 2));
  }

  /** Rolos de fumaça que se abrem e sobem. */
  function fumaca(p: THREE.Vector3, cor: number, quantos: number, tamanho: number, { abre = 0.5, sobe = 0.5, duracao = 0.6, espera = 0, forca = 0.95 } = {}) {
    for (let i = 0; i < quantos; i++) {
      const s = placa(fumo(), cor, false, 19);
      const a = (i / quantos) * Math.PI * 2 + acaso(-0.4, 0.4);
      const [longe, alto, porte, giro] = [abre * acaso(0.6, 1.2), sobe * acaso(0.5, 1.2), tamanho * acaso(0.75, 1.25), acaso(-0.8, 0.8)];
      depois(s, espera, duracao * acaso(0.8, 1.2), (t) => {
        const solta = 1 - (1 - t) ** 2.4;
        s.position.set(p.x + Math.cos(a) * longe * solta, p.y + 0.12 + alto * solta, p.z + Math.sin(a) * longe * solta * 0.8);
        s.scale.setScalar(porte * (0.45 + solta * 0.75) * (1 - entre(t, 0.55, 1) * 0.6));
        s.material.rotation = giro * t;
        s.material.opacity = forca * (1 - entre(t, 0.5, 1));
      });
    }
  }

  const fita = (n: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 2 }, (_, i) => [0.5, i % 2]).flat()), 2));
    geo.setIndex(Array.from({ length: n - 1 }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
    return geo;
  };
  const [rumo, lado] = [new THREE.Vector3(), new THREE.Vector3()];
  /** Estica a fita pelos pontos, sempre de frente para a câmera. */
  function esticar(geo: THREE.BufferGeometry, pontos: THREE.Vector3[], largura: (s: number) => number) {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    camera.getWorldDirection(olhar);
    pontos.forEach((p, i) => {
      rumo.copy(pontos[Math.min(pontos.length - 1, i + 1)]).sub(pontos[Math.max(0, i - 1)]);
      lado.crossVectors(rumo, olhar).normalize().multiplyScalar(largura(i / (pontos.length - 1)));
      pos.setXYZ(i * 2, p.x + lado.x, p.y + lado.y, p.z + lado.z);
      pos.setXYZ(i * 2 + 1, p.x - lado.x, p.y - lado.y, p.z - lado.z);
    });
    pos.needsUpdate = true;
  }

  interface Faisca {
    grossura: number;
    cor: number;
    borda: number;
    duracao: number;
    espera?: number;
    /** Quanto ela sai da linha reta. */
    torta?: number;
    galhos?: number;
    /** Afina na ponta. */
    fina?: boolean;
    partes?: number;
  }
  /** Eletricidade viva entre dois pontos: muda de forma o tempo todo. caminho devolve os pontos-guia, a cada vez. */
  function faisca(caminho: () => THREE.Vector3[], { grossura, cor, borda, duracao, espera = 0, torta = 0.3, galhos = 0, fina = false, partes = 13 }: Faisca) {
    const g = new THREE.Group();
    const fios = Array.from({ length: 1 + galhos }, (_, i) => {
      const n = i ? 6 : partes;
      const camadas = [[borda, 2.6, false, 0.75], [cor, 4.2, true, 0.9], [0xffffff, 1.25, false, 1]].map(([c, vezes, soma, forca], k) => {
        const m = new THREE.Mesh(fita(n), new THREE.MeshBasicMaterial({
          map: faixa(), color: c as number, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending,
        }));
        m.frustumCulled = false;
        m.renderOrder = 22 + k;
        m.userData = { vezes, forca };
        g.add(m);
        return m;
      });
      return { n, camadas };
    });
    let muda = 0;
    depois(g, espera, duracao, (t, dt) => {
      muda -= dt;
      if (muda <= 0) {
        muda = 0.045;
        const guia = caminho();
        const curva = guia.length > 2 ? new THREE.CatmullRomCurve3(guia) : new THREE.LineCurve3(guia[0], guia[1]);
        const quebrar = (n: number, onde: (s: number) => THREE.Vector3, quanto: number) => Array.from({ length: n }, (_, i) => {
          const s = i / (n - 1);
          const solto = i === 0 || i === n - 1 ? 0 : quanto;
          return onde(s).clone().add(new THREE.Vector3(acaso(-solto, solto), acaso(-solto, solto) * 0.4, acaso(-solto, solto) * 0.6));
        });
        const tronco = quebrar(partes, (s) => curva.getPoint(s), torta);
        fios.forEach(({ n, camadas }, k) => {
          let pontos = tronco;
          if (k) {
            const de = tronco[Math.floor(acaso(partes * 0.2, partes * 0.75))];
            const ate = de.clone().add(new THREE.Vector3((k % 2 ? 1 : -1) * acaso(0.5, 1.2), -acaso(0.4, 1.1), acaso(-0.3, 0.3)));
            pontos = quebrar(n, (s) => de.clone().lerp(ate, s), torta * 0.5);
          }
          const pulso = acaso(0.75, 1.2) * (k ? 0.5 : 1);
          for (const m of camadas) esticar(m.geometry, pontos, (s) => grossura * pulso * m.userData.vezes * (k || fina ? 1 - s * 0.85 : 1));
        });
      }
      const some = 1 - entre(t, 0.55, 1);
      for (const { camadas } of fios) for (const m of camadas) (m.material as THREE.MeshBasicMaterial).opacity = m.userData.forca * some;
    });
  }

  /** Riscos de luz que voam, caem e se apagam. */
  function riscos(p: THREE.Vector3, cor: number, quantos: number, forca: number, espera = 0, soma = true) {
    for (let i = 0; i < quantos; i++) {
      const m = new THREE.Mesh(fita(2), new THREE.MeshBasicMaterial({ map: faixa(), color: cor, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: soma ? THREE.AdditiveBlending : THREE.NormalBlending }));
      m.frustumCulled = false;
      m.renderOrder = 23;
      const a = acaso(0, Math.PI * 2);
      const v = new THREE.Vector3(Math.cos(a) * acaso(0.5, 1), acaso(0.8, 1.7), Math.sin(a) * acaso(0.5, 1)).multiplyScalar(forca);
      const agora = p.clone();
      depois(m, espera, acaso(0.3, 0.55), (t, dt) => {
        v.y -= 11 * dt;
        agora.addScaledVector(v, dt);
        if (agora.y < p.y) v.y = Math.abs(v.y) * 0.4;
        agora.y = Math.max(p.y, agora.y);
        esticar(m.geometry, [agora, agora.clone().addScaledVector(v, -0.045)], (s) => 0.07 * (1 - s * 0.7) * (1 - t * 0.5));
        m.material.opacity = 1 - t * t;
      });
    }
  }

  /** Coluna de gotas de uma coisa que caiu na água. */
  function esguicho(p: THREE.Vector3, porte: number, espera = 0) {
    anel(p, 0xeafffb, 0.75 * porte, 0.5, espera);
    anel(p, 0xeafffb, 1.15 * porte, 0.7, espera + 0.1, 0.7);
    fumaca(p, 0xd4fbf5, 5, 0.42 * porte, { abre: 0.3 * porte, sobe: 0.55 * porte, duracao: 0.42, espera });
    riscos(p, 0xf2ffff, 7, 2.1 * porte, espera, false);
  }

  /** Quem levou choque fica com eletricidade passeando pelo corpo. */
  function agarrar(corpo: THREE.Object3D, porte: number, cor: number, borda: number, duracao: number) {
    for (let i = 0; i < 2; i++) {
      faisca(() => {
        const a = acaso(0, Math.PI * 2);
        const c = corpo.position;
        return [0, 1.1, 2.2].map((passo, k) => new THREE.Vector3(c.x + Math.cos(a + passo) * 0.36 * porte, c.y + (0.15 + k * 0.28 + acaso(-0.05, 0.1)) * porte, c.z + Math.sin(a + passo) * 0.36 * porte));
      }, { grossura: 0.02, cor, borda, duracao, torta: 0.06, partes: 7, espera: i * 0.02 });
    }
    const luz = placa(brilho(), cor, true, 18);
    soltar(luz, duracao, (t) => {
      luz.position.copy(corpo.position).setY(corpo.position.y + 0.35 * porte);
      luz.scale.setScalar(1.1 * porte * acaso(0.85, 1.1));
      luz.material.opacity = 0.3 * (1 - entre(t, 0.6, 1));
    });
  }

  function cairCocos(onde: Ponto, espera: number, ate: number, mare: Mare) {
    const quantos = 17;
    for (let i = 0; i < quantos; i++) {
      const longe = Math.sqrt((i + 0.4) / quantos) * ate * 0.9;
      const a = i * 2.4 + acaso(-0.2, 0.2);
      const p = new THREE.Vector3(onde.x + Math.cos(a) * longe, CHAO, onde.z + Math.sin(a) * longe);
      const naAgua = emAgua(p, mare);
      // O dano sai no meio da chuva: uns batem um tiquinho antes, outros depois.
      const bate = Math.max(0.3, espera + acaso(-0.13, 0.17));
      const queda = 0.42;
      const porte = acaso(0.23, 0.31);
      const alvo = noChao(sombra(), 0x1a100c);
      alvo.position.copy(p).setY(CHAO + 0.05);
      soltar(alvo, bate, (t) => {
        alvo.scale.setScalar(0.12 + t * 0.26);
        alvo.material.opacity = 0.15 + t * 0.5;
      });
      const coco = criarCoco().grupo;
      const giro = new THREE.Vector3(acaso(-9, 9), acaso(-4, 4), acaso(-9, 9));
      coco.scale.setScalar(porte);
      coco.rotation.set(acaso(0, 6), acaso(0, 6), 0);
      const rastro = new THREE.Mesh(fita(2), new THREE.MeshBasicMaterial({ map: faixa(), color: 0xfff3dc, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
      rastro.frustumCulled = false;
      const caindo = new THREE.Group();
      caindo.add(coco, rastro);
      depois(caindo, bate - queda, queda, (t, dt) => {
        const falta = 1 - t ** 1.4;
        coco.position.set(p.x + falta * 0.9, CHAO + 0.15 + falta * 7.5, p.z);
        coco.rotation.x += giro.x * dt;
        coco.rotation.z += giro.z * dt;
        const c = coco.position;
        esticar(rastro.geometry, [c, new THREE.Vector3(c.x + 0.16, c.y + 1.5, c.z)], (s) => porte * 0.75 * (1 - s));
      });
      if (naAgua) {
        esguicho(p, 0.75, bate);
        continue;
      }
      anel(p, 0xfff0cf, 0.62, 0.28, bate);
      fumaca(p, 0xe6c893, 4, 0.5, { abre: 0.42, sobe: 0.2, duracao: 0.5, espera: bate });
      riscos(p.clone().setY(CHAO + 0.1), 0xffffff, 3, 2, bate, false);
      // Racha no meio: as duas bandas pulam e somem.
      for (const l of [-1, 1]) {
        const banda = criarMeioCoco().grupo;
        const v = new THREE.Vector3(l * acaso(0.7, 1.4), acaso(2, 3), acaso(-0.8, 0.8));
        const lugar = p.clone().setY(CHAO + 0.12);
        const roda = acaso(3, 8) * l;
        depois(banda, bate, 0.75, (t, dt) => {
          v.y -= 12 * dt;
          lugar.addScaledVector(v, dt);
          if (lugar.y < CHAO + 0.1) {
            lugar.y = CHAO + 0.1;
            v.set(v.x * 0.55, Math.abs(v.y) * 0.45, v.z * 0.55);
          }
          banda.position.copy(lugar);
          banda.rotation.z += roda * dt * (1 - t);
          banda.scale.setScalar(porte * (1 - entre(t, 0.7, 1)));
        });
      }
    }
  }

  /** Nuvens escuras se juntam em cima do alvo e piscam por dentro. */
  function juntarNuvens(onde: Ponto, espera: number, ate: number) {
    const fica = espera + 0.75;
    const escuro = noChao(sombra(), 0x0a1030);
    escuro.position.set(onde.x, CHAO + 0.05, onde.z);
    escuro.scale.setScalar(ate * 1.5);
    soltar(escuro, fica, (t) => (escuro.material.opacity = 0.55 * entre(t, 0, 0.25) * (1 - entre(t, 0.75, 1))));
    const [ALTO, FUNDO] = [2.7, -0.7];
    for (let i = 0; i < 15; i++) {
      const s = placa(fumo(), [0x4a5080, 0x5d649a, 0x7d86b8][Math.floor(i / 5)], false, 14 + Math.floor(i / 5));
      const a = i * 2.4;
      const longe = Math.sqrt((i % 5 + 0.5) / 5) * ate * 0.85;
      const [x, y] = [Math.cos(a) * longe, Math.sin(a) * 0.3 + Math.floor(i / 5) * 0.16];
      const porte = acaso(1.3, 1.8);
      const vira = acaso(-0.4, 0.4);
      soltar(s, fica, (t) => {
        const chega = 1 - (1 - entre(t, 0, 0.35)) ** 3;
        const vai = entre(t, 0.78, 1);
        s.position.set(onde.x + x * (2.2 - chega * 1.2 + vai * 0.7), CHAO + ALTO + y + vai * 0.3, onde.z + FUNDO);
        s.scale.setScalar(porte * (0.5 + chega * 0.5));
        s.material.rotation = vira + t * 0.25;
        s.material.opacity = Math.min(1, chega * 1.4) * (1 - vai);
      });
    }
    for (let i = 0; i < 5; i++) {
      const s = placa(brilho(), i % 2 ? 0xffe98a : 0xa9c4ff, true, 17);
      s.position.set(onde.x + acaso(-0.8, 0.8) * ate, CHAO + ALTO + acaso(-0.1, 0.3), onde.z + FUNDO);
      s.scale.setScalar(acaso(1.2, 2.2));
      depois(s, 0.12 + (i / 5) * espera * 0.85, 0.13, (t) => (s.material.opacity = 0.9 * (1 - t)));
    }
    return new THREE.Vector3(onde.x, CHAO + ALTO - 0.1, onde.z + FUNDO);
  }
  let nuvem = new THREE.Vector3();

  /** A água inteira vira um fio: o choque corre do ponto do raio até as pontas do mapa. */
  function eletrizarAgua(p: THREE.Vector3, mare: Mare, altura: number) {
    const { largura, comprimento } = CONFIG.arena;
    for (let i = 0, feitos = 0; i < 160 && feitos < 26; i++) {
      const c = new THREE.Vector3(acaso(-0.5, 0.5) * largura, altura + 0.08, acaso(-0.5, 0.5) * comprimento);
      if (!emAgua(c, mare)) continue;
      feitos++;
      const espera = p.distanceTo(c) * 0.045;
      const a = acaso(0, Math.PI);
      const meio = acaso(0.5, 1);
      const ponta = (l: number) => new THREE.Vector3(c.x + Math.cos(a) * meio * l, c.y, c.z + Math.sin(a) * meio * l);
      faisca(() => [ponta(-1), ponta(1)], { grossura: 0.026, cor: 0x7df0ff, borda: 0x0b4a9c, duracao: 0.55, espera, torta: 0.24, galhos: 0 });
      if (feitos % 2) anel(c, 0xbff8ff, 0.8, 0.5, espera, 0.8);
    }
  }

  return {
    /** Do instante em que a magia é jogada até ela cair. */
    avisar(tipo: CartaId, onde: Ponto, mare: Mare) {
      const { espera, raio } = CONFIG.cartas[tipo].magia!;
      const alcance = criarAlcance(tipo);
      alcance.position.set(onde.x, CHAO + 0.08, onde.z);
      const borda = alcance.getObjectByName('borda')!;
      soltar(alcance, espera + 0.1, (t, dt) => {
        alcance.scale.setScalar(1.15 - 0.15 * Math.min(1, t * 3));
        borda.rotation.y += dt * 1.6;
      });
      if (tipo === 'cocos') cairCocos(onde, espera, raio, mare);
      if (tipo === 'trovoada') nuvem = juntarNuvens(onde, espera, raio);
      if (tipo === 'choque') {
        const p = new THREE.Vector3(onde.x, CHAO + 0.2, onde.z);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          faisca(() => [p.clone().add(new THREE.Vector3(Math.cos(a) * raio * 0.8, 0, Math.sin(a) * raio * 0.8)), p], { grossura: 0.03, cor: 0x45d8ff, borda: 0x0b3f9c, duracao: espera, torta: 0.16, partes: 7 });
        }
      }
    },

    /** Caiu. acertados são os corpos de quem levou. altura é a da água. */
    cair(tipo: CartaId, onde: Ponto, acertados: { raiz: THREE.Object3D; croc: boolean; nada: boolean }[], mare: Mare, altura: number) {
      const { raio, atordoa } = CONFIG.cartas[tipo].magia!;
      const naAgua = emAgua(onde, mare);
      const p = new THREE.Vector3(onde.x, naAgua ? altura : CHAO, onde.z);
      if (tipo === 'cocos') {
        tremer(0.55);
        return;
      }
      if (tipo === 'choque') {
        const [cor, borda] = [0x45d8ff, 0x0b3f9c];
        faisca(() => [new THREE.Vector3(p.x + 0.5, p.y + 5.5, p.z), p], { grossura: 0.085, cor, borda, duracao: 0.28, torta: 0.36, galhos: 2 });
        clarao(p.clone().setY(p.y + 0.15), 2, cor, 0.2);
        if (naAgua) esguicho(p, 1);
        else marca(p, 0.7, 0, cor);
        // Teia no chão, do meio até a borda.
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.2;
          const longe = raio * acaso(0.8, 1);
          faisca(() => [p.clone().setY(p.y + 0.1), new THREE.Vector3(p.x + Math.cos(a) * longe, p.y + 0.1, p.z + Math.sin(a) * longe)], { grossura: 0.032, cor, borda, duracao: 0.42, torta: 0.24, partes: 9, fina: true, espera: 0.03 });
        }
        faisca(() => Array.from({ length: 13 }, (_, i) => new THREE.Vector3(p.x + Math.cos((i / 12) * Math.PI * 2) * raio, p.y + 0.12, p.z + Math.sin((i / 12) * Math.PI * 2) * raio)), { grossura: 0.038, cor, borda, duracao: 0.46, torta: 0.1, partes: 40, espera: 0.05 });
        anel(p, 0xc9f7ff, raio, 0.3);
        riscos(p.clone().setY(p.y + 0.1), 0x9ff0ff, 12, 2.6);
        for (const a of acertados) agarrar(a.raiz, a.croc ? 2 : 1, cor, borda, Math.max(0.4, atordoa));
        tremer(0.45);
        return;
      }
      const [cor, borda] = [0xffc21f, 0x5a2a9c];
      const alvos = acertados.filter((a) => !a.nada).map((a) => a.raiz.position.clone());
      const lugares = naAgua || !alvos.length ? [p, ...alvos] : alvos;
      lugares.forEach((lugar, i) => {
        const espera = i * 0.15;
        const chao = lugar.clone().setY(lugar === p ? p.y : CHAO);
        faisca(() => [new THREE.Vector3(nuvem.x + (lugar.x - nuvem.x) * 0.35, nuvem.y, nuvem.z), chao], { grossura: 0.085, cor, borda, duracao: 0.36, torta: 0.36, galhos: 1, espera });
        clarao(chao.clone().setY(chao.y + 0.25), 2.3, 0xffb52e, 0.24, espera);
        anel(chao, 0xfff0a0, 1.5, 0.4, espera);
        riscos(chao.clone().setY(chao.y + 0.1), 0xffe27a, 14, 3.4, espera);
        if (lugar === p && naAgua) esguicho(chao, 1.8, espera);
        else {
          marca(chao, 0.95, espera, 0xff8a2a);
          fumaca(chao, 0x6d6672, 6, 0.62, { abre: 0.45, sobe: 0.9, duracao: 0.95, espera: espera + 0.08, forca: 0.8 });
        }
      });
      // A arena inteira acende por um instante.
      const ceu = placa(brilho(), 0xfff3c4, true, 27);
      ceu.position.copy(p).setY(1.5);
      ceu.scale.setScalar(16);
      soltar(ceu, 0.2, (t) => (ceu.material.opacity = 0.3 * (1 - t)));
      if (naAgua) eletrizarAgua(p, mare, altura);
      for (const a of acertados) agarrar(a.raiz, a.croc ? 2 : 1, a.nada ? 0x7df0ff : cor, a.nada ? 0x0b4a9c : borda, 0.7);
      tremer(1);
    },
  };
}
