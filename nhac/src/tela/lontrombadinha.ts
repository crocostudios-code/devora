import * as THREE from 'three';
import { alcancar, fabricaViva, parte, type Mover, type Partes } from './boneco';
import { arco, argola, bloco, calota, casca, encaixe, esfera, mancha, miudo, moeda, rolo, tinta } from './formas';
import { mistura, Mola, pisar, suave, type Corpo, type Jeito } from './movimento';

const QUADRIL = 0.28;
const PE = { x: 0.13, z: -0.02 };
const OMBRO = { x: 0.215, y: 0.36, z: 0 };
const CABECA = [0, 0.62, -0.04] as const;
const OLHO = { x: 0.115, y: 0.055, z: -0.2, raio: 0.092 };
/** O saco, contando do ombro: a mão segura a boca dele, e o resto cai nas costas. */
const SACO = { meio: [0.03, -0.17, 0.27] as [number, number, number], medidas: [0.21, 0.225, 0.195] as [number, number, number] };

/** Lontrombadinha: moleque ligeiro de boné virado, com o saco de crocmas nas costas e o dente de ouro no sorriso. */
function desenhar() {
  const pelo = tinta(0xc97f4a);
  const peloEscuro = tinta(0x96552f);
  const creme = tinta(0xffe2b8);
  const bone = tinta(0xffc928);
  const aba = tinta(0xf09a1a);
  const moletom = tinta(0x2f86e0);
  const manga = tinta(0x2167b8);
  const branco = tinta(0xfff8ea);
  const calca = tinta(0x3a3f63);
  const vermelho = tinta(0xf0402f);
  const preto = tinta(0x241d2b);
  const pano = tinta(0xdcc394);
  const corda = tinta(0x9a6a3a);
  const ouro = tinta(0xffd23f, { metalness: 0.35, roughness: 0.4 });
  const brilho = tinta(0xffd23f, { emissive: 0x6b4a00 });
  const g = new THREE.Group();
  const corpo = parte('corpo', [0, QUADRIL, 0]);

  // Moletom folgado, com bolso, capuz caído e cordão.
  corpo.add(
    rolo(moletom, [[0, 0.06, 0, 0.225, 0.2], [0, 0.2, 0, 0.245, 0.215], [0, 0.36, 0, 0.205, 0.18], [0, 0.45, 0, 0.13, 0.13]], { lados: 20, ponta: 0.4 }),
    miudo(argola(manga, 0.215, 0.03, [0, 0.035, 0])),
    rolo(calca, [[0, -0.06, 0, 0.16, 0.14], [0, 0.03, 0, 0.2, 0.175]], { lados: 16, ponta: 0.6 }),
  );
  const barra = corpo.children[1] as THREE.Mesh;
  barra.scale.set(1.03, 0.9, 1);
  corpo.add(rolo(manga, [[-0.105, 0.13, -0.196, 0.045, 0.055], [0, 0.125, -0.218, 0.05, 0.06], [0.105, 0.13, -0.196, 0.045, 0.055]], { lados: 12, ponta: 0.4 }));
  const capuz = arco(manga, 0.165, 0.062, Math.PI * 1.5, 1.1, 20);
  corpo.add(encaixe([capuz], [0, 0.42, 0.02], [0.28, Math.PI, 0])[0]);
  for (const l of [-1, 1]) corpo.add(miudo(rolo(branco, [[l * 0.055, 0.37, -0.178, 0.011], [l * 0.062, 0.3, -0.212, 0.011], [l * 0.06, 0.24, -0.226, 0.014]], { lados: 6 })));
  // Corrente grossa com uma crocma pendurada.
  corpo.add(encaixe([miudo(argola(ouro, 0.235, 0.017, [0, 0, 0]))], [0, 0.36, -0.02], [-0.43, 0, 0])[0]);
  corpo.add(...encaixe([moeda(brilho, 0.058, 0.03, [0, 0, 0], 20)], [0, 0.25, -0.252], [Math.PI / 2 - 0.05, 0, 0]));

  // Cabeça larga e achatada de lontra, com bochecha de bigode.
  const cabeca = parte('cabeca', [...CABECA]);
  cabeca.add(
    esfera(pelo, 0.28, [0, 0, 0], [1.1, 0.9, 1], 24),
    rolo(creme, [[-0.095, -0.095, -0.2, 0.09, 0.085], [0, -0.085, -0.255, 0.085, 0.08], [0.095, -0.095, -0.2, 0.09, 0.085]], { lados: 16, ponta: 0.8 }),
    esfera(creme, 0.1, [0, -0.175, -0.165], [1.25, 0.6, 1], 16),
    esfera(preto, 0.06, [0, -0.02, -0.325], [1.35, 0.85, 0.8], 16),
    // Sorriso de lado, com o dente de ouro.
    miudo(rolo(preto, [[-0.075, -0.122, -0.304, 0.008], [0, -0.136, -0.32, 0.01], [0.075, -0.12, -0.304, 0.011], [0.135, -0.078, -0.262, 0.009]], { lados: 8 })),
    miudo(bloco(ouro, [0.036, 0.036, 0.02], [0.045, -0.149, -0.304], 0.008, [0.35, -0.2, 0.12])),
  );
  for (const l of [-1, 1]) {
    cabeca.add(esfera(pelo, 0.07, [l * 0.285, 0.05, 0.05], [0.7, 1, 1], 14), miudo(esfera(peloEscuro, 0.042, [l * 0.31, 0.05, 0.022], [0.7, 1, 1], 10)));
    for (const [y, sobe] of [[-0.075, 0.03], [-0.11, -0.015]]) cabeca.add(miudo(rolo(preto, [[l * 0.15, y, -0.235, 0.007], [l * 0.24, y + sobe * 0.6, -0.235, 0.006], [l * 0.33, y + sobe * 1.6, -0.2, 0.004]], { lados: 5 })));
    // Olho esperto: meia pálpebra, e um está sempre mais aberto que o outro.
    const onde: [number, number, number] = [l * OLHO.x, OLHO.y, OLHO.z];
    cabeca.add(esfera(branco, OLHO.raio, onde, [1, 1, 1], 18));
    for (const [cor, folga, ang, cima, lado] of [[0x3f7d3a, 1.012, 0.72, 0, 0.06], [0x1a1420, 1.024, 0.46, 0, 0.06], [0xffffff, 1.036, 0.17, 0.26, 0.32], [0xffffff, 1.036, 0.08, -0.22, -0.2]] as const) {
      const c = calota(tinta(cor), OLHO.raio * folga, ang, cima, l * -0.06 + (ang < 0.2 ? lado : 0), 16);
      c.position.set(...onde);
      cabeca.add(miudo(c));
    }
    cabeca.add(casca(pelo, OLHO.raio * 1.1, onde, 0.5, [l > 0 ? 0.42 : 0.24, 0, l * 0.1]));
    const palpebra = parte(l < 0 ? 'palpebraE' : 'palpebraD', onde, miudo(calota(pelo, OLHO.raio * 1.07, 1.45, 0, 0)));
    const cilio = arco(preto, OLHO.raio * 1.08, 0.009, 1.5, 1, 12);
    cilio.rotation.x = -0.25;
    palpebra.add(miudo(cilio));
    palpebra.visible = false;
    cabeca.add(palpebra);
    cabeca.add(miudo(rolo(peloEscuro, [[l * 0.055, 0.13 + (l > 0 ? 0.012 : 0), -0.268, 0.016], [l * 0.12, 0.158 + (l > 0 ? 0.02 : 0), -0.252, 0.021], [l * 0.185, 0.14 + (l > 0 ? 0.018 : 0), -0.208, 0.013]], { lados: 9 })));
  }
  // Boné virado para trás: gomos, botão, faixa e a aba nas costas.
  const BONE = [0, 0.06, 0.02] as [number, number, number];
  cabeca.add(...encaixe([
    casca(bone, 0.312, [0, 0, 0], 0.45),
    miudo(argola(aba, 0.306, 0.02, [0, 0.312 * Math.cos(0.45 * Math.PI), 0])),
    miudo(esfera(aba, 0.036, [0, 0.312, 0], [1, 0.6, 1], 12)),
  ], BONE, [0.34, 0, 0]));
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) cabeca.add(miudo(encaixe([arco(aba, 0.3145, 0.006, 2.5, 1.4, 16)], BONE, [Math.PI / 2 + 0.34, 0, Math.PI / 2 + a])[0]));
  cabeca.add(rolo(aba, [[0, 0.0, 0.24, 0.2, 0.026], [0, -0.055, 0.38, 0.205, 0.024], [0, -0.13, 0.5, 0.15, 0.02]], { lados: 16, ponta: 1.4 }));
  corpo.add(cabeca);

  // Braço esquerdo solto.
  corpo.add(parte('bracoE', [-OMBRO.x, OMBRO.y, OMBRO.z],
    rolo(manga, [[0.03, 0, 0, 0.085], [-0.07, -0.07, -0.01, 0.086], [-0.1, -0.16, -0.05, 0.078]], { lados: 14, ponta: 0.5 }),
    miudo(argolaDePunho(branco, [-0.103, -0.175, -0.06], [0.45, 0, -0.12])),
    rolo(pelo, [[-0.1, -0.17, -0.058, 0.058], [-0.1, -0.235, -0.11, 0.072], [-0.085, -0.26, -0.165, 0.05]], { lados: 12 }),
  ));
  // O direito dobra no ombro e segura a boca do saco.
  const direito = parte('bracoD', [OMBRO.x, OMBRO.y, OMBRO.z],
    rolo(manga, [[-0.03, 0, 0, 0.085], [0.085, -0.06, -0.05, 0.084], [0.085, -0.03, -0.14, 0.074]], { lados: 14, ponta: 0.5 }),
    miudo(argolaDePunho(branco, [0.08, -0.012, -0.15], [-0.65, 0, 0])),
    rolo(pelo, [[0.08, -0.012, -0.145, 0.056], [0.06, 0.05, -0.165, 0.07], [0.045, 0.085, -0.125, 0.05]], { lados: 12 }),
    // Boca do saco: passa por cima do ombro.
    rolo(pano, [[0.045, 0.035, -0.215, 0.055], [0.045, 0.085, -0.13, 0.032], [0.045, 0.1, 0, 0.05], [0.035, 0.02, 0.13, 0.12]], { lados: 14, passos: 4 }),
    miudo(encaixe([argola(corda, 0.036, 0.017, [0, 0, 0])], [0.045, 0.092, -0.1], [Math.PI / 2 + 0.2, 0, 0])[0]),
  );
  const saco = parte('saco', SACO.meio, esfera(pano, 1, [0, 0, 0], SACO.medidas, 22));
  // A crocma pintada fica nas costas, que é o que se vê da arena.
  saco.add(mancha(ouro, [0, 0, 0], SACO.medidas, 0.62, 0.12, Math.PI), mancha(aba, [0, 0, 0], SACO.medidas, 0.47, 0.12, Math.PI, 1.022), mancha(ouro, [0, 0, 0], SACO.medidas, 0.38, 0.12, Math.PI, 1.03));
  for (const l of [-1, 1]) saco.add(mancha(preto, [0, 0, 0], SACO.medidas, 0.075, 0.24, Math.PI + l * 0.16, 1.038));
  direito.add(saco);
  corpo.add(direito);

  // Rabo grosso de lontra em dois pedaços: a ponta chega depois.
  const cauda = parte('cauda', [0, 0.0, 0.13], rolo(peloEscuro, [[0, 0, 0, 0.1, 0.085], [0, -0.06, 0.14, 0.105, 0.075], [0, -0.085, 0.29, 0.088, 0.058]], { lados: 14 }));
  cauda.add(parte('ponta', [0, -0.085, 0.28], rolo(peloEscuro, [[0, 0, 0, 0.087, 0.057], [0, 0.0, 0.14, 0.062, 0.042], [0, 0.03, 0.27, 0.025, 0.02]], { lados: 14 })));
  corpo.add(cauda);
  // A crocma que ela fica jogando para cima.
  corpo.add(parte('troco', [0, 0, 0], miudo(moeda(brilho, 0.062, 0.026, [0, 0, 0], 16)), miudo(moeda(aba, 0.042, 0.032, [0, 0, 0], 14))));
  g.add(corpo);

  for (const [lado, l] of [['E', -1], ['D', 1]] as const) {
    g.add(parte(`perna${lado}`, [l * PE.x, QUADRIL, 0], rolo(calca, [[0, 0.02, 0, 0.085], [0, -0.09, 0, 0.078], [0, -0.17, 0, 0.07]], { lados: 12, ponta: 0.4 })));
    const sola = moeda(vermelho, 0.095, 0.05, [0, 0.025, -0.045], 22);
    sola.scale.z = 1.55;
    g.add(parte(`pe${lado}`, [l * PE.x, 0, PE.z],
      sola,
      esfera(branco, 0.1, [0, 0.082, -0.04], [0.92, 0.75, 1.42], 16),
      miudo(argola(vermelho, 0.066, 0.02, [0, 0.142, 0.02])),
      ...[-0.085, -0.045].map((z) => miudo(rolo(vermelho, [[-0.045, 0.143 + z * 0.12, z, 0.008], [0, 0.156 + z * 0.12, z, 0.008], [0.045, 0.143 + z * 0.12, z, 0.008]], { lados: 6 }))),
    ));
  }
  return g;
}

