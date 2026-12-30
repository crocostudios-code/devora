import * as THREE from 'three';
import { CONFIG, type CrocId } from '../config';
import { avancar, colocarAliado, criarBriga, pegarEmbalo, velocidadeAgora, type Briga, type Evento, type Lutador } from '../logica/briga';
import { CRIAR_ALIADO } from '../tela/aliados';
import { alinhar, criarCamera, encaixar } from '../tela/camera';
import { criarCampo } from '../tela/campo';
import { pintarCartas } from '../tela/cartas';
import { criarMapa } from '../tela/mapa';
import { lontrombadinhaAntiga } from './antes';

/**
 * Sala de teste: usa o mesmo campo da partida, com lutadores que obedecem aos botões.
 * O que se vê aqui é o que acontece no jogo.
 */

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const PASSO = 1 / CONFIG.briga.passosPorSegundo;
/** Quem já passou pela sala, com a versão de antes enquanto ainda falta aprovar. */
const ELENCO = {
  lontrombadinha: { novo: CRIAR_ALIADO.lontrombadinha, antigo: lontrombadinhaAntiga },
  caranguarda: { novo: CRIAR_ALIADO.caranguarda, antigo: null },
  tatu: { novo: CRIAR_ALIADO.tatu, antigo: null },
};
type Quem = keyof typeof ELENCO;
let TIPO: Quem = 'lontrombadinha';
const nomeDe = (q: Quem) => CONFIG.cartas[q].nome.replaceAll('\u00AD', '');
/** Rodando os botões de andar, ele mostra o embalo inteiro e começa de novo depois deste tempo disparado. */
const DISPARADO = 2.4;

type Acao = 'parado' | 'andando' | 'virando' | 'atacando' | 'apanhando' | 'entrando' | 'caindo' | 'valendo';
type Vista = 'perto' | 'arena' | 'carta';
const ACOES: [Acao, string][] = [
  ['parado', 'Parado'], ['andando', 'Andando'], ['virando', 'Virando'], ['atacando', 'Atacando'],
  ['apanhando', 'Apanhando'], ['entrando', 'Entrando'], ['caindo', 'Caindo'], ['valendo', 'Valendo'],
];
const VISTAS: [Vista, string][] = [['perto', 'De perto'], ['arena', 'Na arena'], ['carta', 'Na carta']];

/** Quinas de verdade, como as dos caminhos do mapa. Cabem na ilha de baixo. */
const VOLTA = [[-1.1, 7.7], [-0.4, 6.5], [0.3, 7.7], [1.1, 6.5], [1.2, 7.8], [-1.1, 6.6], [1, 7.2], [-1.2, 7.2]];
const MEIO = CONFIG.arena.caminhos[0].pontos;

