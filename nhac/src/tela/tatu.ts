import * as THREE from 'three';
import { fabricaViva, parte, type Mover, type Partes } from './boneco';
import { arco, argola, bloco, casca, disco, encaixe, esfera, miudo, moeda, olhoDeCupula, rolo, tinta, type Estacao } from './formas';
import { mistura, Mola, pisar, suave, voltaMaisCurta, type Corpo, type Jeito } from './movimento';

/** Raio da casca, com a beirada das placas. É a roda. */
const RAIO = 0.45;
/** Em bola ele incha um pouco: de longe, na arena, a roda precisa aparecer. */
const INCHA = 1.12;
/** Altura do meio da casca quando ele está de pé. */
const DE_PE = 0.6;
const VOLTA = Math.PI * 2;
/** Onde cada pé descansa. */
const PE = { x: 0.2, z: -0.03 };
/** Onde cada parte sai da casca. */
const SAI = { cabeca: [0, 0.23, -0.31], barriga: [0, -0.13, -0.345], cauda: [0, -0.24, 0.3], bracoE: [-0.27, 0.03, -0.3], bracoD: [0.27, 0.03, -0.3] } as const;

/**
 * Uma placa da casca: um gomo que vai de um rolimã ao outro, com a beirada da frente por cima da
 * placa seguinte. De pé são as costas dele; enrolado, é o que mostra a roda girando.
 */
