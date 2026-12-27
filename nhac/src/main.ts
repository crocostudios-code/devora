import * as THREE from 'three';
import { CONFIG } from './config';
import { avisoDeMare, mareDaRodada } from './logica/mare';
import { criarCamera, enquadrar } from './tela/camera';
import { criarCrocInicial, criarNina } from './tela/crocs';
import { criarPantano } from './tela/pantano';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');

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

  const pantano = criarPantano();
  const meuCroc = criarCrocInicial();
  const rival = criarNina();
  const { posicaoCroc } = CONFIG.arena;
  const chao = CONFIG.tela.alturaIlhota;
  meuCroc.grupo.position.set(posicaoCroc.jogador.x, chao, posicaoCroc.jogador.z);
  rival.grupo.position.set(posicaoCroc.rival.x, chao, posicaoCroc.rival.z);
  rival.grupo.rotation.y = Math.PI;
  cena.add(pantano.grupo, meuCroc.grupo, rival.grupo);

  // Por enquanto o botão troca a rodada. O relógio entra na etapa 3.
  let rodada = 1;
  const total = CONFIG.partida.rodadas;
  const mostrarRodada = () => {
    const mare = mareDaRodada(rodada);
    const aviso = avisoDeMare(rodada);
    el('rodada').textContent = `Rodada ${rodada} de ${total}`;
    el('mare').textContent = mare === 'alta' ? 'Maré alta: só pelo meio' : 'Maré baixa: tudo aberto';
    el('aviso').textContent = aviso ? `A maré ${aviso} na próxima rodada!` : '';
    el('avancar').textContent = rodada === total ? 'Voltar à rodada 1' : 'Próxima rodada';
    el('marcas').replaceChildren(
      ...Array.from({ length: total }, (_, i) => {
        const li = document.createElement('li');
        if (mareDaRodada(i + 1) === 'alta') li.classList.add('alta');
        if (i + 1 < rodada) li.classList.add('feita');
        if (i + 1 === rodada) li.classList.add('atual');
        return li;
      }),
    );
  };
  el('avancar').addEventListener('click', () => {
    rodada = rodada === total ? 1 : rodada + 1;
    mostrarRodada();
  });
  mostrarRodada();

  const camera = criarCamera();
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

  let cheia = 0;
  let antes = 0;
  renderer.setAnimationLoop((ms) => {
    const agora = ms / 1000;
    const passo = Math.min(0.1, agora - antes);
    antes = agora;
    const alvo = mareDaRodada(rodada) === 'alta' ? 1 : 0;
    const ritmo = menosMovimento.matches ? 1 : passo / CONFIG.tela.segundosParaMareMudar;
    cheia += THREE.MathUtils.clamp(alvo - cheia, -ritmo, ritmo);
    const tempo = menosMovimento.matches ? 0 : agora;
    pantano.animar(tempo, THREE.MathUtils.smoothstep(cheia, 0, 1), avisoDeMare(rodada) === 'vai subir');
    meuCroc.animar(tempo);
    rival.animar(tempo + 1);
    renderer.render(cena, camera);
  });
}

try {
  iniciar();
} catch (erro) {
  console.error(erro);
  el('aviso').textContent = 'Este navegador não conseguiu abrir o 3D. Tente em outro.';
}
