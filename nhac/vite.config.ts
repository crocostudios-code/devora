import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Tudo sai em um único index.html: basta um link para jogar.
export default defineConfig({ base: './', plugins: [viteSingleFile()] });
