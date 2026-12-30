import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId, type GuardaId } from '../config';
import { crocDeFolga, escondido, velocidadeAgora, type Briga, type Lado, type Lutador } from '../logica/briga';
import type { Mare } from '../logica/mare';
import type { EventoDePartida } from '../logica/partida';
import { alturaDoChao, type Ponto } from '../logica/terreno';
import { CRIAR_ALIADO } from './aliados';
import { criarArea } from './area';
import { criarAlcance, criarMagias } from './magias';
import { CRIAR_CROC } from './crocs';
import type { Boneco } from './boneco';
import { criarEscombros, criarGuarita, criarProjetil } from './guarita';
import { Movimento } from './movimento';

export const COR_DO_LADO: Record<Lado, number> = { jogador: 0x3fd0ff, rival: 0xff5a3c };

interface Ator {
  boneco: Boneco;
  /** Tudo que se inclina e pula no golpe. O anel fica fora, parado no chão. */
  corpo: THREE.Group;
  raiz: THREE.Group;
  /** Círculo da cor do time, no chão. */
  anel: THREE.Mesh;
  /** Escala que deixa o boneco no tamanho certo. */
  base: number;
  lado: Lado;
  barra: THREE.Group;
  recheio: THREE.Mesh;
  materiais: THREE.MeshStandardMaterial[];
  croc: boolean;
  /** O animal de cima da guarita: gira sozinho, com a torre parada. */
  guarda: THREE.Object3D | null;
  /** Qual animal guarda a torre: diz o que ele joga. */
  bicho: GuardaId | null;
  /** Altura de quem voa. */
  voo: number;
  /** Altura da barra de vida, em unidades da arena. */
  topo: number;
  /** De 0, na briga, a 1, de folga. */
  folga: number;
  /** De 0, sólido, a 1, invisível. */
  fantasma: number;
  /** Até onde o corpo se joga no golpe. O Croc estica o pescoço até o alvo. */
  bote: number;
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
  /** Interrogação de quem perdeu o alvo de vista. */
  duvida: THREE.Sprite;
  /** Rastro na água de quem anda escondido. */
  rastro: THREE.Group | null;
  vida: { mostrar(valor: number): void } | null;
  /** A base de movimento nova. null em quem ainda se mexe do jeito antigo. */
  mov: Movimento | null;
  /** Segundos até a próxima poeira de quem está rolando. */
  poeiraEm: number;
}

interface Efeito {
  objeto: THREE.Object3D;
  idade: number;
  duracao: number;
  mover(t: number, dt: number): void;
}

/** Altura do voo, em unidades da arena. */
const VOO = 0.75;
/** O golpe só dá para prever em quem age: atordoado, perdido ou arrastado não arma nada. */
function segundosAteBater(l: Lutador, alvo: Lutador | undefined, ritmo: number): number | null {
  // Rodando no lugar, ainda falta disparar.
  if (!alvo || l.corrida?.fase === 'girando' || l.atordoado > 0 || l.perdido > 0 || l.entrando > 0 || l.arrasto || l.salto || l.bote) return null;
  const longe = Math.max(0, Math.hypot(l.x - alvo.x, l.z - alvo.z) - alvo.raio - l.alcance);
  return Math.max(l.recarga, longe / Math.max(0.01, velocidadeAgora(l))) / ritmo;
}

/** O chão das ilhas. */
const CHAO = 0;
const LARGURA_DO_CROC = CONFIG.tela.larguraDoCroc;

/** Quem sai do tamanho comum. O Morceco é largo só por causa das asas. */
const PORTE: Partial<Record<Lutador['tipo'], number>> = { patinho: 0.6, patinhos: 1.35, morceco: 1.75, tatu: 1.25, caranguarda: 1.4, lontrombadinha: 1.12, vagaflash: 1.2, cigarrock: 0.9 };

/** Quanto encolher cada boneco para o Croc ter a largura pedida e o aliado caber em metade dela. */
function escalaDe(tipo: Lutador['tipo'], boneco: Boneco): number {
  const m = new THREE.Box3().setFromObject(boneco.grupo).getSize(new THREE.Vector3());
  // Os Crocs altos e magros e os baixos e largos ficam com o mesmo porte.
  if (tipo === 'guarita') return 1;
  if (tipo === 'croc') return LARGURA_DO_CROC / Math.sqrt(m.x * m.y);
  return (LARGURA_DO_CROC / 2 / Math.max(m.x, m.y)) * (PORTE[tipo] ?? 1);
}
const COR_DA_SKILL: Record<CrocId, number> = { croc: 0x9cff4a, harry: 0xffc22e, mike: 0xff5fc4, tony: 0xffa64a, nina: 0xcfe2f5 };
/** Quanto a barbatana e as ondinhas ficam acima da água. */
const ALTURA_DO_RASTRO = 0.02;
const plano = new THREE.PlaneGeometry(1, 1);
/** Uma bolinha de poeira, a mesma para todas. */
const forma = new THREE.IcosahedronGeometry(1, 1);
forma.userData.fixa = true;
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

type Plano = { tipo: CartaId } & Ponto;

