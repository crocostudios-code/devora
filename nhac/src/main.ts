import * as THREE from 'three';
import { CONFIG, type CartaId, type CrocId, type Nivel } from './config';
import { crocDe, distancia, miraveisDe, pontoDeEntrada, type Lado } from './logica/briga';
import { criarBot } from './logica/bot';
import { alturaDaAgua, avisoDeMare } from './logica/mare';
import {
  avancarPartida, criarPartida, lugarDoPedido, marcarAlvo, motivoParaNaoUsar, nivelDaFuria, pedirCarta, segundosDe, testarMare, usarSkill,
  type Partida, type Recusa,
} from './logica/partida';
import type { Ponto } from './logica/terreno';
import { criarPainelDeAjuste, lembrarAjustes } from './tela/ajuste';
import { alinhar, criarCamera, encaixar } from './tela/camera';
import { criarCampo } from './tela/campo';
import { pintarCartas } from './tela/cartas';
import { ligarDedo, ligarSegurar } from './tela/dedo';
import { explicarCarta, explicarCrocmas, explicarSkill } from './tela/explicacoes';
import { criarInterface, NIVEIS, el, type Mira } from './tela/interface';
import { criarMapa } from './tela/mapa';
import { fotografar } from './tela/retratos';
import { ligarSom, mudarSom, recomecarMusica, tocarMusica } from './tela/som';
import { criarModoDeTeste } from './tela/teste';

