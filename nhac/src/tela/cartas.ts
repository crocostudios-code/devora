import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId, type Tipo } from '../config';
import { CRIAR_ALIADO } from './aliados';
import { criarDiorama } from './diorama';
import { CALHA, cameraDaPlaca, cenaDaMoeda, cenaDaSkill, cenaDoDente, criarCalha, criarPlaca, criarTabua, type Planta } from './moldura';

/**
 * Fotografa as cartas em 3D toda vez que o jogo abre: a placa, o cenário e o aliado em pose.
 * Mudou o boneco, mudou a carta. Textos e números ficam por cima, na página.
 */

interface Pose {
  /** De onde a câmera olha: x é o lado, y a altura. */
  de: [number, number];
  /** Quanto já andou, para as pernas e a roda ficarem no meio do passo. */
  andado: number;
  golpe: number;
  /** Quanto o corpo tomba e gira, em radianos. */
  tomba: number;
  gira: number;
  /** Altura do chão, para quem nada. */
  sobe?: number;
  /** Parte do corpo que a beira de baixo da janela esconde. */
  corta: number;
  /** Quanto pode passar dos lados da janela. 1 é caber inteiro. */
  passa?: number;
  /** Na carta grande, empurra o personagem para a direita, longe da moeda. Em partes da largura da janela. */
  lado?: number;
}
const POSES: Record<CartaId, Pose> = {
  tatu: { de: [0, 0.02], andado: 0, golpe: 0, tomba: 0, gira: 0, corta: 0.24, passa: 1.17, lado: 0.07 },
  caranguarda: { de: [0, 0.1], andado: 0, golpe: 0, tomba: 0, gira: 0, corta: 0.06, passa: 1.06 },
  lontrombadinha: { de: [0, 0.08], andado: 0, golpe: 0, tomba: 0, gira: 0, corta: 0.17, passa: 1.0 },
  sanguessuga: { de: [0.6, 0.25], andado: 0, golpe: 0.5, tomba: -0.08, gira: 0.3, corta: 0.22 },
  peligancho: { de: [0.8, 0.3], andado: 0.2, golpe: 0.5, tomba: 0.06, gira: 0.5, corta: 0.12 },
  famiranha: { de: [0.8, 0.15], andado: 0, golpe: 0.5, tomba: -0.16, gira: 0.35, sobe: 0.5, corta: -0.1 },
  patrulha: { de: [0.7, 0.2], andado: 0.2, golpe: 0.5, tomba: 0.06, gira: 0.3, corta: 0.16 },
  coachmingo: { de: [0.8, 0.25], andado: 0.2, golpe: 0.5, tomba: -0.06, gira: 0.4, corta: 0.3 },
  patinhos: { de: [0.5, 0.5], andado: 0.3, golpe: 0, tomba: 0, gira: 0.25, corta: 0.04 },
  vagaflash: { de: [0.6, 0.2], andado: 0, golpe: 0.3, tomba: 0.08, gira: 0.45, sobe: 0.2, corta: 0.06 },
  morceco: { de: [0.4, 0.15], andado: 0, golpe: 0.5, tomba: -0.08, gira: 0.2, sobe: 0.2, corta: 0.04 },
  choque: { de: [0.4, 0.15], andado: 0, golpe: 0, tomba: -0.1, gira: 0.15, sobe: 0.05, corta: 0 },
  cocos: { de: [0.3, 0.25], andado: 0, golpe: 0, tomba: 0, gira: 0.1, sobe: 0.1, corta: 0 },
  trovoada: { de: [0.3, 0.05], andado: 0, golpe: 0, tomba: 0.05, gira: 0.2, sobe: 0.1, corta: 0 },
  cigarrock: { de: [0.5, 0.3], andado: 0, golpe: 0.2, tomba: 0.08, gira: 0.42, corta: 0.2 },
};

