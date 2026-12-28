/**
 * Todos os números do jogo moram aqui.
 * Distâncias em unidades da arena e tempos em segundos.
 * O centro da arena é (0, 0). O jogador fica embaixo (z positivo) e o rival em cima (z negativo).
 */
export const CONFIG = {
  partida: {
    segundosDeEscolha: 15,
    segundosDeRevelacao: 2,
    segundosDeBriga: 10,
    cartasNaMao: 4,
    /** Momentos da revelação em que cada coisa acontece. Os devorados são logo no começo. */
    skillsAos: 0.8,
    entradasAos: 1.4,
    /** Trava de segurança: se ninguém cair até aqui, vence quem tem mais vida. */
    rodadaLimite: 20,
  },

  /** Depois da última rodada normal, tudo fica mais forte a cada rodada, até um Croc cair. */
  furia: {
    ultimaRodadaNormal: 6,
    /** Quanto o dano e os poderes sobem por rodada. 0.5 é +50% na 7ª, +100% na 8ª. */
    porRodada: 0.5,
    /** Os poderes que duram segundos crescem mais devagar, para não travar o rival a briga toda. */
    parteNaDuracao: 0.3,
  },

  crocmas: {
    porRodada: 3,
    /** Por aliado que cai, seu ou do rival. */
    porQueda: 1,
    limiteDeBonusPorRodada: 2,
    maximo: 10,
  },

  mare: {
    /** Duas rodadas de maré baixa, duas de alta, e assim por diante. */
    rodadasPorMare: 2,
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
