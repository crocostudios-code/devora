import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// A sala de teste dos personagens. Não faz parte do jogo: sai em dist-sala/sala.html.
export default defineConfig({ base: './', plugins: [viteSingleFile()], build: { outDir: 'dist-sala', rollupOptions: { input: 'sala.html' } } });
