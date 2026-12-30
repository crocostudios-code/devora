import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId } from '../config';
import { crocProtegido, escondido, type Briga, type Lado, type Lutador } from '../logica/briga';
import type { EventoDePartida } from '../logica/partida';
import { alturaDoChao, type Ponto } from '../logica/terreno';
import { CRIAR_ALIADO } from './aliados';
import type { Boneco } from './boneco';
import { CRIAR_GUARITA, criarEscombros } from './guarita';

export const COR_DO_LADO: Record<Lado, number> = { jogador: 0x3fd0ff, rival: 0xff5a3c };

interface Ator {
  boneco: Boneco;
  /** Tudo que se inclina e pula no golpe. O anel fica fora, parado no chão. */
  corpo: THREE.Group;
  raiz: THREE.Group;
  /** Escala que deixa o boneco no tamanho certo. */
  base: number;
  lado: Lado;
  barra: THREE.Group;
  recheio: THREE.Mesh;
  materiais: THREE.MeshStandardMaterial[];
  croc: boolean;
  /** Só as guaritas têm: gira sozinho, com a torre parada. */
  canhao: THREE.Object3D | null;
  /** Até onde o corpo se joga no golpe. O Croc estica o pescoço até o alvo. */
  bote: number;
  cadeado: THREE.Object3D | null;
  andado: number;
  golpe: number;
  dor: number;
  queda: number;
  /** Vai de 1 a 0 enquanto o aliado cai do céu na revelação. */
  entrada: number;
  /** Quem está engolindo este boneco. */
  engolidoPor: Ator | null;
  mastigada: number;
  afogou: boolean;
  saltando: boolean;
  estrelas: THREE.Group;
  bolha: THREE.Mesh;
  /** Rastro na água de quem anda escondido. */
  rastro: THREE.Group | null;
  vida: { mostrar(valor: number): void } | null;
}

interface Efeito {
  objeto: THREE.Object3D;
  idade: number;
  duracao: number;
  mover(t: number, dt: number): void;
}

/** O chão das ilhas. */
const CHAO = 0;
const LARGURA_DO_CROC = CONFIG.tela.larguraDoCroc;

/** Quanto encolher cada boneco para o Croc ter a largura pedida e o aliado caber em metade dela. */
function escalaDe(tipo: Lutador['tipo'], boneco: Boneco): number {
  const m = new THREE.Box3().setFromObject(boneco.grupo).getSize(new THREE.Vector3());
  // Os Crocs altos e magros e os baixos e largos ficam com o mesmo porte.
  if (tipo === 'guarita') return 1;
  if (tipo === 'croc') return LARGURA_DO_CROC / Math.sqrt(m.x * m.y);
  return (LARGURA_DO_CROC / 2 / Math.max(m.x, m.y)) * (tipo === 'patinho' ? 0.6 : 1);
}
const COR_DA_SKILL: Record<CrocId, number> = { croc: 0x9cff4a, harry: 0xffc22e, mike: 0xff5fc4, tony: 0xffa64a, nina: 0xcfe2f5 };
/** Quanto a barbatana e as ondinhas ficam acima da água. */
const ALTURA_DO_RASTRO = 0.02;
const plano = new THREE.PlaneGeometry(1, 1);
const texturas = new Map<string, THREE.Texture>();

function texturaDeTexto(texto: string, cor: string): THREE.Texture {
  const chave = texto + cor;
  let textura = texturas.get(chave);
  if (!textura) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const g = c.getContext('2d')!;
    const fonte = (letra: number) => `400 ${letra}px "Titan One", system-ui, sans-serif`;
    g.font = fonte(92);
    // Encolhe até caber com o contorno.
    g.font = fonte(92 * Math.min(1, 226 / g.measureText(texto).width));
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 20;
    g.lineJoin = 'round';
    g.strokeStyle = '#1d1510';
    g.strokeText(texto, 128, 68);
    g.fillStyle = cor;
    g.fillText(texto, 128, 68);
    textura = new THREE.CanvasTexture(c);
    textura.colorSpace = THREE.SRGBColorSpace;
    texturas.set(chave, textura);
  }
  return textura;
}

/** Número da vida em cima da barra do Croc. */
function criarNumeroDeVida(barra: THREE.Group) {
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 48;
  const g = c.getContext('2d')!;
  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map: textura, depthTest: false, transparent: true }));
  m.scale.set(1.48, 0.37, 1);
  m.renderOrder = 12;
  barra.add(m);
  let atual = -1;
  return {
    mostrar(valor: number) {
      if (valor === atual) return;
      atual = valor;
      g.clearRect(0, 0, 192, 48);
      g.font = '900 38px Nunito, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 9;
      g.lineJoin = 'round';
      g.strokeStyle = '#1d1510';
      g.strokeText(String(valor), 96, 26);
      g.fillStyle = '#fff3dc';
      g.fillText(String(valor), 96, 26);
      textura.needsUpdate = true;
    },
  };
}

