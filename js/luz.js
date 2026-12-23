// Filtro de luz azul: aquece a tela aos poucos nas duas horas antes de dormir e solta de manhã.
export function luzAutomatica(agora, dormir = '22:30') {
  const [h, m] = dormir.split(':').map(Number), falta = ((h * 60 + m) - (agora.getHours() * 60 + agora.getMinutes()) + 1440) % 1440;
  if (falta <= 120) return 0.6 * (1 - falta / 120); // chegando a hora
  return falta >= 1440 - 480 ? 0.6 : 0; // as oito horas seguintes
}
