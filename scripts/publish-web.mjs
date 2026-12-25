// Sube la web compilada a la rama `gh-pages`, que sirve GitHub Pages. Uso: npm run publish:web
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const directory = mkdtempSync(join(tmpdir(), 'en-visto-'));
// Un índice aparte: ni cambia de rama ni toca lo que haya preparado para el próximo commit.
const env = { ...process.env, GIT_INDEX_FILE: join(directory, 'index') };
// En UTC, para no publicar el desfase horario del equipo (ADR 0017).
const date = `${Math.floor(Date.now() / 1000)} +0000`;
/** @param {string[]} args */
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', env: { ...env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date } }).trim();

try {
  const source = git('rev-parse', '--short', 'HEAD');
  git('--work-tree=dist', 'add', '--all', '--force', '.');
  const commit = git('commit-tree', git('write-tree'), '-m', `Web compilada desde ${source}`);
  // Un solo commit cada vez: la rama es un resultado, no un historial.
  git('push', '--force', 'origin', `${commit}:refs/heads/gh-pages`);
  console.log(`Publicada la web de ${source}.`);
} finally {
  rmSync(directory, { recursive: true, force: true });
}
