import * as THREE from 'three';
import { alcancar, fabricaViva, parte, type Mover, type Partes } from './boneco';
import { bloco, calota, casca, esfera, lamina, miudo, rolo, tinta, veste, type Corte, type Estacao } from './formas';
import { mistura, Mola, pisar, suave, type Corpo, type Jeito } from './movimento';

/** Altura do quadril. O paletó, a casca e os braços contam daqui. */
const QUADRIL = 0.4;
const OMBRO = { x: 0.5, y: 0.36, z: -0.08 };
/** A casca é uma bola achatada: tudo que gruda nela usa as mesmas medidas. */
const CASCA = { y: 0.44, x: 0.58, alto: 0.25, z: 0.42 };
/** Onde cada perna sai do quadril e onde ela pisa, contando do meio dele. */
const PERNAS = [-1, 1].flatMap((l) => [[0.2, -0.13, 0.44, -0.3], [0.25, 0.03, 0.56, 0.02], [0.2, 0.17, 0.46, 0.33]].map(([x, z, px, pz], i) => ({
  nome: `perna${l < 0 ? 'E' : 'D'}${i}`, sai: new THREE.Vector3(l * x, -0.02, z), pisa: new THREE.Vector3(l * px, 0, pz), vez: ((i + (l > 0 ? 1 : 0)) % 2 ? 0.5 : 0) as 0 | 0.5,
})));
/** A pinça da direita é a de bater. */
const BRACOS = [['E', -1, 0.95], ['D', 1, 1.22]] as const;

/** Paletó: estreito na cintura e largo no ombro. t vai de baixo, 0, até em cima, 1. */
const TERNO: Corte = (t) => [-0.12 + t * 0.52, 0.27 + 0.19 * suave(t * 1.1), 0.22 + 0.1 * suave(t * 1.1)];

/** Um pedaço pintado na própria casca, sem nada saltado. */
function naCasca(mat: THREE.Material, tamanho: number, cima: number, lado: number) {
  const m = calota(mat, 1.012, tamanho, cima, lado, 14);
  m.updateMatrix();
  m.geometry.applyMatrix4(m.matrix);
  m.rotation.set(0, 0, 0);
  m.position.set(0, CASCA.y, 0);
  m.scale.set(CASCA.x, CASCA.alto, CASCA.z);
  return miudo(m);
}

