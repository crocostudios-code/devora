/**
 * Todos os números do jogo moram aqui.
 * Distâncias em unidades da arena e tempos em segundos.
 * O centro da arena é (0, 0). O jogador fica embaixo (z positivo) e o rival em cima (z negativo).
 */
export const CONFIG = {
  /** A partida corre direto, sem rodadas. */
  partida: {
    cartasNaMao: 4,
    /** Tempo que o aliado leva para começar a agir depois de cair na arena. */
    segundosDeEntrada: 0.8,
    /** Descanso entre um devorado e outro. */
    segundosEntreDevorados: 8,
    /** Trava de segurança: se ninguém cair até aqui, vence quem tem mais vida. */
    limiteDeSegundos: 300,
  },

  crocmas: {
    inicio: 4,
    segundosPorCrocma: 2.5,
    /** Por aliado que cai, seu ou do rival. */
    porQueda: 1,
    /** No máximo limiteDeBonus crocmas por queda a cada janelaDoBonus segundos. */
    limiteDeBonus: 2,
    janelaDoBonus: 10,
    maximo: 10,
  },

  /** A partir de um tempo, tudo acelera e bate mais forte, até um Croc cair. */
  furia: {
    comecaAos: 90,
    segundosPorNivel: 15,
    /** Dano e poderes. 0.25 é +25% por nível. */
    danoPorNivel: 0.25,
    /** Velocidade de andar e de bater. */
    ritmoPorNivel: 0.1,
    ritmoMaximo: 1.6,
    /** Velocidade com que chegam crocmas e cargas. */
    rendaPorNivel: 0.25,
    rendaMaxima: 3,
    /** Os poderes que duram segundos crescem mais devagar, para não travar o rival. */
    parteNaDuracao: 0.3,
    duracaoMaxima: 8,
  },

  mare: {
    segundosPorMare: 25,
    avisoAntes: 6,
  },

  arena: {
    largura: 10,
    comprimento: 18,

    /** Quanto para dentro da ilhota fica quem é levado pela maré. */
    folgaResgate: 0.4,

    /** Ilhotas em forma de elipse. O mapa gira 180° sobre si mesmo, para ser justo com os dois lados. */
    ilhotas: [
      { id: 'rival', x: 0, z: -7, raioX: 4.4, raioZ: 1.8 },
      { id: 'norte', x: -1.3, z: -3.2, raioX: 1.7, raioZ: 1.1 },
      { id: 'centro', x: 0, z: 0, raioX: 2, raioZ: 1.2 },
      { id: 'sul', x: 1.3, z: 3.2, raioX: 1.7, raioZ: 1.1 },
      { id: 'jogador', x: 0, z: 7, raioX: 4.4, raioZ: 1.8 },
    ],

    /** Os caminhos laterais somem na maré alta. */
    caminhos: [
      {
        id: 'meio',
        lateral: false,
        largura: 1.4,
        pontos: [[0, 7], [1.3, 3.2], [0, 0], [-1.3, -3.2], [0, -7]],
      },
      {
        id: 'direita',
        lateral: true,
        largura: 1.1,
        pontos: [[3.2, 6.6], [4.1, 3.5], [3.7, 0], [4.1, -3.5], [3.2, -6.6]],
      },
      {
        id: 'esquerda',
        lateral: true,
        largura: 1.1,
        pontos: [[-3.2, -6.6], [-4.1, -3.5], [-3.7, 0], [-4.1, 3.5], [-3.2, 6.6]],
      },
    ],

    /** Onde cada Croc fica parado. */
    posicaoCroc: {
      jogador: { x: 0, z: 7.2 },
      rival: { x: 0, z: -7.2 },
    },
  },

  briga: {
    /** A lógica anda em passos fixos, para a mesma jogada dar sempre o mesmo resultado. */
    passosPorSegundo: 30,
    maxAliados: 4,
    /** Até onde um aliado enxerga inimigos. */
    visao: 4,
    /**
     * Quanto o aliado aceita andar a mais para brigar com alguém. Ele segue direto para o
     * Croc rival e só para por quem está no caminho. Zero é não desviar nada.
     */
    desvioMaximo: 1,
    velocidade: { lento: 1, medio: 1.6, rapido: 2.5 },
    /** Contado até a borda do corpo do alvo, porque o Croc é bem maior que os aliados. */
    alcance: { perto: 0.8, longe: 4 },
    raioAliado: 0.35,
  },

  croc: {
    vida: 1500,
    dano: 50,
    golpeACada: 1.2,
    andar: 'medio',
    alcance: 'perto',
    raio: 0.7,
    /** Tamanho da ponta da arena que o Croc defende. */
    areaDeDefesa: 4,
    cargasDaSkill: 3,
    /** Uma carga chega sozinha a cada tantos segundos. */
    segundosPorCarga: 11,
  },

  /** Os 5 Crocs têm os mesmos números. Só a skill muda. */
  crocs: {
    croc: { nome: 'Croc', apelido: 'o inicial', skill: 'Digestão', descricao: 'Usa o efeito do último aliado que devorou.' },
    harry: { nome: 'Harry', apelido: 'o guloso', skill: 'Bocarra', descricao: 'Engole um aliado rival à sua escolha.' },
    mike: { nome: 'Mike', apelido: 'o DJ', skill: 'Grave', descricao: 'Atordoa todos os rivais, até o Croc.' },
    tony: { nome: 'Tony', apelido: 'o skatista', skill: 'Manobra', descricao: 'Desvia de tudo e ataca duas vezes mais rápido.' },
    nina: { nome: 'Nina', apelido: 'a das sombras', skill: 'Bote', descricao: 'Some e dá 3 mordidas no Croc rival.' },
  },

  skills: {
    digestao: { tatuDano: 150, caranguardaEscudo: 300, lontrombadinhaCrocmas: 2 },
    /** Na Fúria, engole também o aliado rival com mais vida entre os que sobraram. */
    bocarra: { engole: 1, engoleNaFuria: 2 },
    grave: { segundos: 2.5 },
    manobra: { segundos: 5, velocidadeDoGolpe: 2 },
    /** As mordidas usam o dano inicial do Croc, sem somar os devorados. */
    bote: { mordidas: 3, vezesODano: 2, ida: 0.9, entreMordidas: 0.4, volta: 0.7 },
  },

  cartas: {
    tatu: {
      nome: 'Tatu Rolimã', custo: 2, dano: 30, vida: 100, golpeACada: 0.7, roubaCrocmas: 0,
      andar: 'rapido', alcance: 'perto', diretoNoCroc: true, provoca: 0,
    },
    caranguarda: {
      nome: 'Caran\u00ADguarda', custo: 3, dano: 20, vida: 300, golpeACada: 1.4, roubaCrocmas: 0,
      andar: 'lento', alcance: 'perto', diretoNoCroc: false,
      /** Inimigos até esta distância são obrigados a atacá-lo. */
      provoca: 3,
    },
    lontrombadinha: {
      nome: 'Lontrom\u00ADbadinha', custo: 3, dano: 30, vida: 150, golpeACada: 1,
      /** Crocmas roubadas por inimigo que ela derrubar. */
      roubaCrocmas: 1,
      andar: 'medio', alcance: 'perto', diretoNoCroc: false, provoca: 0,
    },
  },

  /** As 8 cartas do deck, iguais para os dois. Repete as 3 que existem até a etapa 5. */
  deck: [
    'tatu', 'tatu', 'tatu', 'caranguarda', 'caranguarda', 'lontrombadinha', 'lontrombadinha', 'lontrombadinha',
  ],

  /** Só aparência: nada daqui muda o resultado de uma partida. */
  tela: {
    camera: { inclinacaoGraus: 60, campoDeVisaoGraus: 30, distancia: 34 },
    /** Nitidez máxima. Acima de 2, o celular esquenta e a diferença quase não aparece. */
    nitidezMaxima: 2,
    /** Aumenta só o desenho dos aliados, para dar para reconhecer no celular. */
    tamanhoAliado: 1.25,
    segundosParaMareMudar: 1.6,
    alturaAgua: { baixa: -0.1, alta: 0.17 },
    alturaIlhota: 0.4,
    alturaCaminhoLateral: { baixa: 0.12, alta: -0.35 },
  },
};

export type CartaId = keyof typeof CONFIG.cartas;
export type CrocId = keyof typeof CONFIG.crocs;
export type Andar = keyof typeof CONFIG.briga.velocidade;
export type Alcance = keyof typeof CONFIG.briga.alcance;
