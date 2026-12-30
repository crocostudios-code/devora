import * as THREE from 'three';
import { fabricaViva, parte, type Mover } from './boneco';
import { argola, bloco, casca, disco, esfera, espinho, miudo, olhos, rolo, tinta } from './formas';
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

/**
 * Uma placa da casca: um gomo que vai de um rolimã ao outro, com a beirada da frente por cima da
 * placa seguinte. De pé são as costas dele; enrolado, é o que mostra a roda girando.
 */
function placa(mat: THREE.Material, de: number, ate: number, meia = 1.12) {
  const perfil = [[0, -0.035], [0.03, 0.04], [0.14, 0.05], [0.4, 0.043], [0.75, 0.022], [1, -0.01]];
  const fatias = 12;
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
  const metal = tinta(0xf1f5fa, { metalness: 0.4, roughness: 0.35 });

  const g = new THREE.Group();
  const corpo = parte('corpo');
  const tronco = parte('tronco', [0, DE_PE, 0]);

  // A casca: nove placas, e a cada três uma amarela, para dar para ver que gira.
  tronco.add(miudo(esfera(fundo, 0.385, [0, 0, 0], [0.98, 1, 1])));
  const cores = [amarelo, azul, claro];
  for (let i = 0; i < 9; i++) tronco.add(placa(cores[i % 3], ((i - 0.5) / 9) * VOLTA, ((i + 0.62) / 9) * VOLTA));
  for (const l of [-1, 1]) {
    const roda = disco(metal, 0.235, 0.1, [l * 0.375, 0, 0]);
    const buraco = disco(preto, 0.185, 0.11, [l * 0.378, 0, 0]);
    const miolo = disco(vermelho, 0.095, 0.15, [l * 0.385, 0, 0]);
    for (const m of [roda, miudo(buraco), miudo(miolo)]) {
      m.rotation.z = Math.PI / 2;
      tronco.add(m);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * VOLTA;
      tronco.add(miudo(esfera(metal, 0.036, [l * 0.43, Math.cos(a) * 0.14, Math.sin(a) * 0.14])));
    }
  }

  tronco.add(parte('barriga', [0, -0.09, -0.16], esfera(creme, 0.3, [0, 0, 0], [0.98, 1.02, 0.95])));

  const cabeca = parte('cabeca', [0, 0.2, -0.24]);
  cabeca.add(
    esfera(pele, 0.27, [0, 0.12, -0.1], [1.06, 0.95, 1]),
    // Focinho comprido e curvado para baixo, com um dentinho.
    rolo(pele, [[0, 0.05, -0.2, 0.19, 0.155], [0, 0.01, -0.38, 0.125, 0.105], [0, -0.03, -0.53, 0.075, 0.065]]),
    esfera(preto, 0.062, [0, -0.005, -0.59], [1.2, 0.95, 0.9]),
    miudo(bloco(creme, [0.07, 0.075, 0.03], [0, -0.115, -0.44], 0.012)),
  );
  for (const l of [-1, 1]) cabeca.add(miudo(esfera(rosa, 0.06, [l * 0.2, 0.02, -0.27], [1, 0.7, 0.6])));
  // O escudo da testa é o capacete de fábrica, com a mesma faixa da casca.
  cabeca.add(casca(azul, 0.305, [0, 0.13, -0.075], 0.44, [0.3, 0, 0], [1.06, 0.98, 1.03]));
  cabeca.add(miudo(casca(amarelo, 0.318, [0, 0.13, -0.075], 0.4, [0.3, 0, 0], [0.3, 0.98, 1.03])));
  // Tira e aro dos óculos de piloto.
  // Na frente a tira passa por dentro da cabeça: só aparece dos lados e atrás.
  const tira = argola(vermelho, 0.292, 0.034, [0, 0.14, -0.03]);
  tira.scale.set(1.07, 0.98, 1.5);
  tira.rotation.x += 0.12;
  cabeca.add(miudo(tira));
  for (const l of [-1, 1]) {
    const aro = argola(amarelo, 0.128, 0.032, [l * 0.13, 0.16, -0.315]);
    aro.rotation.set(0.32, l * -0.28, 0);
    cabeca.add(aro);
  }
  cabeca.add(...olhos({ x: 0.13, y: 0.155, z: -0.272, raio: 0.124 }));
  const palpebras = parte('palpebras', [0, 0.155, -0.29]);
  for (const l of [-1, 1]) {
    palpebras.add(miudo(esfera(pele, 0.13, [l * 0.13, 0, 0.01], [1, 1, 0.98])), miudo(bloco(preto, [0.13, 0.022, 0.02], [l * 0.134, -0.015, -0.118], 0.008, [0, l * -0.25, l * -0.12])));
  }
  palpebras.visible = false;
  cabeca.add(palpebras);
  for (const [nome, l] of [['orelhaE', -1], ['orelhaD', 1]] as const) {
    cabeca.add(parte(nome, [l * 0.17, 0.33, 0],
      rolo(pele, [[0, 0, 0, 0.05, 0.032], [l * 0.045, 0.15, 0.015, 0.095, 0.036], [l * 0.07, 0.31, 0.04, 0.035, 0.02]], { lados: 8 }),
      miudo(rolo(rosa, [[l * 0.01, 0.05, -0.03, 0.025, 0.015], [l * 0.045, 0.15, -0.024, 0.055, 0.018], [l * 0.063, 0.25, 0.004, 0.02, 0.012]], { lados: 7 })),
    ));
  }
  tronco.add(cabeca);

  for (const [nome, l] of [['bracoE', -1], ['bracoD', 1]] as const) {
    const braco = parte(nome, [l * 0.29, 0.03, -0.24], rolo(pele, [[0, 0, 0, 0.075], [l * 0.09, -0.12, -0.05, 0.072], [l * 0.06, -0.2, -0.16, 0.078]], { lados: 9 }));
    for (const d of [-1, 0, 1]) braco.add(miudo(espinho(creme, 0.026, 0.1, [l * 0.06 + d * 0.045, -0.225, -0.255], [-Math.PI / 2 - 0.25, 0, 0], 1, 6)));
    tronco.add(braco);
  }

  const cauda = parte('cauda', [0, -0.24, 0.3], rolo(pele, [[0, 0, 0, 0.1], [0, -0.05, 0.16, 0.075], [0, -0.04, 0.32, 0.045], [0, 0.03, 0.45, 0.02]], { lados: 9 }));
  [0.05, 0.16, 0.26].forEach((z, i) => {
    const anel = argola(azul, 0.088 - i * 0.017, 0.024, [0, -0.03 - i * 0.008, z]);
    anel.rotation.x = 0.2;
    cauda.add(anel);
  });
  tronco.add(cauda);
  corpo.add(tronco);
  g.add(corpo);

  // Botas de corrida. A sola fica no 0, que é o chão.
  for (const [nome, l] of [['peE', -1], ['peD', 1]] as const) {
    g.add(parte(nome, [l * PE.x, 0, PE.z],
      rolo(pele, [[0, 0.12, 0.03, 0.075], [0, 0.26, 0.03, 0.08]], { lados: 8 }),
      esfera(vermelho, 0.125, [0, 0.095, -0.05], [0.92, 0.72, 1.4]),
      bloco(creme, [0.21, 0.05, 0.36], [0, 0.026, -0.05], 0.022),
      miudo(bloco(creme, [0.13, 0.024, 0.045], [0, 0.178, -0.075], 0.01, [-0.25, 0, 0])),
    ));
  }
  return g;
}