/** Caranguarda: segurança de balada. Armário de paletó, óculos escuros, ponto no ouvido e uma pinça que é só músculo. */
function desenhar() {
  const vermelho = tinta(0xf0402f);
  const escuro = tinta(0xb02428);
  const claro = tinta(0xffa07c);
  const terno = tinta(0x35345a);
  const lapela = tinta(0x23223f);
  const branco = tinta(0xfff6e6);
  const preto = tinta(0x211b2a);
  const ouro = tinta(0xffc928);
  const sobrancelha = tinta(0x7d1a2a);
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, QUADRIL, 0]);

  // Paletó, camisa em V e as duas lapelas, tudo no mesmo corte.
  corpo.add(veste(terno, TERNO, 0, 1, () => [-Math.PI, Math.PI], 0, 28));
  corpo.add(esfera(terno, 0.27, [0, -0.1, 0], [1, 0.42, 0.82], 20));
  corpo.add(miudo(veste(branco, TERNO, 0.26, 1, (t) => [-0.62 * t, 0.62 * t], 0.012, 10)));
  for (const l of [-1, 1]) corpo.add(miudo(veste(lapela, TERNO, 0.2, 1, (t) => (l > 0 ? [0.56 * t, 0.62 * t + 0.34 * Math.sin(t * Math.PI * 0.8)] : [-0.62 * t - 0.34 * Math.sin(t * Math.PI * 0.8), -0.56 * t]), 0.022, 6)));
  for (const y of [0.0, -0.07]) corpo.add(miudo(esfera(ouro, 0.022, [0, y, -0.262 + (y ? 0.018 : 0)], [1, 1, 0.6], 10)));
  // Gravata-borboleta.
  for (const l of [-1, 1]) corpo.add(rolo(preto, [[l * 0.015, 0.2, -0.345, 0.02, 0.026], [l * 0.07, 0.2, -0.35, 0.026, 0.05], [l * 0.13, 0.2, -0.34, 0.022, 0.066]], { lados: 12, ponta: 0.3 }));
  corpo.add(miudo(esfera(ouro, 0.032, [0, 0.2, -0.362], [1, 1.1, 0.9], 12)));
  // Crachá da firma.
  corpo.add(miudo(bloco(ouro, [0.1, 0.07, 0.02], [0.27, 0.13, -0.272], 0.009, [0, -0.72, 0])));

  // Casca por cima dos ombros, com pintas e a beirada de pontas gordinhas.
  corpo.add(esfera(vermelho, 1, [0, CASCA.y, 0], [CASCA.x, CASCA.alto, CASCA.z], 24));
  for (const [tam, cima, lado] of [[0.2, 1.25, 2.6], [0.15, 0.95, 2.0], [0.13, 0.95, -2.2], [0.1, 0.75, 2.9], [0.11, 1.2, -1.2]]) corpo.add(naCasca(escuro, tam, cima, lado));
  for (const l of [-1, 1]) for (const [a, r] of [[1.25, 0.05], [1.72, 0.058], [2.2, 0.05]]) {
    const [x, z] = [Math.sin(a) * l, -Math.cos(a)];
    corpo.add(rolo(claro, [[x * CASCA.x * 0.93, CASCA.y + 0.03, z * CASCA.z * 0.93, r], [x * CASCA.x * 1.1, CASCA.y + 0.07, z * CASCA.z * 1.1, r * 0.45]], { lados: 9, passos: 1 }));
  }
  // Boca de poucos amigos, com um palito no canto.
  const naFrente = (x: number, y: number, fora = 1.0): [number, number, number] => [x, CASCA.y + y, -CASCA.z * fora * Math.sqrt(1 - (x / CASCA.x) ** 2 - (y / CASCA.alto) ** 2)];
  corpo.add(miudo(rolo(preto, [-0.15, -0.09, 0, 0.09, 0.15].map((x): Estacao => [...naFrente(x, 0.0 - 2.4 * x * x), 0.012]), { lados: 8 })));
  corpo.add(miudo(rolo(branco, [[...naFrente(0.12, -0.03), 0.01], [0.2, CASCA.y - 0.075, -0.53, 0.008]], { lados: 6 })));

  // Olhos na ponta dos talos. Os óculos escuros são de tirar: na carta, ele encara por cima deles.
  const cabeca = parte('cabeca', [0, CASCA.y + 0.2, -0.1]);
  const oculos = parte('oculos', [0, 0.18, -0.13]);
  const forma = new THREE.Shape();
  forma.moveTo(-0.11, 0.075);
  forma.quadraticCurveTo(0, 0.092, 0.11, 0.08);
  forma.quadraticCurveTo(0.142, 0.074, 0.138, 0.03);
  forma.quadraticCurveTo(0.125, -0.085, 0.02, -0.088);
  forma.quadraticCurveTo(-0.11, -0.085, -0.13, 0.02);
  forma.quadraticCurveTo(-0.138, 0.07, -0.11, 0.075);
  for (const l of [-1, 1]) {
    cabeca.add(rolo(vermelho, [[l * 0.13, -0.05, 0.02, 0.08], [l * 0.145, 0.06, 0, 0.066], [l * 0.15, 0.15, 0, 0.08]], { lados: 14 }));
    cabeca.add(esfera(branco, 0.115, [l * 0.15, 0.2, 0], [1, 1, 1], 20));
    for (const [mat, raio, ang] of [[tinta(0x7a3d12), 1.012, 0.6], [preto, 1.024, 0.36]] as const) {
      const iris = calota(mat, 0.115 * raio, ang, -0.06, l * 0.1);
      iris.position.set(l * 0.15, 0.2, 0);
      cabeca.add(miudo(iris));
    }
    const luz = calota(tinta(0xffffff), 0.115 * 1.036, 0.13, 0.1, l * 0.1 + 0.24, 10);
    luz.position.set(l * 0.15, 0.2, 0);
    cabeca.add(miudo(luz));
    // Pálpebra pesada, de quem não acredita em você, e a sobrancelha em cima.
    cabeca.add(casca(vermelho, 0.128, [l * 0.15, 0.2, 0], 0.5, [0.12, 0, l * 0.16]));
    cabeca.add(rolo(sobrancelha, [[l * 0.05, 0.268, -0.105, 0.022], [l * 0.14, 0.315, -0.1, 0.027], [l * 0.24, 0.32, -0.05, 0.018]], { lados: 10 }));
    // Lente e haste.
    const lente = lamina(preto, forma, 0.022, 0.012, l < 0);
    lente.position.set(l * 0.15, 0, 0);
    lente.rotation.set(-0.12, l * -0.16, 0);
    oculos.add(lente);
    for (const [dx, largo] of [[-0.03, 0.034], [0.02, 0.014]]) oculos.add(miudo(bloco(tinta(0x9fe3ff), [largo, 0.1, 0.008], [l * 0.15 + dx, 0.004, -0.0245 - dx * l * -0.16], 0.003, [-0.12, l * -0.16, -0.5])));
    oculos.add(miudo(rolo(preto, [[l * 0.28, 0.04, 0.02, 0.014], [l * 0.29, 0.045, 0.13, 0.013], [l * 0.265, 0.03, 0.19, 0.012]], { lados: 6 })));
  }
  oculos.add(miudo(rolo(preto, [[-0.04, 0.045, -0.012, 0.016], [0, 0.056, -0.016, 0.016], [0.04, 0.045, -0.012, 0.016]], { lados: 8 })));
  cabeca.add(oculos);
  // Ponto no ouvido, com o fio enroladinho até a gola.
  cabeca.add(miudo(esfera(branco, 0.034, [-0.262, 0.2, 0.03], [0.8, 1, 1], 10)));
  corpo.add(cabeca);
  const fio: Estacao[] = [];
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    fio.push([-0.27 - Math.sin(t * Math.PI) * 0.05 + Math.cos(i * 1.6) * 0.02, 0.19 - t * 0.2, 0.05 + t * 0.03 + Math.sin(i * 1.6) * 0.02, 0.011]);
  }
  cabeca.add(miudo(rolo(branco, fio, { lados: 5, passos: 1 })));

  // Braços: manga curta do paletó, braço, a mão e o dedo que abre e fecha.
  for (const [nome, l, t] of BRACOS) {
    const braco = parte(`braco${nome}`, [l * OMBRO.x, OMBRO.y, OMBRO.z]);
    braco.add(rolo(terno, [[l * -0.06, 0.0, 0.02, 0.12], [l * 0.1, -0.05, -0.02, 0.125], [l * 0.16, -0.12, -0.06, 0.115]], { lados: 14, ponta: 0.3 }));
    braco.add(miudo(rolo(branco, [[l * 0.155, -0.12, -0.06, 0.103], [l * 0.18, -0.16, -0.085, 0.1]], { lados: 14, ponta: 0.2 })));
    braco.add(rolo(escuro, [[l * 0.15, -0.12, -0.05, 0.08], [l * 0.2, -0.2, -0.13, 0.08], [l * 0.18, -0.2, -0.24, 0.09]], { lados: 10, passos: 2 }));
    const mao = [l * 0.17, -0.19, -0.22] as const;
    const em = (x: number, y: number, z: number, rx: number, ry = rx): Estacao => [mao[0] + x * t * -l, mao[1] + y * t, mao[2] + z * t, rx * t, ry * t];
    braco.add(rolo(vermelho, [em(0, 0, 0, 0.1), em(-0.02, 0.01, -0.13, 0.19, 0.165), em(0, 0, -0.27, 0.165, 0.14)], { lados: 15 }));
    braco.add(rolo(vermelho, [em(-0.07, 0, -0.26, 0.1), em(-0.115, 0, -0.42, 0.082), em(-0.085, 0, -0.54, 0.05), em(-0.02, 0, -0.62, 0.02)], { lados: 11, passos: 2 }));
    const dedo = parte(`dedo${nome}`, [mao[0] + 0.1 * t * -l, mao[1], mao[2] - 0.28 * t]);
    const no = (x: number, z: number, r: number): Estacao => [x * t * -l, 0, z * t, r * t];
    dedo.add(rolo(escuro, [no(0, 0.03, 0.085), no(0.045, -0.1, 0.074), no(0.03, -0.23, 0.046), no(-0.03, -0.32, 0.018)], { lados: 11, passos: 2 }));
    for (const [x, z] of [[-0.022, -0.09], [-0.022, -0.17]]) dedo.add(miudo(esfera(branco, 0.026 * t, [x * t * -l, 0, z * t], [1, 1, 1], 8)));
    for (const z of [-0.38, -0.46]) braco.add(miudo(esfera(branco, 0.026 * t, [mao[0] - 0.045 * t * -l, mao[1], mao[2] + z * t], [1, 1, 1], 8)));
    braco.add(dedo);
    corpo.add(braco);
  }

  // Pernas: sobem no joelho e descem afinando até a ponta.
  for (const { nome, sai, pisa } of PERNAS) {
    const [x, y, z] = [pisa.x - sai.x, -QUADRIL - sai.y, pisa.z - sai.z];
    corpo.add(parte(nome, [sai.x, sai.y, sai.z], rolo(escuro, [[0, 0, 0, 0.062], [x * 0.75, 0.05, z * 0.75, 0.062], [x * 1.12, y * 0.42, z * 1.1, 0.05], [x, y + 0.022, z, 0.022]], { lados: 8, apoio: [z, 0, -x] })));
  }
  g.add(corpo);
  return g;
}

