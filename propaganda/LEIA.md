# Propaganda de Natal

Gera o vídeo do Devora a partir das telas reais do app. `T` é uma pasta de trabalho fora do repositório.

1. `cd T && mkdir -p cap && bash capas.sh`: capas de exemplo (uso só em casa, por isso não ficam aqui).
2. `mkdir T/eng && cd T/eng && npm i three@0.188.0`
3. `node gibi.js T/croc`: a HQ original "Croc: Especial de Natal".
4. `python3 arquivos.py T T/arq` e `python3 pdf.py T/arq`: EPUB, CBZ e PDF de exemplo.
5. `node telas.js T/arq T/o`: abre o app e grava as telas. As pessoas da comunidade são inventadas.
6. QR em `T/qr.png`: `segno.make('https://crocostudios-code.github.io/devora/', error='m').save('T/qr.png', scale=20, border=0, dark='#0E1213', light='#F3EBDD')`
7. `node quadros.js T T/q`: os quadros parados.
8. `FAMILIA=T/familia.json node cenas.js T/arq T/v`: as telas em movimento. O JSON (`[{ "nome": "", "foto": "data:image/jpeg;base64,..." }]`) traz nomes e fotos de verdade e nunca entra no repositório; sem ele, as pessoas são inventadas.
9. `node filmar.js T T/i intro` e `node filmar.js T T/f [de] [até]`: a abertura da Crocô Studios e o filme, em quadros. Dá para rodar trechos ao mesmo tempo.
10. `python3 trilha.py T/trilha.wav`: trilha e efeitos originais, casados com os tempos de `FILME` em `filme.js`.
11. Junte `T/i` e depois `T/f` em ordem com ffmpeg: H.264 High 4.2, 1920x1080, 60 quadros por segundo, `yuv420p`, AAC 256k.
