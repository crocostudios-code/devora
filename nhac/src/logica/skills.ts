import { CONFIG, type CartaId, type CrocId } from '../config';
import { aliadosDe, crocDe, ferir, outroLado, type Lado, type Lutador } from './briga';
import type { Jogador, Partida } from './partida';

export type EventoDeSkill =
  | { tipo: 'skill'; lado: Lado; croc: CrocId; digerido: CartaId | null }
  | { tipo: 'engoliu'; lado: Lado; quem: number }
  /** Dano de skill fora da briga. dano 0 é desviado. */
  | { tipo: 'atingiu'; em: number; dano: number }
  | { tipo: 'crocmas'; lado: Lado; quanto: number; motivo: 'queda' | 'roubo' };

const S = CONFIG.skills;
const LADOS: readonly Lado[] = ['jogador', 'rival'];

/** Os dois lados roubam ao mesmo tempo, e ninguém leva mais do que o outro tem. */
export function roubarCrocmas(jogadores: Record<Lado, Jogador>, pedido: Record<Lado, number>, eventos: { push(e: EventoDeSkill): unknown }) {
  const levado = {
    jogador: Math.min(pedido.jogador, jogadores.rival.crocmas),
    rival: Math.min(pedido.rival, jogadores.jogador.crocmas),
  };
  for (const lado of LADOS) {
    const j = jogadores[lado];
    j.crocmas = Math.min(CONFIG.crocmas.maximo, j.crocmas - levado[outroLado(lado)] + levado[lado]);
    if (levado[lado]) eventos.push({ tipo: 'crocmas', lado, quanto: levado[lado], motivo: 'roubo' });
  }
}

const maisVida = (lista: Lutador[]) =>
  lista.reduce<Lutador | undefined>((m, l) => (!m || l.vida > m.vida ? l : m), undefined);

/**
 * Solta as skills armadas dos dois lados como se fossem ao mesmo tempo:
 * primeiro o que protege, depois o que ataca.
 */
export function usarSkills(p: Partida): EventoDeSkill[] {
  const { briga, jogadores } = p;
  const eventos: EventoDeSkill[] = [];
  const forca = briga.forca;
  // Nada dura mais do que uma briga.
  const duracao = (segundos: number) =>
    Math.min(CONFIG.partida.segundosDeBriga, segundos * (1 + (forca - 1) * CONFIG.furia.parteNaDuracao));
  const roubo = { jogador: 0, rival: 0 };

  const usos = LADOS.flatMap((lado) => {
    const j = jogadores[lado];
    const croc = crocDe(briga, lado);
    const alvo = crocDe(briga, outroLado(lado));
    if (!j.jogada.skill || !croc || !alvo) return [];
    const digerido = j.croc === 'croc' ? (j.devorados.at(-1) ?? null) : null;
    eventos.push({ tipo: 'skill', lado, croc: j.croc, digerido });
    return [{ lado, croc, alvo, quem: j.croc, digerido, marcado: j.jogada.skill.alvo }];
  });

  for (const u of usos) {
    if (u.quem === 'tony') u.croc.esquiva = duracao(S.manobra.segundos);
    if (u.quem === 'nina') u.croc.bote = { fase: 'indo', tempo: 0, mordidas: 0 };
    if (u.digerido === 'caranguarda') u.croc.escudo += Math.round(S.digestao.caranguardaEscudo * forca);
  }

  // As bocas escolhem antes de alguém sair, para um lado não atrapalhar o outro.
  const engolidos = usos.flatMap((u) => {
    if (u.quem !== 'harry') return [];
    let restantes = aliadosDe(briga, outroLado(u.lado));
    const quantos = forca > 1 ? S.bocarra.engoleNaFuria : S.bocarra.engole;
    return Array.from({ length: quantos }, () => {
      const vez = restantes.find((l) => l.id === u.marcado) ?? maisVida(restantes);
      restantes = restantes.filter((l) => l !== vez);
      return vez ? [{ lado: u.lado, quem: vez.id }] : [];
    }).flat();
  });
  for (const e of engolidos) eventos.push({ tipo: 'engoliu', ...e });
  briga.lutadores = briga.lutadores.filter((l) => !engolidos.some((e) => e.quem === l.id));

  for (const u of usos) {
    if (u.quem === 'mike') {
      for (const l of briga.lutadores) {
        if (l.lado !== u.lado && l.esquiva <= 0) l.atordoado = duracao(S.grave.segundos);
      }
    }
    if (u.digerido === 'tatu') {
      eventos.push({ tipo: 'atingiu', em: u.alvo.id, dano: ferir(u.alvo, Math.round(S.digestao.tatuDano * forca)) });
    }
    if (u.digerido === 'lontrombadinha') roubo[u.lado] = Math.round(S.digestao.lontrombadinhaCrocmas * forca);
  }
  roubarCrocmas(jogadores, roubo, eventos);
  return eventos;
}
