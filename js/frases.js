// O que o Croc fala. Ele não repete uma frase enquanto não tiver usado todas.
const F = ['Suas histórias estão aqui.', 'Pronto para mais uma aventura?', 'Cuidado, eu mordo as páginas.', 'Só mais um capítulo. Aham, sei.', 'Guardei seu lugar. Quase não mastiguei.', 'Hoje eu comi um spoiler. Não conto qual.', 'Onde a gente parou mesmo?', 'Trouxe pipoca? Eu trouxe os dentes.',
  'Deita aí. Essa é boa.', 'Tem vaga do meu lado no brejo.', 'Silêncio no brejo, tem gente lendo.', 'Rápido, antes que eu coma o final.', 'Já escovei os dentes. Todos os 66.', 'Qual vai ser a de hoje?', 'Li essa três vezes. Chorei em duas.', 'Eu leio de boca aberta mesmo.', 'Aquela capa ali tá me olhando.', 'Virou a página, ganhou um nhac.',
  'Não fui eu que rasguei a capa. Dessa vez.', 'Eu só mordo quem conta o final.', 'Passa a página que eu tô sem polegar.', 'Um gibi por dia e o rabo fica em dia.', 'O vilão é o… nhac. Deixa pra lá.', 'Fiz carteirinha na biblioteca. Comi.', 'Meu herói favorito também é verde.', 'Senta que lá vem quadrinho.', 'Água, sombra e gibi. Tô feito.', 'Encosta aí. Eu quase não mordo.'];
const COM_NOME = [n => `E aí, ${n}! Bora ler?`, n => `${n}, guardei essa para você.`, n => `Olha quem voltou! Fala, ${n}.`, n => `${n}, me empresta depois?`], NOITE = ['Isso são horas? Só mais uma, então.', 'De noite o brejo fica melhor pra ler.'], CEDO = ['Bom dia! Já li dois antes do café.', 'Café, pão e um gibi. Nessa ordem.'];
export const primeiroNome = n => (n || '').trim().split(/\s+/)[0] || '';
export function fraseDoCroc(diario, guardar, h = new Date().getHours()) {
  const n = primeiroNome(diario.nome), todas = [...F.map((_, i) => 'f' + i), ...(n ? COM_NOME.map((_, i) => 'n' + i) : []), ...(h >= 22 || h < 5 ? NOITE.map((_, i) => 'o' + i) : h < 11 ? CEDO.map((_, i) => 'c' + i) : [])];
  let ja = diario.croc || [], pode = todas.filter(k => !ja.includes(k)); if (!pode.length) { ja = ja.slice(-1); pode = todas.filter(k => !ja.includes(k)); }
  const k = pode[Math.floor(Math.random() * pode.length)], i = +k.slice(1); diario.croc = [...ja, k]; guardar(); return { f: F, o: NOITE, c: CEDO }[k[0]]?.[i] || COM_NOME[i](n);
}