/** Quanto o personagem pode passar da beira de cima da carta. Só ele pode. */
export const SALTO = { mao: 26, grande: 46 };
export const PLANTAS: Record<'mao' | 'grande', Planta> = {
  mao: {
    w: 252, h: 318, quina: 25, janela: [13, 13, 226, 292, 14], escuros: [], claros: [],
    moeda: [47, 47, 37],
  },
  grande: {
    w: 340, h: 540, quina: 24, janela: [15, 15, 310, 222, 14], escuros: [[15, 249, 310, 58, 9], [15, 317, 310, 44, 9]], claros: [[15, 371, 310, 154, 10]],
    moeda: [48, 48, 33], dente: [38, 339, 15], coracao: [120, 339, 16],
  },
};

export interface ArteDaCarta {
  /** Carta da mão inteira, com o salto em cima, e a mesma sem cor, para quando faltam crocmas. */
  viva: HTMLCanvasElement;
  cinza: HTMLCanvasElement;
  /** Camadas da carta grande, do fundo para a frente. */
  cenario: HTMLCanvasElement;
  placa: HTMLCanvasElement;
  boneco: HTMLCanvasElement;
  canto: HTMLCanvasElement;
}

function novaTela(w: number, h: number, paraLer = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.round(w);
  c.height = Math.round(h);
  return [c, c.getContext('2d', { willReadFrequently: paraLer })!];
}

/** Devolve a memória de vídeo: depois da foto, o cenário não serve mais. */
function desmontar(cena: THREE.Scene) {
  cena.traverse((o) => {
    if (o instanceof THREE.DirectionalLight) o.dispose();
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.MeshStandardMaterial[]) {
      m.map?.dispose();
      m.dispose();
    }
  });
}

/** Cores das tábuas dos botões. */
const TABUAS = { agua: '#2f7a78', verde: '#5da62c', ouro: '#d9952a', creme: '#cfa36a', ferrugem: '#cf5a26' };

/** Tudo que a página usa como pintura. pecas são imagens que o estilo chama pelo nome. */
export interface Arte {
  cartas: Record<CartaId, ArteDaCarta>;
  pecas: Record<string, string>;
}

