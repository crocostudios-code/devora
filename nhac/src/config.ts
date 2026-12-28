/** Ficha de quem não tem poder. Cada carta muda só o que é dela. */
const SEM_PODER = {
  diretoNoCroc: false,
  /** Inimigos até esta distância são obrigados a atacá-lo. */
  provoca: 0,
  /** Crocmas roubadas por inimigo que ele derrubar. */
  roubaCrocmas: 0,
  /** Vida que cada golpe devolve ao aliado mais machucado. */
  cura: 0,
  /** Segundos entre um puxão e outro. Zero é não puxa. */
  puxaACada: 0,
  alcanceDoPuxao: 0,
  /** Dano que ganha sempre que alguém cai, de qualquer lado. */
  danoPorQueda: 0,
  /** Vive na água, escondido, e sai dela em botes. Não atravessa ilhota nem areia. */
  nada: false,
  /** Quantos patinhos entram junto. */
  patinhos: 0,
  /** Dano a mais para os outros aliados enquanto ele estiver na arena. */
  inspira: 0,
};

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
    /** Quem estiver na areia quando a maré subir morre. O aviso vem antes. */
    avisoAntes: 8,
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
    /**
     * Até onde um aliado persegue o aliado rival mais perto, contado a pé. Quem está em outro
     * caminho, do outro lado da água, fica longe a pé e não é perseguido.
     */
    perseguicao: 5,
    velocidade: { lento: 1, medio: 1.6, rapido: 2.5 },
    /** Contado até a borda do corpo do alvo, porque o Croc é bem maior que os aliados. */
    alcance: { perto: 0.8, bote: 2, longe: 4 },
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
    digestao: {
      tatuDano: 150,
      caranguardaEscudo: 300,
      lontrombadinhaCrocmas: 2,
      sanguessugaVida: 150,
      famiranhaDano: 20,
      famiranhaSegundos: 12,
      patrulhaPatinhos: 3,
      coachmingoDano: 10,
      coachmingoSegundos: 12,
    },
    /** Na Fúria, engole também o aliado rival com mais vida entre os que sobraram. */
    bocarra: { engole: 1, engoleNaFuria: 2 },
    grave: { segundos: 2.5 },
    manobra: { segundos: 5, velocidadeDoGolpe: 2 },
    /** As mordidas usam o dano inicial do Croc, sem somar os devorados. */
    bote: { mordidas: 3, vezesODano: 1, ida: 0.9, entreMordidas: 0.4, volta: 0.7 },
  },

  cartas: {
    tatu: {
      ...SEM_PODER, nome: 'Tatu Rolimã', custo: 2, dano: 30, vida: 100, golpeACada: 0.7,
      andar: 'rapido', alcance: 'perto', diretoNoCroc: true,
    },
    caranguarda: {
      ...SEM_PODER, nome: 'Caran\u00ADguarda', custo: 3, dano: 20, vida: 300, golpeACada: 1.4,
      andar: 'lento', alcance: 'perto', provoca: 3,
    },
    lontrombadinha: {
      ...SEM_PODER, nome: 'Lontrom\u00ADbadinha', custo: 3, dano: 30, vida: 150, golpeACada: 1,
      andar: 'medio', alcance: 'perto', roubaCrocmas: 1,
    },
    sanguessuga: {
      ...SEM_PODER, nome: 'Dra. San\u00ADguessuga', custo: 3, dano: 20, vida: 150, golpeACada: 1,
      andar: 'medio', alcance: 'perto', cura: 30,
    },
    peligancho: {
      ...SEM_PODER, nome: 'Peligan\u00ADcho', custo: 3, dano: 20, vida: 200, golpeACada: 1.2,
      andar: 'medio', alcance: 'perto', puxaACada: 5, alcanceDoPuxao: 5,
    },
    famiranha: {
      ...SEM_PODER, nome: 'Famiranha', custo: 3, dano: 20, vida: 150, golpeACada: 1.4,
      andar: 'medio', alcance: 'bote', danoPorQueda: 10, nada: true,
    },
    patrulha: {
      ...SEM_PODER, nome: 'Patrulha', custo: 4, dano: 20, vida: 200, golpeACada: 1.2,
      andar: 'medio', alcance: 'perto', patinhos: 3,
    },
    coachmingo: {
      ...SEM_PODER, nome: 'Coach\u00ADmingo', custo: 4, dano: 10, vida: 150, golpeACada: 1.2,
      andar: 'medio', alcance: 'longe', inspira: 10,
    },
  },

  /** Quem entra sem carta. Não pode ser devorado e a queda dele não dá bônus a ninguém. */
  invocados: {
    patinho: {
      ...SEM_PODER, nome: 'Patinho', custo: 0, dano: 10, vida: 50, golpeACada: 1, andar: 'medio', alcance: 'perto',
    },
  },

  /** O bote de quem vive na água. Fora dela, dá para acertar. */
  salto: {
    ida: 0.25,
    volta: 0.65,
    /** Tempo no seco depois de ser puxado, até conseguir voltar para a água. */
    encalhado: 1.5,
    /** Distância que mantém da beira das ilhotas. */
    folgaDaBeira: 0.2,
  },

  /** As 8 cartas do deck, iguais para os dois. */
  deck: [
    'tatu', 'caranguarda', 'lontrombadinha', 'sanguessuga', 'peligancho', 'famiranha', 'patrulha', 'coachmingo',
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
    alturaCaminhoLateral: { baixa: 0.3, alta: -0.32 },
  },
};

export type CartaId = keyof typeof CONFIG.cartas;
/** Tudo que pode estar na arena além dos Crocs. */
export type AliadoId = CartaId | keyof typeof CONFIG.invocados;
export type CrocId = keyof typeof CONFIG.crocs;
export type Andar = keyof typeof CONFIG.briga.velocidade;
export type Alcance = keyof typeof CONFIG.briga.alcance;

export const eCarta = (id: AliadoId): id is CartaId => id in CONFIG.cartas;
export const fichaDe = (id: AliadoId) => (eCarta(id) ? CONFIG.cartas[id] : CONFIG.invocados[id]);
