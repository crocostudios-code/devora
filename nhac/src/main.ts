import * as THREE from 'three';
import { CONFIG, type CrocId, type Nivel } from './config';
import { crocDe, devoraveisDe, distancia, miraveisDe, pontoDeEntrada, type Lado } from './logica/briga';
import { criarBot } from './logica/bot';
import { alturaDaAgua, avisoDeMare } from './logica/mare';
import {
  avancarPartida, cartasDe, criarPartida, devorar, jogarCarta, marcarAlvo, motivoParaNaoUsar, nivelDaFuria, premioDe, segundosDe, testarMare, usarSkill,
  type Partida, type Recusa,
} from './logica/partida';
import type { Ponto } from './logica/terreno';
import { criarPainelDeAjuste, lembrarAjustes } from './tela/ajuste';
import { alinhar, criarCamera, encaixar } from './tela/camera';
import { criarCampo } from './tela/campo';
import { CRIAR_CROC } from './tela/crocs';
import { pintarCartas } from './tela/cartas';
import { ligarDedo, ligarSegurar } from './tela/dedo';
import { explicarCarta, explicarCrocmas, explicarDevorar, explicarSkill } from './tela/explicacoes';
import { criarInterface, NIVEIS, el, type Mira } from './tela/interface';
import { criarMapa } from './tela/mapa';
import { fotografar } from './tela/retratos';
import { ligarSom, MODOS_DE_SOM, mudarSom, recomecarMusica, som, tocarMusica, type ModoDeSom } from './tela/som';
import { criarModoDeTeste } from './tela/teste';