function argolaDePunho(mat: THREE.Material, pos: [number, number, number], giro: [number, number, number]) {
  return encaixe([argola(mat, 0.064, 0.02, [0, 0, 0])], pos, giro)[0];
}

export const JEITO_DA_LONTROMBADINHA: Jeito = { curva: 13, tomba: 1.1, embalo: 0.8, preparo: 0.3, tranco: 0.24, queda: 0.85 };

const PARADO: Corpo = {
  dt: 0, correndo: 0, andado: 0, curva: 0, tombo: 0, embalo: 0, golpe: 0, dor: 0, tranco: { lado: 0, frente: 0 }, amasso: 0,
  caindoDoCeu: 0, pousouHa: 9, queda: 0, tonto: 0, fase: null,
};
const VOLTA = Math.PI * 2;
const CICLO = 1.15;
const PISANDO = 0.42;
/** Onde a mão solta fica, contando do ombro esquerdo. */
const MAO = new THREE.Vector3(-0.09, -0.25, -0.14);

function criarMover(): Mover {
  let recuo = 0;
  let bateuHa = 9;
  let girado = 0;
  const saco = new Mola(13, 0.25);
  const sacoLado = new Mola(11, 0.25);
  const rabo = new Mola(10, 0.3);
  const ponta = new Mola(8, 0.25);
  const ponto = new THREE.Vector3();
  const aux = new THREE.Vector3();

  return (p, tempo, andado, { corpo }) => {
    const c = corpo ?? { ...PARADO, andado, correndo: andado ? 1 : 0 };
    const { dt } = c;
    const armando = Math.max(0, -c.golpe);
    const batendo = Math.max(0, c.golpe);
    const anda = c.correndo;
    const deitado = suave(c.queda / 0.3);
    const calmo = (1 - anda) * (1 - Math.min(1, Math.abs(c.golpe) * 2)) * (1 - deitado) * (c.dor > 0 ? 0 : 1);
    girado += Math.abs(c.curva) * dt;
    bateuHa = Math.abs(c.golpe) > 0.2 ? 0 : bateuHa + dt;
    recuo += ((bateuHa < 1.1 && !c.queda ? 0.2 : 0) * (1 - anda) - recuo) * (1 - Math.exp(-dt * 12));

    const f = (c.andado / CICLO) * VOLTA;
    const meio = PISANDO * Math.PI;
    const quique = -Math.cos((f - meio) * 2) * 0.05 * anda;
    const respira = Math.sin(tempo * 2.9) * calmo;
    // Gingado de quem está esperando a hora certa.
    const ginga = Math.sin(tempo * 2.2) * calmo;
    p.corpo.position.set(
      ginga * 0.022,
      QUADRIL + quique - armando * 0.05 + batendo * 0.02 + deitado * 0.02 + Math.sin(Math.min(1, c.queda / 0.3) * Math.PI) * 0.12,
      recuo + armando * 0.1 - batendo * 0.12,
    );
    p.corpo.rotation.set(
      armando * 0.3 - batendo * 0.42 - anda * 0.36 - c.embalo + c.tranco.frente * -1.5 + deitado * Math.PI * 0.5 + Math.cos(tempo * 6) * c.tonto * 0.1,
      Math.sin(f - meio) * 0.16 * anda - armando * 0.45 + batendo * 0.4,
      Math.cos(f - meio) * 0.06 * anda + c.tombo - c.tranco.lado * 1.7 + ginga * 0.045 + Math.sin(tempo * 6) * c.tonto * 0.16,
    );
    const alto = Math.max(0.55, 1 - c.amasso + respira * 0.014 - armando * 0.09 + batendo * 0.04 + (c.caindoDoCeu > 0 ? 0.14 : 0));
    p.corpo.scale.set(1 / Math.sqrt(alto), alto, 1 / Math.sqrt(alto));
    p.corpo.updateMatrix();

    // Pés no chão e as pernas ligando os dois.
    for (const [lado, l, vez] of [['E', -1, 0], ['D', 1, 0.5]] as const) {
      const pe = p[`pe${lado}`];
      const { z, y, ponta: bico } = pisar(c.andado, CICLO, PISANDO, vez);
      const noLugar = Math.max(0, Math.sin(girado * 3 + vez * VOLTA)) * Math.min(1, Math.abs(c.curva) / 4) * (1 - anda) * 0.07;
      pe.position.set(l * (PE.x + armando * 0.02), y * 0.17 * anda + noLugar, PE.z + z * anda + recuo - (l < 0 ? batendo * 0.2 : batendo * -0.06));
      pe.rotation.set(-bico * 0.65 * anda, l * -0.16, 0);
      if (deitado) {
        const chute = Math.sin(tempo * 25 + vez * VOLTA) * 0.05 * (1 - c.queda);
        aux.set(l * PE.x * 1.2, -0.2 + chute, -0.1).applyMatrix4(p.corpo.matrix);
        pe.position.lerp(aux, deitado);
        pe.rotation.x = mistura(pe.rotation.x, 1.35 + chute * 4, deitado);
      }
      const perna = p[`perna${lado}`];
      perna.position.set(l * 0.095, 0.02, 0).applyMatrix4(p.corpo.matrix);
      ponto.set(0, 0.125, 0.02).applyEuler(pe.rotation).add(pe.position).sub(perna.position);
      alcancar(perna, ponto, 0, -0.17, 0);
    }

    // Cabeça: no caminho, mas de vez em quando ela confere se tem alguém atrás.
    const espia = Math.max(suave((Math.sin(tempo * 0.95) - 0.55) * 4), 0) - Math.max(suave((-Math.sin(tempo * 0.95) - 0.55) * 4), 0);
    p.cabeca.rotation.set(
      anda * 0.3 - quique * 1.4 + armando * -0.15 + batendo * 0.25 + c.dor * 0.25 + respira * 0.02,
      espia * (0.55 * calmo + 0.3 * anda) + Math.max(-0.45, Math.min(0.45, c.curva * 0.06)) - p.corpo.rotation.y * 0.7,
      -c.tombo * 0.6 - ginga * 0.05 + Math.sin(tempo * 6 + 1) * c.tonto * 0.25,
    );
    p.cabeca.position.y = CABECA[1] + respira * 0.006;

    // O saco é a arma: puxa para trás e desce por cima da cabeça do alvo.
    const pancada = suave((c.golpe + 1) / 2) * (c.golpe > -0.98 || armando ? 1 : 0);
    const gira = c.golpe > 0 ? -3.75 * suave(c.golpe) : armando * 0.45;
    const longe = Math.sin(Math.min(1, batendo) * Math.PI * 0.75);
    p.bracoD.rotation.set(gira + deitado * -1.1 + anda * Math.sin(f) * 0.06, 0, -longe * 0.35 - (c.dor + deitado) * 0.15);
    p.bracoD.scale.setScalar(1 + longe * 0.18 + pancada * 0);
    saco.seguir(-quique * 3.2 - c.embalo * 0.8 + (c.caindoDoCeu > 0 ? 0.5 : 0) - batendo * 0.3, dt);
    sacoLado.seguir(-c.curva * 0.05 + Math.sin(f - meio) * 0.12 * anda + ginga * 0.06, dt);
    p.saco.position.set(SACO.meio[0] + sacoLado.valor * 0.12, SACO.meio[1] + saco.valor * 0.1, SACO.meio[2]);
    p.saco.rotation.set(saco.valor * 0.35, 0, sacoLado.valor * 0.6);
    p.saco.scale.set(1 + saco.valor * 0.08, 1 - saco.valor * 0.1, 1 + saco.valor * 0.05);

    // Mão solta: rema na corrida. Parada, ela brinca com uma crocma, sem tirar o olho de você.
    const tempoDaMoeda = (tempo * 0.95) % 1;
    const joga = suave(calmo * 1.4 - 0.4) * suave((bateuHa - 1.6) / 0.3);
    const noAr = tempoDaMoeda < 0.62 ? Math.sin((tempoDaMoeda / 0.62) * Math.PI) : 0;
    const empurra = tempoDaMoeda > 0.86 ? Math.sin(((tempoDaMoeda - 0.86) / 0.14) * Math.PI) * 0.16 : tempoDaMoeda > 0.62 && tempoDaMoeda < 0.74 ? -Math.sin(((tempoDaMoeda - 0.62) / 0.12) * Math.PI) * 0.08 : 0;
    p.bracoE.rotation.set(
      Math.sin(f - meio) * 1.0 * anda + (0.95 + empurra) * joga + armando * 0.9 - batendo * 0.7 + (c.dor + deitado) * 0.8,
      joga * 0.4,
      -(c.dor + deitado * 1.3 + (c.caindoDoCeu > 0 ? 1 : 0)) * 0.8 - anda * 0.12 - armando * 0.3,
    );
    p.troco.visible = joga > 0.6 && dt > 0;
    if (p.troco.visible) {
      p.bracoE.updateMatrix();
      p.troco.position.copy(MAO).applyMatrix4(p.bracoE.matrix);
      p.troco.position.y += 0.06 + noAr * 0.3;
      p.troco.position.z -= 0.045;
      p.troco.rotation.set(tempoDaMoeda < 0.62 ? tempoDaMoeda * 40 : 0, 0, 0);
    }

    rabo.seguir(-c.curva * 0.1 + Math.sin(f) * 0.28 * anda + Math.sin(tempo * 2.2 + 1) * 0.2 * calmo, dt);
    ponta.seguir(rabo.valor * 1.3, dt);
    p.cauda.rotation.set(anda * 0.42 + quique * 3 - armando * 0.2 + batendo * 0.3 + deitado * 1.25, rabo.valor, 0);
    p.ponta.rotation.set(-anda * 0.15 + quique * 4 - deitado * 0.2, ponta.valor, 0);

    const pisca = tempo % 3.3;
    p.palpebraE.visible = p.palpebraD.visible = c.dor > 0.35 || c.queda > 0 || (dt > 0 && pisca < 0.11);
  };
}

/** Na carta: "psiu, você não viu nada". */
function posar(p: Partes) {
  p.corpo.rotation.set(0.04, 0.22, -0.07);
  p.cabeca.rotation.set(-0.02, -0.3, 0.16);
  p.cabeca.scale.setScalar(1.1);
  p.bracoE.rotation.set(1.45, 0.45, -0.3);
  p.bracoE.updateMatrix();
  p.troco.visible = true;
  p.troco.position.copy(MAO).applyMatrix4(p.bracoE.matrix).add(new THREE.Vector3(0, 0.07, -0.03));
  p.troco.rotation.set(Math.PI / 2 - 0.1, 0, 0.2);
  p.troco.scale.setScalar(1.5);
  p.bracoD.rotation.set(-0.35, 0, -0.12);
}

export const criarLontrombadinha = fabricaViva(desenhar, criarMover, 0.02, JEITO_DA_LONTROMBADINHA, posar);
