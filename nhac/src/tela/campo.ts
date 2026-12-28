import * as THREE from 'three';
import { CONFIG, type CartaId } from '../config';
import type { Briga, Lado, Lutador } from '../logica/briga';
import type { EventoDePartida } from '../logica/partida';
import type { Ponto } from '../logica/terreno';
import { CRIAR_ALIADO, type Boneco } from './aliados';

export const COR_DO_LADO: Record<Lado, number> = { jogador: 0x3fd0ff, rival: 0xff5a3c };

interface Ator {
  boneco: Boneco;
  /** Tudo que se inclina e pula no golpe. O anel fica fora, parado no chão. */
  corpo: THREE.Group;
  raiz: THREE.Group;
  barra: THREE.Group;
  recheio: THREE.Mesh;
  materiais: THREE.MeshStandardMaterial[];
  croc: boolean;
  andado: number;
  golpe: number;
  dor: number;
  queda: number;
  /** Vai de 1 a 0 enquanto o aliado cai do céu na revelação. */
  entrada: number;
  vida: { mostrar(valor: number): void } | null;
}

interface Efeito {
  objeto: THREE.Object3D;
  idade: number;
  duracao: number;
  mover(t: number, dt: number): void;
}

const CHAO = CONFIG.tela.alturaIlhota + 0.04;
const plano = new THREE.PlaneGeometry(1, 1);
const texturas = new Map<string, THREE.Texture>();

function texturaDeTexto(texto: string, cor: string): THREE.Texture {
  const chave = texto + cor;
  let textura = texturas.get(chave);
  if (!textura) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d')!;
    g.font = '400 46px "Titan One", system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 10;
    g.lineJoin = 'round';
    g.strokeStyle = '#1d1510';
    g.strokeText(texto, 64, 34);
    g.fillStyle = cor;
    g.fillText(texto, 64, 34);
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
  m.scale.set(1.8, 0.45, 1);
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

function descartar(objeto: THREE.Object3D) {
  objeto.removeFromParent();
  objeto.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      if (o.geometry !== plano) o.geometry.dispose();
      const material = o.material as THREE.MeshBasicMaterial;
      if (material.map) material.map.dispose();
      material.dispose();
    } else if (o instanceof THREE.Sprite) o.material.dispose();
  });
}

