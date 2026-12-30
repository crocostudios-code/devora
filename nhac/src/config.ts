/**
 * TAMANHO DOS PERSONAGENS: quanto o Croc ocupa da largura da plataforma redonda. 0.6 é 60%.
 * Mude só este número. Os aliados têm sempre metade do Croc, e o corpo e o golpe de perto acompanham.
 */
const TAMANHO = 0.6;
/** Largura da plataforma redonda de pedra. */
const PLATAFORMA = 1.84;
const LARGURA_DO_CROC = PLATAFORMA * TAMANHO;

export interface Magia {
  raio: number;
  dano: number;
  /** Segundos sem poder agir. */
  atordoa: number;
  /** Tempo entre jogar e cair: dá para fugir. */
  espera: number;
  /** Pega quem está escondido na água. */
  noFundo: boolean;
  /** Quantos acerta, começando por quem tem mais vida. Zero é todos. */
  quantos: number;
  /** Parte do dano que vale contra o Croc e as guaritas. */
  naConstrucao: number;
  /** Caindo na água, dá choque em todos os bichos do mar do rival, onde estiverem. */
  eletrizaAgua: boolean;
}

/** Quem pega embalo: anda um pouco, roda parado no lugar e dispara até bater na guarita ou no Croc, sem ver mais ninguém. */
export interface Embalo {
  /** Segundos andando e segundos rodando no lugar. */
  anda: number;
  gira: number;
  /** Quantas vezes mais rápido que o andar dele. */
  vezes: number;
  /** Mais perto do alvo que isto, nem compensa: vai a pé. */
  minimo: number;
}

/** Ficha de quem não tem poder. Cada carta muda só o que é dela. */
const SEM_PODER = {
  diretoNoCroc: false,
  /** Dano a mais no primeiro golpe que ele acerta no Croc rival. */
  trombada: 0,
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
  /** Voa: vai em linha reta por cima da água, a maré não o pega, e só alguns o alcançam. */
  voa: false,
  /** Consegue bater em quem voa. O Croc e as guaritas sempre conseguem. */
  miraNoAr: false,
  /** Quantas vezes mais forte bate em quem vive na água. */
  contraPeixe: 1,
  /** Vive na água, escondido, e sai dela em botes. Não atravessa ilhota nem areia. */
  nada: false,
  /** Quantos patinhos entram junto. Com escolta, andam em volta dele e atacam quem chega perto. */
  patinhos: 0,
  escolta: false,
  /** Dispara em bola até a construção. */
  embalo: null as Embalo | null,
  /** O golpe pega também os outros inimigos a esta distância do alvo. */
  area: 0,
  /** Quem leva o golpe erra o próximo. Não vale para o Croc. */
  ofusca: false,
  /** Teto do que danoPorQueda soma. */
  tetoPorQueda: 0,
  /** Só nas cartas de Magia: não vira ninguém na arena, só faz o efeito onde cai. */
  magia: null as Magia | null,
  /** Dano a mais para os outros aliados enquanto ele estiver na arena. */
  inspira: 0,
};

/**
 * Todos os números do jogo moram aqui.
 * Distâncias em unidades da arena e tempos em segundos.
 * O centro da arena é (0, 0). O jogador fica embaixo (z positivo) e o rival em cima (z negativo).
 */
/** Meio do caminho de areia da direita. O da esquerda é este girado. */
const AREIA = [
  [2.4, 6.4], [2.88, 5.4], [3.02, 4.5], [3.15, 3.5], [3.14, 2.4], [2.98, 1.2], [2.95, 0.2],
  [2.95, -0.5], [3.06, -1.6], [3.14, -2.5], [3.09, -3.6], [2.96, -4.6], [2.85, -5.3], [2.4, -6.3],
];

