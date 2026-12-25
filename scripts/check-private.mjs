// Bloquea exportaciones de Takeout y claves antes de que entren en Git.
// Uso: node scripts/check-private.mjs --staged | --all
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** @type {[RegExp, string][]} */
const FORBIDDEN_PATHS = [
  [/(^|\/)(watch|search)-history[^/]*$/i, 'nombre de historial de Takeout'],
  [/(^|\/)historial de [^/]*$/i, 'nombre de historial de Takeout'],
  [/(^|\/)myactivity[^/]*$/i, 'nombre de actividad de Google'],
  [/(^|\/)takeout[ -][^/]*$/i, 'nombre de exportación de Takeout'],
  [/(^|\/)takeout\//i, 'carpeta de Takeout'],
  [/\.(zip|tgz)$/i, 'archivo comprimido; los de prueba se generan en código'],
  [/(^|\/)\.env(\.[^/]*)?$/i, 'archivo de entorno'],
  [/\.(pem|key)$/i, 'archivo de clave'],
];

// docs/takeout-format.md debe poder existir.
const ALLOWED_PATHS = new Set(['docs/takeout-format.md']);

const SECRETS = [
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\bgsk_[A-Za-z0-9]{20,}/,
  /\bAIza[A-Za-z0-9_-]{30,}/,
  /\bAQ\.[A-Za-z0-9_-]{30,}/,
];

const PERSONAL = [
  /\b[A-Z]:[\\/]+Users[\\/]+\w/i,
  /\/(?:home|Users)\/\w+\//,
  // Un correo de verdad; quedan fuera los de máquina y los dominios reservados para ejemplos.
  /\b(?!noreply@)[\w.%+-]+@(?!example\.|users\.noreply\.)[a-z\d-]+(?:\.[a-z\d-]+)*\.(?:com|es|net|org|edu|io|dev|me|co)\b/i,
];

// Google escribe "=" como \u003d en su JSON.
const VIDEO_ID = /(?:watch\?v(?:=|\\u003d)|youtu\.be\/|\/shorts\/)([A-Za-z0-9_-]{11})/gi;
export const SYNTHETIC_ID_PREFIX = 'SYN';

/**
 * Devuelve los motivos por los que un archivo no puede entrar en Git.
 * @param {string} path
 * @param {string} content
 */
export function findProblems(path, content) {
  /** @type {string[]} */
  const problems = [];
  if (!ALLOWED_PATHS.has(path)) {
    for (const [pattern, reason] of FORBIDDEN_PATHS) {
      if (pattern.test(path)) problems.push(reason);
    }
  }
  if (SECRETS.some((pattern) => pattern.test(content))) problems.push('posible clave API');
  if (PERSONAL.some((pattern) => pattern.test(content))) problems.push('ruta de usuario o correo');
  for (const [, id] of content.matchAll(VIDEO_ID)) {
    if (!id?.startsWith(SYNTHETIC_ID_PREFIX)) {
      problems.push(`identificador de vídeo real; los sintéticos empiezan por ${SYNTHETIC_ID_PREFIX}`);
      break;
    }
  }
  return problems;
}

/** @param {string[]} args */
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
/** @param {string} output */
const splitNul = (output) => output.split('\0').filter(Boolean);

/** @param {string | undefined} mode */
function listFiles(mode) {
  if (mode === '--staged') {
    // Se lee el índice, no el disco: es lo que realmente se confirmaría.
    return splitNul(git('diff', '--cached', '--name-only', '--diff-filter=d', '-z')).map((path) => ({
      path,
      read: () => git('show', `:${path}`),
    }));
  }
  if (mode === '--all') {
    return splitNul(git('ls-files', '--cached', '--others', '--exclude-standard', '-z'))
      .filter((path) => existsSync(path))
      .map((path) => ({ path, read: () => readFileSync(path, 'utf8') }));
  }
  throw new Error('Uso: check-private.mjs --staged | --all');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = listFiles(process.argv[2]);
  // Solo se imprimen ruta y motivo: el contenido nunca llega a la terminal.
  const failures = files.flatMap(({ path, read }) =>
    findProblems(path, read()).map((reason) => `  ${path}: ${reason}`),
  );
  if (failures.length > 0) {
    console.error(`Datos privados bloqueados:\n${failures.join('\n')}`);
    process.exit(1);
  }
  console.log(`Sin datos privados en ${files.length} archivos.`);
}