/** Relógio em cima de quem espera crocmas: a fatia dourada fecha a volta quando dá para pagar. */
function criarRelogio() {
  const grupo = new THREE.Group();
  const FATIAS = 60;
  const disco = (raio: number, cor: number, ordem: number, geo: THREE.BufferGeometry = new THREE.CircleGeometry(raio, 40)) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: cor, depthTest: false, transparent: true, side: THREE.DoubleSide }));
    m.renderOrder = ordem;
    grupo.add(m);
  };
  const fatia = new THREE.RingGeometry(0, 0.27, FATIAS, 1, Math.PI / 2, -Math.PI * 2);
  disco(0.37, 0x1d1510, 26);
  disco(0.32, 0xfff3dc, 27);
  disco(0.27, 0x5b4632, 28);
  disco(0.27, 0xffc62e, 29, fatia);
  grupo.visible = false;
  return { grupo, encher: (parte: number) => fatia.setDrawRange(0, Math.round(parte * FATIAS) * 6) };
}

function descartar(objeto: THREE.Object3D) {
  objeto.removeFromParent();
  objeto.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      // As dos bonecos são de todas as cópias.
      if (o.geometry !== plano && !o.geometry.userData.fixa) o.geometry.dispose();
      if (o.userData.contorno) return;
      const material = o.material as THREE.MeshBasicMaterial;
      if (material.map && !material.map.userData.fixa) material.map.dispose();
      material.dispose();
    } else if (o instanceof THREE.Sprite) o.material.dispose();
  });
}