const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
/** Onde ficam guardados o último Croc e a última dificuldade. */
const ESCOLHA = 'nhac-escolha';
const SOM = 'nhac-som';
const CROCS = Object.keys(CONFIG.crocs) as CrocId[];
function criarCena() {
  const cena = new THREE.Scene();
  cena.background = new THREE.Color(0x12383a);
  // Fim de tarde: sol baixo e dourado vindo da esquerda, e céu mais frio nas sombras.
  cena.add(new THREE.HemisphereLight(0xf2f3f0, 0x5d7f80, 2.05));
  const sol = new THREE.DirectionalLight(0xffdcae, 2.5);
  sol.position.set(-10, 11, 3.5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.radius = 2.2;
  sol.shadow.normalBias = 0.03;
  Object.assign(sol.shadow.camera, { left: -11, right: 11, top: 12, bottom: -12, near: 1, far: 40 });
  cena.add(sol);
  return cena;
}

function iniciar() {
  const canvas = el<HTMLCanvasElement>('arena');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
  lembrarAjustes();
  const fotos = fotografar(renderer);
  const arte = pintarCartas(renderer);
  const tela = criarInterface(fotos, arte);
  renderer.shadowMap.enabled = true;

  const cena = criarCena();
  const camera = criarCamera();
  const mapa = criarMapa();
  const teste = criarModoDeTeste();
  const campo = criarCampo(camera, (lado) => partida.jogadores[lado].croc, arte.pecas);
  cena.add(mapa.grupo, teste, campo.grupo);

  let partida: Partida;
  let rival: (p: Partida) => void;
  let jogando = false;
  /** Lugar da mão da carta escolhida, e por onde ela está passando no arraste. */
  let escolhida: number | null = null;
  let passando: Ponto | null = null;
  let mira: Mira = null;
  let meuCroc: CrocId = 'croc';
  let nivel: Nivel = 'normal';
  // O navegador pode proibir guardar. Aí a escolha vale só até fechar a página.
  try {
    const [c, n] = (localStorage.getItem(ESCOLHA) ?? '').split(',');
    if (c in CONFIG.crocs) meuCroc = c as CrocId;
    if (n in CONFIG.bot.niveis) nivel = n as Nivel;
  } catch {
    /* sem problema */
  }

  const novaPartida = () => {
    campo.limpar();
    const outros = CROCS.filter((c) => c !== meuCroc);
    const semente = Math.floor(Math.random() * 2 ** 32);
    partida = criarPartida(semente, { jogador: meuCroc, rival: outros[semente % outros.length] });
    partida.jogadores.rival.ritmo = CONFIG.bot.niveis[nivel].ritmo;
    rival = criarBot('rival', semente + 1, CONFIG.bot.niveis[nivel]);
    escolhida = passando = mira = null;
  };
  const comecar = (croc: CrocId, dificuldade: Nivel) => {
    ligarSom();
    meuCroc = croc;
    nivel = dificuldade;
    try {
      localStorage.setItem(ESCOLHA, `${croc},${dificuldade}`);
    } catch {
      /* sem problema */
    }
    novaPartida();
    recomecarMusica();
    jogando = true;
    tela.zerarPlacar();
  };
  const escolherCroc = (titulo: string, linhas: string[]) => tela.abrirPainel(titulo, linhas, 'Jogar', meuCroc, nivel, comecar);
  const mostrarResultado = () => {
    const fim = partida.resultado!;
    const titulo = { jogador: 'Você venceu!', rival: 'O rival venceu', empate: 'Empate!' }[fim];
    const lado = (l: Lado, quem: string) => ({
      quem,
      croc: partida.jogadores[l].croc,
      vida: Math.ceil(crocDe(partida.briga, l)?.vida ?? 0),
      dentes: tela.dentesDe(l),
      venceu: fim === l,
    });
    tela.abrirResultado(
      fim,
      titulo,
      `Dificuldade ${NIVEIS[nivel]}. A partida durou ${el('relogio').textContent}.`,
      [lado('jogador', 'Você'), lado('rival', 'Rival')],
      () => comecar(meuCroc, nivel),
      () => escolherCroc('Escolha seu Croc', ['Cada um tem uma skill diferente.']),
    );
  };

  const eu = () => partida.jogadores.jogador;
  /** Em quem dá para tocar agora: nos do rival que estão à vista. */
  const tocaveis = () => miraveisDe(partida.briga, 'rival');
  const naMinhaMetade = (p: Ponto) => p.z > -0.6;
  /** Magia cai em qualquer lugar. Aliado arrastado para fora da área vai para o lugar certo mais perto. */
  const eMagia = () => {
    const carta = escolhida === null ? null : eu().mao[escolhida];
    return !!carta && !!CONFIG.cartas[carta.tipo].magia;
  };
  const responder = (recusa: Recusa | null) => {
    if (!recusa || recusa === 'acabou') return;
    // Nada de texto: treme o que está faltando.
    tela.negar(recusa === 'sem crocmas' ? 'cofre' : 'skill');
  };
  const soltarEm = (p: Ponto) => {
    if (escolhida === null) return;
    responder(pedirCarta(partida, 'jogador', escolhida, p));
    escolhida = null;
  };

  // Segurar qualquer coisa mostra o que ela faz. Precisa vir antes dos toques, para poder anulá-los.
  const cartasSeguradas = tela.botoesDaMao.map((botao, lugar) =>
    ligarSegurar(botao, () => {
      const carta = eu().mao[lugar];
      if (carta) tela.explicar(explicarCarta(carta.tipo));
    }, tela.pararDeExplicar),
  );
  ligarSegurar(el('skill'), () => tela.explicar(explicarSkill(eu())), tela.pararDeExplicar);
  ligarSegurar(el('cofre'), () => tela.explicar(explicarCrocmas()), tela.pararDeExplicar);

  ligarDedo(canvas, camera, tela.botoesDaMao, {
    pegar: (lugar) => jogando && !!eu().mao[lugar],
    passar(lugar, p) {
      if (!jogando) return;
      escolhida = lugar;
      passando = p;
      mira = null;
    },
    soltar(p) {
      passando = null;
      if (p && jogando) soltarEm(p);
      // Voltou para a mão: se estava esperando, desiste.
      else if (escolhida !== null && escolhida === lugarDoPedido(eu())) eu().pedido = null;
      escolhida = null;
    },
    tocarCarta(lugar) {
      if (cartasSeguradas[lugar]()) return;
      // Tocar na que está esperando tira ela da arena.
      if (lugar === lugarDoPedido(eu())) {
        eu().pedido = null;
        escolhida = null;
        return;
      }
      escolhida = escolhida === lugar ? null : lugar;
      mira = null;
    },
    tocarArena(p) {
      if (!jogando) return;
      if (escolhida !== null) {
        // Sem arrastar, ninguém viu onde ia cair: do lado do rival, avisa que não pode.
        if (eMagia() || naMinhaMetade(p)) soltarEm(p);
        else campo.negar();
        return;
      }
      const perto = tocaveis()
        .filter((l) => distancia(l, p) < 1.2)
        .sort((a, b) => distancia(a, p) - distancia(b, p))[0];
      if (!perto) return;
      if (mira === 'engolir') responder(usarSkill(partida, 'jogador', perto.id));
      else marcarAlvo(partida, 'jogador', perto.id);
      mira = null;
    },
  });
  el('skill').addEventListener('click', () => {
    escolhida = null;
    if (mira === 'engolir') mira = null;
    else {
      mira = null;
      const motivo = motivoParaNaoUsar(partida, 'jogador');
      if (motivo) responder(motivo);
      else if (eu().croc === 'harry') mira = 'engolir';
      else usarSkill(partida, 'jogador');
    }
  });

  let comMusica = true;
  try {
    // 'efeitos' é de quando havia efeitos sonoros: quem escolheu já não queria música.
    comMusica = !['mudo', 'efeitos'].includes(localStorage.getItem(SOM) ?? '');
  } catch {
    /* sem problema */
  }
  const usarModo = () => {
    mudarSom(comMusica);
    el('som').dataset.modo = comMusica ? 'tudo' : 'mudo';
    el('som').setAttribute('aria-label', comMusica ? 'Música ligada' : 'Música desligada');
  };
  usarModo();
  el('som').addEventListener('click', () => {
    ligarSom();
    comMusica = !comMusica;
    try {
      localStorage.setItem(SOM, comMusica ? 'tudo' : 'mudo');
    } catch {
      /* sem problema */
    }
    usarModo();
  });

  let nitidez: number = CONFIG.tela.nitidezMaxima;
  const ajustarTela = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, nitidez));
    renderer.setSize(w, h, false);
    const base = el('base').offsetHeight;
    const encaixe = encaixar(w, h, base);
    alinhar(camera, encaixe, w, h);
    // O aviso fica na água de baixo, para não cobrir o Croc rival.
    el('aviso').style.bottom = `${base + 2}px`;
  };

  // Três toques seguidos no relógio ligam e desligam o modo de teste.
  let toques: number[] = [];
  el('relogio').addEventListener('click', () => {
    const agora = performance.now();
    toques = [...toques.filter((t) => agora - t < 1500), agora];
    if (toques.length < 3) return;
    toques = [];
    teste.visible = !teste.visible;
  });

  el('testar-mare').addEventListener('click', () => {
    if (jogando) testarMare(partida);
  });

  novaPartida();
  tela.mostrar(partida!, null, null);
  const vigia = new ResizeObserver(ajustarTela);
  for (const id of ['arena', 'base']) vigia.observe(el(id));
  ajustarTela();
  const abrirComeco = () => escolherCroc(
    'Nhac! Maré de Ferrugem',
    [
      'Derrube as duas guaritas: aí o Croc rival entra na briga, e você pode acabar com ele.',
      'Segure uma carta ou a skill para ver o que ela faz.',
    ],
  );
  const ajuste = criarPainelDeAjuste(fotos, () => {
    // A partida que aparece atrás do painel já entra com os números novos.
    novaPartida();
    abrirComeco();
  });
  el('painel-ajuste').addEventListener('click', () => {
    el('painel').hidden = true;
    ajuste.abrir();
  });
  abrirComeco();

  const passoFixo = 1 / CONFIG.briga.passosPorSegundo;
  let antes = 0;
  let quadros = 0;
  let somaDosQuadros = 0;
  let sobra = 0;
  renderer.setAnimationLoop((ms) => {
    const agora = ms / 1000;
    const passo = Math.min(0.1, Math.max(0, agora - antes));
    // Se o celular não dá conta por dois segundos seguidos, a imagem perde um pouco de nitidez. Voltar de outro aplicativo não conta.
    if (agora - antes < 1) {
      quadros++;
      somaDosQuadros += agora - antes;
    }
    if (somaDosQuadros > 2) {
      if (somaDosQuadros / quadros > 1 / 40 && nitidez > 1) {
        nitidez = Math.max(1, Math.min(devicePixelRatio, nitidez) - 0.35);
        ajustarTela();
      }
      quadros = somaDosQuadros = 0;
    }
    antes = agora;
    // A lógica anda sempre em passos iguais, seja qual for a velocidade da tela.
    sobra = jogando ? sobra + passo : 0;
    while (jogando && sobra >= passoFixo) {
      sobra -= passoFixo;
      rival(partida);
      const eventos = avancarPartida(partida);
      campo.receber(eventos, partida.briga);
      for (const e of eventos) {
        // Espera o aliado chegar na boca.
        if (e.tipo === 'engoliu' && e.lado === 'jogador') setTimeout(() => tela.anunciar('NHAC!', true), 330);
        if (e.tipo === 'crocmas' && e.lado === 'jogador') tela.ganhar(`+${e.quanto}`);
        if (e.tipo === 'caiu' && (e.oQue === 'guarita' || e.oQue === 'croc')) tela.ganharDente(e.lado === 'rival' ? 'jogador' : 'rival', campo.naTela(e.quem));
        if (e.tipo === 'furia' && e.nivel === 1) tela.piscarFuria();
        if (e.tipo === 'fim') {
          jogando = false;
          escolhida = passando = mira = null;
          setTimeout(mostrarResultado, 2300);
        }
      }
    }

    const vaiSubir = jogando && avisoDeMare(partida.relogioDaMare) === 'vai subir';
    const tempo = menosMovimento.matches ? 0 : agora;
    // Com "reduzir movimento" ligado no celular, a água e o vento ficam lentos, mas não param.
    if (jogando) tocarMusica(nivelDaFuria(segundosDe(partida)));
    mapa.animar(menosMovimento.matches ? agora * 0.5 : agora, alturaDaAgua(partida.relogioDaMare + sobra), vaiSubir);

    const carta = escolhida === null ? null : eu().mao[escolhida];
    const ondeCai = (tipo: CartaId, p: Ponto) => ({ tipo, ...(CONFIG.cartas[tipo].magia ? p : pontoDeEntrada(partida.briga, 'jogador', p, tipo)) });
    const plano = carta && passando ? ondeCai(carta.tipo, passando) : null;
    const { pedido, mao, crocmas } = eu();
    const esperando = pedido && mao[lugarDoPedido(eu())];
    const espera = esperando ? { ...ondeCai(esperando.tipo, pedido.onde), parte: Math.min(1, crocmas / CONFIG.cartas[esperando.tipo].custo) } : null;
    campo.mostrarPlano(plano, carta?.tipo ?? null, espera, partida.briga.mare, tempo, passo);
    // O Harry cresce a cada um que engole. Na Fúria, todos crescem um pouco.
    const tamanho = (lado: Lado) => {
      const { croc, engolidos } = partida.jogadores[lado];
      const furia = Math.min(0.2, (partida.briga.forca - 1) * 0.1);
      return 1 + furia + (croc === 'harry' ? Math.min(0.4, engolidos * 0.08) : 0);
    };
    // As rachaduras da Nina acendem conforme a skill carrega.
    const brilho = (lado: Lado) => {
      const { croc, cargas } = partida.jogadores[lado];
      const cheio = cargas / CONFIG.croc.cargasDaSkill;
      return croc === 'nina' ? 0.3 + cheio * 1.2 + (cheio >= 1 ? 1 + Math.sin(agora * 6) * 0.6 : 0) : 1;
    };
    campo.animar(partida.briga, tempo, passo, { jogador: tamanho('jogador'), rival: tamanho('rival') }, alturaDaAgua(partida.relogioDaMare), { jogador: brilho('jogador'), rival: brilho('rival') }, jogando ? sobra / passoFixo : 1);
    campo.marcar(partida.briga.marcados.jogador, mira ? tocaveis().map((l) => ({ id: l.id })) : [], agora);
    tela.mostrar(partida, escolhida, mira);
    // Com o painel aberto por cima, o celular fica livre para simular.
    if (!ajuste.aberto()) {
      const treme = menosMovimento.matches ? 0 : campo.tremor() ** 2 * 0.14;
      const { x, y } = camera.position;
      camera.position.x += Math.sin(agora * 71) * treme;
      camera.position.y += Math.sin(agora * 93 + 1) * treme;
      renderer.render(cena, camera);
      // Volta para o lugar, para o dedo continuar acertando.
      camera.position.set(x, y, camera.position.z);
      camera.updateMatrixWorld();
    }
  });
}

// Espera o aviso de abertura aparecer antes do trabalho pesado, que trava a página por um instante.
setTimeout(() => {
  try {
    iniciar();
  } catch (erro) {
    console.error(erro);
    el('aviso').textContent = 'Este navegador não conseguiu abrir o 3D. Tente em outro.';
  }
  el('abrindo').hidden = true;
}, 60);
