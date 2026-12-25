import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findProblems } from '../scripts/check-private.mjs';

// Los valores prohibidos se construyen por partes para que este archivo no se bloquee a sí mismo.
const REAL_ID = 'dQw4' + 'w9WgXcQ';
const url = (id: string, equals = '=') => `https://www.youtube.com/watch?v${equals}${id}`;

describe('findProblems', () => {
  it.each([
    'watch-history.json',
    'datos/Watch-History (1).html',
    'search-history.json',
    'historial/historial de reproducciones.json',
    'MyActivity.json',
    'takeout-20261222T000000Z-001.zip',
    'Takeout/YouTube/otro.json',
    'fixtures/caso.zip',
    '.env',
    'server/.env.local',
  ])('bloquea la ruta %s', (path) => {
    expect(findProblems(path, '')).not.toEqual([]);
  });

  it.each(['docs/takeout-format.md', 'docs/plan-v3.md', 'src/ui/App.tsx', 'package.json'])(
    'permite la ruta %s',
    (path) => {
      expect(findProblems(path, 'texto normal')).toEqual([]);
    },
  );

  it('detecta un historial real aunque se haya renombrado', () => {
    expect(findProblems('fixtures/perfil.json', url(REAL_ID))).toHaveLength(1);
  });

  it('detecta el formato escapado que usa Google', () => {
    expect(findProblems('fixtures/perfil.json', url(REAL_ID, '\\u003d'))).toHaveLength(1);
  });

  it('detecta un identificador real mezclado con sintéticos', () => {
    const content = `${url('SYN00000001')} ${url(REAL_ID)}`;
    expect(findProblems('fixtures/perfil.json', content)).toHaveLength(1);
  });

  it('permite identificadores sintéticos', () => {
    expect(findProblems('fixtures/perfil.json', url('SYN00000001'))).toEqual([]);
  });

  it.each(['sk-' + 'a'.repeat(40), 'gsk_' + 'a'.repeat(40), 'AIza' + 'a'.repeat(35), 'AQ.' + 'a'.repeat(40)])(
    'detecta la clave %#',
    (key) => {
      expect(findProblems('src/config.ts', `const k = "${key}"`)).toEqual(['posible clave API']);
    },
  );

  it.each(['C:' + '\\Users\\ana\\Desktop', 'C:' + '/Users/ana', '/home' + '/ana/web', 'ana.perez' + '@correo.com'])('detecta el dato personal %#', (text) => {
    expect(findProblems('docs/nota.md', `Ver ${text}`)).toEqual(['ruta de usuario o correo']);
  });

  it.each(['C:\\ruta\\al\\takeout.zip', 'noreply@' + 'anthropic.com', 'ana@' + 'example.com', '@types/node'])('permite %s', (text) => {
    expect(findProblems('docs/nota.md', `Ver ${text}`)).toEqual([]);
  });
});

describe('--staged en un repositorio real', () => {
  const script = resolve('scripts/check-private.mjs');
  // Al ejecutarse desde un hook, Git exporta GIT_DIR y apuntaría a este repositorio.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  let repo: string;
  const git = (...args: string[]) => execFileSync('git', args, { cwd: repo, env, stdio: 'pipe' });
  const check = () => spawnSync('node', [script, '--staged'], { cwd: repo, env, encoding: 'utf8' });

  beforeEach(() => {
    repo = mkdtempSync(join(tmpdir(), 'en-visto-'));
    git('init');
  });
  afterEach(() => {
    rmSync(repo, { recursive: true, force: true });
  });

  it('bloquea un historial forzado con git add -f sin mostrar su contenido', () => {
    writeFileSync(join(repo, 'watch-history.json'), `[{"title":"TITULO-PRIVADO","titleUrl":"${url(REAL_ID)}"}]`);
    git('add', '-f', 'watch-history.json');
    const result = check();
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('watch-history.json');
    expect(result.stdout + result.stderr).not.toContain('TITULO-PRIVADO');
    expect(result.stdout + result.stderr).not.toContain(REAL_ID);
  });

  it('revisa lo preparado, no lo que hay en disco', () => {
    const file = join(repo, 'datos con espacio.json');
    writeFileSync(file, url(REAL_ID));
    git('add', '.');
    writeFileSync(file, '[]');
    expect(check().status).toBe(1);
  });

  it('deja pasar archivos inofensivos', () => {
    writeFileSync(join(repo, 'nota.md'), 'hola');
    git('add', '.');
    expect(check().status).toBe(0);
  });
});