/** Desenha os lutadores da briga e os efeitos. Só lê a lógica, nunca muda nada nela. */
export function criarCampo(camera: THREE.Camera, criarCroc: Record<Lado, () => Boneco>) {
  const grupo = new THREE.Group();
  const atores = new Map<number, Ator>();
  let efeitos: Efeito[] = [];

  // A jogada planejada: bonecos transparentes que só o jogador vê.
  const planos = new Map<string, { objeto: THREE.Group; boneco: Boneco }>();
  const metade = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.arena.largura, CONFIG.arena.comprimento / 2).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COR_DO_LADO.jogador, transparent: true, opacity: 0.2, depthWrite: false }),
  );
  metade.position.set(0, CHAO + 0.03, CONFIG.arena.comprimento / 4);
  metade.visible = false;
  const alvo = new THREE.Mesh(
    new THREE.TorusGeometry(0.75, 0.09, 8, 4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffd23f }),
  );
  alvo.visible = false;
  grupo.add(metade, alvo);

  function criarPlano(tipo: CartaId) {
    const objeto = new THREE.Group();
    const boneco = CRIAR_ALIADO[tipo]();
    boneco.grupo.scale.setScalar(CONFIG.tela.tamanhoAliado);
    objeto.add(boneco.grupo);
    boneco.grupo.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.castShadow = false;
      Object.assign(o.material, { transparent: true, opacity: 0.6 });
    });
    const anel = new THREE.Mesh(
      new THREE.RingGeometry(0.5, 0.66, 32).rotateX(-Math.PI / 2),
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
    camada(0x1d1510, largura + 0.1, altura + 0.1, 10);
    const recheio = camada(COR_DO_LADO[lado], largura, altura, 11);
    recheio.userData.largura = largura;
    return { barra, recheio };
  }

  function criarAtor(l: Lutador): Ator {
    const croc = l.tipo === 'croc';
    const boneco = l.tipo === 'croc' ? criarCroc[l.lado]() : CRIAR_ALIADO[l.tipo]();
    const corpo = new THREE.Group();
    corpo.add(boneco.grupo);
    if (!croc) boneco.grupo.scale.setScalar(CONFIG.tela.tamanhoAliado);
    const raiz = new THREE.Group();
    const anel = new THREE.Mesh(
      new THREE.RingGeometry(l.raio + 0.12, l.raio + 0.26, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: COR_DO_LADO[l.lado] }),
    );
    anel.position.y = 0.02;
    raiz.add(corpo, anel);
    raiz.position.set(l.x, CHAO, l.z);
    corpo.rotation.y = l.lado === 'jogador' ? 0 : Math.PI;
    const { barra, recheio } = criarBarra(l.lado, croc ? 2.4 : 1, croc ? 0.24 : 0.16);
    const materiais = new Set<THREE.MeshStandardMaterial>();
    boneco.grupo.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) materiais.add(o.material);
    });
    for (const m of materiais) m.userData.brilho = { cor: m.emissive.getHex(), forca: m.emissiveIntensity };
    grupo.add(raiz, barra);
    const ator = { boneco, corpo, raiz, barra, recheio, materiais: [...materiais], croc, andado: 0, golpe: 0, dor: 0, queda: 0, entrada: 0, vida: croc ? criarNumeroDeVida(barra) : null };
    atores.set(l.id, ator);
    return ator;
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

  function estouro(p: THREE.Vector3, cor: number, quantos: number, raio: number) {
    const nuvem = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({ color: cor, transparent: true });
    const bolas = Array.from({ length: quantos }, (_, i) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(raio, 8, 6), material);
      const giro = (i / quantos) * Math.PI * 2;
      b.userData.rumo = new THREE.Vector3(Math.cos(giro), 0.7 + (i % 3) * 0.4, Math.sin(giro));
      nuvem.add(b);
      return b;
    });
    nuvem.position.copy(p);
    soltarEfeito(nuvem, 0.45, (t) => {
      for (const b of bolas) b.position.copy(b.userData.rumo).multiplyScalar(t * raio * 9);
      material.opacity = 1 - t;
      nuvem.scale.setScalar(1 - t * 0.4);
    });
  }

  return {
    grupo,

    limpar() {
      for (const a of atores.values()) {
        descartar(a.raiz);
        descartar(a.barra);
      }
      for (const e of efeitos) descartar(e.objeto);
      for (const p of planos.values()) descartar(p.objeto);
      planos.clear();
      atores.clear();
      efeitos = [];
    },

    /** Mostra os aliados planejados. ativo acende a metade onde dá para soltar. */
    mostrarPlanos(lista: ({ chave: string; tipo: CartaId } & Ponto)[], ativo: boolean) {
      metade.visible = ativo;
      const vistos = new Set<string>();
      for (const p of lista) {
        const chave = `${p.chave} ${p.tipo}`;
        vistos.add(chave);
        let plano = planos.get(chave);
        if (!plano) planos.set(chave, (plano = criarPlano(p.tipo)));
        plano.objeto.position.set(p.x, CHAO, p.z);
      }
      for (const [chave, p] of planos) {
        if (vistos.has(chave)) continue;
        descartar(p.objeto);
        planos.delete(chave);
      }
    },

    marcar(id: number | null, tempo: number) {
      const ator = id === null ? undefined : atores.get(id);
      alvo.visible = !!ator && !ator.queda;
      if (ator) alvo.position.copy(ator.raiz.position).setY(CHAO + 0.12);
      alvo.rotation.y = tempo * 1.5;
    },

    receber(eventos: EventoDePartida[], briga: Briga) {
      for (const e of eventos) {
        if (e.tipo === 'entrou') {
          const l = briga.lutadores.find((x) => x.id === e.quem);
          if (l) (atores.get(l.id) ?? criarAtor(l)).entrada = 1;
          continue;
        }
        if (e.tipo === 'crocmas') {
          const croc = briga.lutadores.find((l) => l.tipo === 'croc' && l.lado === e.lado);
          const ator = croc && atores.get(croc.id);
          if (ator) numero(`+${e.quanto}`, '#ffd23f', ator.raiz.position.clone().add(new THREE.Vector3(1.3, 1, 0)), 0.75);
          continue;
        }
        if (e.tipo === 'fase') continue;
        if (e.tipo === 'golpe') {
          const quem = atores.get(e.de);
          const alvo = atores.get(e.em);
          if (quem) quem.golpe = 1;
          if (!alvo) continue;
          alvo.dor = 1;
          const doJogador = briga.lutadores.find((l) => l.id === e.de)?.lado === 'jogador';
          const p = alvo.raiz.position.clone();
          p.x += ((e.de % 5) - 2) * 0.12;
          p.y += alvo.croc ? 1.6 : 0.8;
          numero(String(e.dano), doJogador ? '#fff3dc' : '#ffb39e', p, 0.42 + e.dano / 250);
          estouro(p, 0xfff3dc, 5, 0.07);
        } else {
          const ator = atores.get(e.quem);
          if (!ator) continue;
          ator.queda = 0.001;
          estouro(ator.raiz.position.clone().setY(CHAO + 0.4), 0xf1dcb4, 10, ator.croc ? 0.32 : 0.18);
        }
      }
    },

    animar(briga: Briga, tempo: number, dt: number) {
      const suave = 1 - Math.exp(-dt * 18);
      const vivos = new Set<number>();
      for (const l of briga.lutadores) {
        vivos.add(l.id);
        const a = atores.get(l.id) ?? criarAtor(l);
        const p = a.raiz.position;
        const dx = (l.x - p.x) * suave;
        const dz = (l.z - p.z) * suave;
        p.x += dx;
        p.z += dz;
        const passo = Math.hypot(dx, dz);
        a.andado += passo;
        // Parado, olha para o alvo. Andando, olha para onde vai.
        const alvo = briga.lutadores.find((o) => o.id === l.alvo);
        let giro = l.lado === 'jogador' ? 0 : Math.PI;
        if (passo > dt * 0.4) giro = Math.atan2(-dx, -dz);
        else if (alvo) giro = Math.atan2(l.x - alvo.x, l.z - alvo.z);
        const falta = Math.atan2(Math.sin(giro - a.corpo.rotation.y), Math.cos(giro - a.corpo.rotation.y));
        a.corpo.rotation.y += falta * (1 - Math.exp(-dt * 12));
        const parte = Math.max(0.001, l.vida / l.vidaMaxima);
        const largura = a.recheio.userData.largura as number;
        a.recheio.scale.x = largura * parte;
        a.vida?.mostrar(l.vida);
        a.recheio.position.x = (-largura * (1 - parte)) / 2;
      }

      for (const [id, a] of atores) {
        a.golpe = Math.max(0, a.golpe - dt * 5);
        a.dor = Math.max(0, a.dor - dt * 6);
        a.boneco.animar(tempo + id, a.andado);
        const bote = Math.sin(a.golpe * Math.PI) * (a.croc ? 0.45 : 0.3);
        a.corpo.position.set(-Math.sin(a.corpo.rotation.y) * bote, bote * 0.3, -Math.cos(a.corpo.rotation.y) * bote);
        if (a.entrada > 0) {
          a.entrada = Math.max(0, a.entrada - dt * 2.8);
          a.corpo.position.y += a.entrada ** 2 * 5;
          if (a.entrada === 0) {
            a.dor = 0.9;
            estouro(a.raiz.position.clone().setY(CHAO + 0.2), 0xe8cf9a, 8, 0.12);
          }
        }
        a.corpo.scale.set(1 + a.dor * 0.14, 1 - a.dor * 0.16, 1 + a.dor * 0.14);
        for (const m of a.materiais) {
          m.emissive.setHex(a.dor > 0 ? 0xffffff : m.userData.brilho.cor);
          m.emissiveIntensity = a.dor > 0 ? a.dor * 0.7 : m.userData.brilho.forca;
        }
        a.barra.quaternion.copy(camera.quaternion);
        a.barra.position.copy(a.raiz.position).add(new THREE.Vector3(0, a.croc ? 2.9 : 1.55, 0));
        if (vivos.has(id)) continue;
        a.queda = Math.min(1, a.queda + dt * (a.croc ? 1 : 3.5));
        a.barra.visible = false;
        a.corpo.rotation.z = a.queda * 1.4;
        a.raiz.scale.setScalar(a.croc ? 1 - a.queda * 0.15 : 1 - a.queda);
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