const menosMovimento = matchMedia('(prefers-reduced-motion: reduce)');
/** Onde ficam guardados o último Croc e a última dificuldade. */
const ESCOLHA = 'nhac-escolha';
const SOM = 'nhac-som';
const CROCS = Object.keys(CONFIG.crocs) as CrocId[];
const RECUSAS: Record<Recusa, string> = {
  acabou: 'A partida acabou',
  'sem crocmas': 'Faltam crocmas para essa carta',
  descansando: 'O Croc ainda está mastigando',
  'sem carga': 'A skill ainda está carregando',
  'sem cartas': 'Suas últimas cartas não podem ser devoradas',
  'sem devorado': 'Devore um aliado para liberar a Digestão',
  'sem alvo': 'Não há aliado para isso na arena',
};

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
  const campo = criarCampo(camera, (lado) => CRIAR_CROC[partida.jogadores[lado].croc]());
  cena.add(mapa.grupo, teste, campo.grupo);

  let partida: Partida;
  let rival: (p: Partida) => void;
  let jogando = false;
  let skillPronta = false;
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
    skillPronta = false;
    jogando = true;
    tela.anunciar('Valendo!');
    tela.avisar(`Você contra ${CONFIG.crocs[partida.jogadores.rival.croc].nome}`);
  };
  const escolherCroc = (titulo: string, linhas: string[]) => tela.abrirPainel(titulo, linhas, 'Jogar', meuCroc, nivel, comecar);
  const mostrarResultado = () => {
    const fim = partida.resultado!;
    const titulo = { jogador: 'Você venceu!', rival: 'O rival venceu', empate: 'Empate!' }[fim];
    const lado = (l: Lado, quem: string) => ({
      quem,
      croc: partida.jogadores[l].croc,
      vida: Math.ceil(crocDe(partida.briga, l)?.vida ?? 0),
      devorados: partida.jogadores[l].devorados,
      venceu: fim === l,
    });
    if (fim === 'jogador') som.vitoria();
    else som.derrota();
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
  /** Em quem dá para tocar agora: nos seus, para devorar, ou nos do rival que estão à vista. */
  const tocaveis = () => (mira === 'devorar' ? devoraveisDe(partida.briga, 'jogador') : miraveisDe(partida.briga, 'rival'));
  const naMinhaMetade = (p: Ponto) => p.z > -0.6;
  const responder = (recusa: Recusa | null) => {
    if (!recusa) return;
    som.recusou();
    tela.avisar(RECUSAS[recusa]);
  };
  const soltarEm = (p: Ponto) => {
    if (escolhida === null) return;
    if (!naMinhaMetade(p)) {
      tela.avisar('Solte na sua metade, a de baixo');
      return;
    }
    responder(jogarCarta(partida, 'jogador', escolhida, p));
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
  ligarSegurar(el('nhac'), () => tela.explicar(explicarDevorar()), tela.pararDeExplicar);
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
      escolhida = null;
    },
    tocarCarta(lugar) {
      if (cartasSeguradas[lugar]()) return;
      escolhida = escolhida === lugar ? null : lugar;
      mira = null;
    },
    tocarArena(p) {
      if (!jogando) return;
      if (escolhida !== null) {
        soltarEm(p);
        return;
      }
      const perto = tocaveis()
        .filter((l) => distancia(l, p) < 1.2)
        .sort((a, b) => distancia(a, p) - distancia(b, p))[0];
      if (!perto) return;
      if (mira === 'devorar') responder(devorar(partida, 'jogador', perto.id));
      else if (mira === 'engolir') responder(usarSkill(partida, 'jogador', perto.id));
      else {
        marcarAlvo(partida, 'jogador', perto.id);
        if (partida.briga.marcados.jogador) tela.avisar('Alvo marcado para o Croc e as guaritas');
      }
      mira = null;
    },
  });
  el('nhac').addEventListener('click', () => {
    escolhida = null;
    if (mira === 'devorar') mira = null;
    else if (eu().descanso > 0) responder('descansando');
    else if (cartasDe(eu()) <= CONFIG.partida.cartasMinimas) responder('sem cartas');
    else {
      // Com um aliado só, não há o que escolher.
      const meus = devoraveisDe(partida.briga, 'jogador');
      mira = null;
      if (!meus.length) responder('sem alvo');
      else if (meus.length === 1) responder(devorar(partida, 'jogador', meus[0].id));
      else mira = 'devorar';
    }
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

  // Um botão só, que passa pelos três modos.
  let modoDeSom: ModoDeSom = 'tudo';
  try {
    const salvo = localStorage.getItem(SOM) as ModoDeSom;
    if (MODOS_DE_SOM.includes(salvo)) modoDeSom = salvo;
  } catch {
    /* sem problema */
  }
  const usarModo = () => {
    mudarSom(modoDeSom);
    const nome = { tudo: 'Som: tudo ligado', efeitos: 'Som: sem música', mudo: 'Som: desligado' }[modoDeSom];
    el('som').dataset.modo = modoDeSom;
    el('som').setAttribute('aria-label', nome);
    return nome;
  };
  usarModo();
  el('som').addEventListener('click', () => {
    ligarSom();
    modoDeSom = MODOS_DE_SOM[(MODOS_DE_SOM.indexOf(modoDeSom) + 1) % MODOS_DE_SOM.length];
    try {
      localStorage.setItem(SOM, modoDeSom);
    } catch {
      /* sem problema */
    }
    tela.avisar(usarModo());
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
      'Arraste cartas para a arena, quebre uma guarita e derrube o Croc rival.',
      'Aperte NHAC! para devorar um aliado: quanto mais inteiro, mais força e vida para o seu Croc.',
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
  let avisouMare = false;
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
        if (e.tipo === 'devorou' || e.tipo === 'engoliu') {
          // Espera o aliado chegar na boca.
          setTimeout(() => {
            som.nhac();
            if (e.lado === 'jogador') tela.anunciar('NHAC!', true);
          }, 330);
        }
        if (e.tipo === 'skill') {
          tela.anunciar(`${CONFIG.crocs[e.croc].skill}!`);
          som.skill(e.croc);
        }
        if (e.tipo === 'crocmas' && e.lado === 'jogador') {
          tela.ganhar(`+${e.quanto} ${e.motivo === 'roubo' ? 'roubada' : 'por queda'}`);
        }
        if (e.tipo === 'afogou') som.splash();
        if (e.tipo === 'entrou') som.carta();
        if (e.tipo === 'crocmas' && e.lado === 'jogador') som.moeda();
        if (e.tipo === 'curou' && e.quanto) som.curou();
        if (e.tipo === 'puxou') som.gancho();
        if (e.tipo === 'atingiu') som.golpe(true);
        if (e.tipo === 'mare') som.mare();
        if (e.tipo === 'caiu' && e.oQue === 'guarita') {
          som.desabou();
          tela.anunciar(e.lado === 'rival' ? 'Guarita no chão!' : 'Perdeu a guarita!');
          tela.avisar(e.lado === 'rival' ? 'O Croc rival ficou sem proteção: ataque!' : 'Seu Croc ficou sem proteção!');
        } else if (e.tipo === 'caiu') som.caiu(e.oQue === 'croc');
        if (e.tipo === 'golpe') {
          const [quem, alvo] = [e.de, e.em].map((id) => partida.briga.lutadores.find((l) => l.id === id));
          if (!e.dano) som.desviou();
          else if (e.trombada) som.trombada();
          else if (quem?.bote) som.mordida();
          else if (quem?.tipo === 'guarita') som.tiro();
          else som.golpe(alvo?.tipo === 'croc');
        }
        if (e.tipo === 'furia' && e.nivel === 1) som.furia();
        if (e.tipo === 'furia' && e.nivel === 1) tela.anunciar('Fúria!');
        if (e.tipo === 'fim') {
          jogando = false;
          escolhida = passando = mira = null;
          setTimeout(mostrarResultado, 1600);
        }
      }
    }

    const vaiSubir = jogando && avisoDeMare(partida.relogioDaMare) === 'vai subir';
    if (vaiSubir && !avisouMare) {
      tela.anunciar('Maré subindo!');
      som.alerta();
    }
    avisouMare = vaiSubir;
    const tempo = menosMovimento.matches ? 0 : agora;
    // Com "reduzir movimento" ligado no celular, a água e o vento ficam lentos, mas não param.
    if (jogando) {
      tocarMusica(nivelDaFuria(segundosDe(partida)));
      const cheia = !motivoParaNaoUsar(partida, 'jogador');
      if (cheia && !skillPronta) som.pronta();
      skillPronta = cheia;
    }
    mapa.animar(menosMovimento.matches ? agora * 0.5 : agora, alturaDaAgua(partida.relogioDaMare + sobra), vaiSubir);

    const carta = escolhida === null ? null : eu().mao[escolhida];
    let plano = null;
    if (carta && passando && naMinhaMetade(passando)) {
      const onde = pontoDeEntrada(partida.briga, 'jogador', passando, carta.tipo);
      plano = { tipo: carta.tipo, ...onde };
    }
    campo.mostrarPlano(plano, escolhida !== null);
    // O Harry cresce a cada devorado. Na Fúria, todos crescem um pouco.
    const tamanho = (lado: Lado) => {
      const { croc, devorados } = partida.jogadores[lado];
      const furia = Math.min(0.2, (partida.briga.forca - 1) * 0.1);
      return 1 + furia + (croc === 'harry' ? Math.min(0.4, devorados.length * 0.08) : 0);
    };
    // As rachaduras da Nina acendem conforme a skill carrega.
    const brilho = (lado: Lado) => {
      const { croc, cargas } = partida.jogadores[lado];
      const cheio = cargas / CONFIG.croc.cargasDaSkill;
      return croc === 'nina' ? 0.3 + cheio * 1.2 + (cheio >= 1 ? 1 + Math.sin(agora * 6) * 0.6 : 0) : 1;
    };
    campo.animar(partida.briga, tempo, passo, { jogador: tamanho('jogador'), rival: tamanho('rival') }, alturaDaAgua(partida.relogioDaMare), { jogador: brilho('jogador'), rival: brilho('rival') });
    campo.marcar(partida.briga.marcados.jogador, mira ? tocaveis().map((l) => ({ id: l.id, premio: mira === 'devorar' ? premioDe(partida, l) : null })) : [], agora);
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
