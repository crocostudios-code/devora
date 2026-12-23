# Propaganda de Natal

Gera o vídeo do Devora a partir das telas reais do app. `T` é uma pasta de trabalho fora do repositório.

1. `cd T && mkdir -p cap && bash capas.sh`: capas de exemplo (uso só em casa, por isso não ficam aqui).
2. `mkdir T/eng && cd T/eng && npm i three@0.188.0`
3. `node gibi.js T/croc`: a HQ original "Croc: Especial de Natal".
4. `python3 arquivos.py T T/arq` e `python3 pdf.py T/arq`: EPUB, CBZ e PDF de exemplo.
5. `node telas.js T/arq T/o`: abre o app e grava as telas. As pessoas da comunidade são inventadas.
6. QR em `T/qr.png`: `segno.make('https://crocostudios-code.github.io/devora/', error='m').save('T/qr.png', scale=20, border=0, dark='#0E1213', light='#F3EBDD')`
7. `node quadros.js T T/q`: os quadros parados.
