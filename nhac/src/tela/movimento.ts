/**
 * A base de movimento dos personagens: peso, curva, golpe e pancada.
 * Só conta, sem Three.js: lê onde a lógica pôs o lutador e diz como o corpo dele deve estar.
 * Quem usa é o campo, para todo boneco que tem um Jeito.
 */

/** O temperamento de cada personagem. Distâncias em tamanhos do próprio boneco e tempos em segundos. */
export interface Jeito {
  /** Pressa para virar o corpo. Perto de 6 é pesado; perto de 14, ligeiro. */
  curva: number;
  /** Quanto tomba para dentro da curva. */
  tomba: number;
  /** Quanto o corpo fica para trás na arrancada e vai para a frente na freada. */
  embalo: number;
  /** Quanto tempo antes da batida ele começa a armar o golpe. */
  preparo: number;
  /** Quanto cada pancada o joga para trás. */
  tranco: number;
  /** Tempo da queda inteira, até sumir. */
  queda: number;
}

/** Um valor preso por uma mola: passa um pouco do ponto e volta, como coisa que tem peso. */
export class Mola {
  valor = 0;
  impulso = 0;
  constructor(private forca: number, private freio: number) {}
  seguir(alvo: number, dt: number) {
    // Fatias curtas: com o celular engasgando, a mola não explode.
    for (let falta = Math.min(dt, 0.1); falta > 1e-6; falta -= 1 / 120) {
      const h = Math.min(falta, 1 / 120);
      this.impulso += ((alvo - this.valor) * this.forca ** 2 - this.impulso * 2 * this.freio * this.forca) * h;
      this.valor += this.impulso * h;
    }
    return this.valor;
  }
}

const preso = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const suave = (t: number) => { const x = preso(t, 0, 1); return x * x * (3 - 2 * x); };
export const mistura = (a: number, b: number, t: number) => a + (b - a) * t;
/** O caminho mais curto de um ângulo a outro. */
export const voltaMaisCurta = (de: number, ate: number) => Math.atan2(Math.sin(ate - de), Math.cos(ate - de));

export type Fase = 'andando' | 'girando' | 'embalado' | null;

/** O que o corpo está fazendo neste quadro, já pronto para o boneco se mexer. */
export interface Corpo {
  dt: number;
  /** De 0, parado, a 1, na velocidade comum dele. */
  correndo: number;
  /** Distância andada, em tamanhos do próprio boneco. É ela que gira a roda e troca os pés. */
  andado: number;
  /** Velocidade da curva, em radianos por segundo. Positivo é para a esquerda dele. */
  curva: number;
  /** Quanto tomba para o lado e para a frente, em radianos. */
  tombo: number;
  embalo: number;
  /** De -1, todo encolhido para trás, a 1, na batida. */
  golpe: number;
  /** De 1 a 0 logo depois de apanhar. */
  dor: number;
  /** Para onde o corpo foi jogado, contando de onde ele olha: lado e frente. */
  tranco: { lado: number; frente: number };
  /** Achatado é positivo, esticado é negativo. */
  amasso: number;
  /** Altura da queda na entrada. 0 é com os pés no chão. */
  caindoDoCeu: number;
  /** Segundos desde que pisou na arena. */
  pousouHa: number;
  /** De 0, de pé, a 1, sumindo. */
  queda: number;
  tonto: number;
  /** Embalo de quem rola: girando sem sair do lugar, ou já disparado. */
  fase: Fase;
}

const ENTRADA = { altura: 3.4, tempo: 0.36 };
/** A batida segura um instante antes de voltar: é o que dá peso. */
const SEGURA = 0.07;

export class Movimento {
  x: number;
  z: number;
  /** Para onde o corpo olha, em radianos. 0 olha para o rival. */
  rumo: number;
  readonly corpo: Corpo = {
    dt: 0, correndo: 0, andado: 0, curva: 0, tombo: 0, embalo: 0, golpe: 0, dor: 0, tranco: { lado: 0, frente: 0 }, amasso: 0,
    caindoDoCeu: 0, pousouHa: 9, queda: 0, tonto: 0, fase: null,
  };
  private antes: { x: number; z: number };
  private agora: { x: number; z: number };
  private vx = 0;
  private vz = 0;
  private andando = false;
  private velocidadeDoGiro = 0;
  private correndo = new Mola(14, 1);
  private tombo = new Mola(13, 0.6);
  private embalo = new Mola(12, 0.5);
  private golpe = new Mola(17, 0.55);
  private bateuHa = 9;
  private trancoX = new Mola(15, 0.42);
  private trancoZ = new Mola(15, 0.42);
  private amasso = new Mola(24, 0.33);
  private entrada = 0;

