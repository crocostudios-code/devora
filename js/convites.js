// O convite embaixo do "Bom dia": combina com o título que está passando e não repete o da última visita.
const DE = {
  'dom-casmurro': ['Que tal decidir de uma vez se a Capitu traiu?', 'Que tal ouvir a versão do Bentinho?'], 'bras-cubas': ['Que tal ouvir um defunto fofocar?', 'Que tal uma biografia escrita do além?'], 'quincas-borba': ['Que tal herdar uma fortuna e um cachorro?'],
  'helena': ['Que tal descobrir o segredo da Helena?'], 'esau-e-jaco': ['Que tal uma briga que começou na barriga da mãe?'], 'a-mao-e-a-luva': ['Que tal ajudar a Guiomar a escolher um pretendente?'], 'iaia-garcia': ['Que tal um amor antigo que não foi embora?'],
  'ressurreicao': ['Que tal ver o que o ciúme apronta?'], 'casa-velha': ['Que tal bisbilhotar uma casa cheia de segredos?'], 'o-alienista': ['Que tal descobrir quem é o louco da história?'], 'a-cartomante': ['Que tal ver o que as cartas dizem hoje?'],
  'a-causa-secreta': ['Que tal um conto para desconfiar de gente boazinha?'], 'missa-do-galo': ['Que tal uma conversa estranha na véspera de Natal?'], 'pai-contra-mae': ['Que tal um conto duro, daqueles que ficam?'], 'o-espelho': ['Que tal encarar um espelho esquisito?'],
  'conto-de-escola': ['Que tal lembrar o preço de uma cola na escola?'], 'a-igreja-do-diabo': ['Que tal visitar a igreja que o Diabo abriu?'], 'noite-de-almirante': ['Que tal saber se a Genoveva esperou?'], 'um-apologo': ['Que tal uma história que cabe num café?'],
  'o-cortico': ['Que tal espiar a vida dos vizinhos?', 'Que tal entrar num cortiço que respira?'], 'policarpo-quaresma': ['Que tal conhecer o maior fã do Brasil?'], 'iracema': ['Que tal uma lenda de amor no Ceará?'], 'minas-de-salomao': ['Que tal sair atrás de um tesouro hoje?'],
  'mimi-e-eunice': ['Que tal rir de quem é dono de uma ideia?'], 'mini-fantasy': ['Que tal uma história sem nenhuma palavra?'],
  'pepper-01': ['Que tal voar numa poção que ninguém testou?'], 'pepper-02': ['Que tal uma magia cheia de cor?'], 'pepper-03': ['Que tal voar até um mercado muito longe?'], 'pepper-04': ['Que tal ficar gênio por uns minutos?'], 'pepper-05': ['Que tal um Natal com magia e gato?'],
  'pepper-06': ['Que tal assistir a um torneio de poções?'], 'pepper-07': ['Que tal fazer um pedido, só um?'], 'pepper-08': ['Que tal entrar de penetra num aniversário de bruxa?'], 'pepper-09': ['Que tal ajudar a achar um remédio, e rápido?'], 'pepper-10': ['Que tal um piquenique no sol?'],
  'memorial-de-aires': ['Que tal ler um diário que não é seu?'], 'historias-sem-data': ['Que tal um conto curto e afiado?'], 'papeis-avulsos': ['Que tal o melhor do Machado num livro só?'], 'reliquias-de-casa-velha': ['Que tal um soneto de amor e uns bons contos?'], 'o-guarani': ['Que tal se aventurar na mata com o Peri?'],
  'ubirajara': ['Que tal sair em busca de um rival à altura?'], 'a-pata-da-gazela': ['Que tal uma Cinderela carioca?'], 'cinco-minutos': ['Que tal um amor que começou por atraso?'], 'a-escrava-isaura': ['Que tal torcer pela fuga da Isaura?'], 'inocencia': ['Que tal um amor proibido no sertão?'],
  'a-falencia': ['Que tal ver uma fortuna virar pó?'], 'a-intrusa': ['Que tal descobrir quem é a governanta?'], 'era-uma-vez': ['Que tal um conto de fadas brasileiro?'], 'lendas-do-sul': ['Que tal uma lenda contada na beira do fogo?'], 'os-lusiadas': ['Que tal cruzar o mar com Vasco da Gama?'],
  'os-maias': ['Que tal um amor com um segredo terrível?'], 'o-primo-basilio': ['Que tal descobrir quem guardou as cartas?'], 'o-crime-do-padre-amaro': ['Que tal um escândalo dentro da igreja?'], 'a-cidade-e-as-serras': ['Que tal trocar a cidade pela serra hoje?'], 'a-reliquia': ['Que tal uma viagem com o embrulho errado?'],
  'a-ilustre-casa-de-ramires': ['Que tal uma família mais antiga que Portugal?'], 'o-mandarim': ['Que tal pensar bem antes de apertar a campainha?'], 'contos-de-eca': ['Que tal um palácio cheio de máquinas?'], 'estrada-de-sintra': ['Que tal um sequestro no meio da estrada?'], 'amor-de-perdicao': ['Que tal o Romeu e Julieta português?'],
  'amor-de-salvacao': ['Que tal ouvir um velho amigo numa noite de Natal?'], 'a-queda-dum-anjo': ['Que tal ver a capital estragar um santo?'], 'a-morgadinha-dos-canaviais': ['Que tal curar a cabeça com ar de aldeia?'], 'uma-familia-inglesa': ['Que tal um mistério de Carnaval?'],
  'os-fidalgos-da-casa-mourisca': ['Que tal ver dois irmãos virarem o jogo?'], 'viagens-na-minha-terra': ['Que tal pegar a estrada com o Garrett?'], 'frei-luis-de-sousa': ['Que tal uma peça para arrepiar?'], 'eurico-o-presbitero': ['Que tal descobrir quem é o cavaleiro negro?'], 'humus': ['Que tal um livro estranho e lindo?'],
  'a-confissao-de-lucio': ['Que tal investigar um crime que talvez nem exista?'], 'dispersao': ['Que tal se perder num poema?'], 'livro-de-magoas': ['Que tal um soneto para um dia de saudade?'], 'livro-de-soror-saudade': ['Que tal abrir em qualquer página e se apaixonar?'], 'cesario-verde': ['Que tal passear pela cidade em versos?'],
  'sonetos-de-antero': ['Que tal um soneto para pensar na vida?'], 'contos-para-a-infancia': ['Que tal uma historinha antes de dormir?'], 'contos-fantasticos': ['Que tal um conto de assombro?'], 'os-meus-amores': ['Que tal conhecer um burro que rouba a cena?'], 'o-culto-do-cha': ['Que tal ler com uma xícara de chá do lado?'],
  'da-terra-a-lua': ['Que tal ir de canhão até a Lua?'], 'robur-o-conquistador': ['Que tal uma volta ao mundo sem querer?'], 'vamire': ['Que tal voltar vinte mil anos no tempo?'], 'os-trabalhadores-do-mar': ['Que tal encarar o mar e um polvo?'],
};
const TIPO = { Romance: ['Que tal se apaixonar por este romance?'], Mistério: ['Que tal um mistério para resolver hoje?'], Conto: ['Que tal um conto rapidinho?'], Humor: ['Que tal dar umas risadas com este?'], Aventura: ['Que tal se aventurar neste título?'], Poesia: ['Que tal um pouco de poesia?'], Fantasia: ['Que tal um pouco de magia hoje?'],
  Infantil: ['Que tal ler este com uma criança?'], Viagem: ['Que tal viajar sem sair do lugar?'], 'Ficção científica': ['Que tal ver como imaginavam o futuro?'], Teatro: ['Que tal uma noite de teatro?'] };
