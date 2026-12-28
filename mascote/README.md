# Croc, mascote da Crocô Studios

- `forma.mjs`: a escultura e as medidas de cada versão.
- `assar.mjs`: gera os modelos `.glb` (`npm install && npm run etapa-1`). Eles não ficam no git.
- `etapa-1/index.html`: compara as três formas. Abra por um servidor local, por exemplo `npx serve etapa-1`.
- `pintar.mjs`: cor lisa da versão escolhida, a Canoa (`npm run etapa-2`).
- `etapa-2/desenho.js`: luz, contorno e vidro do fone.
- `fundo.html`: gera o cenário pintado (`fundo.jpg` e `frente.png`).
- `montar.mjs`: esqueleto, cor final e animações (`npm run etapa-3`). Gera `entrega/croc.glb`.
- `etapa-3/vida.js`: expressões, movimentos e molas. `etapa-3/index.html` é a página animada.
- `fotografar.cjs`: gera os PNGs transparentes em `entrega/png` (`npm run fotos`, precisa do Playwright).
- `entrega/FICHA.md`: medidas, cores e regras do personagem.