export function pintarCartas(renderer: THREE.WebGLRenderer): Arte {
  const tinhaSombra = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = true;
  renderer.setPixelRatio(1);
  // Uma tela só, do tamanho da maior foto: trocar de tamanho a cada uma custa caro na abertura.
  const [maxW, maxH] = [PLANTAS.grande.w * 2, PLANTAS.grande.h * 2];
  renderer.setSize(maxW, maxH, false);
  const foto = (cena: THREE.Scene, camera: THREE.Camera, largo: number, alto: number, paraLer = false) => {
    const [w, h] = [Math.round(largo), Math.round(alto)];
    renderer.setViewport(0, maxH - h, w, h);
    renderer.render(cena, camera);
    const [c, p] = novaTela(w, h, paraLer);
    p.drawImage(renderer.domElement, 0, 0, w, h, 0, 0, w, h);
    return c;
  };

  const placas = new Map<Tipo, Record<'mao' | 'grande', { base: HTMLCanvasElement; canto: HTMLCanvasElement }>>();
  const placaDe = (tipo: Tipo) => {
    let pronta = placas.get(tipo);
    if (!pronta) {
      const tirar = (qual: 'mao' | 'grande', escala: number) => {
        const planta = PLANTAS[qual];
        const { base, canto } = criarPlaca(planta, tipo, 11 + placas.size * 97);
        const camera = cameraDaPlaca(planta.w, planta.h);
        const fotos = { base: foto(base, camera, planta.w * escala, planta.h * escala), canto: foto(canto, camera, planta.w * escala, planta.h * escala) };
        desmontar(base);
        desmontar(canto);
        return fotos;
      };
      pronta = { mao: tirar('mao', 1), grande: tirar('grande', 2) };
      placas.set(tipo, pronta);
    }
    return pronta;
  };

  const dioramas = new Map<Tipo, THREE.Scene>();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  const cartas = {} as Record<CartaId, ArteDaCarta>;
  for (const id of Object.keys(POSES) as CartaId[]) {
    const tipo = CONFIG.cartas[id].tipo as Tipo;
    const pose = POSES[id];
    const boneco = CRIAR_ALIADO[id]();
    boneco.animar(0.4, pose.andado, { golpe: pose.golpe });
    boneco.posar?.();
    const ator = new THREE.Group();
    ator.add(boneco.grupo);
    boneco.grupo.rotation.z += pose.tomba;
    boneco.grupo.rotation.y += pose.gira;
    ator.updateWorldMatrix(true, true);
    // Todos do mesmo porte, para o cenário servir para qualquer um.
    const caixa = new THREE.Box3().setFromObject(ator);
    const medida = caixa.getSize(new THREE.Vector3());
    const porte = 1.75 / Math.max(medida.y, medida.x * 0.8);
    ator.scale.setScalar(porte);
    ator.position.y = -caixa.min.y * porte + (pose.sobe ?? 0);
    const altura = medida.y * porte;

    // Estúdio vazio: só o personagem, com luz de recorte.
    const palco = new THREE.Scene();
    const principal = new THREE.DirectionalLight(0xfff0d6, 2.5);
    principal.position.set(3, 5, -4);
    const recorte = new THREE.DirectionalLight(tipo === 'Magia' || tipo === 'Ar' ? 0x7fe6ff : 0xffe3b0, 2.6);
    recorte.position.set(-4, 3.5, 3);
    palco.add(new THREE.HemisphereLight(0xffffff, 0x6d5a58, 1.7), principal, recorte, ator);

    const olhar = new THREE.Vector3(0, ator.position.y + caixa.min.y * porte + altura * 0.5, 0);
    camera.position.set(pose.de[0], pose.de[1], -3).normalize().multiplyScalar(7).add(olhar);
    camera.lookAt(olhar);
    // Mede onde ele aparece, de 0 a 1, para enquadrar certinho.
    camera.clearViewOffset();
    const L = 256;
    const { data } = foto(palco, camera, L, L, true).getContext('2d')!.getImageData(0, 0, L, L);
    let [x0, y0, x1, y1] = [L, L, 0, 0];
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 20) continue;
      const [x, y] = [((i - 3) / 4) % L, Math.floor((i - 3) / 4 / L)];
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    const [bx, bw, by1, bh] = [(x0 + x1 + 1) / 2 / L, (x1 - x0 + 1) / L, (y1 + 1) / L, (y1 - y0 + 1) / L];

    let diorama = dioramas.get(tipo);
    if (!diorama) dioramas.set(tipo, (diorama = criarDiorama(tipo)));
    // No cenário ele só faz sombra: o corpo vem na outra camada.
    const sombra = ator.clone();
    const invisivel = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    sombra.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.material = invisivel;
        if (o.userData.contorno) o.visible = false;
      }
    });

    /** As duas camadas na mesma vista. A tela é a janela mais o salto, com folga dos lados para a carta grande balançar. */
    const vista = (qual: 'mao' | 'grande', escala: number, folga: number) => {
      const { janela, w } = PLANTAS[qual];
      const [cw, ch] = [janela[2] + folga * 2, janela[3] + janela[1] + SALTO[qual]];
      const lado = Math.min((janela[2] * 0.98 * (pose.passa ?? 1)) / bw, (ch - 5) / (bh * (1 - pose.corta)));
      camera.setViewOffset(lado, lado, bx * lado - cw * (0.5 + (qual === 'grande' ? pose.lado ?? 0 : 0)), by1 * lado - bh * lado * pose.corta - ch, cw, ch);
      diorama.add(sombra);
      // Metade dos pontos: o fundo fica levemente fora de foco.
      const cenario = foto(diorama, camera, cw * escala * 0.6, ch * escala * 0.6);
      diorama.remove(sombra);
      return { cenario, boneco: foto(palco, camera, cw * escala, ch * escala), cw, ch, w };
    };

    const placa = placaDe(tipo);
    const grande = vista('grande', 2, 14);
    cartas[id] = { ...montarMao(vista('mao', 1, 0), placa.mao), cenario: grande.cenario, boneco: grande.boneco, placa: placa.grande.base, canto: placa.grande.canto };
  }
  const reta = cameraDaPlaca(104, 104);
  const pecas: Record<string, string> = {};
  const soltas: THREE.Scene[] = [];
  const miuda = (nome: string, cena: THREE.Scene, lado: number, camera = reta) => {
    pecas[nome] = foto(cena, camera, lado, lado).toDataURL();
    soltas.push(cena);
  };
  miuda('moeda', cenaDaMoeda(true), 200);
  miuda('moeda-croc', cenaDaMoeda(false), 160);
  // Estes são desenhados em um raio 1.
  const larga = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  larga.position.z = 8;
  const justa = new THREE.OrthographicCamera(-0.52, 0.52, 0.52, -0.52, 0.1, 20);
  justa.position.z = 8;
  miuda('dente', cenaDoDente(), 256, justa);
  miuda('dente-vazio', cenaDoDente(true), 96, justa);
  for (const id of Object.keys(CONFIG.crocs) as CrocId[]) miuda(`skill-${id}`, cenaDaSkill(id), 224, larga);
  const peca = (nome: string, cena: THREE.Scene, w: number, h: number, escala: number) => {
    pecas[nome] = foto(cena, cameraDaPlaca(w, h), w * escala, h * escala).toDataURL();
    soltas.push(cena);
  };
  Object.entries(TABUAS).forEach(([nome, cor], i) => peca(`tabua-${nome}`, criarTabua(220, 110, cor, 31 + i * 17), 220, 110, 1.5));
  peca('calha', criarCalha(CONFIG.crocmas.maximo, 77), CALHA.w, CALHA.h, maxW / CALHA.w);
  for (const cena of [...dioramas.values(), ...soltas]) desmontar(cena);
  renderer.shadowMap.enabled = tinhaSombra;
  return { cartas, pecas };
}