  /** porte é a escala do boneco na arena. */
  constructor(private jeito: Jeito, x: number, z: number, rumo: number, private porte: number) {
    this.x = x;
    this.z = z;
    this.rumo = rumo;
    this.antes = { x, z };
    this.agora = { x, z };
  }

  /** A lógica deu um passo. A tela mostra o caminho entre os dois últimos, sem pular. */
  passo(x: number, z: number) {
    this.antes = this.agora;
    this.agora = { x, z };
  }

  bateu() {
    this.bateuHa = 0;
  }

  /** dx e dz apontam para longe de quem bateu. forca 1 é uma pancada comum. */
  apanhou(dx: number, dz: number, forca = 1) {
    const d = Math.hypot(dx, dz);
    this.corpo.dor = 1;
    this.amasso.impulso += 5.5 * forca;
    if (d < 1e-6) return;
    const quanto = this.jeito.tranco * forca * 15;
    this.trancoX.impulso = preso(this.trancoX.impulso + (dx / d) * quanto, -quanto * 1.4, quanto * 1.4);
    this.trancoZ.impulso = preso(this.trancoZ.impulso + (dz / d) * quanto, -quanto * 1.4, quanto * 1.4);
  }

  entrou() {
    this.entrada = ENTRADA.tempo;
    this.corpo.caindoDoCeu = ENTRADA.altura;
    this.corpo.pousouHa = 0;
  }

  /** Quanto o corpo saiu do lugar por causa das pancadas, em unidades da arena. */
  get empurrao() {
    return { x: this.trancoX.valor * this.porte, z: this.trancoZ.valor * this.porte };
  }