export const JEITO_DO_TATU: Jeito = { curva: 11, tomba: 1, embalo: 0.7, preparo: 0.3, tranco: 0.25, queda: 0.85 };

/** O corpo de quem está só parado, para as fotos das cartas e a escolha do lugar. */
const PARADO: Corpo = {
  dt: 0, correndo: 0, andado: 0, curva: 0, tombo: 0, embalo: 0, golpe: 0, dor: 0, tranco: { lado: 0, frente: 0 }, amasso: 0,
  caindoDoCeu: 0, pousouHa: 9, queda: 0, tonto: 0,
};

/** Passada: distância de um ciclo com os dois pés, e a parte dele em que cada pé pisa. */
const CICLO = 1.3;
const PISANDO = 0.42;
/** Corre um pouco com os pés e só então vira roda. */
const CORRIDINHA = 0.5;

function criarMover(): Mover {
  let correndoHa = 0;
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

    // --- Vira roda? Corre um pouco, se enrola e só abre para bater de pé, para parar ou depois da trombada.
    const caindo = c.caindoDoCeu > 0;
    correndoHa = c.correndo > 0.6 && !c.tonto ? correndoHa + dt : 0;
    const querRolar = caindo || correndoHa > CORRIDINHA;
    if (enrolado || (!dt && caindo)) enrola = 1;
    else enrola = Math.max(0, Math.min(1, enrola + (querRolar ? dt / 0.16 : -dt / 0.2)));
    const bola = suave(enrola);
    const fora = 1 - bola;
    if (enrola > 0) {
      // Na roda, o que anda é o que gira. No ar, gira por embalo.
      roda += caindo ? dt * 17 : (enrolado || querRolar ? passo / (RAIO * INCHA) : 0);
      if (!querRolar && !enrolado) {
        // Abrindo: completa a volta até ficar de cabeça para cima.
        const falta = (VOLTA - (roda % VOLTA)) % VOLTA;
        const curta = Math.abs(voltaMaisCurta(roda, 0)) < 0.9 ? voltaMaisCurta(roda, 0) : falta;
        roda += curta * Math.min(1, dt / Math.max(0.001, enrola * 0.2));
      }
    } else roda = 0;

    const armando = Math.max(0, -c.golpe);
    const batendo = Math.max(0, c.golpe);
    const anda = c.correndo * fora;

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
      pe.position.set(lado * (PE.x + armando * 0.03), y * 0.17 * anda + noLugar + Math.sin(batendo * Math.PI) * 0.06, PE.z + z * anda - estica);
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
      pe.scale.setScalar(Math.max(0.001, fora));
      pe.visible = fora > 0.04;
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
      armando * 0.17 - batendo * 0.4,
    );
    p.corpo.rotation.set(
      armando * fora * 0.3 - batendo * fora * 0.42 - c.embalo * fora - anda * 0.17 + c.tranco.frente * -1.5 * fora + Math.cos(tempo * 6) * c.tonto * 0.1,
      Math.sin(f - meioDoPasso) * 0.13 * anda,
      Math.cos(f - meioDoPasso) * 0.085 * anda + c.tombo - c.tranco.lado * 1.7 + Math.sin(tempo * 6) * c.tonto * 0.16 + Math.sin(tempo * 1.3) * 0.02 * (1 - c.correndo) * fora,
    );
    // Achata e estica sem mudar de tamanho: o que perde na altura ganha nos lados.
    const alto = Math.max(0.5, 1 - c.amasso + respira * 0.014 - armando * 0.13 + batendo * 0.03 + (caindo ? 0.16 : 0));
    const largo = 1 / Math.sqrt(alto);
    const incha = mistura(1, INCHA, bola);
    p.corpo.scale.set(largo, alto, largo * (1 + (batendo * (1 - bola) - batendo * bola) * 0.12)).multiplyScalar(incha);

    p.tronco.position.y = mistura(centro, 0.42, deitado);
    p.tronco.rotation.x = -roda + tomboDaQueda;

    // --- O que entra na casca: cabeça, barriga, braços e rabo.
    const guarda = (parte: THREE.Group, x: number, y: number, z: number) => {
      parte.position.set(x * fora, y * fora, z * fora);
      parte.scale.setScalar(Math.max(0.001, fora));
      parte.visible = fora > 0.04;
    };
    guarda(p.cabeca, 0, 0.2, -0.24);
    guarda(p.barriga, 0, -0.09, -0.16);
    guarda(p.cauda, 0, -0.24, 0.3);
    guarda(p.bracoE, -0.29, 0.03, -0.24);
    guarda(p.bracoD, 0.29, 0.03, -0.24);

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
    p.cauda.rotation.set(-quique * 4 - armando * 0.5 + batendo * 0.5 + orelhas.valor * 0.2, rabo.valor + Math.sin(tempo * 3.1) * 0.22 * calmo + Math.sin(f) * 0.25 * anda, 0);

    // Braços: contra os pés na corrida, para trás ao armar e para a frente na cabeçada.
    const balanca = Math.sin(f - meioDoPasso) * 0.85 * anda;
    const susto = Math.max(c.dor * 0.9, deitado * (1 + Math.sin(tempo * 23) * 0.25));
    p.bracoE.rotation.set(-balanca - armando * 0.95 + batendo * 0.8 + susto * 0.5, 0, -susto * 0.9 - armando * 0.25 + respira * 0.03);
    p.bracoD.rotation.set(balanca - armando * 0.95 + batendo * 0.8 + susto * 0.5, 0, susto * 0.9 + armando * 0.25 - respira * 0.03);

    // Pisca de vez em quando, e fecha os olhos na pancada.
    const ciclo = tempo % 3.7;
    p.palpebras.visible = c.dor > 0.35 || batendo > 0.6 || c.queda > 0 || (tempo > 0 && dt > 0 && (ciclo < 0.12 || (ciclo > 0.26 && ciclo < 0.36)));
  };
}

export const criarTatu = fabricaViva(desenhar, criarMover, 0.02, JEITO_DO_TATU);