export const CONFIG = {
  /** A partida corre direto, sem rodadas. */
  partida: {
    cartasNaMao: 4,
    /** Tempo que o aliado leva para começar a agir depois de cair na arena. */
    segundosDeEntrada: 0.8,
    /** Quantas cartas de CONFIG.deck cada um leva para a partida, sorteadas. */
    cartasNoDeck: 8,
    magiasNoDeck: 2,
    /** Trava de segurança: se ninguém cair até aqui, vence quem tem mais vida. */
    limiteDeSegundos: 300,
  },

  crocmas: {
    inicio: 4,
    segundosPorCrocma: 2.8,
    /** Por aliado que cai, seu ou do rival. */
    porQueda: 1,
    /** No máximo limiteDeBonus crocmas por queda a cada janelaDoBonus segundos. */
    limiteDeBonus: 2,
    janelaDoBonus: 10,
    maximo: 10,
  },

  /** A partir de um tempo, tudo acelera e bate mais forte, até um Croc cair. */
  furia: {
    comecaAos: 60,
    segundosPorNivel: 15,
    /** Dano nas guaritas e nos Crocs, para a partida acabar. 0.6 é +60% por nível. Aliado contra aliado não muda. */
    danoPorNivel: 0.6,
    /** Velocidade de andar e de bater. */
    ritmoPorNivel: 0.05,
    ritmoMaximo: 1.15,
    /** Velocidade com que chegam crocmas e cargas. */
    rendaPorNivel: 0.25,
    rendaMaxima: 2,
    /** Os poderes que duram segundos crescem mais devagar, para não travar o rival. */
    parteNaDuracao: 0.3,
    duracaoMaxima: 8,
  },

  mare: {
    segundosPorMare: 25,
    /** Quem estiver na areia quando a maré subir morre. O aviso vem antes. */
    avisoAntes: 10,
    /** Tempo que a água leva para subir ou descer de todo. Ela cobre a areia bem na metade: durante o aviso, vai comendo as beiradas. */
    segundosDeSubida: 20,
    /** O chão das ilhas é 0. A areia dá passagem quando a água está abaixo dela. */
    altura: { baixa: -0.37, areia: -0.22, alta: -0.08 },
  },

  arena: {
    largura: 10,
    comprimento: 18,

    /** Quanto para dentro da ilhota fica quem é levado pela maré. */
    folgaResgate: 0.4,

    /** Quem nada não passa disto para os lados: depois vem o mangue. */
    larguraDaAgua: 8.4,

    /**
     * Áreas invisíveis por onde se anda.
     * Para conferir, toque 3 vezes no relógio: o modo de teste desenha tudo por cima do mapa.
     * O mapa gira 180° sobre si mesmo, para ser justo com os dois lados.
     */
    ilhotas: [
      { id: 'rival', x: 0, z: -7.2, raioX: 3.05, raioZ: 1.7 },
      { id: 'norte', x: -0.68, z: -3.36, raioX: 1.42, raioZ: 1.26 },
      { id: 'centro', x: 0, z: 0, raioX: 1.6, raioZ: 1.17 },
      { id: 'sul', x: 0.68, z: 3.36, raioX: 1.42, raioZ: 1.26 },
      { id: 'jogador', x: 0, z: 7.2, raioX: 3.05, raioZ: 1.7 },
    ],

    /** Os caminhos laterais somem na maré alta. */
    caminhos: [
      {
        id: 'meio',
        lateral: false,
        largura: 0.85,
        pontos: [
          [0, 7.2], [0.24, 5.86], [0.53, 4.36], [0.5, 2.33], [0.16, 1.05], [0, 0],
          [-0.16, -1.05], [-0.5, -2.33], [-0.53, -4.36], [-0.24, -5.86], [0, -7.2],
        ],
      },
      { id: 'direita', lateral: true, largura: 0.95, pontos: AREIA },
      { id: 'esquerda', lateral: true, largura: 0.95, pontos: AREIA.map(([x, z]) => [-x, -z]) },
    ],

    /** Onde cada Croc fica parado. */
    posicaoCroc: {
      jogador: { x: 0, z: 7.8 },
      rival: { x: 0, z: -7.8 },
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
    velocidade: { parado: 0, lento: 0.6, medio: 0.85, rapido: 1.25 },
    /** Contado até a borda do corpo do alvo, porque o Croc é bem maior que os aliados. */
    alcance: { perto: LARGURA_DO_CROC * 0.45, bote: 2, sopro: 1.9, longe: 3.5, trono: 1.7, guarita: 3.6 },
    raioAliado: LARGURA_DO_CROC * 0.225,
    /** Quem está em cima do outro se afasta no máximo a esta velocidade, para ninguém dar pulo. */
    velocidadeDoEmpurrao: 1.5,
    /** O puxão do gancho arrasta a esta velocidade. */
    velocidadeDoPuxao: 11,
  },

  /**
   * As torres de cada lado, uma de cada lado do Croc. O animal de cima atira em quem chega perto.
   * O Croc fica de folga até caírem quedasParaEntrar delas: de folga, não ataca nem pode ser atacado pelos aliados.
   */
  guarita: {
    vida: 700,
    dano: 14,
    golpeACada: 1,
    quedasParaEntrar: 2,
    andar: 'parado',
    alcance: 'guarita',
    raio: 0.36,
    /** Onde ficam as do jogador. As do rival são estas giradas. Lista vazia joga sem guaritas. */
    lugares: [{ x: 1.6, z: 6.5 }, { x: -1.6, z: 6.5 }],
  },

  /** Os animais que cuidam das guaritas. Os números são os mesmos: só o jeito muda. */
  guardas: {
    mico: { nome: 'Mico' },
    corujao: { nome: 'Corujão' },
    guaxinim: { nome: 'Guaxinim' },
    baiacu: { nome: 'Baiacu' },
  },

  croc: {
    vida: 1600,
    dano: 65,
    golpeACada: 1.8,
    /** Ele não sai do trono: só o pescoço alcança quem chega perto. */
    andar: 'parado',
    alcance: 'trono',
    raio: LARGURA_DO_CROC * 0.425,
    cargasDaSkill: 3,
    /** Uma carga chega sozinha a cada tantos segundos. */
    segundosPorCarga: 11,
  },

  /** Os 5 Crocs têm os mesmos números. Mudam a skill e quem cuida das duas guaritas. */
  crocs: {
    croc: { nome: 'Croc', apelido: 'o inicial', skill: 'Repeteco', descricao: 'Usa o poder da última carta que você jogou.', guardas: ['mico', 'baiacu'] },
    harry: { nome: 'Harry', apelido: 'o guloso', skill: 'Bocarra', descricao: 'Engole um aliado rival à sua escolha.', guardas: ['mico', 'guaxinim'] },
    mike: { nome: 'Mike', apelido: 'o DJ', skill: 'Grave', descricao: 'Atordoa todos os rivais, até as guaritas.', guardas: ['corujao', 'mico'] },
    tony: { nome: 'Tony', apelido: 'o skatista', skill: 'Manobra', descricao: 'Desvia de tudo, e o time todo bate mais rápido.', guardas: ['guaxinim', 'corujao'] },
    nina: { nome: 'Nina', apelido: 'a das sombras', skill: 'Bote', descricao: 'Some, aparece atrás do Croc rival e dá 3 mordidas. Quem a atacava fica perdido.', guardas: ['baiacu', 'corujao'] },
  },

  skills: {
    repeteco: {
      tatuDano: 320,
      caranguardaEscudo: 500,
      lontrombadinhaCrocmas: 2,
      sanguessugaVida: 300,
      famiranhaDano: 20,
      famiranhaSegundos: 12,
      patrulhaPatinhos: 5,
      coachmingoDano: 5,
      coachmingoSegundos: 12,
      cigarrockDano: 70,
      vagaflashSegundos: 2,
      morcecoDano: 100,
    },
    /** Se na Fúria engolir mais, os outros são os aliados rivais com mais vida entre os que sobraram. */
    bocarra: { engole: 1, engoleNaFuria: 1 },
    grave: { segundos: 3.5 },
    /** Só o Croc desvia. velocidadeDosAliados 1 deixa a skill só para ele. */
    manobra: { segundos: 5, velocidadeDoGolpe: 2, velocidadeDosAliados: 2 },
    /** ida e volta são o tempo invisível. desnorteia: segundos em que quem a atacava anda perdido, sem alvo. */
    bote: { mordidas: 3, vezesODano: 0.6, ida: 0.6, entreMordidas: 0.4, volta: 0.6, desnorteia: 3.5 },
  },

  /** tipo diz onde ele luta e qual é o fundo da carta: Terra, Ar, Mar ou Magia. */
  cartas: {
    tatu: {
      ...SEM_PODER, nome: 'Tatu Rolimã', tipo: 'Terra', custo: 2, dano: 15, vida: 400, golpeACada: 0.7,
      andar: 'rapido', alcance: 'perto', diretoNoCroc: true, trombada: 400, embalo: { anda: 0.5, gira: 0.6, vezes: 1.4, minimo: 1 },
    },
    caranguarda: {
      ...SEM_PODER, nome: 'Caran\u00ADguarda', tipo: 'Terra', custo: 3, dano: 20, vida: 300, golpeACada: 1.4,
      andar: 'lento', alcance: 'perto', provoca: 3,
    },
    lontrombadinha: {
      ...SEM_PODER, nome: 'Lontrom\u00ADbadinha', tipo: 'Terra', custo: 3, dano: 40, vida: 200, golpeACada: 1,
      andar: 'medio', alcance: 'perto', roubaCrocmas: 1,
    },
    sanguessuga: {
      ...SEM_PODER, nome: 'Dra. San\u00ADguessuga', tipo: 'Terra', custo: 3, dano: 20, vida: 150, golpeACada: 1,
      andar: 'medio', alcance: 'perto', cura: 15,
    },
    peligancho: {
      ...SEM_PODER, nome: 'Peligan\u00ADcho', tipo: 'Terra', custo: 3, dano: 20, vida: 200, golpeACada: 1.2,
      andar: 'medio', alcance: 'perto', puxaACada: 5, alcanceDoPuxao: 5, miraNoAr: true, contraPeixe: 4,
    },
    famiranha: {
      ...SEM_PODER, nome: 'Famiranha', tipo: 'Mar', custo: 3, dano: 20, vida: 150, golpeACada: 1.4,
      andar: 'medio', alcance: 'bote', danoPorQueda: 10, tetoPorQueda: 30, nada: true,
    },
    patrulha: {
      ...SEM_PODER, nome: 'Patrulha', tipo: 'Terra', custo: 4, dano: 20, vida: 200, golpeACada: 1.2,
      andar: 'lento', alcance: 'perto', patinhos: 5, escolta: true,
    },
    coachmingo: {
      ...SEM_PODER, nome: 'Coach\u00ADmingo', tipo: 'Terra', custo: 4, dano: 10, vida: 200, golpeACada: 1.2,
      andar: 'medio', alcance: 'longe', inspira: 10, miraNoAr: true,
    },
    cigarrock: {
      ...SEM_PODER, nome: 'Cigarrock', tipo: 'Ar', custo: 2, dano: 20, vida: 110, golpeACada: 0.8,
      andar: 'rapido', alcance: 'perto', diretoNoCroc: true, voa: true,
    },
    patinhos: {
      ...SEM_PODER, nome: 'Patinhos', tipo: 'Terra', custo: 1, dano: 10, vida: 50, golpeACada: 1,
      andar: 'rapido', alcance: 'perto', patinhos: 4,
    },
    vagaflash: {
      ...SEM_PODER, nome: 'Vagaflash', tipo: 'Ar', custo: 2, dano: 10, vida: 90, golpeACada: 1,
      andar: 'rapido', alcance: 'sopro', voa: true, miraNoAr: true, ofusca: true,
    },
    morceco: {
      ...SEM_PODER, nome: 'Morceco', tipo: 'Ar', custo: 4, dano: 20, vida: 240, golpeACada: 1.4,
      andar: 'medio', alcance: 'sopro', voa: true, miraNoAr: true, area: 0.9,
    },
    choque: {
      ...SEM_PODER, nome: 'Choque', tipo: 'Magia', custo: 2, dano: 50, vida: 0, golpeACada: 0, andar: 'parado', alcance: 'perto',
      magia: { raio: 1.5, dano: 50, atordoa: 1, espera: 0.2, noFundo: true, quantos: 0, naConstrucao: 0.4, eletrizaAgua: false },
    },
    cocos: {
      ...SEM_PODER, nome: 'Chuva de Cocos', tipo: 'Magia', custo: 3, dano: 110, vida: 0, golpeACada: 0, andar: 'parado', alcance: 'perto',
      magia: { raio: 1.9, dano: 110, atordoa: 0, espera: 0.7, noFundo: false, quantos: 0, naConstrucao: 0.4, eletrizaAgua: false },
    },
    trovoada: {
      ...SEM_PODER, nome: 'Trovoada', tipo: 'Magia', custo: 6, dano: 300, vida: 0, golpeACada: 0, andar: 'parado', alcance: 'perto',
      magia: { raio: 2, dano: 300, atordoa: 0.5, espera: 0.6, noFundo: true, quantos: 3, naConstrucao: 0.4, eletrizaAgua: true },
    },
  },

  /** Quem entra sem carta. A queda dele não dá bônus a ninguém. */
  invocados: {
    patinho: {
      ...SEM_PODER, nome: 'Patinho', custo: 0, dano: 10, vida: 50, golpeACada: 1, andar: 'rapido', alcance: 'perto',
    },
  },

  /** A formação de quem anda em volta da Patrulha, como se ela subisse o mapa: dois na frente, dois do lado e um atrás. */
  escolta: {
    lugares: [[-0.3, -0.62], [0.3, -0.62], [-0.62, 0.05], [0.62, 0.05], [0, 0.6]],
    /** Inimigos a até esta distância da Patrulha são atacados por eles. */
    alcance: 2,
  },

  /** O bote de quem vive na água. Fora dela, dá para acertar. */
  salto: {
    ida: 0.25,
    volta: 0.65,
    /** Tempo no seco depois de ser puxado, até conseguir voltar para a água. */
    encalhado: 3,
    /** Distância que mantém da beira das ilhotas. */
    folgaDaBeira: 0.2,
  },

  /** As cartas liberadas. Cada partida sorteia cartasNoDeck delas para cada um, com magiasNoDeck magias, até existir a montagem de deck. */
  deck: [
    'tatu', 'caranguarda', 'lontrombadinha', 'sanguessuga', 'peligancho', 'famiranha', 'patrulha', 'coachmingo', 'cigarrock',
    'patinhos', 'vagaflash', 'morceco', 'choque', 'cocos', 'trovoada',
  ],

  /** O rival. Para ele ficar mais fácil, aumente o tempo de pensar. */
  bot: {
    /**
     * As dificuldades. Quase tudo que facilita vem do ritmo: pensar devagar atrapalha pouco o bot.
     * ritmo: quanto chega de crocma e de carga para ele. 1 é igual a você.
     * pensa: segundos entre uma decisão e outra, sorteados entre os dois.
     * juntaPara: sem ninguém invadindo, junta crocmas até um número entre estes dois e ataca.
     * descuido: chance de jogar qualquer carta, sem pensar.
     * usaASkill: chance de usar a skill cheia a cada decisão.
     */
    niveis: {
      facil: { ritmo: 0.6, pensa: [2.2, 4], juntaPara: [5, 8], descuido: 0.6, usaASkill: 0.25 },
      normal: { ritmo: 0.93, pensa: [1.4, 2.8], juntaPara: [6, 9], descuido: 0.3, usaASkill: 0.5 },
      dificil: { ritmo: 1, pensa: [0.8, 1.8], juntaPara: [7, 9], descuido: 0, usaASkill: 1 },
    },
    /** Quanto dano uma magia precisa aproveitar, por crocma, para valer a pena. */
    danoPorCrocma: 35,
    /** Chance de guardar crocmas para uma carta que ainda não consegue pagar. */
    chanceDeEconomizar: 0.15,
    /** Com menos que isto o ataque terminou, e ele volta a juntar. */
    fimDoAtaque: 3,
    /** O Tony só solta a Manobra com um aliado seu, ou o próprio Croc, a até esta distância de um rival. */
    pertoParaAManobra: 2,
    /** O Mike só solta o Grave com tantos aliados do rival à vista. */
    rivaisParaOGrave: 1,
    /** Distância do meio da arena em que ele monta o ataque: lá atrás, para os aliados avançarem juntos. */
    montaEm: 5,
    /** Chance de mandar um aliado pela areia, quando dá tempo. */
    chanceDaAreia: 0.2,
    /** Não manda ninguém pela areia se faltar menos que isto para a maré subir. */
    folgaDaMare: 11,
  },

  /** Só aparência: nada daqui muda o resultado de uma partida. */
  tela: {
    larguraDoCroc: LARGURA_DO_CROC,
    raioDaPlataforma: PLATAFORMA / 2,
    /** Enquadramento, em pixels da imagem de referência, menos a folga. */
    mapa: {
      largura: 941,
      /** O que precisa ficar à vista, da cabeça do rival até os pés do seu Croc. */
      topoDaBriga: 40,
      baseDaBriga: 1100,
      /** Em tela comprida o mapa desce até isto, em pixels da tela, para o rival sair de trás do placar. */
      folgaNoTopo: 56,
    },
    /** Câmera calculada pelos dois círculos de pedra da referência. foco e centro em pixels dela. */
    camera: { inclinacao: 0.62173, foco: 5391.2, altura: 33.504, z: 46.834, centro: [470.5, 589.13] },
    /** Nitidez máxima. Acima de 2, o celular esquenta e a diferença quase não aparece. */
    nitidezMaxima: 2,
  },
};

export type CartaId = keyof typeof CONFIG.cartas;
/** Tudo que pode estar na arena além dos Crocs. */
export type AliadoId = CartaId | keyof typeof CONFIG.invocados;
export type Tipo = 'Terra' | 'Ar' | 'Mar' | 'Magia';
export type GuardaId = keyof typeof CONFIG.guardas;
export type Nivel = 'facil' | 'normal' | 'dificil';
export type CrocId = keyof typeof CONFIG.crocs;
export type Andar = keyof typeof CONFIG.briga.velocidade;
export type Alcance = keyof typeof CONFIG.briga.alcance;

export const eCarta = (id: string): id is CartaId => id in CONFIG.cartas;
export const fichaDe = (id: AliadoId) => (eCarta(id) ? CONFIG.cartas[id] : CONFIG.invocados[id]);
