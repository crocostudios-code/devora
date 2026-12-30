import { CONFIG, type CartaId, type CrocId } from '../config';

/** Um número do jogo que o painel deixa mudar. */
export interface Ajuste {
  /** Onde ele mora na configuração, como cartas.tatu.dano. */
  id: string;
  nome: string;
  min: number;
  max: number;
  passo: number;
  unidade?: string;
  /** Quando o valor é uma palavra, as opções em ordem. */
  opcoes?: { valor: string; nome: string }[];
}

type Valor = number | string;
export type Mudancas = Record<string, Valor>;

const ANDAR = [
  { valor: 'lento', nome: 'lento' },
  { valor: 'medio', nome: 'médio' },
  { valor: 'rapido', nome: 'rápido' },
];
const n = (id: string, nome: string, min: number, max: number, passo: number, unidade = ''): Ajuste => ({ id, nome, min, max, passo, unidade });

export const ajustesDaCarta = (id: CartaId): Ajuste[] => CONFIG.cartas[id].magia ? [
  n(`cartas.${id}.magia.dano`, 'Dano', 0, 800, 10),
  n(`cartas.${id}.magia.raio`, 'Raio', 0.5, 4, 0.1),
  n(`cartas.${id}.custo`, 'Custo', 1, 10, 1),
] : [
  n(`cartas.${id}.dano`, 'Dano', 0, 200, 5),
  n(`cartas.${id}.vida`, 'Vida', 25, 1500, 25),
  n(`cartas.${id}.custo`, 'Custo', 1, 10, 1),
  ...(id === 'tatu' ? [n('cartas.tatu.trombada', 'Trombada', 0, 800, 25)] : []),
  { ...n(`cartas.${id}.andar`, 'Andar', 0, ANDAR.length - 1, 1), opcoes: ANDAR },
];

/** As duas torres de cada lado. */
export const AJUSTES_DAS_GUARITAS: Ajuste[] = [
  n('guarita.vida', 'Vida', 50, 2000, 50),
  n('guarita.dano', 'Dano', 0, 100, 5),
  n('guarita.golpeACada', 'Um tiro a cada', 0.3, 4, 0.1, ' s'),
  n('guarita.quedasParaEntrar', 'Caem quantas para o Croc entrar na briga', 1, 2, 1),
];

/** Valem para os 5 Crocs. */
export const AJUSTES_DOS_CROCS: Ajuste[] = [
  n('croc.vida', 'Vida', 100, 6000, 100),
  n('croc.dano', 'Dano', 0, 300, 5),
  n('croc.golpeACada', 'Um golpe a cada', 0.3, 4, 0.1, ' s'),
  n('croc.segundosPorCarga', 'Uma carga a cada', 2, 60, 1, ' s'),
];

export const AJUSTES_DAS_SKILLS: Record<CrocId, Ajuste[]> = {
  croc: [
    n('skills.repeteco.tatuDano', 'Tatu: dano', 0, 600, 10),
    n('skills.repeteco.caranguardaEscudo', 'Caranguarda: escudo', 0, 1000, 25),
    n('skills.repeteco.lontrombadinhaCrocmas', 'Lontrombadinha: crocmas', 0, 10, 1),
    n('skills.repeteco.sanguessugaVida', 'Sanguessuga: vida sugada', 0, 600, 10),
    n('skills.repeteco.famiranhaDano', 'Famiranha: dano a mais', 0, 100, 5),
    n('skills.repeteco.patrulhaPatinhos', 'Patrulha: patinhos', 0, 8, 1),
    n('skills.repeteco.cigarrockDano', 'Cigarrock: dano em todos', 0, 300, 10),
    n('skills.repeteco.vagaflashSegundos', 'Vagaflash: atordoa', 0, 6, 0.5, ' s'),
    n('skills.repeteco.morcecoDano', 'Morceco: dano na sua metade', 0, 300, 10),
    n('skills.repeteco.coachmingoDano', 'Coachmingo: dano a mais', 0, 60, 5),
  ],
  harry: [
    n('skills.bocarra.engole', 'Engole', 1, 5, 1),
    n('skills.bocarra.engoleNaFuria', 'Engole na Fúria', 1, 5, 1),
  ],
  mike: [n('skills.grave.segundos', 'Atordoa por', 0.5, 8, 0.5, ' s')],
  tony: [
    n('skills.manobra.segundos', 'Dura', 1, 8, 0.5, ' s'),
    n('skills.manobra.velocidadeDoGolpe', 'Velocidade do Tony', 1, 5, 0.25, '×'),
    n('skills.manobra.velocidadeDosAliados', 'Velocidade dos aliados', 1, 5, 0.25, '×'),
  ],
  nina: [
    n('skills.bote.mordidas', 'Mordidas', 1, 8, 1),
    n('skills.bote.vezesODano', 'Força da mordida', 0.2, 4, 0.1, '×'),
    n('skills.bote.desnorteia', 'Desnorteia por', 0, 8, 0.5, ' s'),
  ],
};

