/**
 * Todos os números do jogo moram aqui.
 * Distâncias em unidades da arena e tempos em segundos.
 * O centro da arena é (0, 0). O jogador fica embaixo (z positivo) e o rival em cima (z negativo).
 */
export const CONFIG = {
  partida: {
    rodadas: 6,
  },

  mare: {
    /** Rodadas em que a maré fica alta. Nas outras, fica baixa. */
    rodadasAltas: [3, 4] as readonly number[],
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

  /** Só aparência: nada daqui muda o resultado de uma partida. */
  tela: {
    camera: { inclinacaoGraus: 60, campoDeVisaoGraus: 30, distancia: 34 },
    /** Nitidez máxima. Acima de 2, o celular esquenta e a diferença quase não aparece. */
    nitidezMaxima: 2,
    segundosParaMareMudar: 1.6,
    alturaAgua: { baixa: -0.1, alta: 0.17 },
    alturaIlhota: 0.4,
    alturaCaminhoLateral: { baixa: 0.12, alta: -0.35 },
  },
};
