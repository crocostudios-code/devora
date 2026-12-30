import { afterEach, describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config';
import { ajustesDaCarta, aplicar, escrito, mexer, mudancas, noLimite, TODOS, valorDe } from '../src/logica/ajustes';
import { colocarAliado } from '../src/logica/briga';
import { criarPartida } from '../src/logica/partida';
import { criarSimulador, taxa } from '../src/logica/simulador';

afterEach(() => aplicar({}));

describe('ajustes', () => {
  it('todos apontam para um número que existe e está dentro dos limites', () => {
    for (const a of TODOS) {
      const v = valorDe(a);
      if (a.opcoes) expect(a.opcoes.map((o) => o.valor)).toContain(v);
      else {
        expect(v, a.id).toBeGreaterThanOrEqual(a.min);
        expect(v, a.id).toBeLessThanOrEqual(a.max);
      }
    }
    expect(new Set(TODOS.map((a) => a.id)).size).toBe(TODOS.length);
  });

  it('o número mudado vale na próxima partida, e voltar ao original desfaz tudo', () => {
    const [dano, vida, custo, , andar] = ajustesDaCarta('tatu');
    for (const a of [dano, vida, custo]) mexer(a, 1);
    mexer(andar, -1);
    expect(mudancas()).toEqual({ 'cartas.tatu.dano': 35, 'cartas.tatu.vida': 425, 'cartas.tatu.custo': 3, 'cartas.tatu.andar': 'medio' });
    const tatu = colocarAliado(criarPartida(1).briga, 'jogador', 'tatu', { x: 0, z: 5 })!;
    expect([tatu.dano, tatu.vida, tatu.velocidade]).toEqual([35, 425, CONFIG.briga.velocidade.medio]);
    aplicar({});
    expect(mudancas()).toEqual({});
    expect(CONFIG.cartas.tatu.andar).toBe('rapido');
  });

  it('subir e descer volta ao mesmo número e para nos limites', () => {
    for (const a of TODOS) {
      const antes = valorDe(a);
      const sentido = noLimite(a, 1) ? -1 : 1;
      mexer(a, sentido);
      expect(valorDe(a), a.id).not.toBe(antes);
      mexer(a, sentido === 1 ? -1 : 1);
      expect(valorDe(a), a.id).toBe(antes);
      for (let i = 0; i < 100; i++) mexer(a, 1);
      expect(noLimite(a, 1), a.id).toBe(true);
    }
  });

  it('ignora números guardados que não servem', () => {
    aplicar({ 'cartas.tatu.dano': 'muito', 'cartas.tatu.vida': -5, 'cartas.tatu.andar': 'voando', 'não.existe': 3, 'cartas.tatu.custo': 4 });
    expect(mudancas()).toEqual({ 'cartas.tatu.custo': 4 });
    expect(escrito(ajustesDaCarta('tatu')[4])).toBe('rápido');
  });
});

describe('simulador', () => {
  const rodar = (quantas: number, semente: number) => {
    const s = criarSimulador(quantas, semente);
    while (!s.avancar());
    return s.resultado;
  };

  it('conta todas as partidas, cada Croc o mesmo tanto, e se repete com a mesma semente', { timeout: 30000 }, () => {
    const r = rodar(40, 5);
    expect([r.feitas, r.duracoes.length]).toEqual([40, 40]);
    const crocs = Object.values(r.crocs);
    expect(crocs.map((c) => c.vezes)).toEqual([16, 16, 16, 16, 16]);
    expect(crocs.reduce((s, c) => s + c.vitorias, 0)).toBe(40);
    for (const c of Object.values(r.cartas)) {
      expect(c.vezes).toBeGreaterThan(0);
      expect(taxa(c)).toBeLessThanOrEqual(1);
    }
    expect(rodar(40, 5)).toEqual(r);
  });

  it('usa os números do painel', { timeout: 30000 }, () => {
    const normal = rodar(10, 1);
    aplicar({ 'croc.vida': 300, 'guarita.vida': 200 });
    const meio = (d: number[]) => [...d].sort((a, b) => a - b)[5];
    expect(meio(rodar(10, 1).duracoes)).toBeLessThan(meio(normal.duracoes) * 0.7);
  });
});
