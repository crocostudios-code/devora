import * as THREE from 'three';
import { CONFIG, type CrocId } from './config';
import { aliadosDe, crocDe, distancia, pontoDeEntrada, type Lado } from './logica/briga';
import { avisoDeMare, mareDaRodada } from './logica/mare';
import {
  armarSkill, avancarPartida, cancelarAliado, criarPartida, crocmasLivres, desarmarSkill, escolherDevorado, ficarPronto,
  forcaDaRodada, marcarAlvo, motivoParaNaoUsar, planejarAliado, type Partida, type Recusa,
} from './logica/partida';
import { jogarNoSorteio } from './logica/rivalProvisorio';
import type { Ponto } from './logica/terreno';
import { criarCamera, enquadrar } from './tela/camera';
import { criarCampo } from './tela/campo';
import { CRIAR_CROC } from './tela/crocs';
import { ligarDedo } from './tela/dedo';
import { criarInterface, el } from './tela/interface';
import { criarPantano } from './tela/pantano';
import { fotografar } from './tela/retratos';
import { ligarSom, som } from './tela/som';

const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
const CROCS = Object.keys(CONFIG.crocs) as CrocId[];
const RECUSAS: Record<Recusa, string> = {
  'sem crocmas': 'Faltam crocmas para essa carta',
  'arena cheia': `Cabem só ${CONFIG.briga.maxAliados} aliados seus na arena`,
  'fora de hora': 'Agora não dá para jogar',
  'vai ser devorada': 'Essa carta vai ser devorada nesta rodada',
  'sem carga': 'Junte 3 cargas: 1 por rodada e 1 por devorado',
  'sem devorado': 'Devore um aliado para liberar a Digestão',
  'sem alvo': 'Não há aliado rival na arena para engolir',
};

function criarCena() {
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
  return cena;
}

