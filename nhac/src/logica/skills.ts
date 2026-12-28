import { CONFIG, type CartaId, type CrocId } from '../config';
import { aliadosDe, crocDe, ferir, outroLado, type Lado } from './briga';
import { roubarCrocmas, type Partida } from './partida';

export type EventoDeSkill =
  | { tipo: 'skill'; lado: Lado; croc: CrocId; digerido: CartaId | null }
  | { tipo: 'engoliu'; lado: Lado; quem: number }
  /** Dano de skill. dano 0 é desviado. */
  | { tipo: 'atingiu'; em: number; dano: number }
  | { tipo: 'crocmas'; lado: Lado; quanto: number; motivo: 'queda' | 'roubo' };

const S = CONFIG.skills;

/** Aplica o efeito da skill do Croc deste lado. Quem chama já conferiu as cargas e o alvo. */
export function soltarSkill(p: Partida, lado: Lado, marcado: number | null): EventoDeSkill[] {
  const { briga } = p;
  const j = p.jogadores[lado];
  const outro = outroLado(lado);
  const croc = crocDe(briga, lado);
  const alvo = crocDe(briga, outro);
  if (!croc || !alvo) return [];
  const { forca } = briga;
  const duracao = (segundos: number) =>
    Math.min(CONFIG.furia.duracaoMaxima, segundos * (1 + (forca - 1) * CONFIG.furia.parteNaDuracao));
  const digerido = j.croc === 'croc' ? (j.devorados.at(-1) ?? null) : null;
  const eventos: EventoDeSkill[] = [{ tipo: 'skill', lado, croc: j.croc, digerido }];

  switch (j.croc) {
    case 'tony':
      croc.esquiva = duracao(S.manobra.segundos);
      break;
    case 'nina':
      croc.bote = { fase: 'indo', tempo: 0, mordidas: 0 };
      break;
    case 'mike':
      for (const l of briga.lutadores) {
        if (l.lado === outro && l.esquiva <= 0) l.atordoado = duracao(S.grave.segundos);
      }
      break;
    case 'harry': {
      const porVida = aliadosDe(briga, outro).sort((a, b) => b.vida - a.vida);
      const fila = [...porVida.filter((l) => l.id === marcado), ...porVida.filter((l) => l.id !== marcado)];
      for (const l of fila.slice(0, forca > 1 ? S.bocarra.engoleNaFuria : S.bocarra.engole)) {
        briga.lutadores = briga.lutadores.filter((x) => x !== l);
        eventos.push({ tipo: 'engoliu', lado, quem: l.id });
      }
      break;
    }
    case 'croc':
      if (digerido === 'tatu') {
        eventos.push({ tipo: 'atingiu', em: alvo.id, dano: ferir(alvo, Math.round(S.digestao.tatuDano * forca)) });
      }
      if (digerido === 'caranguarda') croc.escudo += Math.round(S.digestao.caranguardaEscudo * forca);
      if (digerido === 'lontrombadinha') roubarCrocmas(p, lado, Math.round(S.digestao.lontrombadinhaCrocmas * forca));
  }
  return eventos;
}
