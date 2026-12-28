import * as THREE from 'three';
import { CONFIG, type CartaId } from './config';
import { avancar, colocarAliado, criarBriga, mudarMare, type Lado } from './logica/briga';
import { avisoDeMare, mareDaRodada } from './logica/mare';
import { criarCamera, enquadrar } from './tela/camera';
import { criarCampo } from './tela/campo';
import { criarCrocInicial, criarNina } from './tela/crocs';
import { criarPantano } from './tela/pantano';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const NOME_DO_LADO: Record<Lado, string> = { jogador: 'Seu lado', rival: 'O rival' };

function iniciar() {
  const canvas = el<HTMLCanvasElement>('arena');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true;

  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x12383a);
  cena.add(new THREE.HemisphereLight(0xfff1d6, 0x2c5a52, 2));
  const sol = new THREE.DirectionalLight(0xffe2b0, 2.6);
  sol.position.set(-7, 15, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.normalBias = 0.04;
  Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 12, bottom: -12, near: 1, far: 40 });
  cena.add(sol);

  const camera = criarCamera();
  const pantano = criarPantano();
  const campo = criarCampo(camera, { jogador: criarCrocInicial, rival: criarNina });
  cena.add(pantano.grupo, campo.grupo);

  // Campo de teste da briga: cartas livres e dos dois lados. A mão, as crocmas e o relógio entram na etapa 3.
  const total = CONFIG.partida.rodadas;
  let rodada = 1;
  let briga = criarBriga(mareDaRodada(rodada));
  let carta: CartaId = 'tatu';
  let recado = '';
  let recadoAte = 0;

  const avisar = (texto: string) => {
    recado = texto;
    recadoAte = performance.now() + 1800;
    mostrar();
  };

  const mostrar = () => {
    const aviso = avisoDeMare(rodada);
    el('rodada').textContent = `Rodada ${rodada} de ${total}`;
    el('mare').textContent = mareDaRodada(rodada) === 'alta' ? 'Maré alta: só pelo meio' : 'Maré baixa: tudo aberto';
    const fim = briga.fim && { jogador: 'Você derrubou o rival!', rival: 'Seu Croc caiu!', empate: 'Os dois caíram!' }[briga.fim];
    el('aviso').textContent = fim || recado || (aviso ? `A maré ${aviso} na próxima rodada!` : '');
    el('marcas').replaceChildren(
      ...Array.from({ length: total }, (_, i) => {
        const li = document.createElement('li');
        if (mareDaRodada(i + 1) === 'alta') li.classList.add('alta');
        if (i + 1 < rodada) li.classList.add('feita');
        if (i + 1 === rodada) li.classList.add('atual');
        return li;
      }),
    );
    for (const b of el('cartas').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.carta === carta));
  };

  el('cartas').replaceChildren(
    ...(Object.keys(CONFIG.cartas) as CartaId[]).map((id) => {
      const ficha = CONFIG.cartas[id];
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.carta = id;
      const nome = document.createElement('b');
      nome.textContent = ficha.nome;
      const numeros = document.createElement('span');
      numeros.textContent = `Dano ${ficha.dano}\nVida ${ficha.vida}`;
      b.append(nome, numeros);
      b.addEventListener('click', () => {
        carta = id;
        mostrar();
      });
      return b;
    }),
  );

  const mira = new THREE.Raycaster();
  const chao = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CONFIG.tela.alturaIlhota);
  canvas.addEventListener('pointerdown', (e) => {
    const area = canvas.getBoundingClientRect();
    const dedo = new THREE.Vector2(
      ((e.clientX - area.left) / area.width) * 2 - 1,
      1 - ((e.clientY - area.top) / area.height) * 2,
    );
    mira.setFromCamera(dedo, camera);
    const ponto = mira.ray.intersectPlane(chao, new THREE.Vector3());
    if (!ponto || briga.fim) return;
    const lado: Lado = ponto.z >= 0 ? 'jogador' : 'rival';
    if (!colocarAliado(briga, lado, carta, ponto)) {
      avisar(`${NOME_DO_LADO[lado]} já tem ${CONFIG.briga.maxAliados} aliados`);
    }
  });

  const recomecar = () => {
    campo.limpar();
    rodada = 1;
    recado = '';
    briga = criarBriga(mareDaRodada(rodada));
    mostrar();
  };
  el('recomecar').addEventListener('click', recomecar);
  el('avancar').addEventListener('click', () => {
    rodada = rodada === total ? 1 : rodada + 1;
    mudarMare(briga, mareDaRodada(rodada));
    mostrar();
  });

  // Abre com uma briga já montada, para ter o que ver.
  recomecar();
  colocarAliado(briga, 'jogador', 'caranguarda', { x: 0.6, z: 1.8 });
  colocarAliado(briga, 'jogador', 'lontrombadinha', { x: 1.6, z: 3.4 });
  colocarAliado(briga, 'jogador', 'tatu', { x: 3.6, z: 5.6 });
  colocarAliado(briga, 'rival', 'lontrombadinha', { x: -1.3, z: -3 });
  colocarAliado(briga, 'rival', 'tatu', { x: -1.8, z: -5.8 });
  colocarAliado(briga, 'rival', 'caranguarda', { x: 2.4, z: -6.2 });

  const ajustarTela = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, CONFIG.tela.nitidezMaxima));
    renderer.setSize(w, h, false);
    enquadrar(camera, w, h, el('topo').offsetHeight, el('base').offsetHeight);
  };
  const vigia = new ResizeObserver(ajustarTela);
  for (const id of ['arena', 'topo', 'base']) vigia.observe(el(id));
  ajustarTela();

  const passoFixo = 1 / CONFIG.briga.passosPorSegundo;
  let cheia = 0;
  let antes = 0;
  let sobra = 0;
  renderer.setAnimationLoop((ms) => {
    const agora = ms / 1000;
    const passo = Math.min(0.1, Math.max(0, agora - antes));
    antes = agora;
    if (recado && ms > recadoAte) {
      recado = '';
      mostrar();
    }
    // A lógica anda sempre em passos iguais, seja qual for a velocidade da tela.
    sobra += passo;
    while (sobra >= passoFixo) {
      sobra -= passoFixo;
      const acabada = briga.fim;
      campo.receber(avancar(briga), briga);
      if (briga.fim !== acabada) mostrar();
    }
    const alvo = mareDaRodada(rodada) === 'alta' ? 1 : 0;
    const ritmo = menosMovimento.matches ? 1 : passo / CONFIG.tela.segundosParaMareMudar;
    cheia += THREE.MathUtils.clamp(alvo - cheia, -ritmo, ritmo);
    const tempo = menosMovimento.matches ? 0 : agora;
    pantano.animar(tempo, THREE.MathUtils.smoothstep(cheia, 0, 1), avisoDeMare(rodada) === 'vai subir');
    campo.animar(briga, tempo, passo);
    renderer.render(cena, camera);
  });
}

try {
  iniciar();
} catch (erro) {
  console.error(erro);
  el('aviso').textContent = 'Este navegador não conseguiu abrir o 3D. Tente em outro.';
}
