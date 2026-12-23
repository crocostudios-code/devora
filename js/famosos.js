// Os gêneros da tela "Do que você gosta?" e os títulos mais conhecidos de cada um. Servem só para entender o gosto: a maioria não está no Devora.
// Linha: título|autor|gêneros|temas. "=id" é um título do nosso catálogo. h: é HQ.
const T = {
  'Super-heróis': ['raio', ['Aventura'], ['identidade', 'crime', 'disputa'], `Homem-Aranha||Aventura,Ficção científica|identidade,ciência|h
Batman||Aventura,Mistério|crime,identidade,loucura|h
X-Men||Aventura,Ficção científica|identidade,ciência,política|h
Superman||Aventura,Ficção científica|espaço,identidade|h
Watchmen|Alan Moore e Dave Gibbons|Mistério,Ficção científica|crime,política,identidade|h
Vingadores||Aventura,Ficção científica|guerra,disputa|h
Mulher-Maravilha||Aventura,Fantasia|lenda,guerra|h
Invencível|Robert Kirkman|Aventura,Ficção científica|família,espaço|h
Deadpool||Humor,Aventura|sátira,crime|h
Guerras Secretas||Aventura,Ficção científica|guerra,espaço|h
The Boys|Garth Ennis|Aventura,Humor|sátira,política,crime|h`],
  'Mangá e gibi': ['balao', ['Humor', 'Aventura'], ['amizade', 'disputa'], `Turma da Mônica|Mauricio de Sousa|Humor,Infantil|infância,amizade|h
One Piece|Eiichiro Oda|Aventura,Humor|mar,tesouro,amizade|h
Naruto|Masashi Kishimoto|Aventura|disputa,amizade|h
Dragon Ball|Akira Toriyama|Aventura,Humor|disputa,espaço|h
Death Note|Tsugumi Ohba e Takeshi Obata|Mistério|crime,morte,sobrenatural|h
Demon Slayer|Koyoharu Gotouge|Aventura,Fantasia|sobrenatural,família|h
Mafalda|Quino|Humor|infância,política,sátira|h
Asterix|René Goscinny e Albert Uderzo|Humor,Aventura|guerra,amizade,sátira|h
Attack on Titan|Hajime Isayama|Aventura,Fantasia|guerra,sobrevivência|h
Jujutsu Kaisen|Gege Akutami|Aventura,Fantasia|sobrenatural,disputa|h`],
  'Ficção científica': ['foguete', ['Ficção científica'], ['ciência', 'espaço'], `Duna|Frank Herbert|Ficção científica,Aventura|espaço,política,sobrevivência
Star Wars||Ficção científica,Aventura|espaço,guerra,família
1984|George Orwell|Ficção científica|política,identidade
Admirável Mundo Novo|Aldous Huxley|Ficção científica|ciência,sociedade
O Guia do Mochileiro das Galáxias|Douglas Adams|Ficção científica,Humor|espaço,viagem,sátira
Jogos Vorazes|Suzanne Collins|Ficção científica,Aventura|sobrevivência,política,disputa
Eu, Robô|Isaac Asimov|Ficção científica,Conto|ciência,identidade
=da-terra-a-lua
Fahrenheit 451|Ray Bradbury|Ficção científica|política,sociedade`],
  Fantasia: ['estrela', ['Fantasia'], ['magia', 'lenda'], `Harry Potter|J. K. Rowling|Fantasia,Aventura|magia,amizade,bichos
O Senhor dos Anéis|J. R. R. Tolkien|Fantasia,Aventura|magia,viagem,guerra
O Hobbit|J. R. R. Tolkien|Fantasia,Aventura|tesouro,viagem,magia
As Crônicas de Nárnia|C. S. Lewis|Fantasia,Infantil|magia,infância,guerra
As Crônicas de Gelo e Fogo|George R. R. Martin|Fantasia|guerra,política,família
Percy Jackson|Rick Riordan|Fantasia,Aventura|lenda,mar,amizade
Alice no País das Maravilhas|Lewis Carroll|Fantasia,Infantil|estranho,infância,bichos
Corte de Espinhos e Rosas|Sarah J. Maas|Fantasia,Romance|magia,paixão
The Witcher|Andrzej Sapkowski|Fantasia,Aventura|magia,guerra`],
  Terror: ['lua', ['Mistério'], ['sobrenatural', 'estranho', 'morte', 'loucura'], `Drácula|Bram Stoker|Mistério,Fantasia|sobrenatural,morte,estranho
Frankenstein|Mary Shelley|Ficção científica,Mistério|ciência,morte,estranho
It: A Coisa|Stephen King|Mistério|sobrenatural,infância,crime
O Iluminado|Stephen King|Mistério|sobrenatural,loucura,família
O Exorcista|William Peter Blatty|Mistério|sobrenatural,igreja
O Gato Preto|Edgar Allan Poe|Conto,Mistério|loucura,crime,estranho
O Chamado de Cthulhu|H. P. Lovecraft|Conto,Mistério|estranho,mar,loucura
Coraline|Neil Gaiman|Fantasia,Mistério|estranho,infância,magia
The Walking Dead|Robert Kirkman|Mistério,Aventura|sobrevivência,morte|h
Sandman|Neil Gaiman|Fantasia,Mistério|estranho,lenda,morte|h`],
  Aventura: ['mapa', ['Aventura'], ['viagem', 'sobrevivência', 'mar'], `Vinte Mil Léguas Submarinas|Júlio Verne|Aventura,Ficção científica|mar,ciência,viagem
A Ilha do Tesouro|Robert Louis Stevenson|Aventura|mar,tesouro,viagem
Robinson Crusoé|Daniel Defoe|Aventura|mar,sobrevivência
O Conde de Monte Cristo|Alexandre Dumas|Aventura,Romance|tesouro,crime,segredo
Os Três Mosqueteiros|Alexandre Dumas|Aventura|amizade,guerra,política
=minas-de-salomao
As Aventuras de Tintim|Hergé|Aventura,Humor|viagem,segredo,tesouro|h`],
  Mistério: ['lupa', ['Mistério'], ['crime', 'segredo'], `Sherlock Holmes|Arthur Conan Doyle|Mistério,Conto|crime,segredo
Assassinato no Expresso do Oriente|Agatha Christie|Mistério|crime,viagem,segredo
E Não Sobrou Nenhum|Agatha Christie|Mistério|crime,morte,segredo
O Código Da Vinci|Dan Brown|Mistério,Aventura|igreja,segredo,crime
O Nome da Rosa|Umberto Eco|Mistério|igreja,crime
Garota Exemplar|Gillian Flynn|Mistério|casamento,crime,segredo`],
  Humor: ['sorriso', ['Humor'], ['sátira'], `O Auto da Compadecida|Ariano Suassuna|Humor,Teatro|igreja,sertão,sátira
=bras-cubas
=o-alienista
Comédias para se Ler na Escola|Luis Fernando Verissimo|Humor,Conto|sociedade,sátira
Dom Quixote|Miguel de Cervantes|Humor,Aventura|loucura,viagem,sátira
Diário de um Banana|Jeff Kinney|Humor,Infantil|infância,família
Calvin e Haroldo|Bill Watterson|Humor|infância,bichos,amizade|h`],
  Romance: ['coracao', ['Romance'], ['casamento', 'paixão'], `=dom-casmurro
Orgulho e Preconceito|Jane Austen|Romance,Humor|casamento,sociedade,família
O Morro dos Ventos Uivantes|Emily Brontë|Romance|paixão,ciúme,campo
A Culpa é das Estrelas|John Green|Romance|paixão,morte
É Assim que Acaba|Colleen Hoover|Romance|triângulo,casamento
Como Eu Era Antes de Você|Jojo Moyes|Romance|paixão,destino
Os Sete Maridos de Evelyn Hugo|Taylor Jenkins Reid|Romance|segredo,memórias,casamento
Heartstopper|Alice Oseman|Romance|paixão,amizade|h`],
  'Para crianças': ['infantil', ['Infantil'], ['infância', 'fábula', 'magia'], `O Pequeno Príncipe|Antoine de Saint-Exupéry|Infantil,Fantasia|amizade,espaço,infância
Reinações de Narizinho|Monteiro Lobato|Infantil,Fantasia|magia,infância,bichos
O Menino Maluquinho|Ziraldo|Infantil,Humor|infância
Marcelo, Marmelo, Martelo|Ruth Rocha|Infantil,Conto|infância
A Fantástica Fábrica de Chocolate|Roald Dahl|Infantil,Fantasia|infância,magia
As Aventuras de Pinóquio|Carlo Collodi|Infantil,Fantasia|magia,fábula`],
  'Clássicos do Brasil': ['livro', ['Romance'], ['brasil', 'sociedade'], `Capitães da Areia|Jorge Amado|Romance|brasil,infância,sociedade
Vidas Secas|Graciliano Ramos|Romance|sertão,brasil,sobrevivência
Grande Sertão: Veredas|João Guimarães Rosa|Romance,Aventura|sertão,brasil,guerra
A Hora da Estrela|Clarice Lispector|Romance|brasil,identidade
=o-cortico
Torto Arado|Itamar Vieira Junior|Romance|sertão,brasil,família
Quarto de Despejo|Carolina Maria de Jesus|Romance|brasil,sociedade,memórias`],
};
const plano = t => (t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const FAMOSOS = [], GOSTOS = Object.entries(T).map(([nome, [icone, generos, temas, obras]]) => ({ nome, icone, generos, temas, obras: obras.split('\n').map(l => {
  if (l[0] === '=') return l.slice(1); const [titulo, autor, g, t, h] = l.split('|'), o = { id: 'f:' + plano(titulo).replace(/ /g, '-'), titulo, autor, generos: g.split(','), temas: t.split(','), tipo: h ? 'hq' : 'livro' }; FAMOSOS.push(o); return o.id; }) }));
// Um arquivo da pessoa com nome conhecido ("Star Wars 03.cbz") também conta para o gosto. Nome curto só vale inteiro.
const nomes = FAMOSOS.map(o => [plano(o.titulo.split(':')[0]), o]);
export function reconhecer(...textos) { for (const t of textos.map(plano)) if (t) for (const [n, o] of nomes) if (t === n || n.length > 5 && ` ${t} `.includes(` ${n} `)) return o; return null; }
