import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** La página publicada no puede conectarse a ningún sitio: lo impide el navegador, no la buena fe. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'", "script-src 'self'", "style-src 'self'", "worker-src 'self'", "base-uri 'none'", "form-action 'none'",
].join('; ');

// En desarrollo, Vite necesita conexiones y código en línea.
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' },
  ],
};

/** Las licencias de las librerías acompañan a la web, como piden. `build.license` olvida las del Worker. */
const licenses: Plugin = {
  name: 'licenses',
  apply: 'build',
  generateBundle() {
    const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, { dev?: boolean; version: string }> };
    const shipped = Object.entries(packages).filter(([path, { dev }]) => path !== '' && !dev);
    const source = shipped.map(([path, { version }]) =>
      `${path.replace('node_modules/', '')} ${version}\n\n${readFileSync(`${path}/LICENSE`, 'utf8').trim()}`).join('\n\n---\n\n');
    this.emitFile({ type: 'asset', fileName: 'licencias.txt', source });
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), contentSecurityPolicy, licenses],
  // Su sustituto para navegadores antiguos usa `fetch`, que la política prohíbe.
  build: { modulePreload: { polyfill: false } },
  // Rutas relativas: sirve en cualquier carpeta de cualquier alojamiento.
  base: './',
  test: {
    include: ['tests/**/*.test.ts'],
    // Node lanza a veces este error suyo al cancelar un flujo ya cerrado. `src` no maneja controladores,
    // así que solo se ignora si su traza no pasa por ahí. Se vio una vez y no se pudo reproducir.
    onUnhandledError: ({ message, stack }) =>
      !(message === 'Invalid state: Controller is already closed' && !stack?.includes('/src/')),
    coverage: {
      // Solo la lógica determinista: la interfaz se prueba con recorridos (plan, sección 16).
      include: ['src/core/**'],
      reporter: ['text'],
      reportsDirectory: 'node_modules/.cache/coverage',
      thresholds: { branches: 90 },
    },
  },
});