/** Cadeado na ponta da barra do Croc, enquanto as guaritas o protegem. */
function criarCadeado(barra: THREE.Group) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.lineJoin = 'round';
  for (const [cor, sobra] of [['#1d1510', 9], ['#ffcb3d', 0]] as const) {
    g.strokeStyle = g.fillStyle = cor;
    g.lineWidth = 11 + sobra * 2;
    g.beginPath();
    g.arc(48, 38, 17, Math.PI, 0);
    g.lineTo(65, 50);
    g.moveTo(31, 38);
    g.lineTo(31, 50);
    g.stroke();
    g.beginPath();
    g.roundRect(20 - sobra, 44 - sobra, 56 + sobra * 2, 38 + sobra * 2, 9);
    g.fill();
  }
  g.fillStyle = '#1d1510';
  g.beginPath();
  g.arc(48, 59, 6, 0, 7);
  g.fill();
  g.fillRect(45, 59, 6, 14);
  const mapa = new THREE.CanvasTexture(c);
  mapa.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ map: mapa, depthTest: false, transparent: true }));
  m.scale.setScalar(0.52);
  m.position.x = -0.92;
  m.renderOrder = 13;
  barra.add(m);
  return m;
}

function descartar(objeto: THREE.Object3D) {
  objeto.removeFromParent();
  objeto.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      // As dos bonecos são de todas as cópias.
      if (o.geometry !== plano && !o.geometry.userData.fixa) o.geometry.dispose();
      if (o.userData.contorno) return;
      const material = o.material as THREE.MeshBasicMaterial;
      if (material.map) material.map.dispose();
      material.dispose();
    } else if (o instanceof THREE.Sprite) o.material.dispose();
  });
}