/** Junta as camadas da carta da mão em uma imagem só. */
function montarMao(
  { cenario, boneco, cw, ch }: { cenario: HTMLCanvasElement; boneco: HTMLCanvasElement; cw: number; ch: number },
  placa: { base: HTMLCanvasElement; canto: HTMLCanvasElement },
) {
  const { w, h, janela: [jx, jy, jw, jh, jr] } = PLANTAS.mao;
  const [viva, p] = novaTela(w, h + SALTO.mao, true);
  p.translate(0, SALTO.mao);
  p.imageSmoothingQuality = 'high';
  p.save();
  p.beginPath();
  p.roundRect(jx - 1, jy - 1, jw + 2, jh + 2, jr);
  p.clip();
  p.drawImage(cenario, jx, jy + jh - ch, cw, ch);
  // Penumbra nas beiras da janela, como se ela fosse funda.
  const luz = p.createRadialGradient(w / 2, jy + jh * 0.52, jh * 0.32, w / 2, jy + jh * 0.52, jh * 0.86);
  luz.addColorStop(0, 'rgb(15 8 20/0)');
  luz.addColorStop(1, 'rgb(15 8 20/.6)');
  p.fillStyle = luz;
  p.fillRect(jx, jy, jw, jh);
  p.restore();
  p.drawImage(placa.base, 0, 0);
  // Os lados e o pé ficam dentro da janela; a cabeça pode sair por cima.
  p.save();
  p.beginPath();
  p.roundRect(jx, -SALTO.mao, jw, SALTO.mao + jy + jh, [0, 0, jr, jr]);
  p.clip();
  p.shadowColor = 'rgb(15 6 10/.6)';
  p.shadowBlur = 7;
  p.shadowOffsetX = 3;
  p.shadowOffsetY = 5;
  p.drawImage(boneco, jx, jy + jh - ch, cw, ch);
  p.restore();
  p.drawImage(placa.canto, 0, 0);

  const [cinza, q] = novaTela(viva.width, viva.height);
  const pontos = p.getImageData(0, 0, viva.width, viva.height);
  const d = pontos.data;
  for (let i = 0; i < d.length; i += 4) {
    const claro = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 0.5 + 12;
    // Sobra um fio da cor original, para não parecer desligada.
    d[i] = claro * 0.86 + d[i] * 0.07;
    d[i + 1] = claro * 0.94 + d[i + 1] * 0.07;
    d[i + 2] = claro + d[i + 2] * 0.07;
  }
  q.putImageData(pontos, 0, 0);
  return { viva, cinza };
}