function iniciar() {
  const canvas = el<HTMLCanvasElement>('arena');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  const tela = criarInterface(fotografar(renderer));
  renderer.shadowMap.enabled = true;

  const cena = criarCena();
  const camera = criarCamera();
  const pantano = criarPantano();
  const campo = criarCampo(camera, (lado) => CRIAR_CROC[partida.jogadores[lado].croc]());
  cena.add(pantano.grupo, campo.grupo);

  let partida: Partida;
  let jogando = false;
  /** Carta escolhida na mão, e por onde ela está passando no arraste. */
  let escolhida: number | null = null;
  let passando: Ponto | null = null;
  /** Esperando o toque no aliado que a Bocarra vai engolir. */
  let mirando = false;
  let meuCroc: CrocId = 'croc';

  const novaPartida = () => {
    campo.limpar();
    const outros = CROCS.filter((c) => c !== meuCroc);
    const rival = outros[Math.floor(Math.random() * outros.length)];
    partida = criarPartida(Math.floor(Math.random() * 2 ** 32), { jogador: meuCroc, rival });
    escolhida = passando = null;
    mirando = false;
    jogarNoSorteio(partida, 'rival');
  };
  const comecar = (croc: CrocId) => {
    ligarSom();
    meuCroc = croc;
    novaPartida();
    jogando = true;
    tela.anunciarFase(partida);
  };
  const mostrarResultado = () => {
    const vida = (lado: Lado) => crocDe(partida.briga, lado)?.vida ?? 0;
    const titulo = { jogador: 'Você venceu!', rival: 'O rival venceu', empate: 'Empate!' }[partida.resultado!];
    const como = partida.briga.fim
      ? `Acabou na rodada ${partida.rodada}. Sobrou ${vida('jogador')} de vida para você e ${vida('rival')} para o rival.`
      : `Ninguém caiu em ${partida.rodada} rodadas: ${vida('jogador')} de vida contra ${vida('rival')}.`;
    const { jogador, rival } = partida.jogadores;
    const devorados = `Aliados devorados: você ${jogador.devorados.length}, rival ${rival.devorados.length}.`;
    tela.abrirPainel(titulo, [como, devorados], 'Jogar de novo', meuCroc, comecar);
  };

  const eu = () => partida.jogadores.jogador;
  const estaPosta = (id: number) => eu().jogada.aliados.some((a) => a.carta.id === id);
  const naMinhaMetade = (p: Ponto) => p.z > -0.6;

  const soltarEm = (p: Ponto) => {
    if (escolhida === null) return;
    if (!naMinhaMetade(p)) {
      tela.avisar('Solte na sua metade, a de baixo');
      return;
    }
    const recusa = planejarAliado(partida, 'jogador', escolhida, p);
    if (recusa) tela.avisar(RECUSAS[recusa]);
    escolhida = null;
    mirando = false;
  };

  ligarDedo(canvas, camera, tela.botoesDaMao, {
    pegar(lugar) {
      const carta = eu().mao[lugar];
      return jogando && partida.fase === 'escolha' && !eu().jogada.pronto && !!carta;
    },
    passar(lugar, p) {
      const carta = eu().mao[lugar];
      if (partida.fase !== 'escolha' || !carta) return;
      escolhida = carta.id;
      passando = p;
    },
    soltar(p) {
      passando = null;
      if (p) soltarEm(p);
      escolhida = null;
    },
    tocarCarta(lugar) {
      const carta = eu().mao[lugar];
      if (!carta) return;
      if (estaPosta(carta.id)) {
        cancelarAliado(partida, 'jogador', carta.id);
        escolhida = null;
      } else if (CONFIG.cartas[carta.tipo].custo > crocmasLivres(eu())) {
        tela.avisar(RECUSAS['sem crocmas']);
      } else escolhida = escolhida === carta.id ? null : carta.id;
    },
    tocarArena(p) {
      if (!jogando || partida.fase !== 'escolha' || eu().jogada.pronto) return;
      if (escolhida !== null) {
        soltarEm(p);
        return;
      }
      const perto = partida.briga.lutadores
        .filter((l) => l.tipo !== 'croc' && distancia(l, p) < 1 && !(mirando && l.lado === 'jogador'))
        .sort((a, b) => distancia(a, p) - distancia(b, p))[0];
      if (!perto) return;
      if (mirando) {
        const recusa = armarSkill(partida, 'jogador', perto.id);
        if (recusa) tela.avisar(RECUSAS[recusa]);
        mirando = false;
        return;
      }
      if (perto.lado === 'jogador' && perto.tipo !== 'croc') {
        escolherDevorado(partida, 'jogador', perto.id);
        if (eu().jogada.devorar) tela.avisar(`NHAC! +${CONFIG.cartas[perto.tipo].dano} de dano e +1 carga`);
        return;
      }
      marcarAlvo(partida, 'jogador', perto.id);
      if (eu().jogada.marcado) tela.avisar('Alvo do seu Croc marcado');
    },
  });
  el('skill').addEventListener('click', () => {
    if (mirando || eu().jogada.skill) {
      mirando = false;
      desarmarSkill(partida, 'jogador');
      return;
    }
    const motivo = motivoParaNaoUsar(partida, 'jogador');
    if (motivo) tela.avisar(RECUSAS[motivo]);
    else if (eu().croc === 'harry') {
      // Já começa mirando no mais forte; tocar em outro troca.
      const maisForte = aliadosDe(partida.briga, 'rival').reduce((m, l) => (l.vida > m.vida ? l : m));
      armarSkill(partida, 'jogador', maisForte.id);
      mirando = true;
    } else armarSkill(partida, 'jogador');
    escolhida = null;
  });
  el('pronto').addEventListener('click', () => ficarPronto(partida, 'jogador'));

  const ajustarTela = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, CONFIG.tela.nitidezMaxima));
    renderer.setSize(w, h, false);
    enquadrar(camera, w, h, el('topo').offsetHeight, el('base').offsetHeight);
  };

  novaPartida();
  tela.mostrar(partida!, null, false);
  const vigia = new ResizeObserver(ajustarTela);
  for (const id of ['arena', 'topo', 'base']) vigia.observe(el(id));
  ajustarTela();
  tela.abrirPainel(
    'Nhac! Maré de Ferrugem',
    [
      'Arraste cartas para a sua metade e derrube o Croc rival.',
      'Toque num aliado seu para devorá-lo: seu Croc fica mais forte para sempre.',
      `Depois da rodada ${CONFIG.furia.ultimaRodadaNormal} vem a Fúria: tudo bate mais forte a cada rodada.`,
    ],
    'Jogar',
    meuCroc,
    comecar,
  );

  const passoFixo = 1 / CONFIG.briga.passosPorSegundo;
  let cheia = 0;
  let antes = 0;
  let sobra = 0;
  renderer.setAnimationLoop((ms) => {
    const agora = ms / 1000;
    const passo = Math.min(0.1, Math.max(0, agora - antes));
    antes = agora;
    // A lógica anda sempre em passos iguais, seja qual for a velocidade da tela.
    sobra = jogando ? sobra + passo : 0;
    while (jogando && sobra >= passoFixo) {
      sobra -= passoFixo;
      const eventos = avancarPartida(partida);
      campo.receber(eventos, partida.briga);
      for (const e of eventos) {
        if (e.tipo === 'devorou' || e.tipo === 'engoliu') {
          // Espera o aliado chegar na boca.
          setTimeout(() => {
            som.nhac();
            tela.anunciar('NHAC!', true);
          }, 330);
        }
        if (e.tipo === 'skill') {
          tela.anunciar(`${CONFIG.crocs[e.croc].skill}!`);
          if (e.croc === 'mike') som.grave();
          else som.skill();
        }
        if (e.tipo !== 'fase') continue;
        escolhida = passando = null;
        mirando = false;
        tela.anunciarFase(partida);
        if (e.fase === 'escolha') jogarNoSorteio(partida, 'rival');
        if (e.fase === 'fim') {
          jogando = false;
          setTimeout(mostrarResultado, partida.briga.fim ? 1600 : 500);
        }
      }
    }

    const alta = mareDaRodada(partida.rodada) === 'alta' ? 1 : 0;
    const ritmo = menosMovimento.matches ? 1 : passo / CONFIG.tela.segundosParaMareMudar;
    cheia += THREE.MathUtils.clamp(alta - cheia, -ritmo, ritmo);
    const tempo = menosMovimento.matches ? 0 : agora;
    pantano.animar(tempo, THREE.MathUtils.smoothstep(cheia, 0, 1), avisoDeMare(partida.rodada) === 'vai subir');

    const planos = eu()
      .jogada.aliados.filter((a) => !passando || a.carta.id !== escolhida)
      .map((a) => ({ chave: String(a.carta.id), tipo: a.carta.tipo, x: a.x, z: a.z }));
    const carta = eu().mao.find((c) => c.id === escolhida);
    if (carta && passando && naMinhaMetade(passando)) {
      planos.push({ chave: 'passando', tipo: carta.tipo, ...pontoDeEntrada(partida.briga, 'jogador', passando) });
    }
    campo.mostrarPlanos(planos, escolhida !== null);
    // O Harry cresce a cada devorado. Na Fúria, todos crescem um pouco.
    const tamanho = (lado: Lado) => {
      const { croc, devorados } = partida.jogadores[lado];
      const furia = Math.min(0.2, (forcaDaRodada(partida.rodada) - 1) * 0.06);
      return 1 + furia + (croc === 'harry' ? Math.min(0.4, devorados.length * 0.08) : 0);
    };
    campo.animar(partida.briga, tempo, passo, { jogador: tamanho('jogador'), rival: tamanho('rival') });
    const { marcado, devorar, skill } = eu().jogada;
    campo.marcar({ alvo: partida.fase === 'fim' ? null : marcado, devorar, engolir: skill?.alvo ?? null }, tempo);
    tela.mostrar(partida, escolhida, mirando);
    renderer.render(cena, camera);
  });
}

try {
  iniciar();
} catch (erro) {
  console.error(erro);
  el('aviso').textContent = 'Este navegador não conseguiu abrir o 3D. Tente em outro.';
}
