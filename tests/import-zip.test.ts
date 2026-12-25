import { describe, expect, it } from 'vitest';
import { syntheticHistory, syntheticRecord, toTakeoutJson } from '../fixtures/synthetic.ts';
import { buildZip, CENTRAL_HEADER, findSignatures, HISTORY_PATH, patchZip, renameBytes } from '../fixtures/zip.ts';
import type { ImportErrorCode } from '../src/core/model/import.ts';
import { importTakeout, type ImportOptions } from '../src/core/sources/youtube/import-takeout.ts';

const history = toTakeoutJson(syntheticHistory(50));
const validZip = () => buildZip([{ path: HISTORY_PATH, content: history }]);

const expectRejection = (file: Blob, code: ImportErrorCode, options?: ImportOptions) =>
  expect(importTakeout(file, options)).rejects.toMatchObject({ name: 'ImportError', code });

describe('ZIP válidos', () => {
  it('importa el historial e ignora el resto', async () => {
    const zip = await buildZip([
      { path: 'Takeout/archive_browser.html', content: '<html></html>' },
      { path: HISTORY_PATH, content: history },
      { path: 'Takeout/YouTube/history/search-history.json', content: '[]' },
    ]);
    const { records, summary } = await importTakeout(zip);
    expect(records).toHaveLength(50);
    expect(summary).toMatchObject({ container: 'zip', format: 'json', accepted: 50, withVideo: 50 });
  });

  it('reconoce por su contenido un historial con el nombre traducido', async () => {
    const searches = toTakeoutJson([
      syntheticRecord(1, { titleUrl: 'https://www.youtube.com/results?search_query=algo' }),
    ]);
    const zip = await buildZip([
      { path: 'Takeout/YouTube y YouTube Music/historial/historial de búsqueda.json', content: searches },
      { path: 'Takeout/YouTube y YouTube Music/historial/historial de reproducciones.json', content: history },
      { path: 'Takeout/otro/ajustes.json', content: '{"a":1}' },
    ]);
    expect((await importTakeout(zip)).records).toHaveLength(50);
  });
});

describe('ZIP hostiles o incorrectos', () => {
  it('rechaza un ZIP truncado', async () => {
    const zip = await validZip();
    await expectRejection(zip.slice(0, zip.size - 40), 'corrupt_zip');
  });

  it('rechaza un ZIP con el principio válido y basura detrás', async () => {
    await expectRejection(new Blob([new Uint8Array([0x50, 0x4b, 3, 4]), new Uint8Array(500)]), 'corrupt_zip');
  });

  it('acepta entradas sin comprimir', async () => {
    const zip = await buildZip([{ path: HISTORY_PATH, content: history, options: { level: 0 } }]);
    expect((await importTakeout(zip)).records).toHaveLength(50);
  });

  it('rechaza una cabecera local que no coincide con el índice', async () => {
    const zip = await patchZip(await validZip(), (bytes) => { bytes[30] = 0x58; });
    await expectRejection(zip, 'corrupt_zip');
  });

  it('rechaza un CRC incorrecto', async () => {
    const zip = await patchZip(await validZip(), (_, view) => {
      for (const offset of findSignatures(view, CENTRAL_HEADER)) {
        view.setUint32(offset + 16, view.getUint32(offset + 16, true) ^ 1, true);
      }
    });
    await expectRejection(zip, 'corrupt_zip');
  });

  it.each([
    ['menor', 10],
    ['mayor', 50_000_000],
  ])('rechaza un tamaño declarado %s que el real', async (_, size) => {
    const zip = await patchZip(await validZip(), (__, view) => {
      for (const offset of findSignatures(view, CENTRAL_HEADER)) view.setUint32(offset + 24, size, true);
    });
    await expectRejection(zip, 'corrupt_zip');
  });

  it('rechaza un ZIP cifrado', async () => {
    const zip = await buildZip([{ path: HISTORY_PATH, content: history, options: { password: 'x' } }]);
    await expectRejection(zip, 'encrypted_zip');
  });

  it.each(['../evil.json', 'a/../../b.js', '/etc/passw0', 'C:/evil.json', '..\\evil.json'])(
    'rechaza la ruta %s',
    async (path) => {
      const placeholder = 'x'.repeat(path.length);
      const zip = await patchZip(
        await buildZip([{ path: HISTORY_PATH, content: history }, { path: placeholder, content: '[]' }]),
        (bytes) => { renameBytes(bytes, placeholder, path); },
      );
      await expectRejection(zip, 'unsafe_path');
    },
  );

  it('rechaza dos historiales con la misma ruta', async () => {
    const twin = HISTORY_PATH.replace('watch', 'xatch');
    const zip = await patchZip(
      await buildZip([{ path: HISTORY_PATH, content: history }, { path: twin, content: history }]),
      (bytes) => { renameBytes(bytes, twin, HISTORY_PATH); },
    );
    await expectRejection(zip, 'duplicate_history');
  });

  it('rechaza historiales en rutas distintas en vez de elegir uno', async () => {
    const zip = await buildZip([
      { path: HISTORY_PATH, content: history },
      { path: `otra/${HISTORY_PATH}`, content: history },
    ]);
    await expectRejection(zip, 'multiple_histories');
  });

  it('rechaza entradas que comparten los mismos datos', async () => {
    const zip = await patchZip(
      await buildZip([{ path: HISTORY_PATH, content: history }, { path: 'otro.json', content: history }]),
      (_, view) => {
        const [first, second] = findSignatures(view, CENTRAL_HEADER);
        view.setUint32((second ?? 0) + 42, view.getUint32((first ?? 0) + 42, true), true);
      },
    );
    await expectRejection(zip, 'overlapping_entries');
  });

  it('no abre un ZIP dentro de otro', async () => {
    const inner = await (await validZip()).text();
    await expectRejection(await buildZip([{ path: 'dentro.zip', content: inner }]), 'history_not_found');
  });

  it.each([
    ['por su nombre', 'Takeout/YouTube/history/watch-history.html'],
    ['con el nombre traducido', 'Takeout/YouTube/historial/historial.html'],
  ])('explica un HTML con otra estructura, detectado %s', async (_, path) => {
    const content = `<html><a href="${'https://www.youtube.com/watch?v='}SYN00000001">x</a></html>`;
    await expectRejection(await buildZip([{ path, content }]), 'html_unsupported');
  });

  it('avisa si no hay historial', async () => {
    await expectRejection(await buildZip([{ path: 'a.txt', content: 'hola' }]), 'history_not_found');
  });
});

