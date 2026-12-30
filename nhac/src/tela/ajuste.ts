import { CONFIG, type CartaId, type CrocId } from '../config';
import {
  AJUSTES_DA_PARTIDA, AJUSTES_DAS_GUARITAS, AJUSTES_DAS_SKILLS, AJUSTES_DOS_CROCS, ajustesDaCarta, aplicar, escrito, mexer, mudancas, mudou,
  noLimite, original, TODOS, type Ajuste,
} from '../logica/ajustes';
import { criarSimulador, taxa, type Conta, type Resultado } from '../logica/simulador';
import { el } from './interface';

const GAVETA = 'nhac-ajustes';
const FAIXA = [0.45, 0.55];
const semHifen = (nome: string) => nome.replaceAll('\u00AD', '');
const porcento = (n: number) => `${Math.round(n * 100)}%`;

/** O navegador pode proibir guardar. Aí os números valem só até fechar a página. */
function guardar() {
  try {
    localStorage.setItem(GAVETA, JSON.stringify(mudancas()));
  } catch {
    /* sem problema */
  }
}

export function lembrarAjustes() {
  try {
    const salvo = JSON.parse(localStorage.getItem(GAVETA) ?? '{}');
    if (salvo && typeof salvo === 'object') aplicar(salvo);
  } catch {
    /* sem problema */
  }
}

function criar<T extends HTMLElement = HTMLElement>(marca: string, classe: string, pai: HTMLElement, texto = ''): T {
  const novo = document.createElement(marca) as T;
  novo.className = classe;
  if (texto) novo.textContent = texto;
  pai.append(novo);
  return novo;
}

