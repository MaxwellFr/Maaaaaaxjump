import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Tout le jeu tient dans dist/index.html, facile à partager.
export default defineConfig({ assetsInclude: ['**/*.glb'], plugins: [viteSingleFile()] });
