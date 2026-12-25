import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

/**
 * Qué puede importar cada módulo (plan v3, sección 4).
 * Lo que no aparece en la lista está prohibido.
 * @type {Record<string, string[]>}
 */
const ALLOWED_IMPORTS = {
  model: [],
  sources: ['model'],
  analytics: ['model'],
  topics: ['model', 'analytics'],
  insights: ['model', 'analytics', 'topics'],
  roast: ['model'],
  worker: ['model', 'sources', 'analytics', 'topics', 'insights'],
  ui: ['model', 'roast', 'worker'],
};

const MODULES = Object.keys(ALLOWED_IMPORTS);
const OUTSIDE_CORE = ['worker', 'ui'];
const NETWORK_AND_STORAGE = ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'localStorage', 'sessionStorage', 'indexedDB', 'caches'];

const boundaries = MODULES.map(/** @returns {import('eslint').Linter.Config} */ (name) => {
  const isCore = !OUTSIDE_CORE.includes(name);
  const allowed = ALLOWED_IMPORTS[name] ?? [];
  const forbidden = MODULES.filter((other) => other !== name && !allowed.includes(other));
  const patterns = forbidden.map((other) => ({
    regex: `^\\.{1,2}/(.*/)?${other}(/|$)`,
    message: `"${name}" no puede importar "${other}". Ver plan v3, sección 4.`,
  }));
  if (name !== 'ui') {
    patterns.push({ regex: '^react(-dom)?(/|$)', message: 'React solo se usa en "ui".' });
  }

  return {
    name: `boundaries/${name}`,
    files: [`src/${isCore ? 'core/' : ''}${name}/**/*.{ts,tsx}`],
    rules: {
      'no-restricted-imports': ['error', { patterns }],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'Usa import estático: el dinámico elude los límites.' },
      ],
      'no-restricted-globals': [
        'error',
        ...[...NETWORK_AND_STORAGE, ...(isCore ? ['window', 'document', 'navigator'] : [])].map((global) => ({
          name: global,
          message: 'Los datos no salen de la memoria, y "core" tampoco usa el DOM.',
        })),
      ],
      'no-restricted-properties': ['error', { object: 'navigator', property: 'sendBeacon', message: 'Los datos no salen del navegador.' }],
    },
  };
});

export default defineConfig(
  { ignores: ['dist', 'coverage'] },
  tseslint.configs.strict,
  ...boundaries,
);