  /**
   * Um quadro da tela. fracao diz quanto do próximo passo da lógica já passou.
   * olhar é o rumo de quem ele encara quando está parado, e batidaEm, os segundos até o próximo golpe.
   * Devolve true no quadro em que pousa.
   */
  quadro(dt: number, fracao: number, { olhar = this.rumo, batidaEm = null, velocidade = 1, tonto = false, fase = null }: {
    olhar?: number; batidaEm?: number | null; velocidade?: number; tonto?: boolean; fase?: Fase;
  }): boolean {
    const c = this.corpo;
    c.dt = dt;
    c.fase = fase;
    if (dt <= 0) return false;

    // Lugar: anda por igual entre os passos da lógica e arredonda as quinas do caminho.
    const alvoX = mistura(this.antes.x, this.agora.x, fracao);
    const alvoZ = mistura(this.antes.z, this.agora.z, fracao);
    const pega = 1 - Math.exp(-dt * 16);
    const [dx, dz] = [(alvoX - this.x) * pega, (alvoZ - this.z) * pega];
    this.x += dx;
    this.z += dz;
    const anda = Math.hypot(dx, dz);
    c.andado += anda / this.porte;
    const filtro = 1 - Math.exp(-dt * 22);
    this.vx += (dx / dt - this.vx) * filtro;
    this.vz += (dz / dt - this.vz) * filtro;
    const rapidez = Math.hypot(this.vx, this.vz);
    // Começa a andar com um limite e para com outro: no meio dos dois ele não fica indeciso.
    this.andando = rapidez > (this.andando ? 0.15 : 0.3);
    c.correndo = preso(this.correndo.seguir(this.andando ? Math.min(1, rapidez / Math.max(0.1, velocidade)) : 0, dt), 0, 1);

    // Curva: ganha e perde velocidade de giro, em vez de apontar de uma vez.
    // Rodando no lugar, ele não perde a mira do caminho.
    const rumo = fase === 'girando' ? this.rumo : this.andando ? Math.atan2(-this.vx, -this.vz) : olhar;
    const forca = this.jeito.curva;
    for (let falta = Math.min(dt, 0.1); falta > 1e-6; falta -= 1 / 120) {
      const h = Math.min(falta, 1 / 120);
      this.velocidadeDoGiro += (voltaMaisCurta(this.rumo, rumo) * forca ** 2 - this.velocidadeDoGiro * 2 * forca) * h;
      this.velocidadeDoGiro = preso(this.velocidadeDoGiro, -11, 11);
      this.rumo += this.velocidadeDoGiro * h;
    }
    c.curva = this.velocidadeDoGiro;
    c.tombo = this.tombo.seguir(preso(c.curva * 0.11, -0.5, 0.5) * this.jeito.tomba * (0.25 + 0.75 * c.correndo), dt);
    // Só o corpo atrasa: na arrancada fica para trás, na freada passa do ponto.
    c.embalo = preso((this.embalo.seguir(c.correndo, dt) - c.correndo) * this.jeito.embalo, -0.5, 0.5);

    // Golpe: arma antes, chega no ponto certo da batida, segura um instante e volta.
    this.bateuHa += dt;
    const { preparo } = this.jeito;
    if (this.bateuHa < SEGURA) {
      this.golpe.valor = mistura(this.golpe.valor, 1, 1 - Math.exp(-dt * 60));
      this.golpe.impulso = 0;
    } else if (batidaEm !== null && batidaEm < preparo && !tonto) {
      const t = 1 - batidaEm / preparo;
      // Três quartos do tempo puxando para trás e o resto disparando.
      const vai = t < 0.72 ? -suave(t / 0.6) : mistura(-1, 1, ((t - 0.72) / 0.28) ** 2);
      this.golpe.valor = mistura(this.golpe.valor, vai, 1 - Math.exp(-dt * (t < 0.72 ? 40 : 110)));
      this.golpe.impulso = 0;
    } else this.golpe.seguir(0, dt);
    c.golpe = preso(this.golpe.valor, -1, 1);

    c.dor = Math.max(0, c.dor - dt * 4.5);
    // Vários batendo juntos não o arremessam para fora do lugar.
    const teto = this.jeito.tranco * 1.6;
    for (const t of [this.trancoX, this.trancoZ]) t.valor = preso(t.seguir(0, dt), -teto, teto);
    const [sen, cos] = [Math.sin(this.rumo), Math.cos(this.rumo)];
    c.tranco.lado = this.trancoX.valor * cos - this.trancoZ.valor * sen;
    c.tranco.frente = -this.trancoX.valor * sen - this.trancoZ.valor * cos;
    c.tonto += ((tonto ? 1 : 0) - c.tonto) * (1 - Math.exp(-dt * 10));

    let pousou = false;
    if (this.entrada > 0) {
      this.entrada = Math.max(0, this.entrada - dt);
      // Cai cada vez mais rápido.
      const t = 1 - this.entrada / ENTRADA.tempo;
      c.caindoDoCeu = ENTRADA.altura * (1 - t * t);
      if (this.entrada === 0) {
        pousou = true;
        this.amasso.impulso += 13;
      }
    } else c.pousouHa += dt;
    c.amasso = preso(this.amasso.seguir(0, dt), -0.45, 0.5);
    return pousou;
  }

  /** Um quadro de quem perdeu toda a vida. Devolve true quando acaba. */
  cair(dt: number): boolean {
    this.corpo.queda = Math.min(1, this.corpo.queda + dt / this.jeito.queda);
    return this.corpo.queda >= 1;
  }
}

/**
 * Onde está um pé, contando do corpo. Enquanto pisa, ele anda para trás na mesma medida em que o
 * corpo anda para a frente: por isso fica parado no chão. passo é a distância de um ciclo, com os dois pés.
 */
export function pisar(andado: number, passo: number, pisando: number, vez: 0 | 0.5) {
  const f = (((andado / passo + vez) % 1) + 1) % 1;
  const meio = (passo * pisando) / 2;
  if (f < pisando) return { z: -meio + f * passo, y: 0, noChao: true, ponta: 0 };
  const t = (f - pisando) / (1 - pisando);
  return { z: mistura(meio, -meio, suave(t)), y: Math.sin(t * Math.PI), noChao: false, ponta: Math.sin(t * Math.PI * 2) };
}