describe('límites', () => {
  it('no decide con el tamaño declarado', async () => {
    const zip = await patchZip(await validZip(), (_, view) => {
      for (const offset of findSignatures(view, CENTRAL_HEADER)) view.setUint32(offset + 24, 50_000_000, true);
    });
    // Se lee entero porque sus bytes reales caben; falla después, al no coincidir con lo declarado.
    await expectRejection(zip, 'corrupt_zip', { limits: { maxEntryBytes: 1_000_000 } });
  });

  it('detiene una expansión excesiva', async () => {
    const bomb = '[' + (JSON.stringify(syntheticRecord(1)) + ',').repeat(60_000) + '1]';
    const zip = await buildZip([{ path: HISTORY_PATH, content: bomb }]);
    expect(zip.size).toBeLessThan(200_000);
    await expectRejection(zip, 'expansion_too_high');
  });

  it('suma al total lo leído al buscar el historial', async () => {
    const zip = await buildZip(
      Array.from({ length: 5 }, (_, n) => ({ path: `Takeout/${n}.json`, content: `[${'1,'.repeat(5_000)}1]` })),
    );
    await expectRejection(zip, 'total_too_large', { limits: { maxTotalBytes: 30_000 } });
  });

  it.each<[ImportErrorCode, ImportOptions['limits']]>([
    ['file_too_large', { maxFileBytes: 100 }],
    ['too_many_entries', { maxEntries: 0 }],
    ['entry_too_large', { maxEntryBytes: 1_000 }],
    ['too_many_records', { maxRecords: 49 }],
  ])('aplica %s', async (code, limits = {}) => {
    await expectRejection(await validZip(), code, { limits });
  });
});

describe('cancelación', () => {
  it('no empieza si ya estaba cancelada', async () => {
    await expectRejection(await validZip(), 'cancelled', { signal: AbortSignal.abort() });
  });

  it.each(['searching', 'reading'] as const)('se detiene durante %s sin devolver nada', async (phase) => {
    const controller = new AbortController();
    const zip = await buildZip([{ path: HISTORY_PATH, content: toTakeoutJson(syntheticHistory(5_000)) }]);
    await expectRejection(zip, 'cancelled', {
      signal: controller.signal,
      onProgress: (progress) => { if (progress.phase === phase) controller.abort(); },
    });
  });
});