export const AJUSTES_DA_PARTIDA: Ajuste[] = [
  n('crocmas.inicio', 'Crocmas no começo', 0, 10, 1),
  n('crocmas.segundosPorCrocma', 'Uma crocma a cada', 0.5, 8, 0.25, ' s'),
  n('furia.comecaAos', 'A Fúria começa aos', 15, 280, 15, ' s'),
];

export const TODOS: Ajuste[] = [
  ...(Object.keys(CONFIG.cartas) as CartaId[]).flatMap(ajustesDaCarta),
  ...AJUSTES_DOS_CROCS,
  ...AJUSTES_DAS_GUARITAS,
  ...Object.values(AJUSTES_DAS_SKILLS).flat(),
  ...AJUSTES_DA_PARTIDA,
];

function lugarDe(id: string): [Record<string, Valor>, string] {
  const partes = id.split('.');
  const ultima = partes.pop()!;
  return [partes.reduce<any>((o, parte) => o[parte], CONFIG), ultima];
}

export function valorDe(a: Ajuste): Valor {
  const [onde, chave] = lugarDe(a.id);
  return onde[chave];
}

/** Os números como estão escritos na configuração. */
const ORIGINAIS: Mudancas = Object.fromEntries(TODOS.map((a) => [a.id, valorDe(a)]));

export const mudou = (a: Ajuste) => valorDe(a) !== ORIGINAIS[a.id];

function por(a: Ajuste, valor: Valor) {
  const [onde, chave] = lugarDe(a.id);
  onde[chave] = valor;
}

/** Sobe (1) ou desce (-1) um passo, sem sair dos limites. */
export function mexer(a: Ajuste, sentido: 1 | -1) {
  const agora = valorDe(a);
  const posicao = a.opcoes ? a.opcoes.findIndex((o) => o.valor === agora) : Number(agora);
  const nova = Math.max(a.min, Math.min(a.max, posicao + sentido * a.passo));
  // Arredonda para não sobrar 1.2000000000000002.
  por(a, a.opcoes ? a.opcoes[nova].valor : Math.round(nova * 100) / 100);
}

export const noLimite = (a: Ajuste, sentido: 1 | -1) => {
  const agora = valorDe(a);
  const posicao = a.opcoes ? a.opcoes.findIndex((o) => o.valor === agora) : Number(agora);
  return sentido > 0 ? posicao >= a.max : posicao <= a.min;
};

export function escrito(a: Ajuste, valor: Valor = valorDe(a)): string {
  const palavra = a.opcoes?.find((o) => o.valor === valor)?.nome;
  return palavra ?? `${String(valor).replace('.', ',')}${a.unidade ?? ''}`;
}

export const original = (a: Ajuste) => escrito(a, ORIGINAIS[a.id]);

/** Só o que está diferente do original. */
export const mudancas = (): Mudancas => Object.fromEntries(TODOS.filter(mudou).map((a) => [a.id, valorDe(a)]));

/** Troca tudo de uma vez: o que não vier na lista volta ao original. Ignora o que não reconhece. */
export function aplicar(novas: Mudancas) {
  for (const a of TODOS) {
    const v = novas[a.id];
    const serve = a.opcoes
      ? a.opcoes.some((o) => o.valor === v)
      : typeof v === 'number' && Number.isFinite(v) && v >= a.min && v <= a.max;
    por(a, serve ? v : ORIGINAIS[a.id]);
  }
}