function iniciar() {
  const renderer = new THREE.WebGLRenderer({ canvas: el<HTMLCanvasElement>('palco'), antialias: true, alpha: true, stencil: true });
  renderer.shadowMap.enabled = true;

  // --- Luzes iguais às da partida.
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x12383a);
  cena.add(new THREE.HemisphereLight(0xf2f3f0, 0x5d7f80, 2.05));
  const sol = new THREE.DirectionalLight(0xffdcae, 2.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 2.2;
  sol.shadow.normalBias = 0.03;
  cena.add(sol, sol.target);

  // --- De perto: chão quadriculado, para conferir se o pé escorrega.
  const desenho = document.createElement('canvas');
  desenho.width = desenho.height = 256;
  const g = desenho.getContext('2d')!;
  g.fillStyle = '#c9a878';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#bd9b6b';
  g.fillRect(0, 0, 128, 128);
  g.fillRect(128, 128, 128, 128);
  const textura = new THREE.CanvasTexture(desenho);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.wrapS = textura.wrapT = THREE.RepeatWrapping;
  textura.repeat.set(40, 40);
  textura.anisotropy = 8;
  const chao = new THREE.Mesh(new THREE.CircleGeometry(20, 48).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: textura }));
  chao.receiveShadow = true;
  cena.add(chao);
  cena.fog = new THREE.Fog(0x12383a, 9, 19);
  const nevoa = cena.fog;

  let mapa: ReturnType<typeof criarMapa> | null = null;
  const daArena = criarCamera();
  const dePerto = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  /** Giro, altura e distância do dedo. */
  const olho = { giro: 2.6, alto: 0.42, longe: 3.1 };
  const camera = new THREE.PerspectiveCamera();
  const nada = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
  const selos = Object.fromEntries((Object.keys(CONFIG.crocs) as CrocId[]).map((c) => [`skill-${c}`, nada]));
  const campo = criarCampo(camera, (lado) => (lado === 'jogador' ? 'croc' : 'nina'), selos);
  cena.add(campo.grupo);

  let vista: Vista = 'perto';
  let acao: Acao = 'parado';
  let antigo = false;
  let lento = false;
  let briga: Briga;
  let ele: Lutador;
  let tempo = 0;
  /** Segundos desde que a ação começou, e o que ela está esperando. */
  let ha = 0;
  let trecho = 0;
  let espera = 0;
  const foco = new THREE.Vector3();

  // De perto, o chão não acaba: uma ilhota gigante debaixo dele.
  const infinita = { id: 'sala', x: 0, z: 0, raioX: 1e6, raioZ: 1e6 };
  const ilhotas = CONFIG.arena.ilhotas as (typeof infinita)[];

  const porEle = (x: number, z: number, entra = false): Evento[] => {
    const l = colocarAliado(briga, 'jogador', TIPO, { x, z })!;
    l.x = x;
    l.z = z;
    l.entrando = entra ? CONFIG.partida.segundosDeEntrada : 0;
    ele = l;
    campo.receber(entra ? [{ tipo: 'entrou', quem: l.id } as never] : [], briga);
    return [];
  };

  const comecar = (qual: Acao) => {
    acao = qual;
    ha = trecho = espera = 0;
    campo.limpar();
    briga = criarBriga('baixa');
    if (acao !== 'valendo') briga.lutadores = [];
    const deLonge = vista === 'arena';
    if (acao === 'valendo') porEle(0.4, 3.4, true);
    else if (acao === 'andando') porEle(MEIO[0][0], deLonge ? 6.6 : 0);
    else if (acao === 'virando') porEle(VOLTA[0][0], VOLTA[0][1]);
    else if (acao === 'atacando') {
      porEle(0, deLonge ? 4.2 : 3.6);
      const torre = criarBriga('baixa').lutadores.find((l) => l.tipo === 'guarita' && l.lado === 'rival')!;
      Object.assign(torre, { id: briga.proximoId++, x: deLonge ? 0.2 : 0, z: deLonge ? 0.6 : 0, vida: 99999, vidaMaxima: 99999, alcance: 0 });
      briga.lutadores.push(torre);
    } else if (acao === 'apanhando') {
      porEle(0, 7.2);
      const bravo = colocarAliado(briga, 'rival', 'caranguarda', { x: 0, z: -5 })!;
      Object.assign(bravo, { x: 0.1, z: 6.55, entrando: 0, vida: 99999, vidaMaxima: 99999, alvo: ele.id });
    } else porEle(0, 7.2, acao === 'entrando');
    foco.set(ele.x, 0, ele.z);
    for (const b of el('acoes').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === acao));
  };

  /** Anda em linha reta até o ponto, na velocidade da carta. Devolve true quando chega. */
  const irAte = (x: number, z: number) => {
    const d = Math.hypot(x - ele.x, z - ele.z);
    const c = ele.corrida;
    if (c?.fase === 'embalado' && c.tempo > DISPARADO) ele.corrida = null;
    const passo = Math.min(d, pegarEmbalo(ele, Infinity, PASSO) * PASSO);
    if (d > 1e-6) {
      ele.x += ((x - ele.x) / d) * passo;
      ele.z += ((z - ele.z) / d) * passo;
    }
    return passo > 0 && d <= passo + 1e-6;
  };

  /** Um passo da lógica, com o que cada botão pede. */
  const passo = () => {
    ha += PASSO;
    espera -= PASSO;
    let eventos: Evento[] = [];
    if (acao === 'andando') {
      if (vista !== 'arena') irAte(0, ele.z - 5);
      else if (irAte(MEIO[trecho + 1][0], MEIO[trecho + 1][1]) && ++trecho >= MEIO.length - 2) return comecar('andando');
    } else if (acao === 'virando') {
      const [x, z] = VOLTA[(trecho + 1) % VOLTA.length];
      if (irAte(x, z)) trecho++;
    } else if (acao === 'atacando') {
      eventos = avancar(briga);
      if (ha > 6.5) return comecar('atacando');
    } else if (acao === 'apanhando') {
      const bravo = briga.lutadores[1];
      if (espera <= 0 && ha > 0.8) {
        espera = 1.3;
        // Cada pancada vem de um lado.
        eventos = [{ tipo: 'golpe', de: bravo.id, em: ele.id, dano: 20 }];
        trecho++;
      } else if (espera < 0.8) {
        const a = [0, 1.6, 3.1, -1.5][trecho % 4];
        const [x, z] = [ele.x + Math.sin(a) * 0.68, ele.z - Math.cos(a) * 0.68];
        bravo.x += (x - bravo.x) * 0.2;
        bravo.z += (z - bravo.z) * 0.2;
      }
    } else if (acao === 'entrando') {
      ele.entrando = Math.max(0, ele.entrando - PASSO);
      if (ha > 2.4) return comecar('entrando');
    } else if (acao === 'caindo') {
      if (ha > 0.9 && !trecho) {
        trecho = 1;
        briga.lutadores = [];
        eventos = [
          { tipo: 'caiu', quem: ele.id, lado: 'jogador', oQue: TIPO, por: [] },
        ];
      }
      if (ha > 2.6) return comecar('caindo');
    } else if (acao === 'valendo') {
      eventos = avancar(briga);
      if (ele.vida <= 0) espera = trecho++ ? espera : 2;
      if (trecho && espera <= 0) return comecar('valendo');
    }
    campo.receber(eventos, briga);
  };

  const ajustar = () => {
    const c = renderer.domElement;
    const [w, h] = [c.clientWidth, c.clientHeight];
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, CONFIG.tela.nitidezMaxima));
    renderer.setSize(w, h, false);
    alinhar(daArena, encaixar(w, h, 0), w, h);
    dePerto.aspect = w / h;
    // Em pé, a tela é estreita: abre a lente para caber.
    dePerto.fov = w < h ? 34 : 28;
    dePerto.updateProjectionMatrix();
  };

  let cartaDe: string | null = null;
  const mostrarCarta = () => {
    const qual = TIPO + antigo;
    el('cartas').hidden = vista !== 'carta';
    if (vista !== 'carta' || cartaDe === qual) return;
    cartaDe = qual;
    el('aviso').textContent = 'Tirando a foto da carta...';
    setTimeout(() => {
      el('cartas').replaceChildren(pintarCartas(renderer).cartas[TIPO].viva);
      renderer.setViewport(0, 0, 1, 1);
      ajustar();
      dizer();
    }, 40);
  };

  const dizer = () => {
    el('aviso').textContent = vista === 'perto' ? 'Arraste para girar em volta dele' : vista === 'arena' ? 'Tamanho e ângulo de verdade da partida' : 'A carta é uma foto do próprio boneco';
  };

  const verDe = (qual: Vista) => {
    vista = qual;
    const arena = vista === 'arena';
    const i = ilhotas.indexOf(infinita);
    if (arena && i >= 0) ilhotas.splice(i, 1);
    if (!arena && i < 0) ilhotas.push(infinita);
    if (arena && !mapa) cena.add((mapa = criarMapa()).grupo);
    if (mapa) mapa.grupo.visible = arena;
    chao.visible = !arena;
    cena.fog = arena ? null : nevoa;
    for (const b of el('vistas').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === vista));
    const alcance = arena ? 12 : 4;
    Object.assign(sol.shadow.camera, { left: -alcance, right: alcance, top: alcance, bottom: -alcance, near: 1, far: 40 });
    sol.shadow.camera.updateProjectionMatrix();
    dizer();
    mostrarCarta();
    // "Valendo" precisa do mapa inteiro em volta.
    comecar(acao);
  };

  // --- Botões.
  const botao = (onde: string, id: string, texto: string, aoTocar: () => void) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = `${onde}-${id}`;
    b.dataset.id = id;
    b.textContent = texto;
    b.addEventListener('click', aoTocar);
    el(onde).append(b);
  };
  for (const [id, texto] of ACOES) botao('acoes', id, texto, () => {
    acao = id;
    if (id === 'valendo' && vista !== 'arena') verDe('arena');
    else if (vista === 'carta') verDe('perto');
    else comecar(id);
  });
  for (const [id, texto] of VISTAS) botao('vistas', id, texto, () => {
    if (id === 'perto' && acao === 'valendo') acao = 'atacando';
    verDe(id);
  });
  const vestir = () => {
    const e = ELENCO[TIPO];
    antigo &&= !!e.antigo;
    CRIAR_ALIADO[TIPO] = antigo ? e.antigo! : e.novo;
    el('versao').hidden = !e.antigo;
    el('versao').setAttribute('aria-pressed', String(antigo));
    el('versao').textContent = antigo ? 'Vendo o antigo' : 'Ver como era antes';
    el('nome').textContent = nomeDe(TIPO);
    for (const b of el('quem').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === TIPO));
  };
  for (const q of Object.keys(ELENCO) as Quem[]) botao('quem', q, nomeDe(q), () => {
    antigo = false;
    TIPO = q;
    vestir();
    mostrarCarta();
    comecar(acao);
  });
  vestir();
  el('versao').addEventListener('click', () => {
    antigo = !antigo;
    vestir();
    mostrarCarta();
    comecar(acao);
  });
  el('lento').addEventListener('click', () => {
    lento = !lento;
    el('lento').setAttribute('aria-pressed', String(lento));
  });

  // --- Dedo: gira, e com dois dedos aproxima.
  const dedos = new Map<number, [number, number]>();
  const palco = renderer.domElement;
  palco.addEventListener('pointerdown', (e) => {
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
    palco.setPointerCapture(e.pointerId);
  });
  palco.addEventListener('pointermove', (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes || vista !== 'perto') return;
    const outro = [...dedos].find(([id]) => id !== e.pointerId)?.[1];
    if (outro) {
      const [a, b] = [Math.hypot(antes[0] - outro[0], antes[1] - outro[1]), Math.hypot(e.clientX - outro[0], e.clientY - outro[1])];
      if (b > 10) olho.longe *= a / b;
    } else {
      olho.giro -= (e.clientX - antes[0]) * 0.009;
      olho.alto += (e.clientY - antes[1]) * 0.006;
    }
    olho.alto = Math.max(0.05, Math.min(1.45, olho.alto));
    olho.longe = Math.max(2, Math.min(9, olho.longe));
    dedos.set(e.pointerId, [e.clientX, e.clientY]);
  });
  for (const t of ['pointerup', 'pointercancel'] as const) palco.addEventListener(t, (e) => dedos.delete(e.pointerId));
  palco.addEventListener('wheel', (e) => {
    e.preventDefault();
    olho.longe = Math.max(2, Math.min(9, olho.longe * Math.exp(e.deltaY * 0.001)));
  }, { passive: false });

  new ResizeObserver(ajustar).observe(palco);
  ajustar();
  verDe('perto');

  let sobra = 0;
  const quadro = (real: number, desenhar = true) => {
    const dt = real * (lento ? 0.2 : 1);
    tempo += dt;
    sobra += dt;
    while (sobra >= PASSO) {
      sobra -= PASSO;
      passo();
    }
    const um = { jogador: 1, rival: 1 };
    campo.animar(briga, tempo, dt, um, CONFIG.mare.altura.baixa, um, sobra / PASSO);
    const arena = vista === 'arena';
    // De perto, a barra de vida só tapa a vista.
    if (!arena) for (const o of campo.grupo.children) if (o.children[0]?.renderOrder === 10) o.visible = false;
    mapa?.animar(tempo, CONFIG.mare.altura.baixa, false);
    // A câmera segue por igual, para qualquer tranco dele aparecer.
    const naFrente = acao === 'andando' && !arena ? sobra * velocidadeAgora(ele) : 0;
    const pega = acao === 'andando' ? 1 : 1 - Math.exp(-real * 4);
    foco.x += (ele.x - foco.x) * pega;
    foco.z += (ele.z - naFrente - foco.z) * pega;
    sol.target.position.copy(arena ? new THREE.Vector3() : foco);
    sol.position.copy(sol.target.position).add(new THREE.Vector3(-10, 11, 3.5));
    if (!arena) {
      chao.position.set(Math.round(foco.x), 0, Math.round(foco.z));
      const alvo = foco.clone().setY(0.3);
      dePerto.position.set(
        Math.sin(olho.giro) * Math.cos(olho.alto), Math.sin(olho.alto), Math.cos(olho.giro) * Math.cos(olho.alto),
      ).multiplyScalar(olho.longe * 0.75).add(alvo);
      dePerto.lookAt(alvo);
    }
    const usada = arena ? daArena : dePerto;
    usada.updateMatrixWorld();
    // O campo guarda esta câmera para virar as barras para ela.
    camera.quaternion.copy(usada.quaternion);
    camera.position.copy(usada.position);
    camera.projectionMatrix.copy(usada.projectionMatrix);
    if (desenhar && vista !== 'carta') renderer.render(cena, usada);
  };
  let antes = performance.now();
  renderer.setAnimationLoop((ms) => {
    const real = Math.min(0.1, Math.max(0, (ms - antes) / 1000));
    antes = ms;
    if (!parada) quadro(real);
  });
  // Para tirar fotos quadro a quadro, na conferência.
  let parada = false;
  Object.assign(window, { sala: { quadro, olho, parar: () => (parada = true), info: renderer.info } });
}

setTimeout(() => {
  try {
    iniciar();
  } catch (erro) {
    console.error(erro);
    el('aviso').textContent = 'Este navegador não conseguiu abrir o 3D. Tente em outro.';
  }
}, 60);

// A carta começa logo abaixo dos botões, em quantas linhas eles couberem.
const topo = document.querySelector('header')!;
new ResizeObserver(() => document.documentElement.style.setProperty('--topo', `${topo.offsetHeight}px`)).observe(topo);