/** Desenha os lutadores da briga e os efeitos. Só lê a lógica, nunca muda nada nela. */
export function criarCampo(camera: THREE.Camera, criarCroc: (lado: Lado) => Boneco) {
  const grupo = new THREE.Group();
  const atores = new Map<number, Ator>();
  let efeitos: Efeito[] = [];
  let escombros: THREE.Group[] = [];
  /** O quanto a tela treme. Cai sozinho. */
  let tremor = 0;
  const tremer = (quanto: number) => (tremor = Math.max(tremor, quanto));
  /** Segundos até soltar mais um sinal de quem está acelerado ou reforçado. */
  let proximoSinal = 0;

  // A jogada planejada: bonecos transparentes que só o jogador vê.
  const planos = new Map<CartaId, { objeto: THREE.Group; boneco: Boneco }>();
  const metade = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.arena.largura, CONFIG.arena.comprimento / 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COR_DO_LADO.jogador, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  metade.position.set(0, CHAO + 0.03, CONFIG.arena.comprimento / 4);
  metade.visible = false;
  /** Losango que gira no pé de um aliado. */
  const marcador = (cor: number) => {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(LARGURA_DO_CROC * 0.45, 0.05, 8, 4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: cor }),
    );
    m.visible = false;
    return m;
  };
  const marcaDoAlvo = marcador(0xffd23f);
  const destaques: THREE.Mesh[] = [];
  /** O que cada aliado vale, enquanto a pessoa escolhe quem devorar. */
  const etiquetas: THREE.Sprite[] = [];
  // No Bote, a arena escurece e só os olhos prateados deslizam.
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    new THREE.MeshBasicMaterial({ color: 0x020507, transparent: true, opacity: 0, depthTest: false }),
  );
  sombra.renderOrder = 5;
  sombra.visible = false;
  grupo.add(metade, sombra, marcaDoAlvo);
  const pocas = new Map<number, THREE.Group>();

  function criarPoca() {
    const poca = new THREE.Group();
    const mancha = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x050507, depthTest: false, transparent: true }),
    );
    mancha.renderOrder = 6;
    poca.add(mancha);
    for (const lado of [-1, 1]) {
      const olho = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0xe9f3ff, depthTest: false, transparent: true }),
      );
      olho.position.set(lado * 0.16, 0.06, 0);
      olho.scale.set(1.3, 0.8, 0.8);
      olho.renderOrder = 7;
      poca.add(olho);
    }
    grupo.add(poca);
    return poca;
  }

  function criarPlano(tipo: CartaId) {
    const objeto = new THREE.Group();
    const boneco = CRIAR_ALIADO[tipo]();
    boneco.grupo.scale.setScalar(escalaDe(tipo, boneco));
    objeto.add(boneco.grupo);
    boneco.grupo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.userData.contorno) {
        o.visible = false;
        return;
      }
      o.castShadow = false;
      Object.assign(o.material, { transparent: true, opacity: 0.6 });
    });
    const anel = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.38, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff3dc }),
    );
    anel.position.y = 0.05;
    objeto.add(anel);
    grupo.add(objeto);
    return { objeto, boneco };
  }

  function criarBarra(lado: Lado, largura: number, altura: number) {
    const barra = new THREE.Group();
    const camada = (cor: number, l: number, a: number, ordem: number) => {
      const m = new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true }));
      m.scale.set(l, a, 1);
      m.renderOrder = ordem;
      barra.add(m);
      return m;
    };
    camada(0x1d1510, largura + 0.07, altura + 0.07, 10);
    const recheio = camada(COR_DO_LADO[lado], largura, altura, 11);
    recheio.userData.largura = largura;
    return { barra, recheio };
  }

  function criarAtor(l: Lutador): Ator {
    const croc = l.tipo === 'croc';
    const boneco = l.tipo === 'croc' ? criarCroc(l.lado) : l.tipo === 'guarita' ? CRIAR_GUARITA[l.lado]() : CRIAR_ALIADO[l.tipo]();
    const guarita = l.tipo === 'guarita';
    const corpo = new THREE.Group();
    corpo.add(boneco.grupo);
    const raiz = new THREE.Group();
    const base = escalaDe(l.tipo, boneco);
    raiz.scale.setScalar(base);
    const anel = new THREE.Mesh(
      new THREE.RingGeometry((l.raio + 0.02) / base, (l.raio + (croc ? 0.09 : 0.065)) / base, 36).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: COR_DO_LADO[l.lado] }),
    );
    anel.position.y = 0.05 / base;
    raiz.add(corpo, anel);
    raiz.position.set(l.x, CHAO, l.z);
    corpo.rotation.y = l.lado === 'jogador' || guarita ? 0 : Math.PI;
    const { barra, recheio } = criarBarra(l.lado, croc ? 1.7 : guarita ? 0.9 : l.tipo === 'patinho' ? 0.36 : 0.56, croc ? 0.21 : guarita ? 0.13 : 0.09);
    const materiais = new Set<THREE.MeshStandardMaterial>();
    boneco.grupo.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) materiais.add(o.material);
    });
    for (const m of materiais) m.userData.brilho = { cor: m.emissive.getHex(), forca: m.emissiveIntensity };
    // Estrelas de atordoado e bolha de escudo, escondidas até precisar.
    const estrelas = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const e = new THREE.Mesh(new THREE.OctahedronGeometry(croc ? 0.17 : 0.11), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
      const giro = (i / 4) * Math.PI * 2;
      e.position.set(Math.cos(giro) * (croc ? 0.7 : 0.42), 0, Math.sin(giro) * (croc ? 0.7 : 0.42));
      estrelas.add(e);
    }
    estrelas.position.y = croc ? 2.5 : 1.35;
    const bolha = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xff8d7a, transparent: true, opacity: 0.32, depthWrite: false }),
    );
    bolha.position.y = 0.9;
    raiz.add(estrelas, bolha);
    const rastro = l.nada ? criarRastro(l.lado) : null;
    if (rastro) grupo.add(rastro);
    grupo.add(raiz, barra);
    const ator = { base, lado: l.lado, boneco, corpo, raiz, barra, recheio, materiais: [...materiais], croc, andado: 0, golpe: 0, dor: 0, queda: 0, entrada: 0, engolidoPor: null, mastigada: 0, afogou: false, saltando: false, canhao: boneco.grupo.getObjectByName('canhao') ?? null, bote: croc ? 0.45 : guarita ? 0 : 0.3, cadeado: croc ? criarCadeado(barra) : null, estrelas, bolha, rastro, vida: croc ? criarNumeroDeVida(barra) : null };
    atores.set(l.id, ator);
    return ator;
  }

  /** Quem nada escondido: o dono vê a barbatana, e o outro lado só vê a água mexer. */
  function criarRastro(lado: Lado) {
    const rastro = new THREE.Group();
    for (const raio of [0.2, 0.34]) {
      rastro.add(
        new THREE.Mesh(
          new THREE.RingGeometry(raio, raio + 0.06, 24).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: 0xe4fff6, transparent: true, opacity: lado === 'jogador' ? 0.8 : 0.4, depthWrite: false }),
        ),
      );
    }
    if (lado === 'jogador') {
      const barbatana = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 4), new THREE.MeshStandardMaterial({ color: 0xe23b35 }));
      barbatana.position.y = 0.16;
      barbatana.rotation.x = 0.4;
      barbatana.scale.x = 0.3;
      rastro.add(barbatana);
    }
    return rastro;
  }

  /** Bolinha que voa de um para o outro: apito do Coachmingo e gancho do Peligancho. */
  function voar(de: THREE.Vector3, ate: THREE.Vector3, cor: number, raio: number, duracao: number) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(raio, 10, 8), new THREE.MeshBasicMaterial({ color: cor }));
    soltarEfeito(m, duracao, (t) => {
      m.position.lerpVectors(de, ate, t);
      m.position.y += 0.4 + Math.sin(t * Math.PI) * 0.35;
    });
  }

  /** Fio do gancho, que encolhe junto com o puxão. */
  function fio(de: THREE.Vector3, ate: THREE.Vector3) {
    const rumo = ate.clone().sub(de);
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 1).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffb21f, transparent: true }),
    );
    m.position.copy(de).setY(CHAO + 0.4);
    m.rotation.y = Math.atan2(rumo.x, rumo.z);
    soltarEfeito(m, 0.35, (t) => {
      m.scale.z = Math.max(0.01, rumo.length() * (1 - t));
      m.material.opacity = 1 - t * 0.5;
    });
  }

  function soltarEfeito(objeto: THREE.Object3D, duracao: number, mover: Efeito['mover']) {
    grupo.add(objeto);
    efeitos.push({ objeto, idade: 0, duracao, mover });
  }

  function numero(texto: string, cor: string, p: THREE.Vector3, tamanho: number) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDeTexto(texto, cor), depthTest: false }));
    s.renderOrder = 20;
    s.position.copy(p);
    soltarEfeito(s, 0.7, (t, dt) => {
      s.position.y += dt * 1.6;
      const e = tamanho * Math.min(1, 0.5 + t * 4);
      s.scale.set(e * 2, e, 1);
      s.material.opacity = Math.min(1, (1 - t) * 2.5);
    });
  }

  /** Anel que cresce no chão. */
  function onda(p: THREE.Vector3, cor: number, tamanho: number, duracao: number, espera = 0) {
    const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, depthWrite: false });
    const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), material);
    m.position.copy(p).setY(CHAO + 0.15);
    const inteira = duracao + espera;
    soltarEfeito(m, inteira, (t) => {
      const s = Math.max(0, (t * inteira - espera) / duracao);
      m.scale.setScalar(0.01 + s * tamanho);
      material.opacity = s ? 1 - s : 0;
    });
  }

  /** Bola que rola do Croc até o rival, na Digestão do Tatu Rolimã. */
  function rolar(de: THREE.Vector3, ate: THREE.Vector3) {
    const bola = CRIAR_ALIADO.tatu();
    bola.grupo.scale.setScalar(0.85);
    const rumo = ate.clone().sub(de);
    bola.grupo.rotation.y = Math.atan2(-rumo.x, -rumo.z);
    soltarEfeito(bola.grupo, 0.5, (t) => {
      bola.grupo.position.copy(de).addScaledVector(rumo, t);
      bola.animar(0, t * rumo.length());
    });
  }

  const crocNaTela = (briga: Briga, lado: Lado) => {
    const croc = briga.lutadores.find((l) => l.tipo === 'croc' && l.lado === lado);
    return croc && atores.get(croc.id);
  };

  function engolir(comido: Ator | undefined, boca: Ator | undefined) {
    if (!comido || !boca) return;
    comido.engolidoPor = boca;
    comido.queda = 0.001;
  }

  function estouro(p: THREE.Vector3, cor: number, quantos: number, raio: number) {
    const nuvem = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true });
    const bolas = Array.from({ length: quantos }, (_, i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(raio * 0.6, 8, 6), material);
      const giro = (i / quantos) * Math.PI * 2;
      b.userData.rumo = new THREE.Vector3(Math.cos(giro), 0.7 + (i % 3) * 0.4, Math.sin(giro));
      nuvem.add(b);
      return b;
    });
    nuvem.position.copy(p);
    raio *= 0.6;
    soltarEfeito(nuvem, 0.45, (t) => {
      for (const b of bolas) b.position.copy(b.userData.rumo).multiplyScalar(t * raio * 9);
      material.opacity = 1 - t;
      nuvem.scale.setScalar(1 - t * 0.4);
    });
  }

  /** Uma fila de bolinhas que voa em arco de um para o outro: crocmas roubadas, vida sugada. */
  function chover(de: THREE.Vector3, ate: THREE.Vector3, cor: number, quantas: number) {
    for (let i = 0; i < quantas; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), new THREE.MeshBasicMaterial({ color: cor }));
      const espera = i * 0.06;
      const desvio = Math.sin(i * 2.4) * 0.7;
      m.visible = false;
      soltarEfeito(m, 0.5 + espera, (t) => {
        const x = (t * (0.5 + espera) - espera) / 0.5;
        m.visible = x > 0;
        if (x <= 0) return;
        m.position.lerpVectors(de, ate, x);
        m.position.x += Math.sin(x * Math.PI) * desvio;
        m.position.y += 0.6 + Math.sin(x * Math.PI) * 1.4;
      });
    }
  }

  /** Bocarra: dentes gigantes que se fecham em cima do alvo. */
  function mandibula(p: THREE.Vector3) {
    const boca = new THREE.Group();
    const pele = new THREE.MeshBasicMaterial({ color: 0x4d7d35, depthTest: false, transparent: true });
    const tinta = new THREE.MeshBasicMaterial({ color: 0x14201a, depthTest: false, transparent: true });
    const dente = new THREE.MeshBasicMaterial({ color: 0xfff4d6, depthTest: false, transparent: true });
    const metades = [1, -1].map((lado) => {
      const m = new THREE.Group();
      const arco = new THREE.Mesh(new THREE.CircleGeometry(1.15, 24, 0, Math.PI), pele);
      const contorno = new THREE.Mesh(new THREE.CircleGeometry(1.26, 24, 0, Math.PI), tinta);
      contorno.renderOrder = 21;
      arco.renderOrder = 22;
      m.add(contorno, arco);
      for (let i = 0; i < 6; i++) {
        const d = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.44, 3), dente);
        d.position.set((i - 2.5) * 0.37, -0.18, 0);
        d.rotation.z = Math.PI;
        d.renderOrder = 23;
        m.add(d);
      }
      if (lado < 0) m.rotation.z = Math.PI;
      boca.add(m);
      return m;
    });
    boca.position.copy(p).setY(CHAO + 0.5);
    boca.quaternion.copy(camera.quaternion);
    soltarEfeito(boca, 0.6, (t) => {
      // Abre, fecha de uma vez e some.
      const abertura = t < 0.35 ? 1.1 : Math.max(0.2, 1.1 - (t - 0.35) * 7);
      metades.forEach((m, i) => (m.position.y = (i ? -1 : 1) * abertura));
      boca.scale.setScalar(Math.min(1, t * 6));
      pele.opacity = dente.opacity = tinta.opacity = Math.min(1, (1 - t) * 3.5);
    });
  }

  /** Corte que risca o ar: as mordidas da Nina. */
  function risco(p: THREE.Vector3, cor: number, giro: number, tamanho: number) {
    const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthTest: false });
    const forma = new THREE.Shape([[-1, 0], [0, 0.13], [1, 0], [0, -0.05]].map(([x, y]) => new THREE.Vector2(x, y)));
    const m = new THREE.Mesh(new THREE.ShapeGeometry(forma), material);
    m.renderOrder = 22;
    m.position.copy(p);
    m.quaternion.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), giro));
    soltarEfeito(m, 0.28, (t) => {
      m.scale.set(tamanho * Math.min(1, t * 5), tamanho * (1 - t * 0.6), 1);
      material.opacity = 1 - t * t;
    });
  }

  /** Coluna de luz em quem soltou a skill. */
  function coluna(p: THREE.Vector3, cor: number) {
    const material = new THREE.MeshBasicMaterial({ color: cor, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const forma = new THREE.CylinderGeometry(1.25, 1, 1.7, 28, 1, true);
    // Preto somado não aparece: a luz some em cima.
    const alturas = forma.getAttribute('position');
    forma.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: alturas.count * 3 }, (_, i) => (alturas.getY(Math.floor(i / 3)) > 0 ? 0 : 1)), 3));
    const m = new THREE.Mesh(forma, material);
    m.position.copy(p).setY(CHAO + 0.85);
    soltarEfeito(m, 0.55, (t) => {
      m.scale.set(1 + t * 0.35, 1, 1 + t * 0.35);
      material.opacity = 0.55 * (1 - t);
    });
  }

  /** Risquinhos de vento atrás de quem está acelerado. */
  function vento(p: THREE.Vector3, cor: number, porte: number) {
    const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthWrite: false });
    const m = new THREE.Mesh(new THREE.TorusGeometry(porte, 0.035 * (0.6 + porte), 4, 14, 1.7).rotateX(-Math.PI / 2), material);
    m.rotation.y = Math.random() * Math.PI * 2;
    m.position.copy(p).setY(p.y + 0.15 + Math.random() * porte);
    soltarEfeito(m, 0.35, (t, dt) => {
      m.rotation.y += dt * 12;
      material.opacity = 0.85 * (1 - t);
    });
  }

  /** Água espirrando: bote da Famiranha ou alguém se afogando. */
  function agito(p: THREE.Vector3) {
    estouro(p.clone().setY(CHAO), 0xc9f5ec, 9, 0.13);
    onda(p, 0xe4fff6, 0.8, 0.5);
  }

  return {
    grupo,
    tremor: () => tremor,

    limpar() {
      tremor = 0;
      for (const a of atores.values()) {
        descartar(a.raiz);
        descartar(a.barra);
        if (a.rastro) descartar(a.rastro);
      }
      for (const e of efeitos) descartar(e.objeto);
      for (const e of escombros) descartar(e);
      escombros = [];
      for (const p of planos.values()) descartar(p.objeto);
      planos.clear();
      for (const p of pocas.values()) descartar(p);
      pocas.clear();
      atores.clear();
      efeitos = [];
    },

    /** Mostra onde a carta vai cair. ativo acende a sua metade. */
    mostrarPlano(plano: ({ tipo: CartaId } & Ponto) | null, ativo: boolean) {
      metade.visible = ativo;
      if (plano && !planos.has(plano.tipo)) planos.set(plano.tipo, criarPlano(plano.tipo));
      for (const [tipo, p] of planos) {
        p.objeto.visible = tipo === plano?.tipo;
        if (plano) p.objeto.position.set(plano.x, alturaDoChao(plano), plano.z);
      }
    },

    /** alvo é quem o Croc persegue. toque são os aliados em que dá para tocar agora. */
    marcar(alvo: number | null, toque: { id: number; premio: { ganhou: number; curou: number } | null }[], tempo: number) {
      const por = (marca: THREE.Mesh, id: number | null | undefined) => {
        const ator = id == null ? undefined : atores.get(id);
        marca.visible = !!ator && !ator.queda;
        if (!ator) return;
        marca.position.copy(ator.raiz.position).setY(CHAO + 0.12);
        marca.rotation.y = tempo * 1.5;
        marca.userData.porte = ator.croc ? 1 : 0.62;
        marca.scale.setScalar(marca.userData.porte);
      };
      por(marcaDoAlvo, alvo);
      while (destaques.length < toque.length) {
        const novo = marcador(0x9cff4a);
        destaques.push(novo);
        grupo.add(novo);
      }
      destaques.forEach((m, i) => {
        por(m, toque[i]?.id);
        m.scale.setScalar((1.05 + Math.sin(tempo * 8) * 0.12) * (m.userData.porte ?? 1));
      });
      // Quanto cada um vale agora, em cima dele. Arredondado, para não desenhar um número novo a cada golpe.
      const linhas = toque.flatMap(({ id, premio }) => (premio ? [
        { id, texto: `dano +${Math.round(premio.ganhou / 5) * 5}`, cor: '#ffd23f', alto: 1.25 },
        // Com o Croc inteiro, não há o que curar.
        ...(premio.curou >= 5 ? [{ id, texto: `vida +${Math.round(premio.curou / 10) * 10}`, cor: '#9cff4a', alto: 0.85 }] : []),
      ] : []));
      while (etiquetas.length < linhas.length) {
        const nova = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false }));
        nova.renderOrder = 21;
        nova.scale.set(1.5, 0.75, 1);
        etiquetas.push(nova);
        grupo.add(nova);
      }
      etiquetas.forEach((s, i) => {
        const ator = linhas[i] && atores.get(linhas[i].id);
        s.visible = !!ator && !ator.queda;
        if (!ator) return;
        const { texto, cor, alto } = linhas[i];
        const textura = texturaDeTexto(texto, cor);
        if (s.material.map !== textura) {
          s.material.map = textura;
          s.material.needsUpdate = true;
        }
        s.position.copy(ator.raiz.position);
        s.position.y += alto;
      });
    },

    receber(eventos: EventoDePartida[], briga: Briga) {
      for (const e of eventos) {
        if (e.tipo === 'entrou') {
          const l = briga.lutadores.find((x) => x.id === e.quem);
          if (l) (atores.get(l.id) ?? criarAtor(l)).entrada = 1;
          continue;
        }
        if (e.tipo === 'crocmas') {
          const ator = crocNaTela(briga, e.lado);
          if (ator) numero(`+${e.quanto}`, '#ffd23f', ator.raiz.position.clone().add(new THREE.Vector3(0.9, 0.7, 0)), 0.65);
          continue;
        }
        if (e.tipo === 'mare' || e.tipo === 'furia' || e.tipo === 'fim') continue;
        if (e.tipo === 'devorou') {
          const boca = crocNaTela(briga, e.lado);
          engolir(atores.get(e.quem), boca);
          if (boca) {
            numero(`+${e.ganhou}`, '#ffd23f', boca.raiz.position.clone().add(new THREE.Vector3(-0.9, 0.9, 0)), 0.75);
            if (e.curou) numero(`+${e.curou}`, '#9cff4a', boca.raiz.position.clone().add(new THREE.Vector3(0.9, 0.9, 0)), 0.6);
          }
          continue;
        }
        if (e.tipo === 'engoliu') {
          const comido = atores.get(e.quem);
          if (comido) mandibula(comido.raiz.position);
          engolir(comido, crocNaTela(briga, e.lado));
          tremer(0.5);
          continue;
        }
        if (e.tipo === 'atingiu') {
          const ator = atores.get(e.em);
          if (!ator) continue;
          ator.dor = 1;
          numero(e.dano ? String(e.dano) : 'errou', '#fff3dc', ator.raiz.position.clone().setY(CHAO + 1.1), 0.8);
          continue;
        }
        if (e.tipo === 'skill') {
          const ator = crocNaTela(briga, e.lado);
          const outro = crocNaTela(briga, e.lado === 'jogador' ? 'rival' : 'jogador');
          if (!ator) continue;
          const p = ator.raiz.position;
          coluna(p, COR_DA_SKILL[e.croc]);
          if (e.croc === 'mike') {
            for (let i = 0; i < 5; i++) onda(p, i % 2 ? 0x4be8ff : 0xff5fc4, 20, 0.8, i * 0.16);
            tremer(1);
          } else onda(p, COR_DA_SKILL[e.croc], 3, 0.5);
          if (e.croc === 'nina') {
            estouro(p.clone().setY(CHAO + 0.4), 0x15151c, 16, 0.26);
            onda(p, 0xdfeaf5, 2.2, 0.6, 0.08);
          }
          if (e.croc === 'tony') for (let i = 0; i < 4; i++) vento(p, 0xffe08a, 0.8 + i * 0.15);
          if (!outro) continue;
          const [de, ate] = [outro.raiz.position.clone(), p.clone()];
          if (e.digerido === 'tatu') {
            rolar(ate, de);
            tremer(0.5);
          }
          if (e.digerido === 'lontrombadinha') chover(de, ate, 0xffd23f, 6);
          if (e.digerido === 'sanguessuga') chover(de, ate, 0xff4d6d, 9);
          continue;
        }
        if (e.tipo === 'curou') {
          const ator = atores.get(e.em);
          if (!ator || !e.quanto) continue;
          numero(`+${e.quanto}`, '#9cff4a', ator.raiz.position.clone().setY(CHAO + (ator.croc ? 1.2 : 0.65)), ator.croc ? 0.7 : 0.45);
          onda(ator.raiz.position, 0x9cff4a, 1, 0.4);
          continue;
        }
        if (e.tipo === 'puxou') {
          const [quem, puxado] = [atores.get(e.de), atores.get(e.quem)];
          if (quem && puxado) fio(quem.raiz.position.clone(), puxado.raiz.position.clone());
          if (puxado) puxado.dor = 0.6;
          continue;
        }
        if (e.tipo === 'afogou') {
          const ator = atores.get(e.quem);
          if (!ator) continue;
          ator.afogou = true;
          agito(ator.raiz.position);
          continue;
        }
        if (e.tipo === 'cresceu') {
          const ator = atores.get(e.quem);
          if (ator?.raiz.visible) numero(`dano +${e.quanto}`, '#ff8d7a', ator.raiz.position.clone().setY(CHAO + 0.75), 0.42);
          continue;
        }
        if (e.tipo === 'golpe') {
          const quem = atores.get(e.de);
          const alvo = atores.get(e.em);
          if (quem) quem.golpe = 1;
          if (!alvo) continue;
          // O pescoço do Croc vai até quem ele morde.
          if (quem?.croc) quem.bote = THREE.MathUtils.clamp(quem.raiz.position.distanceTo(alvo.raiz.position) - 0.75, 0.3, 1.3) / quem.raiz.scale.x;
          if (quem?.canhao) {
            const boca = quem.raiz.position.clone();
            const rumo = alvo.raiz.position.clone().sub(boca).setY(0).normalize();
            boca.addScaledVector(rumo, 0.5).setY(CHAO + 0.5);
            voar(boca, alvo.raiz.position.clone(), 0x2a211c, 0.11, 0.16);
            estouro(boca.clone().setY(CHAO + 0.95), 0xffc46a, 5, 0.07);
          }
          if (briga.lutadores.find((l) => l.id === e.de)?.tipo === 'coachmingo' && quem) {
            voar(quem.raiz.position.clone(), alvo.raiz.position.clone(), 0xff7fb0, 0.14, 0.18);
          }
          if (e.dano === 0) {
            numero('errou', '#cfe9ff', alvo.raiz.position.clone().setY(CHAO + 1), 0.45);
            continue;
          }
          alvo.dor = 1;
          const doJogador = briga.lutadores.find((l) => l.id === e.de)?.lado === 'jogador';
          const p = alvo.raiz.position.clone();
          p.x += ((e.de % 5) - 2) * 0.12;
          p.y += alvo.croc ? 0.9 : 0.45;
          numero(String(e.dano), doJogador ? '#fff3dc' : '#ffb39e', p, 0.36 + e.dano / 320);
          estouro(p, 0xfff3dc, 5, 0.07);
          // Durante o Bote, cada golpe da Nina é uma mordida.
          if (briga.lutadores.find((l) => l.id === e.de)?.bote) {
            for (const giro of [0.7, -0.6]) risco(p, 0xeaf4ff, giro + (Math.random() - 0.5) * 0.4, 1.7);
            tremer(0.35);
          }
          if (e.trombada) {
            tremer(0.7);
            onda(p, 0xffd23f, 2.2, 0.45);
            estouro(p, 0xffd23f, 16, 0.16);
          }
        } else {
          const ator = atores.get(e.quem);
          if (!ator) continue;
          ator.queda = 0.001;
          if (ator.canhao) {
            tremer(0.8);
            const resto = criarEscombros(ator.lado);
            resto.position.copy(ator.raiz.position);
            escombros.push(resto);
            grupo.add(resto);
            onda(ator.raiz.position, 0xf1dcb4, 2, 0.5);
            estouro(ator.raiz.position.clone().setY(CHAO + 0.6), 0xb98a5a, 16, 0.24);
          }
          if (ator.croc) {
            tremer(1.4);
            for (let i = 0; i < 3; i++) onda(ator.raiz.position, 0xffd23f, 5, 0.7, i * 0.15);
          }
          if (!ator.afogou) estouro(ator.raiz.position.clone().setY(CHAO + 0.4), 0xf1dcb4, 10, ator.croc ? 0.32 : 0.18);
        }
      }
    },

    /** tamanhos: o quanto cada Croc cresceu. altura: a da água. brilhos: o quanto as luzes de cada Croc acendem. */
    animar(briga: Briga, tempo: number, dt: number, tamanhos: Record<Lado, number>, altura: number, brilhos: Record<Lado, number>) {
      const suave = 1 - Math.exp(-dt * 18);
      tremor = Math.max(0, tremor - dt * 2.2);
      proximoSinal -= dt;
      if (proximoSinal <= 0) {
        proximoSinal = 0.22;
        for (const l of briga.lutadores) {
          const a = atores.get(l.id);
          if (!a?.raiz.visible) continue;
          const naManobra = briga.lutadores.some((c) => c.lado === l.lado && c.esquiva > 0);
          const { croc, aliados } = briga.reforco[l.lado];
          if (naManobra) vento(a.raiz.position, 0xffe08a, a.croc ? 0.9 : 0.4);
          if (a.croc ? croc > 0 : aliados > 0) onda(a.raiz.position, a.croc ? 0xff5a3c : 0xff86c0, a.croc ? 1.5 : 0.7, 0.4);
        }
      }
      const vivos = new Set<number>();
      for (const l of briga.lutadores) {
        vivos.add(l.id);
        const a = atores.get(l.id) ?? criarAtor(l);
        const p = a.raiz.position;
        if (a.cadeado) a.cadeado.visible = crocProtegido(briga, l.lado);
        a.estrelas.visible = l.atordoado > 0;
        a.estrelas.rotation.y = tempo * 5;
        a.bolha.visible = l.escudo > 0;
        if (a.croc) {
          const alvoDeEscala = tamanhos[l.lado] * a.base;
          a.raiz.scale.setScalar(THREE.MathUtils.lerp(a.raiz.scale.x, alvoDeEscala, suave * 0.4));
        }
        // Bote: ela derrete numa poça, desliza e só sai para morder.
        const submersa = !!l.bote && l.bote.fase !== 'mordendo';
        const nadando = escondido(l) && l.entrando <= 0;
        a.raiz.visible = a.barra.visible = !submersa && !nadando;
        if (a.rastro) {
          a.rastro.visible = nadando;
          a.rastro.position.set(p.x, altura + ALTURA_DO_RASTRO, p.z);
          a.rastro.rotation.y = a.corpo.rotation.y;
          const pulso = 1 + Math.sin(tempo * 6 + l.id) * 0.14;
          a.rastro.scale.set(pulso, 1, pulso);
        }
        let poca = pocas.get(l.id);
        if (l.bote && !poca) pocas.set(l.id, (poca = criarPoca()));
        if (poca) {
          poca.visible = submersa;
          poca.position.set(l.x, CHAO + 0.1, l.z);
          poca.scale.setScalar(1 + Math.sin(tempo * 9) * 0.06);
        }
        if (l.bote) p.set(l.x, CHAO, l.z);
        const dx = (l.x - p.x) * suave;
        const dz = (l.z - p.z) * suave;
        p.x += dx;
        p.z += dz;
        // Na areia ele pisa mais baixo; a Famiranha, quando volta do bote, na altura da água.
        const solo = l.nada && l.salto?.fase !== 'encalhado' && alturaDoChao(l) < 0 ? altura : alturaDoChao(l);
        p.y += (solo - p.y) * suave;
        const passo = Math.hypot(dx, dz);
        a.andado += passo;
        // Parado, olha para o alvo. Andando, olha para onde vai.
        const alvo = briga.lutadores.find((o) => o.id === l.alvo);
        let giro = l.lado === 'jogador' ? 0 : Math.PI;
        if (passo > dt * 0.4) giro = Math.atan2(-dx, -dz);
        else if (alvo) giro = Math.atan2(l.x - alvo.x, l.z - alvo.z);
        // Na guarita, só o canhão gira.
        const gira = a.canhao ?? a.corpo;
        const falta = Math.atan2(Math.sin(giro - gira.rotation.y), Math.cos(giro - gira.rotation.y));
        // Na Manobra, ele gira em cima da prancha.
        gira.rotation.y += l.esquiva > 0 ? dt * 11 : falta * (1 - Math.exp(-dt * 12));
        if (l.nada && !!l.salto !== a.saltando) {
          a.saltando = !!l.salto;
          agito(p);
        }
        const parte = Math.max(0.001, l.vida / l.vidaMaxima);
        const largura = a.recheio.userData.largura as number;
        a.recheio.scale.x = largura * parte;
        a.vida?.mostrar(l.vida);
        a.recheio.position.x = (-largura * (1 - parte)) / 2;
      }

      const escuro = briga.lutadores.some((l) => l.bote) ? 0.62 : 0;
      const veu = sombra.material as THREE.MeshBasicMaterial;
      veu.opacity += (escuro - veu.opacity) * (1 - Math.exp(-dt * 8));
      sombra.visible = veu.opacity > 0.01;
      sombra.quaternion.copy(camera.quaternion);

      for (const [id, a] of atores) {
        a.mastigada = Math.max(0, a.mastigada - dt * 2.5);
        a.golpe = Math.max(0, a.golpe - dt * 5);
        a.dor = Math.max(0, a.dor - dt * 6);
        a.boneco.animar(tempo + id, a.andado, { golpe: a.golpe, mastigada: a.mastigada });
        const bote = Math.sin(a.golpe * Math.PI) * a.bote;
        a.corpo.position.set(-Math.sin(a.corpo.rotation.y) * bote, bote * 0.3, -Math.cos(a.corpo.rotation.y) * bote);
        const salto = briga.lutadores.find((l) => l.id === id)?.salto;
        if (salto?.fase === 'encalhado') a.corpo.rotation.z = Math.sin(tempo * 22) * 0.5;
        else if (salto) {
          a.corpo.rotation.z = 0;
          const { ida, volta } = CONFIG.salto;
          const t = Math.min(1, salto.tempo / (salto.fase === 'indo' ? ida : volta));
          a.corpo.position.y += Math.sin(t * Math.PI) * (salto.fase === 'indo' ? 0.9 : 1.1);
        }
        if (a.entrada > 0) {
          a.entrada = Math.max(0, a.entrada - dt * 3.2);
          a.corpo.position.y += (a.entrada ** 2 * 3.5) / a.base;
          if (a.entrada === 0) {
            a.dor = 0.9;
            estouro(a.raiz.position.clone().setY(CHAO + 0.2), 0xe8cf9a, 8, 0.12);
          }
        }
        a.corpo.scale.set(1 + a.dor * 0.14, 1 - a.dor * 0.16, 1 + a.dor * 0.14);
        for (const m of a.materiais) {
          m.emissive.setHex(a.dor > 0 ? 0xffffff : m.userData.brilho.cor);
          m.emissiveIntensity = a.dor > 0 ? a.dor * 0.7 : m.userData.brilho.forca * (a.croc ? brilhos[a.lado] : 1);
        }
        a.barra.quaternion.copy(camera.quaternion);
        // A do Croc rival fica aos pés dele: em cima, o topo da tela cobriria.
        const aosPes = a.croc && a.lado === 'rival';
        a.barra.position.copy(a.raiz.position).add(new THREE.Vector3(0, aosPes ? 0 : a.croc ? 1.62 : a.canhao ? 1.72 : 0.78, aosPes ? 0.85 : 0));
        if (a.mastigada > 0) {
          const m = Math.abs(Math.sin(a.mastigada * Math.PI * 3)) * a.mastigada;
          a.corpo.scale.x *= 1 + m * 0.22;
          a.corpo.scale.z *= 1 + m * 0.22;
          a.corpo.scale.y *= 1 - m * 0.2;
        }
        if (vivos.has(id)) continue;
        if (a.rastro) descartar(a.rastro);
        a.rastro = null;
        a.raiz.visible = true;
        if (a.engolidoPor) {
          // Voa em arco para dentro da boca.
          a.queda = Math.min(1, a.queda + dt * 2.6);
          a.barra.visible = false;
          a.raiz.position.lerp(a.engolidoPor.raiz.position, a.queda ** 2);
          a.corpo.position.y = Math.sin(a.queda * Math.PI) * 2 + a.queda * 1.2;
          a.corpo.rotation.x = a.queda * 7;
          a.raiz.scale.setScalar(a.base * (1 - a.queda * 0.75));
          if (a.queda >= 1) {
            a.engolidoPor.mastigada = 1;
            estouro(a.engolidoPor.raiz.position.clone().setY(CHAO + 0.8), 0x9cff4a, 9, 0.14);
            descartar(a.raiz);
            descartar(a.barra);
            atores.delete(id);
          }
          continue;
        }
        a.queda = Math.min(1, a.queda + dt * (a.croc ? 1 : 3.5));
        a.barra.visible = false;
        a.corpo.rotation.z = a.queda * 1.4;
        if (a.afogou) a.corpo.position.y -= a.queda * 1.6;
        a.estrelas.visible = a.bolha.visible = false;
        if (!a.croc) a.raiz.scale.setScalar(a.base * (1 - a.queda));
        if (a.queda >= 1 && !a.croc) {
          descartar(a.raiz);
          descartar(a.barra);
          atores.delete(id);
        }
      }

      efeitos = efeitos.filter((e) => {
        e.idade += dt;
        if (e.idade >= e.duracao) {
          descartar(e.objeto);
          return false;
        }
        e.mover(e.idade / e.duracao, dt);
        return true;
      });
    },
  };
}
