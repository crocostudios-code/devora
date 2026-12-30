# Nhac! Maré de Ferrugem

Protótipo de uma partida em tempo real contra um bot, em 3D com câmera de cima, para o navegador do celular em pé.

```
npm install
npm run dev     # abre na rede local, para testar no celular
npm test        # regras, sem tela
npm run build   # gera dist/index.html, um arquivo só
npm run sala    # sala de teste dos personagens, em dist-sala/sala.html (não entra no jogo)
```

- `src/config.ts`: todos os números do jogo.
- `src/logica/`: regras da partida. Não importa nada de `src/tela/` nem do Three.js.
- `src/tela/`: desenho, câmera e interface. `movimento.ts` é a base de movimento dos personagens; por enquanto, usam o Tatu, o Caranguarda e a Lontrombadinha.
- `src/sala/`: a sala de teste. `antes.ts` guarda o boneco antigo só para comparar.

## Etapas

- [x] 1. Arena e câmera
- [x] 2. Briga
- [x] 3. Partida em tempo real (era por rodadas)
- [x] 4. Skills (devorar saiu)
- [x] 5. As 9 cartas
- [x] 6. Bot e telas
- [x] 7. Painel de ajuste e simulador
- [x] Categorias (Terra, Ar, Mar e Magia), 15 cartas, magias, escolta de patinhos e Nina fantasma
