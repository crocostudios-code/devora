# Pacote do Croc, mascote da Crocô Studios

O design é o aprovado. Não mude forma, cores, proporções nem o fone.

## O que tem aqui

| Arquivo | Para que serve |
|---|---|
| `croc.glb` | O personagem em 3D, com esqueleto e animações |
| `desenho.js` | Acabamento: luz, contorno, sombra pintada e vidro (three.js 0.180.0) |
| `vida.js` | Expressões, movimento e poses |
| `fundo.jpg`, `frente.png` | Cenário pintado: o fundo e a camada que passa na frente do Croc |
| `png/` | Imagens prontas, 3000 px de altura e fundo transparente |

## Imagens

| Arquivo | Imagem |
|---|---|
| `angulo-frente.png` | Frente |
| `angulo-3-4.png` | 3/4 |
| `angulo-lado.png` | Lado |
| `angulo-costas.png` | Costas |
| `pose-curioso-olhando-para-baixo.png` | Olhando curioso para baixo |
| `pose-abracando-algo-grande.png` | Abraçando algo grande |
| `pose-abracando-algo-grande-braco-da-frente.png` | Só o braço da frente, no mesmo enquadramento |
| `pose-sentado-satisfeito.png` | Sentado, satisfeito |
| `pose-costas-olhando-para-cima.png` | De costas, olhando para cima |
| `pose-acenando.png` | Acenando |

A sombra pintada já vem na imagem, com transparência.

Para pôr um objeto no abraço, empilhe nesta ordem, de baixo para cima: o Croc, o objeto e o braço da frente. As duas imagens do Croc têm o mesmo tamanho, então basta alinhar pelos cantos.

## Medidas

| Item | Valor |
|---|---|
| Altura | 2,46 unidades do modelo, ou 2,5 cabeças |
| Cabeça, do queixo ao topo dos olhos | 0,99 |
| Do focinho à ponta mais recuada da cauda | 2,35 |
| Placas nas costas e na cauda | 10, em uma fileira só |
| Esqueleto | 22 ossos no corpo e 15 no arco do fone |
| Malha | cerca de 283 mil triângulos, 11 MB |

No `.glb`, Y aponta para cima, o Croc olha para +Z e os pés ficam no zero. Para outro tamanho, escale o modelo inteiro.

## Cores

| Parte | Cor |
|---|---|
| Corpo | `#65CD92`, o meio exato do degradê do Crocord |
| Barriga e queixo | `#FCE6B0` |
| Bochechas | `#FFA08C` |
| Boca | `#B4465A`, com fundo `#6B2440` |
| Língua | `#F58A8E` |
| Olhos | âmbar `#FFC443`, borda `#C4661F` |
| Branco do olho e dente | `#FFFAEC` |
| Pupila | `#20343C` |
| Almofada do fone | `#FFF3E2` |
| Anel do fone | `#3EC6C6`, o turquesa do Crocord |

A luz clareia e escurece esses valores na imagem final.

## Regras do personagem

1. É um crocodilo jovem e gordinho: cabeça grande, braços e pernas curtos, cauda grossa.
2. O corpo tem uma cor só, sem degradê e sem manchas. A barriga é sempre mais clara e quente.
3. Um único dentinho de baixo aparece com a boca fechada, do lado esquerdo dele.
4. As placas formam uma fileira só. Não acrescente escamas pelo corpo.
5. O fone está sempre com ele, no pescoço ou na cabeça. É de vidro, e só ele brilha: o corpo é fosco.
6. A sombra nunca é preta. Ela puxa para o azul-esverdeado do cenário.
7. O contorno é fino e usa um tom escuro da própria cor.
8. O cenário é pintado à mão e o Croc é 3D liso. A luz vem do mesmo lado do sol da pintura.
9. Ele é curioso, carinhoso e desastrado. Quando cai, levanta e disfarça.
10. O movimento tem peso: a cabeça e a cauda chegam um pouco depois do corpo, com um quique leve.

## Usar os PNGs

- Aumente ou diminua sempre na mesma proporção. Nunca estique.
- Não espelhe: o dentinho fica do lado esquerdo dele.
- Não troque as cores nem ponha outro contorno ou outra sombra por cima.

## Animações do `.glb`

| Clipe | Duração | Repete? |
|---|---|---|
| `respirar_e_piscar` | 4,0 s | sim |
| `acenar` | 3,2 s | não |
| `tropecar` | 6,2 s | não |
| `colocar_fone` | 4,4 s | não |
| `expressao_neutro`, `_feliz`, `_curioso`, `_assustado`, `_orgulhoso`, `_sono` | 4,0 s | sim |

O contorno, a sombra pintada e o brilho do vidro são feitos pela página. Em outro programa, o `.glb` abre com a luz desse programa.