export const JEITO_DO_CARANGUARDA: Jeito = { curva: 7, tomba: 0.35, embalo: 0.5, preparo: 0.45, tranco: 0.09, queda: 1.05 };

const PARADO: Corpo = {
  dt: 0, correndo: 0, andado: 0, curva: 0, tombo: 0, embalo: 0, golpe: 0, dor: 0, tranco: { lado: 0, frente: 0 }, amasso: 0,
  caindoDoCeu: 0, pousouHa: 9, queda: 0, tonto: 0, fase: null,
};
const VOLTA = Math.PI * 2;
/** Passada curta e pesada. */
const CICLO = 0.62;
const PISANDO = 0.6;
/** Caranguejo anda de lado: é quanto o corpo vira, enquanto os olhos seguem o caminho. */
const DE_LADO = 1.05;

function criarMover(): Mover {
  let girado = 0;
  /** Passo atrás na briga, para as pinças não entrarem no alvo. */
  let recuo = 0;
  let bateuHa = 9;
  const lado = new Mola(9, 0.75);
  const olhos = new Mola(15, 0.4);
  const peso = new Mola(12, 0.45);
  const ponto = new THREE.Vector3();
  const volta = new THREE.Matrix4();
  const eixo = new THREE.Vector3(0, 1, 0);

  return (p, tempo, andado, { corpo }) => {
    const c = corpo ?? { ...PARADO, andado, correndo: andado ? 1 : 0 };
    const { dt } = c;
    const armando = Math.max(0, -c.golpe);
    const batendo = Math.max(0, c.golpe);
    const deitado = suave(c.queda / 0.34);
    const luta = Math.min(1, Math.abs(c.golpe) * 1.6);
    const anda = c.correndo;
    bateuHa = Math.abs(c.golpe) > 0.2 ? 0 : bateuHa + dt;
    recuo += ((bateuHa < 1.6 && !c.queda ? 0.34 : 0) * (1 - anda) - recuo) * (1 - Math.exp(-dt * 9));
    girado += Math.abs(c.curva) * dt;

    // De lado para andar, de frente para brigar.
    const vira = lado.seguir(DE_LADO * anda * (1 - luta), dt);
    const f = (c.andado / CICLO) * VOLTA;
    // Cada pisada balança o armário inteiro.
    const pisada = Math.abs(Math.sin(f)) * anda;
    const respira = Math.sin(tempo * 1.9) * (1 - anda) * (1 - deitado);
    p.corpo.position.set(
      0,
      QUADRIL + pisada * 0.035 + respira * 0.008 - armando * 0.06 - batendo * 0.05 + deitado * 0.05 + Math.sin(Math.min(1, c.queda / 0.34) * Math.PI) * 0.3,
      recuo + armando * 0.08 - batendo * 0.13,
    );
    p.corpo.rotation.set(
      armando * 0.16 - batendo * 0.26 - c.embalo * 0.7 + c.tranco.frente * -1.2 + deitado * Math.PI * 0.53 + Math.cos(tempo * 6) * c.tonto * 0.08,
      vira - armando * 0.38 + batendo * 0.34,
      Math.sin(f) * 0.07 * anda + c.tombo - c.tranco.lado * 1.4 + Math.sin(tempo * 6) * c.tonto * 0.12,
      'YXZ',
    );
    const alto = Math.max(0.6, 1 - c.amasso * 0.8 + respira * 0.012 - batendo * 0.05 + (c.caindoDoCeu > 0 ? 0.1 : 0));
    p.corpo.scale.set(1 / Math.sqrt(alto), alto, 1 / Math.sqrt(alto));

    // Pernas: a ponta fica onde pisou, e o corpo é que passa por cima.
    p.corpo.updateMatrix();
    volta.copy(p.corpo.matrix).invert();
    for (const { nome, sai, pisa, vez } of PERNAS) {
      const { z, y } = pisar(c.andado, CICLO, PISANDO, vez);
      const noLugar = Math.max(0, Math.sin(girado * 4 + vez * VOLTA)) * Math.min(1, Math.abs(c.curva) / 3) * (1 - anda) * 0.09;
      ponto.copy(pisa).applyAxisAngle(eixo, vira);
      ponto.y = y * 0.13 * anda + noLugar + c.caindoDoCeu * 0.02;
      ponto.z += z * anda + recuo;
      ponto.applyMatrix4(volta);
      if (deitado) {
        // De barriga para cima, as pernas se encolhem e tremem.
        const treme = Math.sin(tempo * 25 + sai.z * 9 + sai.x * 5) * 0.05 * (1 - c.queda);
        ponto.lerp(new THREE.Vector3(sai.x * 1.5 + treme, -0.34, sai.z * 1.3 - treme), deitado);
      }
      alcancar(p[nome], ponto.sub(sai), pisa.x - sai.x, -QUADRIL - sai.y, pisa.z - sai.z);
    }

    // Os olhos chegam antes e continuam no caminho, mesmo com o corpo de lado.
    const calmo = (1 - anda) * (1 - luta) * (1 - deitado);
    const ronda = (suave(Math.sin(tempo * 0.7) * 3 - 1.5) - suave(-Math.sin(tempo * 0.7) * 3 - 1.5)) * 0.5 * calmo;
    const olha = olhos.seguir(-vira * 0.82 + ronda + Math.max(-0.4, Math.min(0.4, c.curva * 0.08)), dt);
    p.cabeca.rotation.set(armando * 0.14 - batendo * 0.12 + c.dor * 0.3 - pisada * 0.05, olha, Math.sin(tempo * 6 + 1) * c.tonto * 0.25);
    p.oculos.position.set(0, 0.18 - (c.dor > 0 ? c.dor * 0.03 : 0) - deitado * 0.03, -0.13);
    p.oculos.rotation.set(0, 0, c.dor * 0.12 + deitado * 0.35);

    // Braços. Parado, as pinças descansam na frente, como todo segurança. Apanhando, ele se fecha.
    const solto = peso.seguir(pisada, dt);
    const fecha = Math.max(calmo * 0.55, c.dor);
    // De tempos em tempos ele chama para a briga.
    const chama = suave((Math.sin(tempo * 1.1 + 2) - 0.72) * 8) * calmo;
    const abre = { E: chama * (0.5 + 0.5 * Math.sin(tempo * 13)), D: armando * 1.1 - batendo * 0.2 };
    p.bracoE.rotation.set(chama * 0.75 + c.dor * 0.5 + armando * 0.3 + solto * 0.1 + deitado * 0.8, fecha * -0.62 + armando * -0.3, Math.sin(f) * 0.12 * anda - deitado * 0.5, 'YXZ');
    p.bracoD.rotation.set(armando * 1.75 - batendo * 0.12 + c.dor * 0.5 + solto * -0.1 + deitado * 0.8, fecha * 0.62 + batendo * 0.5 - armando * 0.1, Math.sin(f) * 0.12 * anda + deitado * 0.5, 'YXZ');
    const susto = deitado * (0.3 + Math.sin(tempo * 21) * 0.2) + anda * 0.12 + 0.1;
    p.dedoE.rotation.y = mistura(susto, 0.6, abre.E);
    p.dedoD.rotation.y = -Math.max(0, susto + abre.D * 0.6);
  };
}

/** Na carta: "pode parar aí". A pinça grande barra a entrada e ele encara por cima dos óculos. */
function posar(p: Partes) {
  p.corpo.rotation.set(0.1, 0.12, 0.05, 'YXZ');
  p.cabeca.rotation.set(-0.06, -0.1, 0.07);
  p.cabeca.scale.setScalar(1.18);
  p.oculos.position.set(0, 0.05, -0.155);
  p.oculos.rotation.set(0.1, 0, 0);
  p.bracoD.rotation.set(-0.12, 0.5, 0, 'YXZ');
  p.dedoD.rotation.y = -0.6;
  p.bracoE.rotation.set(1.95, -0.2, 0.5, 'YXZ');
  // É um retrato do peito para cima.
  for (const { nome } of PERNAS) p[nome].visible = false;
  p.dedoE.rotation.y = 0.55;
}

export const criarCaranguarda = fabricaViva(desenhar, criarMover, 0.02, JEITO_DO_CARANGUARDA, posar);