/** Painel de ajuste e simulador. aoFechar é chamado quando a pessoa volta para a tela de começo. */
export function criarPainelDeAjuste(fotos: Record<string, string>, aoFechar: () => void) {
  const painel = el('ajuste');
  const corpo = el('ajuste-corpo');
  let aba = 'cartas';
  /** Muda a cada simulação, para uma antiga parar sozinha. */
  let rodada = 0;
  let ultimo: { r: Resultado; quando: string; quantas: number } | null = null;

  const contarMudancas = () => {
    const quantas = Object.keys(mudancas()).length;
    el('ajuste-resumo').textContent = quantas
      ? `${quantas} ${quantas === 1 ? 'número mudado' : 'números mudados'}. Vale na próxima partida.`
      : 'Todos os números estão no original.';
    el<HTMLButtonElement>('ajuste-voltar').disabled = !quantas;
    el<HTMLButtonElement>('ajuste-copiar').disabled = !quantas;
  };

  const linha = (a: Ajuste, pai: HTMLElement) => {
    const caixa = criar('div', 'numero', pai);
    criar('span', '', caixa, a.nome);
    const menos = criar<HTMLButtonElement>('button', '', caixa, '−');
    const valor = criar('output', '', caixa);
    const mais = criar<HTMLButtonElement>('button', '', caixa, '+');
    const antes = criar('small', '', caixa);
    const mostrar = () => {
      valor.textContent = escrito(a);
      caixa.classList.toggle('mudou', mudou(a));
      antes.textContent = mudou(a) ? `era ${original(a)}` : '';
      menos.disabled = noLimite(a, -1);
      mais.disabled = noLimite(a, 1);
    };
    for (const [botao, sentido, nome] of [[menos, -1, 'Diminuir'], [mais, 1, 'Aumentar']] as const) {
      botao.type = 'button';
      botao.setAttribute('aria-label', `${nome} ${a.nome}`);
      const mudar = () => {
        mexer(a, sentido);
        mostrar();
      };
      let espera = 0;
      let repetiu = false;
      const parar = () => {
        clearTimeout(espera);
        guardar();
        contarMudancas();
      };
      // Segurar o botão continua mudando.
      botao.addEventListener('pointerdown', () => {
        repetiu = false;
        const repetir = () => {
          repetiu = true;
          mudar();
          espera = window.setTimeout(repetir, 90);
        };
        clearTimeout(espera);
        espera = window.setTimeout(repetir, 420);
      });
      for (const fim of ['pointerup', 'pointerleave', 'pointercancel']) botao.addEventListener(fim, parar);
      botao.addEventListener('click', () => {
        if (!repetiu) mudar();
        repetiu = false;
        parar();
      });
    }
    mostrar();
  };
  const grupo = (titulo: string, foto: string | null, ajustes: Ajuste[], detalhe = '') => {
    const caixa = criar('section', 'grupo', corpo);
    const topo = criar('h3', '', caixa);
    if (foto) {
      const img = criar<HTMLImageElement>('img', '', topo);
      img.src = foto;
      img.alt = '';
    }
    topo.append(titulo);
    if (detalhe) criar('p', '', caixa, detalhe);
    for (const a of ajustes) linha(a, caixa);
  };

  const barra = (pai: HTMLElement, id: string, nome: string, c: Conta, faixa: boolean) => {
    const t = taxa(c);
    // Só acusa quando passa da faixa por mais do que a sorte explica.
    const sorte = 0.5 / Math.sqrt(Math.max(1, c.vezes));
    const fora = faixa && (t < FAIXA[0] - sorte || t > FAIXA[1] + sorte);
    const caixa = criar('div', fora ? 'barra fora' : 'barra', pai);
    const img = criar<HTMLImageElement>('img', '', caixa);
    img.src = fotos[id];
    img.alt = '';
    criar('span', '', caixa, nome);
    const trilho = criar('i', '', caixa);
    trilho.style.setProperty('--t', porcento(t));
    if (faixa) trilho.classList.add('faixa');
    criar('b', '', caixa, porcento(t));
    if (fora) criar('small', '', caixa, t > FAIXA[1] ? 'forte demais' : 'fraco demais');
  };
  const mostrarResultado = (pai: HTMLElement) => {
    pai.replaceChildren();
    if (!ultimo?.r.feitas) return;
    const { r, quando, quantas } = ultimo;
    const ordem = [...r.duracoes].sort((a, b) => a - b);
    const meio = Math.round(ordem[Math.floor(ordem.length / 2)]);
    if (quando !== JSON.stringify(mudancas())) criar('p', 'velho', pai, 'Você mudou números depois desta simulação. Rode de novo.');
    criar('p', '', pai, `${r.feitas} partidas. Duração do meio: ${Math.floor(meio / 60)}:${String(meio % 60).padStart(2, '0')}. Cada Croc devora ${(r.devorados / r.feitas / 2).toFixed(1).replace('.', ',')} aliados.`);
    const crocs = criar('section', 'grupo', pai);
    criar('h3', '', crocs, 'Vitórias de cada Croc');
    for (const id of Object.keys(r.crocs) as CrocId[]) barra(crocs, id, CONFIG.crocs[id].nome, r.crocs[id], true);
    criar('p', '', crocs, `A faixa clara vai de 45% a 55%. Laranja é quem saiu dela por mais do que a sorte explica.${quantas < 1000 ? ' Para decidir, rode 1000.' : ' Mesmo com 1000, a sorte muda uns 3 pontos para cada lado.'}`);
    const cartas = criar('section', 'grupo', pai);
    criar('h3', '', cartas, 'Vitórias de quem jogou cada carta');
    const fila = (Object.keys(r.cartas) as CartaId[]).filter((id) => r.cartas[id].vezes).sort((a, b) => taxa(r.cartas[b]) - taxa(r.cartas[a]));
    criar('p', '', cartas, 'Carta usada mais no aperto aparece mais baixa aqui do que é de verdade.');
    for (const id of fila) barra(cartas, id, semHifen(CONFIG.cartas[id].nome), r.cartas[id], false);
  };

  const abaDoSimulador = () => {
    criar('p', '', corpo, 'O bot joga contra ele mesmo com os números de agora, e a conta mostra quem está forte ou fraco.');
    const botoes = criar('div', 'dois', corpo);
    const andamento = criar('p', 'andamento', corpo);
    andamento.setAttribute('role', 'status');
    const saida = criar('div', '', corpo);
    const parar = criar<HTMLButtonElement>('button', '', botoes, 'Parar');
    parar.type = 'button';
    const comecar = [200, 1000].map((quantas) => {
      const b = criar<HTMLButtonElement>('button', quantas === 1000 ? 'forte' : '', botoes, `${quantas} partidas`);
      b.type = 'button';
      b.onclick = () => rodar(quantas);
      return b;
    });
    const rodando = (sim: boolean) => {
      parar.hidden = !sim;
      for (const b of comecar) b.hidden = sim;
    };
    const rodar = (quantas: number) => {
      const esta = ++rodada;
      const simulador = criarSimulador(quantas, Math.floor(Math.random() * 1e9));
      const inicio = performance.now();
      ultimo = { r: simulador.resultado, quando: JSON.stringify(mudancas()), quantas };
      rodando(true);
      saida.replaceChildren();
      const fim = (texto: string) => {
        rodada++;
        rodando(false);
        andamento.textContent = texto;
        mostrarResultado(saida);
      };
      parar.onclick = () => fim('Parada antes do fim.');
      // Trabalha em pedaços curtos, para a tela continuar respondendo.
      const pedaco = () => {
        if (esta !== rodada) return;
        const ate = performance.now() + 45;
        let acabou = false;
        while (!acabou && performance.now() < ate) acabou = simulador.avancar();
        const feitas = simulador.resultado.feitas;
        if (acabou) {
          fim('');
          return;
        }
        const falta = feitas > 4 ? Math.ceil((((performance.now() - inicio) / feitas) * (quantas - feitas)) / 1000) : 0;
        andamento.textContent = `${feitas} de ${quantas}${falta ? `, faltam uns ${falta} s` : ''}`;
        andamento.style.setProperty('--t', porcento(feitas / quantas));
        setTimeout(pedaco);
      };
      pedaco();
    };
    rodando(false);
    mostrarResultado(saida);
  };

  const mostrarAba = () => {
    rodada++;
    corpo.replaceChildren();
    corpo.scrollTop = 0;
    for (const b of el('abas').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.aba === aba));
    if (aba === 'cartas') for (const id of Object.keys(CONFIG.cartas) as CartaId[]) grupo(semHifen(CONFIG.cartas[id].nome), fotos[id], ajustesDaCarta(id));
    if (aba === 'crocs') {
      grupo('Todos os Crocs', null, AJUSTES_DOS_CROCS);
      grupo('Guaritas', null, AJUSTES_DAS_GUARITAS);
      for (const id of Object.keys(CONFIG.crocs) as CrocId[]) grupo(CONFIG.crocs[id].nome, fotos[id], AJUSTES_DAS_SKILLS[id], `Skill: ${CONFIG.crocs[id].skill}`);
    }
    if (aba === 'partida') grupo('Partida', null, AJUSTES_DA_PARTIDA);
    if (aba === 'simulador') abaDoSimulador();
    contarMudancas();
  };

  for (const [id, nome] of [['cartas', 'Cartas'], ['crocs', 'Crocs'], ['partida', 'Partida'], ['simulador', 'Simular']]) {
    const b = criar<HTMLButtonElement>('button', '', el('abas'), nome);
    b.type = 'button';
    b.dataset.aba = id;
    b.addEventListener('click', () => {
      aba = id;
      mostrarAba();
    });
  }
  el('ajuste-voltar').addEventListener('click', () => {
    aplicar({});
    guardar();
    mostrarAba();
  });
  el('ajuste-copiar').addEventListener('click', () => {
    const texto = TODOS.filter(mudou).map((a) => `${a.id}: ${escrito(a)} (era ${original(a)})`).join('\n');
    const lista = el<HTMLTextAreaElement>('ajuste-lista');
    lista.value = texto;
    lista.hidden = false;
    lista.focus({ preventScroll: true });
    lista.select();
    const pronto = (ok: boolean) => {
      el('ajuste-resumo').textContent = ok ? 'Copiado! É só colar na conversa.' : 'Copie a lista abaixo e cole na conversa.';
    };
    if (navigator.clipboard) navigator.clipboard.writeText(texto).then(() => pronto(true), () => pronto(false));
    else pronto(false);
  });
  el('ajuste-fechar').addEventListener('click', () => {
    rodada++;
    painel.hidden = true;
    aoFechar();
  });

  return {
    abrir() {
      el('ajuste-lista').hidden = true;
      painel.hidden = false;
      mostrarAba();
    },
    aberto: () => !painel.hidden,
  };
}
