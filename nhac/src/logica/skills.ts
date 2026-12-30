import { CONFIG, type CartaId, type CrocId } from '../config';
import { aliadosDe, chamarPatinhos, crocDe, desnortear, ferir, lancarMagia, miraveisDe, outroLado, puxar, type Evento, type Lado } from './briga';
import { melhorPonto } from './magias';
import { roubarCrocmas, type Partida } from './partida';

export type EventoDeSkill =
  | Extract<Evento, { tipo: 'curou' | 'puxou' | 'lancou' | 'ofuscou' }>
  | { tipo: 'entrou'; quem: number }
  | { tipo: 'skill'; lado: Lado; croc: CrocId; repetido: CartaId | null }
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
  const repetido = j.croc === 'croc' ? j.ultima : null;
  const eventos: EventoDeSkill[] = [{ tipo: 'skill', lado, croc: j.croc, repetido }];

  switch (j.croc) {
    case 'tony':
      croc.esquiva = duracao(S.manobra.segundos);
      break;
    case 'nina':
      desnortear(briga, croc, S.bote.desnorteia);
      croc.bote = { fase: 'indo', tempo: 0, mordidas: 0 };
      break;
    case 'mike':
      for (const l of briga.lutadores) {
        if (l.lado === outro && l.esquiva <= 0) l.atordoado = duracao(S.grave.segundos);
      }
      break;
    case 'harry': {
      const porVida = miraveisDe(briga, outro).sort((a, b) => b.vida - a.vida);
      const fila = [...porVida.filter((l) => l.id === marcado), ...porVida.filter((l) => l.id !== marcado)];
      for (const l of fila.slice(0, forca > 1 ? S.bocarra.engoleNaFuria : S.bocarra.engole)) {
        briga.lutadores = briga.lutadores.filter((x) => x !== l);
        j.engolidos++;
        eventos.push({ tipo: 'engoliu', lado, quem: l.id });
      }
      break;
    }
    case 'croc': {
      const D = S.repeteco;
      if (repetido === 'tatu') {
        eventos.push({ tipo: 'atingiu', em: alvo.id, dano: ferir(alvo, Math.round(S.repeteco.tatuDano * forca)) });
      }
      if (repetido === 'caranguarda') croc.escudo += Math.round(S.repeteco.caranguardaEscudo * forca);
      if (repetido === 'lontrombadinha') roubarCrocmas(p, lado, Math.round(S.repeteco.lontrombadinhaCrocmas * forca));
      if (repetido === 'sanguessuga') {
        const dano = ferir(alvo, Math.round(D.sanguessugaVida * forca));
        const quanto = Math.min(dano, croc.vidaMaxima - croc.vida);
        croc.vida += quanto;
        eventos.push({ tipo: 'atingiu', em: alvo.id, dano }, { tipo: 'curou', de: alvo.id, em: croc.id, quanto });
      }
      if (repetido === 'peligancho') {
        const forte = aliadosDe(briga, outro).sort((a, b) => b.dano - a.dano || b.vida - a.vida || a.id - b.id)[0];
        if (forte) {
          puxar(briga, forte, croc, croc.raio + 0.6);
          eventos.push({ tipo: 'puxou', de: croc.id, quem: forte.id });
        }
      }
      if (repetido === 'famiranha') briga.reforco[lado].croc = D.famiranhaSegundos;
      if (repetido === 'patrulha' || repetido === 'patinhos') {
        for (const l of chamarPatinhos(briga, lado, D.patrulhaPatinhos, { x: 0, z: croc.z * 0.72 })) {
          eventos.push({ tipo: 'entrou', quem: l.id });
        }
      }
      if (repetido === 'cigarrock') {
        for (const l of miraveisDe(briga, outro)) eventos.push({ tipo: 'atingiu', em: l.id, dano: ferir(l, D.cigarrockDano) });
      }
      if (repetido === 'vagaflash') {
        for (const l of miraveisDe(briga, outro)) l.atordoado = Math.max(l.atordoado, D.vagaflashSegundos);
      }
      if (repetido === 'morceco') {
        for (const l of miraveisDe(briga, outro)) {
          if (l.z * Math.sign(croc.z) > 0) eventos.push({ tipo: 'atingiu', em: l.id, dano: ferir(l, D.morcecoDano) });
        }
      }
      if (repetido && CONFIG.cartas[repetido].magia) eventos.push(lancarMagia(briga, lado, repetido, melhorPonto(briga, lado, repetido).onde) as Extract<Evento, { tipo: 'lancou' }>);
      if (repetido === 'coachmingo') briga.reforco[lado].aliados = D.coachmingoSegundos;
    }
  }
  return eventos;
}