/** Desenha os lutadores da briga e os efeitos. Só lê a lógica, nunca muda nada nela. selos são os símbolos das skills. */
export function criarCampo(camera: THREE.Camera, crocDe: (lado: Lado) => CrocId, selos: Record<string, string>) {
  const texturasDosSelos = new Map<CrocId, THREE.Texture>();
  // Carregadas já na abertura: a foto precisa estar pronta quando a skill sair.
  for (const id of Object.keys(CONFIG.crocs) as CrocId[]) {
    const textura = new THREE.TextureLoader().load(selos[`skill-${id}`]);
    textura.colorSpace = THREE.SRGBColorSpace;
    texturasDosSelos.set(id, textura);
  }
  const seloDe = (croc: CrocId) => texturasDosSelos.get(croc)!;
  let negado = 0;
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
  const planos = new Map<CartaId, ReturnType<typeof criarPlano>>();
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
  const area = criarArea();
  let esperando: ({ tipo: CartaId } & ReturnType<typeof criarPlano>) | null = null;
  const relogio = criarRelogio();
  grupo.add(area.folha, relogio.grupo, marcaDoAlvo);

  const magias = criarMagias({ camera, soltar: soltarEfeito, tremer });
  let alturaDaAgua = 0;

  function criarPlano(tipo: CartaId) {
    const objeto = new THREE.Group();
    const boneco = CRIAR_ALIADO[tipo]();
    const materiais = new Set<THREE.Material>();
    boneco.grupo.scale.setScalar(escalaDe(tipo, boneco));
    if (CONFIG.cartas[tipo].magia) {
      objeto.add(criarAlcance(tipo), boneco.grupo);
      grupo.add(objeto);
      return { objeto, boneco, materiais };
    }
    if (CONFIG.cartas[tipo].voa) boneco.grupo.position.y = VOO;
    objeto.add(boneco.grupo);
    boneco.grupo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      if (o.userData.contorno) {
        o.visible = false;
        return;
      }
      o.castShadow = false;
      Object.assign(o.material, { transparent: true, opacity: 0.6 });
      materiais.add(o.material);
    });
    const anel = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.38, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xfff3dc }),
    );
    anel.position.y = 0.05;
    objeto.add(anel);
    grupo.add(objeto);
    return { objeto, boneco, materiais };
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

  function criarAtor(l: Lutador, briga: Briga): Ator {
    const croc = l.tipo === 'croc';
    const lugar = briga.lutadores.filter((o) => o.tipo === 'guarita' && o.lado === l.lado).findIndex((o) => o.id === l.id);
    const bicho: GuardaId | null = l.tipo === 'guarita' ? CONFIG.crocs[crocDe(l.lado)].guardas[lugar % 2] as GuardaId : null;
    const boneco = l.tipo === 'croc' ? CRIAR_CROC[crocDe(l.lado)]() : l.tipo === 'guarita' ? criarGuarita(l.lado, bicho!) : CRIAR_ALIADO[l.tipo]();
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
    // O guarda já começa virado para o outro lado do mapa.
    const guarda = boneco.grupo.getObjectByName('guarda');
    if (guarda && l.lado === 'rival') guarda.rotation.y = Math.PI;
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
    const duvida = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaDeTexto('?', '#d8ecff'), depthTest: false }));
    duvida.renderOrder = 18;
    duvida.visible = false;
    grupo.add(duvida);
    raiz.add(estrelas, bolha);
    const rastro = l.nada ? criarRastro(l.lado) : null;
    if (rastro) grupo.add(rastro);
    grupo.add(raiz, barra);
    const ator: Ator = { base, lado: l.lado, boneco, corpo, raiz, anel, barra, recheio, materiais: [...materiais], croc, andado: 0, golpe: 0, dor: 0, queda: 0, entrada: 0, engolidoPor: null, mastigada: 0, afogou: false, saltando: false, guarda: boneco.grupo.getObjectByName('guarda') ?? null, bicho, voo: l.voa ? VOO / base : 0, topo: boneco.jeito ? Math.max(0.78, new THREE.Box3().setFromObject(boneco.grupo).max.y * base + 0.08) : 0.78, folga: croc && crocDeFolga(briga, l.lado) ? 1 : 0, fantasma: 0, duvida, bote: croc ? 0.3 : guarita ? 0 : 0.1, estrelas, bolha, rastro, vida: croc ? criarNumeroDeVida(barra) : null, mov: boneco.jeito ? new Movimento(boneco.jeito, l.x, l.z, corpo.rotation.y, base) : null, poeiraEm: 0 };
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

  /** Fio do gancho: segue os dois até o puxado chegar. */
  function fio(de: Ator, quem: Ator) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.06, 1).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xffb21f }),
    );
    soltarEfeito(m, 0.6, () => {
      const rumo = quem.raiz.position.clone().sub(de.raiz.position);
      m.position.copy(de.raiz.position).setY(CHAO + 0.4);
      m.rotation.y = Math.atan2(rumo.x, rumo.z);
      m.scale.z = Math.max(0.01, rumo.length());
      m.visible = rumo.length() > 1.1;
    });
  }

  /** O que o guarda da torre joga, girando do mirante até o alvo. */
  function arremessar(bicho: GuardaId, de: THREE.Vector3, ate: THREE.Vector3) {
    const m = criarProjetil(bicho);
    soltarEfeito(m, 0.24, (t) => {
      m.position.lerpVectors(de, ate, t);
      m.position.y += Math.sin(t * Math.PI) * 0.3;
      if (bicho === 'corujao') {
        m.quaternion.copy(camera.quaternion);
        m.scale.setScalar(0.7 + t * 1.1);
      } else m.rotation.set(t * 9, t * 6, t * 11);
    });
  }

  /** O símbolo da skill estoura em cima de quem usou. */
  function selo(p: THREE.Vector3, croc: CrocId) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: seloDe(croc), depthTest: false }));
    s.renderOrder = 24;
    soltarEfeito(s, 1, (t) => {
      s.position.set(p.x, p.y + 1.5 + t * 0.35, p.z);
      const e = 1.45 * (t < 0.14 ? (t / 0.14) * 1.25 : t < 0.26 ? 1.25 - ((t - 0.14) / 0.12) * 0.25 : 1);
      s.scale.set(e, e, 1);
      s.material.opacity = Math.min(1, (1 - t) * 4);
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

  /** Bola que rola do Croc até o rival, no Repeteco do Tatu Rolimã. */
  function rolar(de: THREE.Vector3, ate: THREE.Vector3) {
    const bola = CRIAR_ALIADO.tatu();
    bola.grupo.scale.setScalar(0.85);
    const rumo = ate.clone().sub(de);
    bola.grupo.rotation.y = Math.atan2(-rumo.x, -rumo.z);
    soltarEfeito(bola.grupo, 0.5, (t) => {
      bola.grupo.position.copy(de).addScaledVector(rumo, t);
      bola.animar(0, t * rumo.length() / 0.85, { enrolado: true });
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

  /** Bola de luz que abre e some: flash do Vagaflash e raio batendo. */
  function clarao(p: THREE.Vector3, tamanho: number, cor = 0xfffbe0) {
    const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthTest: false });
    const m = new THREE.Mesh(new THREE.CircleGeometry(1, 24), material);
    const pontas = new THREE.Mesh(new THREE.CircleGeometry(1.5, 4), material);
    const outras = new THREE.Mesh(new THREE.CircleGeometry(1.5, 4).rotateZ(Math.PI / 4), material);
    pontas.scale.x = outras.scale.x = 0.22;
    const g = new THREE.Group();
    g.add(m, pontas, outras);
    for (const x of [m, pontas, outras]) x.renderOrder = 21;
    g.position.copy(p);
    g.quaternion.copy(camera.quaternion);
    soltarEfeito(g, 0.24, (t) => {
      g.scale.setScalar(tamanho * (0.35 + t * 0.65));
      material.opacity = 0.9 * (1 - t);
    });
  }

  /** Fumaça de fantasma, de onde a Nina some e onde ela aparece. */
  function fumaca(p: THREE.Vector3) {
    for (let i = 0; i < 9; i++) {
      const material = new THREE.MeshBasicMaterial({ color: i % 3 ? 0xdcebff : 0x9fb6dd, transparent: true, depthWrite: false });
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.2 + (i % 3) * 0.07, 10, 8), material);
      const a = (i / 9) * Math.PI * 2;
      soltarEfeito(m, 0.75, (t) => {
        m.position.set(p.x + Math.cos(a) * (0.25 + t * 0.6), CHAO + 0.3 + (i % 4) * 0.22 + t * 0.7, p.z + Math.sin(a) * (0.25 + t * 0.6));
        m.scale.setScalar(1 + t * 0.6);
        material.opacity = 0.75 * (1 - t);
      });
    }
  }

  /** Três arcos de som do Morceco até o alvo. */
  function grito(quem: Ator, alvo: Ator) {
    const de = quem.raiz.position.clone().setY(CHAO + quem.voo * quem.base + 0.35);
    const ate = alvo.raiz.position.clone().setY(CHAO + 0.4 + alvo.voo * alvo.base);
    for (let i = 0; i < 3; i++) {
      const material = new THREE.MeshBasicMaterial({ color: 0xd59bff, transparent: true, depthWrite: false });
      const m = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 22), material);
      m.visible = false;
      soltarEfeito(m, 0.34, (t) => {
        const x = t * 1.5 - i * 0.22;
        m.visible = x > 0 && x < 1;
        m.position.lerpVectors(de, ate, x);
        m.quaternion.copy(camera.quaternion);
        m.scale.setScalar(0.5 + x * 2);
        material.opacity = 1 - x * 0.6;
      });
    }
    onda(ate, 0xc77dff, CONFIG.cartas.morceco.area + 0.2, 0.35, 0.2);
  }

  /** Deixa o boneco meio invisível. O contorno é de todas as cópias, então some inteiro. */
  function transparecer(a: Ator) {
    const some = a.fantasma > 0.01;
    if (!some && !a.materiais[0]?.transparent) return;
    for (const m of a.materiais) {
      if (m.transparent !== some) m.needsUpdate = true;
      m.transparent = some;
      m.opacity = 1 - a.fantasma;
    }
    a.boneco.grupo.traverse((o) => {
      if (o.userData.contorno) o.visible = !some;
      else if (o instanceof THREE.Mesh) o.castShadow = !some;
    });
  }

  /** Poeira baixa que sai para os lados: pouso, freada e corrida. */
  function poeira(p: THREE.Vector3, quantas: number, tamanho: number, para = 0, abre = Math.PI) {
    const material = new THREE.MeshBasicMaterial({ color: 0xf1dcb4, transparent: true, depthWrite: false });
    const nuvem = new THREE.Group();
    for (let i = 0; i < quantas; i++) {
      const b = new THREE.Mesh(forma, material);
      const a = para + (quantas > 1 ? (i / (quantas - (abre < Math.PI ? 1 : 0))) * 2 - 1 : 0) * abre;
      b.userData.rumo = [Math.sin(a), Math.cos(a), 0.8 + (i % 3) * 0.2];
      nuvem.add(b);
    }
    nuvem.position.copy(p);
    soltarEfeito(nuvem, 0.42, (t) => {
      const longe = 1 - (1 - t) ** 3;
      for (const b of nuvem.children) {
        const [x, z, porte] = b.userData.rumo;
        b.position.set(x * longe * tamanho * 3.2, (0.35 + longe * 0.6) * tamanho, z * longe * tamanho * 3.2);
        b.scale.setScalar(tamanho * porte * (0.5 + longe * 0.7) * (1 - t * 0.5));
      }
      material.opacity = 0.75 * (1 - t);
    });
  }

  /** Quem usa a base nova é jogado para longe de quem bateu. */
  function levar(alvo: Ator, de: THREE.Vector3 | null, forca = 1) {
    alvo.dor = 1;
    const p = alvo.raiz.position;
    alvo.mov?.apanhou(de ? p.x - de.x : 0, de ? p.z - de.z : 0, forca);
  }

  /** Água espirrando: bote da Famiranha ou alguém se afogando. */
  function agito(p: THREE.Vector3) {
    estouro(p.clone().setY(CHAO), 0xc9f5ec, 9, 0.13);
    onda(p, 0xe4fff6, 0.8, 0.5);
  }

  return {
    grupo,
    tremor: () => tremor,
    /** Onde um lutador aparece, de 0 a 1 na tela. */
    naTela(id: number): [number, number] | null {
      const a = atores.get(id);
      if (!a) return null;
      const p = a.raiz.position.clone().setY(CHAO + 0.9).project(camera);
      return [(p.x + 1) / 2, (1 - p.y) / 2];
    },
    /** O que não pode pisca em vermelho. */
    negar() {
      negado = 1;
    },

    limpar() {
      tremor = 0;
      for (const a of atores.values()) {
        descartar(a.raiz);
        descartar(a.barra);
        if (a.rastro) descartar(a.rastro);
        descartar(a.duvida);
      }
      for (const e of efeitos) descartar(e.objeto);
      for (const e of escombros) descartar(e);
      escombros = [];
      for (const p of planos.values()) descartar(p.objeto);
      planos.clear();
      if (esperando) descartar(esperando.objeto);
      esperando = null;
      atores.clear();
      efeitos = [];
    },

    /** Mostra onde a carta escolhida vai cair, a área onde ela pode entrar e a que espera crocmas. */
    mostrarPlano(plano: Plano | null, escolhida: CartaId | null, espera: (Plano & { parte: number }) | null, mare: Mare, tempo: number, dt: number) {
      area.mostrar(escolhida && !CONFIG.cartas[escolhida].magia ? escolhida : null, mare, tempo, dt, negado);
      if (plano && !planos.has(plano.tipo)) planos.set(plano.tipo, criarPlano(plano.tipo));
      for (const [tipo, p] of planos) {
        p.objeto.visible = tipo === plano?.tipo;
        if (plano) p.objeto.position.set(plano.x, alturaDoChao(plano), plano.z);
      }

      if (esperando && esperando.tipo !== espera?.tipo) {
        descartar(esperando.objeto);
        esperando = null;
      }
      relogio.grupo.visible = !!espera;
      if (!espera) return;
      esperando ??= { tipo: espera.tipo, ...criarPlano(espera.tipo) };
      const { objeto, boneco } = esperando;
      objeto.position.set(espera.x, alturaDoChao(espera), espera.z);
      // Começa quase invisível e vai ganhando corpo.
      for (const m of esperando.materiais) m.opacity = 0.25 + espera.parte * 0.4 + Math.sin(tempo * 5) * 0.06;
      boneco.animar(tempo, 0);
      relogio.grupo.position.copy(objeto.position).add(new THREE.Vector3(0, CONFIG.cartas[espera.tipo].voa ? 1.95 : 1.2, 0));
      relogio.grupo.quaternion.copy(camera.quaternion);
      relogio.encher(espera.parte);
    },

    /** alvo é quem o Croc persegue. toque são os aliados em que dá para tocar agora. */
    marcar(alvo: number | null, toque: { id: number }[], tempo: number) {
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
    },

    /** Chamado a cada passo da lógica, logo depois dele. */
    receber(eventos: EventoDePartida[], briga: Briga) {
      for (const l of briga.lutadores) atores.get(l.id)?.mov?.passo(l.x, l.z);
      for (const e of eventos) {
        if (e.tipo === 'entrou') {
          const l = briga.lutadores.find((x) => x.id === e.quem);
          if (!l) continue;
          const ator = atores.get(l.id) ?? criarAtor(l, briga);
          if (ator.mov) ator.mov.entrou();
          else ator.entrada = 1;
          continue;
        }
        if (e.tipo === 'crocmas') {
          const ator = crocNaTela(briga, e.lado);
          if (ator) numero(`+${e.quanto}`, '#ffd23f', ator.raiz.position.clone().add(new THREE.Vector3(0.9, 0.7, 0)), 0.65);
          continue;
        }
        if (e.tipo === 'lancou') {
          magias.avisar(e.magia, e.onde, briga.mare);
          continue;
        }
        if (e.tipo === 'estourou') {
          const acertados = e.em.flatMap((id) => atores.get(id) ?? []);
          for (const a of acertados) levar(a, new THREE.Vector3(e.onde.x, 0, e.onde.z), 1.3);
          magias.cair(e.magia, e.onde, acertados.map((a) => ({ raiz: a.raiz, croc: a.croc || !!a.guarda, nada: !!a.rastro })), briga.mare, alturaDaAgua);
          continue;
        }
        if (e.tipo === 'ofuscou') {
          const ator = atores.get(e.em);
          if (ator) clarao(ator.raiz.position.clone().setY(CHAO + 0.5 + ator.voo * ator.base), 0.55);
          continue;
        }
        if (e.tipo === 'mare' || e.tipo === 'furia' || e.tipo === 'fim') continue;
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
          if (!e.dano) continue;
          levar(ator, null);
          estouro(ator.raiz.position.clone().setY(CHAO + 0.6), 0xfff3dc, 8, 0.1);
          continue;
        }
        if (e.tipo === 'skill') {
          const ator = crocNaTela(briga, e.lado);
          const outro = crocNaTela(briga, e.lado === 'jogador' ? 'rival' : 'jogador');
          if (!ator) continue;
          const p = ator.raiz.position;
          coluna(p, COR_DA_SKILL[e.croc]);
          selo(p, e.croc);
          if (e.croc === 'mike') {
            for (let i = 0; i < 5; i++) onda(p, i % 2 ? 0x4be8ff : 0xff5fc4, 20, 0.8, i * 0.16);
            tremer(1);
          } else onda(p, COR_DA_SKILL[e.croc], 3, 0.5);
          if (e.croc === 'nina') fumaca(p);
          if (e.croc === 'tony') for (let i = 0; i < 4; i++) vento(p, 0xffe08a, 0.8 + i * 0.15);
          if (!outro) continue;
          const [de, ate] = [outro.raiz.position.clone(), p.clone()];
          if (e.repetido === 'tatu') {
            rolar(ate, de);
            tremer(0.5);
          }
          if (e.repetido === 'vagaflash') clarao(p.clone().setY(CHAO + 1), 4);
          if (e.repetido === 'morceco') for (let i = 0; i < 4; i++) onda(p, 0xc77dff, 9, 0.6, i * 0.12);
          if (e.repetido === 'lontrombadinha') chover(de, ate, 0xffd23f, 6);
          if (e.repetido === 'sanguessuga') chover(de, ate, 0xff4d6d, 9);
          continue;
        }
        if (e.tipo === 'curou') {
          const ator = atores.get(e.em);
          if (!ator || !e.quanto) continue;
          estouro(ator.raiz.position.clone().setY(CHAO + 0.5), 0x9cff4a, 5, 0.07);
          onda(ator.raiz.position, 0x9cff4a, 1, 0.4);
          continue;
        }
        if (e.tipo === 'puxou') {
          const [quem, puxado] = [atores.get(e.de), atores.get(e.quem)];
          if (quem && puxado) fio(quem, puxado);
          if (puxado) {
            levar(puxado, null, 0.6);
            puxado.dor = 0.6;
          }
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
          if (ator?.raiz.visible) onda(ator.raiz.position, 0xff5a3c, 1, 0.45);
          continue;
        }
        if (e.tipo === 'golpe') {
          const quem = atores.get(e.de);
          const alvo = atores.get(e.em);
          if (quem) quem.golpe = 1;
          quem?.mov?.bateu();
          if (!alvo) continue;
          // O Croc se inclina para morder, sem sair do lugar.
          if (quem?.croc) quem.bote = THREE.MathUtils.clamp(quem.raiz.position.distanceTo(alvo.raiz.position) - 0.75, 0.15, 0.4) / quem.raiz.scale.x;
          if (quem?.guarda) {
            const mao = quem.raiz.position.clone();
            mao.addScaledVector(alvo.raiz.position.clone().sub(mao).setY(0).normalize(), 0.25).setY(CHAO + 1.35);
            arremessar(quem.bicho!, mao, alvo.raiz.position.clone().add(new THREE.Vector3(0, 0.35 + alvo.voo * alvo.base, 0)));
          }
          const tipo = briga.lutadores.find((l) => l.id === e.de)?.tipo;
          if (tipo === 'morceco' && quem && !e.respingo) grito(quem, alvo);
          if (tipo === 'vagaflash' && quem) clarao(quem.raiz.position.clone().setY(CHAO + quem.voo * quem.base + 0.3), 0.7);
          if (tipo === 'coachmingo' && quem) {
            voar(quem.raiz.position.clone(), alvo.raiz.position.clone(), 0xff7fb0, 0.14, 0.18);
          }
          if (e.dano === 0) {
            // Errou: o vento passa e ninguém pisca.
            vento(alvo.raiz.position, 0xcfe9ff, 0.45);
            continue;
          }
          levar(alvo, quem?.raiz.position ?? null, Math.min(1.5, 0.75 + e.dano / 120));
          const p = alvo.raiz.position.clone();
          p.x += ((e.de % 5) - 2) * 0.12;
          p.y += alvo.croc ? 0.9 : alvo.guarda ? 0.8 : 0.45 + alvo.voo * alvo.base;
          // Quanto mais forte o golpe, maior o estouro.
          estouro(p, 0xfff3dc, 5, Math.min(0.15, 0.06 + e.dano / 1500));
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
          if (ator.guarda) {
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
          if (!ator.afogou && !ator.mov) estouro(ator.raiz.position.clone().setY(CHAO + 0.4), 0xf1dcb4, 10, ator.croc ? 0.32 : 0.18);
        }
      }
    },

    /** tamanhos: o quanto cada Croc cresceu. altura: a da água. brilhos: o quanto as luzes de cada Croc acendem. fracao: quanto do próximo passo da lógica já passou. */
    animar(briga: Briga, tempo: number, dt: number, tamanhos: Record<Lado, number>, altura: number, brilhos: Record<Lado, number>, fracao = 1) {
      alturaDaAgua = altura;
      const suave = 1 - Math.exp(-dt * 18);
      tremor = Math.max(0, tremor - dt * 2.2);
      negado = Math.max(0, negado - dt * 2.4);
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
        const a = atores.get(l.id) ?? criarAtor(l, briga);
        const p = a.raiz.position;
        // Atordoado roda estrelas em volta; ofuscado, as mesmas, menores.
        a.estrelas.visible = l.atordoado > 0 || l.ofuscado;
        a.estrelas.scale.setScalar(l.atordoado > 0 ? 1 : 0.6);
        a.estrelas.rotation.y = tempo * 5;
        a.bolha.visible = l.escudo > 0;
        if (a.croc) {
          const alvoDeEscala = tamanhos[l.lado] * a.base;
          a.raiz.scale.setScalar(THREE.MathUtils.lerp(a.raiz.scale.x, alvoDeEscala, suave * 0.4));
          const deFolga = crocDeFolga(briga, l.lado) && !l.bote;
          if (!deFolga && a.folga === 1 && !crocDeFolga(briga, l.lado)) {
            // Acabou a folga: um susto, um rugido e o chão treme.
            a.mastigada = 1;
            tremer(1);
            for (let i = 0; i < 3; i++) onda(p, COR_DO_LADO[l.lado], 3.4, 0.6, i * 0.14);
            estouro(p.clone().setY(CHAO + 0.3), 0xf1dcb4, 14, 0.2);
          }
          a.folga = deFolga ? 1 : Math.max(0, a.folga - dt * 5);
          // Bote: ela some aos poucos e já aparece do outro lado, meio transparente.
          const some = l.bote ? (l.bote.fase === 'mordendo' ? 0.3 : 1) : 0;
          a.fantasma += THREE.MathUtils.clamp(some - a.fantasma, -dt * 5, dt * 5);
          if (Math.hypot(l.x - p.x, l.z - p.z) > 1) {
            p.set(l.x, CHAO, l.z);
            a.fantasma = 1;
            fumaca(p);
          }
          transparecer(a);
        }
        const submersa = a.fantasma > 0.97;
        const nadando = escondido(l) && l.entrando <= 0;
        a.raiz.visible = a.barra.visible = !submersa && !nadando;
        // De folga e inteiro, a barra não serve para nada. A do patinho inteiro só atrapalha a vista.
        if (((a.croc && a.folga === 1) || l.tipo === 'patinho') && l.vida === l.vidaMaxima) a.barra.visible = false;
        if (a.rastro) {
          a.rastro.visible = nadando;
          a.rastro.position.set(p.x, altura + ALTURA_DO_RASTRO, p.z);
          a.rastro.rotation.y = a.corpo.rotation.y;
          const pulso = 1 + Math.sin(tempo * 6 + l.id) * 0.14;
          a.rastro.scale.set(pulso, 1, pulso);
        }
        a.duvida.visible = l.perdido > 0 && l.vida > 0 && a.raiz.visible;
        if (a.duvida.visible) {
          a.duvida.position.set(p.x + Math.sin(tempo * 5 + l.id) * 0.08, p.y + 1.05 + a.voo * a.base + Math.abs(Math.sin(tempo * 4 + l.id)) * 0.12, p.z);
          a.duvida.scale.set(1.3, 0.65, 1);
        }
        const alvo = briga.lutadores.find((o) => o.id === l.alvo);
        if (a.mov) {
          const passoDaLogica = 1 / CONFIG.briga.passosPorSegundo;
          const falta = segundosAteBater(l, alvo, briga.ritmo);
          const antes = a.mov.corpo.fase;
          const pousou = a.mov.quadro(dt, fracao, {
            olhar: alvo ? Math.atan2(l.x - alvo.x, l.z - alvo.z) : l.lado === 'jogador' ? 0 : Math.PI,
            // A tela mostra até um passo atrás da lógica.
            batidaEm: falta === null ? null : falta + (1 - fracao) * passoDaLogica,
            velocidade: l.velocidade * briga.ritmo,
            tonto: l.atordoado > 0,
            fase: l.corrida?.fase ?? null,
          });
          // Rodando no lugar, joga poeira para trás. Na largada, uma nuvem. Depois, só um rastro.
          const { fase } = a.mov.corpo;
          const largou = antes === 'girando' && fase === 'embalado';
          a.poeiraEm -= dt;
          if (largou) poeira(p, 7, 0.13, a.mov.rumo, 1);
          else if ((fase === 'girando' || fase === 'embalado') && a.poeiraEm <= 0) {
            a.poeiraEm = fase === 'girando' ? 0.07 : 0.13;
            const atras = new THREE.Vector3(Math.sin(a.mov.rumo), 0, Math.cos(a.mov.rumo)).multiplyScalar(0.2).add(p);
            if (fase === 'girando') poeira(atras, 3, 0.085, a.mov.rumo, 0.45);
            else poeira(atras, 1, 0.075, a.mov.rumo);
          }
          if (pousou) poeira(p, 9, 0.11);
        }
        const dx = a.mov ? a.mov.x - p.x : (l.x - p.x) * suave;
        const dz = a.mov ? a.mov.z - p.z : (l.z - p.z) * suave;
        p.x += dx;
        p.z += dz;
        // Na areia ele pisa mais baixo; a Famiranha, quando volta do bote, na altura da água.
        const solo = l.voa ? CHAO : l.nada && l.salto?.fase !== 'encalhado' && alturaDoChao(l) < 0 ? altura : alturaDoChao(l);
        p.y += (solo - p.y) * suave;
        const passo = Math.hypot(dx, dz);
        a.andado += passo;
        // Parado, olha para o alvo. Andando, olha para onde vai.
        let giro = l.lado === 'jogador' ? 0 : Math.PI;
        if (passo > dt * 0.4) giro = Math.atan2(-dx, -dz);
        else if (alvo) giro = Math.atan2(l.x - alvo.x, l.z - alvo.z);
        // Atrás do rival, ela olha para as costas dele.
        const presa = l.bote && briga.lutadores.find((o) => o.tipo === 'croc' && o.lado !== l.lado);
        if (presa && l.bote?.fase === 'mordendo') giro = Math.atan2(l.x - presa.x, l.z - presa.z);
        // Na guarita, só o guarda gira.
        const gira = a.guarda ?? a.corpo;
        const falta = Math.atan2(Math.sin(giro - gira.rotation.y), Math.cos(giro - gira.rotation.y));
        // Na Manobra, ele gira em cima da prancha.
        if (a.mov) gira.rotation.y = a.mov.rumo;
        else gira.rotation.y += l.esquiva > 0 ? dt * 11 : falta * (1 - Math.exp(-dt * 12));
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

      for (const [id, a] of atores) {
        a.mastigada = Math.max(0, a.mastigada - dt * 2.5);
        a.golpe = Math.max(0, a.golpe - dt * 5);
        a.dor = Math.max(0, a.dor - dt * 6);
        if (a.mov && !vivos.has(id)) {
          // Quem caiu continua sentindo a última pancada até sumir.
          a.mov.quadro(dt, 1, {});
          if (a.engolidoPor) a.mov.corpo.caindoDoCeu = 1;
        }
        a.boneco.animar(tempo + id, a.andado, { golpe: a.golpe, mastigada: a.mastigada, folga: a.folga, corpo: a.mov?.corpo });
        // O boneco da base nova já se joga sozinho no golpe.
        const bote = a.mov ? 0 : Math.sin(a.golpe * Math.PI) * a.bote;
        a.corpo.position.set(-Math.sin(a.corpo.rotation.y) * bote, bote * 0.3 + (a.voo ? a.voo * (1 - a.queda) + Math.sin(tempo * 3 + id) * 0.08 : 0), -Math.cos(a.corpo.rotation.y) * bote);
        if (a.mov) {
          const { x, z } = a.mov.empurrao;
          a.corpo.position.x += x / a.raiz.scale.x;
          a.corpo.position.z += z / a.raiz.scale.x;
          a.corpo.position.y += a.mov.corpo.caindoDoCeu;
        }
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
        const espreme = a.mov ? 0 : a.dor;
        a.corpo.scale.set(1 + espreme * 0.14, 1 - espreme * 0.16, 1 + espreme * 0.14);
        for (const m of a.materiais) {
          m.emissive.setHex(a.dor > 0 ? 0xffffff : m.userData.brilho.cor);
          m.emissiveIntensity = a.dor > 0 ? a.dor * 0.7 : m.userData.brilho.forca * (a.croc ? brilhos[a.lado] : 1);
        }
        a.barra.quaternion.copy(camera.quaternion);
        // A do Croc rival fica aos pés dele: em cima, o topo da tela cobriria.
        const aosPes = a.croc && a.lado === 'rival';
        a.barra.position.copy(a.raiz.position).add(new THREE.Vector3(0, aosPes ? 0 : a.croc ? 1.62 : a.guarda ? 1.98 : a.topo + a.voo * a.base, aosPes ? 0.85 : 0));
        if (a.mastigada > 0) {
          const m = Math.abs(Math.sin(a.mastigada * Math.PI * 3)) * a.mastigada;
          a.corpo.scale.x *= 1 + m * 0.22;
          a.corpo.scale.z *= 1 + m * 0.22;
          a.corpo.scale.y *= 1 - m * 0.2;
        }
        if (vivos.has(id)) continue;
        if (a.rastro) descartar(a.rastro);
        a.rastro = null;
        a.duvida.visible = false;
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
            descartar(a.duvida);
            atores.delete(id);
          }
          continue;
        }
        a.barra.visible = false;
        if (a.mov) {
          a.estrelas.visible = a.bolha.visible = a.anel.visible = false;
          const antes = a.mov.corpo.queda;
          const acabou = a.mov.cair(dt);
          a.queda = a.mov.corpo.queda;
          // Voa para trás, cai de costas, quica e some em uma nuvenzinha.
          const t = Math.min(1, a.queda / 0.55);
          const [sen, cos] = [Math.sin(a.mov.rumo), Math.cos(a.mov.rumo)];
          const longe = a.afogou ? 0 : (1 - (1 - t) ** 2) * 0.75;
          a.corpo.position.x += sen * longe;
          a.corpo.position.z += cos * longe;
          if (a.afogou) a.corpo.position.y -= a.queda ** 2 * 1.9;
          else a.corpo.position.y += t < 0.7 ? Math.sin((t / 0.7) * Math.PI) * 0.75 : Math.sin(((t - 0.7) / 0.3) * Math.PI) * 0.12;
          const chao = a.raiz.position.clone();
          chao.x += (sen * longe) * a.base;
          chao.z += (cos * longe) * a.base;
          if (!a.afogou && antes < 0.385 && a.queda >= 0.385) poeira(chao, 7, 0.09);
          a.raiz.scale.setScalar(a.base * Math.max(0.01, 1 - Math.max(0, (a.queda - 0.82) / 0.18) ** 2));
          if (acabou) {
            if (!a.afogou) estouro(chao.setY(CHAO + 0.2), 0xfff3dc, 7, 0.1);
            descartar(a.raiz);
            descartar(a.barra);
            descartar(a.duvida);
            atores.delete(id);
          }
          continue;
        }
        a.queda = Math.min(1, a.queda + dt * (a.croc ? 1 : 3.5));
        a.corpo.rotation.z = a.queda * 1.4;
        if (a.afogou) a.corpo.position.y -= a.queda * 1.6;
        a.estrelas.visible = a.bolha.visible = false;
        if (!a.croc) a.raiz.scale.setScalar(a.base * (1 - a.queda));
        if (a.queda >= 1 && !a.croc) {
          descartar(a.raiz);
          descartar(a.barra);
          descartar(a.duvida);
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