let ja = {}; try { ja = JSON.parse(localStorage.getItem('croco-convites')) || {}; } catch {}
const daVez = new Map(); // o mesmo convite fica até a pessoa sair do app
function sorteia(chave, frases) {
  if (daVez.has(chave)) return daVez.get(chave);
  const outras = frases.filter(f => f !== ja[chave]), f = (outras.length ? outras : frases)[Math.floor(Math.random() * (outras.length || frases.length))];
  ja[chave] = f; try { localStorage.setItem('croco-convites', JSON.stringify(ja)); } catch {} daVez.set(chave, f); return f;
}
const FEZ = { amou: 'amou', leu: 'leu', curtiu: 'curtiu', guardou: 'guardou' };
export const convitePara = (c, m) => sorteia(c.id, [...(m ? [`Você ${FEZ[m.porque]} ${m.titulo}. Que tal este?`] : []), ...(DE[c.id] || []), ...(TIPO[c.generos?.[0]] || [c.tipo === 'hq' ? 'Que tal ler este gibi agora?' : 'Que tal ler esta obra?'])]);
export function conviteVolta(l) {
  const f = 100 - Math.floor((l.progresso || 0) * 100), hq = l.tipo === 'hq';
  if (f <= 15) return `${f > 1 ? `Só faltam ${f}%` : 'Está quase no fim'}. Que tal terminar hoje?`;
  return sorteia('v:' + l.id, [...(DE[l.catalogo] || []), 'Que tal continuar de onde parou?', hq ? 'Que tal mais umas páginas deste gibi?' : 'Que tal ler só mais um capítulo?', 'Que tal descobrir o que vem depois?', 'Que tal voltar para esta história?']);
}
