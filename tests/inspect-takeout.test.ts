import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { syntheticHistory, syntheticRecord, toTakeoutHtml, toTakeoutJson } from '../fixtures/synthetic.ts';
import { buildZip, HISTORY_PATH } from '../fixtures/zip.ts';

let directory: string;
beforeAll(() => { directory = mkdtempSync(join(tmpdir(), 'en-visto-')); });
afterAll(() => { rmSync(directory, { recursive: true, force: true }); });

const inspect = (path: string) => spawnSync('node', ['scripts/inspect-takeout.ts', path], { encoding: 'utf8' });

describe('inspector', () => {
  it('describe la estructura sin revelar contenido', async () => {
    const records = [
      ...syntheticHistory(100),
      ...Array.from({ length: 10 }, (_, n) =>
        syntheticRecord(200 + n, { title: 'Watched a video that has been removed', titleUrl: undefined, subtitles: undefined } as never)),
      ...Array.from({ length: 10 }, (_, n) => syntheticRecord(300 + n, { details: [{ name: 'From Google Ads' }] })),
      syntheticRecord(400, { header: 'ETIQUETA-RARA', ['CLAVE-RARA' as 'title']: 'x' }),
    ];
    const path = join(directory, 'export.zip');
    writeFileSync(path, Buffer.from(await (await buildZip([{ path: HISTORY_PATH, content: toTakeoutJson(records) }])).arrayBuffer()));
    const { status, stdout, stderr } = inspect(path);

    expect(status, stderr).toBe(0);
    expect(stdout).toContain('Registros: 121');
    expect(stdout).toContain('fecha 9999-99-99T99:99:99.999Z');
    expect(stdout).toContain('enlace www.youtube.com/watch?v=…');
    expect(stdout).toContain('«Watched»');
    expect(stdout).toContain('«From Google Ads»');
    expect(stdout).toContain('«Watched a video that has been removed»');
    for (const secret of ['inventado', 'SYN0', 'UCsynthetic', '2024', 'ETIQUETA-RARA', 'CLAVE-RARA']) {
      expect(stdout).not.toContain(secret);
    }
  });

  it('tampoco lo revela si el historial está en HTML', () => {
    const path = join(directory, 'historial.html');
    writeFileSync(path, toTakeoutHtml(syntheticHistory(100)));
    const { status, stdout, stderr } = inspect(path);
    expect(status, stderr).toBe(0);
    expect(stdout).toContain('formato: html');
    expect(stdout).toContain('100.0 %  aceptado');
    for (const secret of ['inventado', 'SYN0', 'UCsynthetic', '2024']) expect(stdout).not.toContain(secret);
  });

  it('informa del fallo solo con un código', () => {
    const path = join(directory, 'roto.json');
    writeFileSync(path, '[{"title":"SECRETO"');
    const { status, stdout, stderr } = inspect(path);
    expect(status).toBe(1);
    expect(stderr.trim()).toBe('No se pudo inspeccionar: malformed_json');
    expect(stdout).toBe('');
  });
});