function placa(mat: THREE.Material, de: number, ate: number, meia = 1.12) {
  const perfil = [[0, -0.035], [0.03, 0.04], [0.14, 0.05], [0.4, 0.043], [0.75, 0.022], [1, -0.01]];
  const fatias = 16;
  const pos: number[] = [];
  for (const [u, alto] of perfil) {
    const a = de + (ate - de) * u;
    for (let i = 0; i <= fatias; i++) {
      const l = (i / fatias) * 2 - 1;
      const r = 0.4 + alto * (1 - l ** 6 * 0.7);
      const fora = r * Math.cos(l * meia);
      pos.push(r * Math.sin(l * meia) * 0.94, fora * Math.cos(a), fora * Math.sin(a));
    }
  }
  const indice: number[] = [];
  for (let k = 0; k < perfil.length - 1; k++) {
    for (let i = 0; i < fatias; i++) {
      const [a, b, c, d] = [k * (fatias + 1) + i, k * (fatias + 1) + i + 1, (k + 1) * (fatias + 1) + i, (k + 1) * (fatias + 1) + i + 1];
      indice.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(indice);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

/** Tatu Rolimã: piloto de carrinho de rolimã. A casca é a roda, com um rolimã de cada lado. */
function desenhar() {
  const azul = tinta(0x7f97d6);
  const claro = tinta(0xa3b8ec);
  const fundo = tinta(0x4a5276);
  const amarelo = tinta(0xffc928);
  const pele = tinta(0xffc79c);
  const rosa = tinta(0xff8f8c);
  const creme = tinta(0xfff0d2);
  const vermelho = tinta(0xff4560);
  const preto = tinta(0x241d2b);
  const goela = tinta(0x6b1626);
  const lingua = tinta(0xff6f86);
  const metal = tinta(0xf1f5fa, { metalness: 0.4, roughness: 0.35 });

  const g = new THREE.Group();
  const corpo = parte('corpo');
  const tronco = parte('tronco', [0, DE_PE, 0]);

  // A casca: nove placas, e a cada três uma amarela, para dar para ver que gira.
  tronco.add(miudo(esfera(fundo, 0.385, [0, 0, 0], [0.98, 1, 1])));
  const cores = [amarelo, azul, claro];
  for (let i = 0; i < 9; i++) tronco.add(placa(cores[i % 3], ((i - 0.5) / 9) * VOLTA, ((i + 0.62) / 9) * VOLTA));
  for (const l of [-1, 1]) {
    const roda = moeda(metal, 0.235, 0.1, [l * 0.375, 0, 0], 32, 0.2);
    const buraco = disco(preto, 0.185, 0.11, [l * 0.378, 0, 0], 26);
    const miolo = disco(vermelho, 0.095, 0.15, [l * 0.385, 0, 0], 20);
    for (const m of [roda, miudo(buraco), miudo(miolo)]) {
      m.rotation.z = Math.PI / 2;
      tronco.add(m);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * VOLTA;
      tronco.add(miudo(esfera(metal, 0.036, [l * 0.43, Math.cos(a) * 0.14, Math.sin(a) * 0.14])));
    }
  }

  // Achatada e com a beirada para fora da casca: assim as duas se encontram numa linha limpa.
  const barriga = esfera(creme, 0.28, [0, 0, 0], [0.96, 1, 0.5], 24);
  barriga.rotation.x = -0.36;
  tronco.add(parte('barriga', [...SAI.barriga], barriga));

  const cabeca = parte('cabeca', [...SAI.cabeca]);
  cabeca.add(
    esfera(pele, 0.27, [0, 0.12, -0.1], [1.06, 0.95, 1], 24),
    // Focinho comprido, fino e curvado para baixo: passa por debaixo dos óculos sem encostar.
    rolo(pele, [[0, 0.005, -0.2, 0.155, 0.11], [0, -0.03, -0.39, 0.108, 0.082], [0, -0.06, -0.54, 0.066, 0.058]], { lados: 16 }),
    esfera(preto, 0.062, [0, -0.045, -0.6], [1.2, 0.95, 0.9], 16),
  );

  // Capacete de fábrica, com a mesma faixa da casca e a beirada redonda.
  const CAPACETE = [0, 0.13, -0.075] as [number, number, number];
  const beirada = argola(claro, 0.3, 0.025, [0, 0.305 * Math.cos(0.44 * Math.PI), 0]);
  cabeca.add(...encaixe([casca(azul, 0.305, [0, 0, 0], 0.44), miudo(beirada)], CAPACETE, [0.68, 0, 0]));
  cabeca.add(miudo(encaixe([arco(amarelo, 0.306, 0.012, 2.6, 3.2, 18)], CAPACETE, [Math.PI / 2 + 0.68, 0, Math.PI / 2])[0]));

  // Óculos de piloto: a tira dá a volta por trás e entra nos copinhos, que ficam assentados no rosto.
  const volta: Estacao[] = [[-0.17, 0.195, -0.285, 0.017, 0.034]];
  for (let i = 0; i <= 10; i++) {
    const a = -2.2 + (i / 10) * 4.4;
    const y = 0.16 - Math.cos(a) * 0.03;
    const r = Math.sqrt(0.305 ** 2 - (y - CAPACETE[1]) ** 2) + 0.012;
    volta.push([Math.sin(a) * r, y, CAPACETE[2] + Math.cos(a) * r, 0.017, 0.034]);
  }
  volta.push([0.17, 0.195, -0.285, 0.017, 0.034]);
  cabeca.add(rolo(vermelho, volta, { lados: 8, passos: 2 }));
  for (const l of [-1, 1]) {
    const lugar = [l * 0.14, 0.2, -0.35] as [number, number, number];
    const giro = [0.3, l * -0.34, 0] as [number, number, number];
    const aro = argola(amarelo, 0.099, 0.025, [0, 0, 0]);
    aro.rotation.x = 0;
    const copo = disco(fundo, 0.1, 0.15, [0, 0, 0.075], 24);
    copo.rotation.x = Math.PI / 2;
    const olho = olhoDeCupula(0.092, { iris: 0x7a4a22, pele, cima: 0.08, lado: l * 0.2 });
    cabeca.add(...encaixe([aro, copo, ...olho.aberto], lugar, giro));
    const palpebra = parte(l < 0 ? 'palpebraE' : 'palpebraD', [0, 0, 0], ...encaixe(olho.fechado, lugar, giro));
    palpebra.visible = false;
    cabeca.add(palpebra);
    // A fivela que aperta a tira.
    cabeca.add(miudo(bloco(amarelo, [0.046, 0.1, 0.055], [l * 0.32, 0.166, -0.13], 0.014, [0, l * -0.18, 0])));
  }
  cabeca.add(miudo(rolo(amarelo, [[-0.045, 0.2, -0.385, 0.02], [0, 0.207, -0.392, 0.02], [0.045, 0.2, -0.385, 0.02]], { lados: 10 })));

  // Na carta, um olho encara quem está jogando.
  const olhar = parte('olhar', [0, 0, 0], ...encaixe(olhoDeCupula(0.1, { iris: 0x7a4a22, pele, cima: -0.2, lado: 0.2 }).aberto, [-0.14, 0.2, -0.35], [0.3, 0.34, 0]));
  olhar.visible = false;
  cabeca.add(olhar);

  // O sorriso acompanha o focinho. Na carta, ele abre a boca e põe a língua para fora.
  const sorriso = parte('sorriso');
  for (const l of [-1, 1]) sorriso.add(miudo(rolo(preto, [[l * 0.03, -0.112, -0.515, 0.007], [l * 0.075, -0.093, -0.46, 0.008], [l * 0.112, -0.062, -0.36, 0.009], [l * 0.15, -0.038, -0.27, 0.009], [l * 0.19, -0.005, -0.235, 0.008]], { lados: 6 })));
  cabeca.add(sorriso);
  const boca = parte('boca', [0, 0, 0],
    rolo(pele, [[0, -0.07, -0.16, 0.13, 0.06], [0, -0.17, -0.3, 0.105, 0.04], [0, -0.24, -0.4, 0.066, 0.03]], { lados: 14 }),
    miudo(rolo(goela, [[0, -0.035, -0.18, 0.115, 0.06], [0, -0.115, -0.3, 0.088, 0.065], [0, -0.2, -0.395, 0.05, 0.03]], { lados: 14 })),
rolo(lingua, [[0, -0.09, -0.28, 0.052, 0.024], [0, -0.13, -0.4, 0.056, 0.024], [0, -0.19, -0.49, 0.06, 0.024], [0, -0.265, -0.545, 0.06, 0.024], [0, -0.33, -0.585, 0.046, 0.022]], { lados: 14, passos: 4 }),
  );
  boca.visible = false;
  cabeca.add(boca);

  for (const [nome, l] of [['orelhaE', -1], ['orelhaD', 1]] as const) {
    const dentro = esfera(rosa, 0.1, [l * 0.052, 0.17, -0.017], [0.56, 1.05, 0.22], 18);
    dentro.rotation.set(0.12, 0, l * -0.26);
    // O furo do capacete por onde a orelha sai.
    cabeca.add(...encaixe([miudo(argola(claro, 0.062, 0.019, [0, 0, 0]))], [l * 0.165, 0.376, -0.03], [0.17, 0, l * -0.58]));
    cabeca.add(parte(nome, [l * 0.165, 0.33, -0.02],
      rolo(pele, [[0, 0, 0, 0.05, 0.04], [l * 0.05, 0.15, 0.01, 0.092, 0.036], [l * 0.075, 0.31, 0.035, 0.036, 0.02]], { lados: 12, passos: 4 }),
      miudo(dentro),
    ));
  }
  tronco.add(cabeca);

  for (const [nome, l] of [['bracoE', -1], ['bracoD', 1]] as const) {
    const braco = parte(nome, [...(l < 0 ? SAI.bracoE : SAI.bracoD)], rolo(pele, [[0, 0, 0, 0.075], [l * 0.075, -0.09, -0.02, 0.072], [l * 0.075, -0.165, -0.085, 0.066], [l * 0.05, -0.2, -0.19, 0.084, 0.07]], { lados: 12, passos: 4 }));
    // Garras de cavar: curvas e de ponta redonda, saindo da patinha.
    for (const d of [-1, 0, 1]) {
      const x = l * 0.05 + d * 0.05;
      const frente = d ? 0 : -0.012;
      braco.add(miudo(rolo(creme, [[x * 0.98, -0.2, -0.2 + frente, 0.029], [x + d * 0.008, -0.212, -0.265 + frente, 0.027], [x + d * 0.006, -0.25, -0.315 + frente, 0.013]], { lados: 8, passos: 2 })));
    }
    tronco.add(braco);
  }

  const cauda = parte('cauda', [...SAI.cauda], rolo(pele, [[0, 0, 0, 0.1], [0, -0.05, 0.16, 0.075], [0, -0.04, 0.32, 0.045], [0, 0.03, 0.45, 0.02]], { lados: 12, passos: 2 }));
  [0.05, 0.16, 0.26].forEach((z, i) => {
    const anel = argola(azul, 0.088 - i * 0.017, 0.024, [0, -0.03 - i * 0.008, z]);
    anel.rotation.x = 0.2;
    cauda.add(anel);
  });
  tronco.add(cauda);
  corpo.add(tronco);
  g.add(corpo);

  // Botas de corrida. A sola fica no 0, que é o chão.
  const sola = () => {
    const s = moeda(creme, 0.116, 0.055, [0, 0.028, -0.05], 24);
    s.scale.z = 1.58;
    return s;
  };
  for (const [nome, l] of [['peE', -1], ['peD', 1]] as const) {
    g.add(parte(nome, [l * PE.x, 0, PE.z],
      rolo(pele, [[0, 0.12, 0.03, 0.075], [0, 0.26, 0.03, 0.08]]),
      esfera(vermelho, 0.125, [0, 0.1, -0.05], [0.92, 0.72, 1.4], 18),
      sola(),
      miudo(argola(creme, 0.082, 0.024, [0, 0.185, 0.03])),
    ));
  }
  return g;
}

export const JEITO_DO_TATU: Jeito = { curva: 11, tomba: 1, embalo: 0.7, preparo: 0.3, tranco: 0.25, queda: 0.85 };

/** O corpo de quem está só parado, para as fotos das cartas e a escolha do lugar. */
const PARADO: Corpo = {
  dt: 0, correndo: 0, andado: 0, curva: 0, tombo: 0, embalo: 0, golpe: 0, dor: 0, tranco: { lado: 0, frente: 0 }, amasso: 0,
  caindoDoCeu: 0, pousouHa: 9, queda: 0, tonto: 0, fase: null,
};

/** Passada: distância de um ciclo com os dois pés, e a parte dele em que cada pé pisa. */
const CICLO = 1.3;
const PISANDO = 0.42;
/** Distância que ele guarda do alvo enquanto dá cabeçada. */
const RECUO = 0.44;
/** Rodando no lugar, até onde o giro chega, em radianos por segundo, e em quanto tempo. */
const PATINA = { giro: 30, tempo: 0.5 };

function criarMover(): Mover {
  /** Velocidade do giro da roda, em radianos por segundo, e há quanto tempo está na fase de agora. */
  let giro = 0;
  let faseHa = 0;
  /** Quanto recuou para dar cabeçada sem enfiar o focinho no alvo. */
  let recuo = 0;
  let bateuHa = 9;
  let faseAntes: Corpo['fase'] = null;
  let enrola = 0;
  /** Quanto a roda já girou, em radianos. */
  let roda = 0;
  let andadoAntes = 0;
  let girado = 0;
  let nariz = 0;
  const orelhas = new Mola(16, 0.28);
  const rabo = new Mola(11, 0.3);
  const cabecada = new Mola(14, 0.45);

  return (p, tempo, andado, { corpo, enrolado }) => {
    const c = corpo ?? { ...PARADO, andado, correndo: andado && !enrolado ? 1 : 0 };
    const { dt } = c;
    const passo = c.andado - andadoAntes;
    andadoAntes = c.andado;

    // --- Vira roda? É o embalo dele que manda: corre a pé, roda no lugar e dispara. Só abre depois da trombada.
    const caindo = c.caindoDoCeu > 0;
    faseHa = c.fase === faseAntes ? faseHa + dt : 0;
    faseAntes = c.fase;
    const patina = c.fase === 'girando' ? suave(faseHa / PATINA.tempo) : 0;
    const largada = c.fase === 'embalado' ? Math.max(0, 1 - faseHa / 0.35) : 0;
    const querRolar = caindo || c.fase === 'girando' || c.fase === 'embalado';
    if (enrolado || (!dt && caindo)) enrola = 1;
    else enrola = Math.max(0, Math.min(1, enrola + (querRolar ? dt / 0.16 : -dt / 0.2)));
    const bola = suave(enrola);
    const fora = 1 - bola;
    /** Tamanho do que sai da casca: no começo da abertura ainda está tudo guardado, para nada furar as placas. */
    const sai = suave((fora - 0.4) / 0.6);
    if (enrola > 0) {
      // Na roda, o que anda é o que gira. No ar gira por embalo, e no lugar vai patinando cada vez mais rápido.
      const rolando = passo / (RAIO * INCHA);
      if (enrolado) roda += rolando;
      else if (querRolar && dt) {
        giro = caindo ? 17 : c.fase === 'girando' ? patina * PATINA.giro : mistura(rolando / dt, giro, Math.exp(-dt * 9));
        roda += giro * dt;
      } else giro = 0;
      if (!querRolar && !enrolado) {
        // Abrindo: completa a volta até ficar de cabeça para cima.
        const falta = (VOLTA - (roda % VOLTA)) % VOLTA;
        const curta = Math.abs(voltaMaisCurta(roda, 0)) < 0.9 ? voltaMaisCurta(roda, 0) : falta;
        roda += curta * Math.min(1, dt / Math.max(0.001, enrola * 0.2));
      }
    } else roda = giro = 0;

    const armando = Math.max(0, -c.golpe);
    const batendo = Math.max(0, c.golpe);
    const anda = c.correndo * fora;
    // Depois da trombada ele quica para trás, e é dali que dá as cabeçadas.
    bateuHa = Math.abs(c.golpe) > 0.2 ? 0 : bateuHa + dt;
    recuo += ((bateuHa < 0.9 && !c.queda ? RECUO : 0) * fora - recuo) * (1 - Math.exp(-dt * 13));

    // --- Pés: quem pisa não sai do lugar.
    girado += Math.abs(c.curva) * dt;
    const deitado = suave(c.queda / 0.3);
    const tomboDaQueda = deitado * (Math.PI * 0.56);
    const centro = mistura(DE_PE, RAIO, bola);
    for (const [nome, lado, vez] of [['peE', -1, 0], ['peD', 1, 0.5]] as const) {
      const pe = p[nome];
      const { z, y, ponta } = pisar(c.andado, CICLO, PISANDO, vez);
      // Virando no lugar, ele vai trocando de pé.
      const noLugar = Math.max(0, Math.sin(girado * 3 + vez * VOLTA)) * Math.min(1, Math.abs(c.curva) / 4) * (1 - c.correndo) * 0.07;
      // O pé da frente dá um passo junto com a cabeçada.
      const estica = (lado > 0 ? 0.3 : 0.12) * batendo - 0.05 * armando;
      pe.position.set(lado * (PE.x + armando * 0.03), y * 0.17 * anda + noLugar + Math.sin(batendo * Math.PI) * 0.06, PE.z + z * anda - estica + recuo);
      pe.rotation.set(-ponta * 0.6 * anda, lado * -0.12, 0);
      if (deitado) {
        // Caído, os pés vão junto com a barriga para cima, chutando o ar.
        const [s, k] = [Math.sin(tomboDaQueda), Math.cos(tomboDaQueda)];
        const chute = Math.sin(tempo * 26 + vez * VOLTA) * 0.4 * (1 - c.queda);
        const [dy, dz] = [-centro, PE.z];
        pe.position.y = mistura(pe.position.y, 0.42 + dy * k - dz * s, deitado);
        pe.position.z = mistura(pe.position.z, dy * s + dz * k, deitado);
        pe.rotation.x = tomboDaQueda + chute * deitado;
      }
      // Enrolando, os pés somem para dentro da casca.
      pe.position.y = mistura(pe.position.y, centro - 0.12, bola);
      pe.scale.setScalar(Math.max(0.001, sai));
      pe.visible = sai > 0.02;
    }

    // --- Corpo inteiro: sobe e desce a cada passo, pende para o pé que pisa, tomba na curva.
    const f = (c.andado / CICLO) * VOLTA;
    const meioDoPasso = PISANDO * Math.PI;
    const quique = -Math.cos((f - meioDoPasso) * 2) * 0.045 * anda;
    const respira = Math.sin(tempo * 2.6) * (1 - c.correndo) * fora * (1 - deitado);
    const pulinho = Math.sin(enrola * Math.PI) * (c.queda ? 0 : 0.17);
    const vibra = bola * c.correndo * Math.abs(Math.sin(c.andado * 5.5)) * 0.035;
    p.corpo.position.set(
      0,
      quique + pulinho + vibra + bola * Math.sin(armando * Math.PI * 0.5) * 0.16 - armando * fora * 0.07,
      recuo + armando * 0.17 - batendo * mistura(0.14, 0.4, bola) + patina * 0.1 + Math.sin(tempo * 71) * patina * 0.018,
    );
    p.corpo.rotation.set(
      armando * fora * 0.3 - batendo * fora * 0.42 - c.embalo * fora - anda * 0.17 + c.tranco.frente * -1.5 * fora + Math.cos(tempo * 6) * c.tonto * 0.1,
      Math.sin(f - meioDoPasso) * 0.13 * anda,
      Math.cos(f - meioDoPasso) * 0.085 * anda + c.tombo - c.tranco.lado * 1.7 + Math.sin(tempo * 6) * c.tonto * 0.16 + Math.sin(tempo * 1.3) * 0.02 * (1 - c.correndo) * fora,
    );
    // Achata e estica sem mudar de tamanho: o que perde na altura ganha nos lados.
    const alto = Math.max(0.5, 1 - c.amasso + respira * 0.014 - armando * 0.13 + batendo * 0.03 + (caindo ? 0.16 : 0) - patina * (0.13 + Math.sin(tempo * 58) * 0.02) - Math.sin(largada * Math.PI) * 0.1);
    const largo = 1 / Math.sqrt(alto);
    const incha = mistura(1, INCHA, bola);
    p.corpo.scale.set(largo, alto, largo * (1 + (batendo * (1 - bola) - batendo * bola) * 0.12 + patina * 0.08 + Math.sin(largada * Math.PI) * 0.16)).multiplyScalar(incha);

    p.tronco.position.y = mistura(centro, 0.42, deitado);
    p.tronco.rotation.x = -roda + tomboDaQueda;

    // --- O que entra na casca: cabeça, barriga, braços e rabo.
    const guarda = (parte: THREE.Group, x: number, y: number, z: number) => {
      parte.position.set(x * fora, y * fora, z * fora);
      parte.scale.setScalar(Math.max(0.001, sai));
      parte.visible = sai > 0.02;
    };
    for (const [nome, [x, y, z]] of Object.entries(SAI)) guarda(p[nome], x, y, z);

    // Parado, ele olha em volta e fareja. A cabeça chega na curva antes do corpo.
    const calmo = (1 - c.correndo) * (1 - armando) * (1 - batendo) * (1 - deitado);
    const olha = (suave(Math.sin(tempo * 0.9) * 3 - 1.4) - suave(-Math.sin(tempo * 0.9) * 3 - 1.4)) * 0.45 * calmo;
    nariz = Math.max(0, Math.sin(tempo * 1.7 + 1) - 0.6) * calmo;
    cabecada.seguir(c.dor > 0 ? c.tranco.frente * 4 : 0, dt);
    p.cabeca.rotation.set(
      armando * 0.32 - batendo * 0.38 + anda * 0.14 - quique * 1.6 + cabecada.valor * -0.6 + Math.sin(tempo * 24) * nariz * 0.05 + respira * 0.02,
      olha + Math.max(-0.45, Math.min(0.45, c.curva * 0.07)) - Math.sin(f - meioDoPasso) * 0.1 * anda,
      -c.tombo * 0.6 + Math.sin(tempo * 6 + 1) * c.tonto * 0.25,
    );

    // Orelhas e rabo não têm pressa: chegam depois.
    orelhas.seguir(c.correndo * 0.55 + armando * 0.35 + (c.dor > 0.2 ? 0.7 : 0) - quique * 3 + deitado * 0.5, dt);
    rabo.seguir(-c.curva * 0.09, dt);
    const treme = Math.max(0, Math.sin(tempo * 2.1) - 0.93) * 9 * Math.sin(tempo * 40) * calmo;
    p.orelhaE.rotation.set(orelhas.valor + treme * 0.3, 0, orelhas.valor * -0.12);
    p.orelhaD.rotation.set(orelhas.valor * 0.92, 0, orelhas.valor * 0.12);
    p.cauda.rotation.set(-quique * 4 - armando * 0.5 + batendo * 0.5 + orelhas.valor * 0.2 + deitado * 1.5, rabo.valor + Math.sin(tempo * 3.1) * 0.22 * calmo + Math.sin(f) * 0.25 * anda, 0);

    // Braços: contra os pés na corrida, para trás ao armar e para a frente na cabeçada.
    const balanca = Math.sin(f - meioDoPasso) * 0.85 * anda;
    const susto = Math.max(c.dor * 0.9, deitado * (1 + Math.sin(tempo * 23) * 0.25));
    p.bracoE.rotation.set(-balanca - armando * 0.95 + batendo * 0.8 + susto * 0.5, 0, -susto * 0.9 - armando * 0.25 + respira * 0.03);
    p.bracoD.rotation.set(balanca - armando * 0.95 + batendo * 0.8 + susto * 0.5, 0, susto * 0.9 + armando * 0.25 - respira * 0.03);

    // Pisca de vez em quando, e fecha os olhos na pancada.
    const ciclo = tempo % 3.7;
    p.palpebraE.visible = p.palpebraD.visible = c.dor > 0.35 || batendo > 0.6 || c.queda > 0 || (tempo > 0 && dt > 0 && (ciclo < 0.12 || (ciclo > 0.26 && ciclo < 0.36)));
  };
}

/** A cara dele na carta: moleque de corrida, piscando e mostrando a língua, com a pata no alto. */
function posar(p: Partes) {
  p.corpo.rotation.set(0.06, -0.42, -0.06);
  p.cabeca.rotation.set(0.1, -0.12, 0.2);
  p.cabeca.scale.setScalar(1.12);
  p.palpebraD.visible = true;
  p.olhar.visible = true;
  p.sorriso.visible = false;
  p.boca.visible = true;
  p.orelhaE.rotation.set(0.1, 0, 0.3);
  p.orelhaD.rotation.set(0, 0, -0.1);
  p.bracoE.rotation.set(0.2, -0.7, -0.35);
  p.bracoD.rotation.set(0.3, 0, 0.5);
}

export const criarTatu = fabricaViva(desenhar, criarMover, 0.02, JEITO_DO_TATU, posar);
