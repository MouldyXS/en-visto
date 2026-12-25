import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { syntheticHistory, syntheticRecord, syntheticVideoId, toTakeoutJson } from '../fixtures/synthetic.ts';
import { ImportError, type ImportErrorCode } from '../src/core/model/import.ts';
import { importTakeout, type ImportOptions } from '../src/core/sources/youtube/import-takeout.ts';
import { createRecordReader } from '../src/core/sources/youtube/json-records.ts';
import { parseRecord } from '../src/core/sources/youtube/record.ts';

const json = (records: unknown) => new Blob([toTakeoutJson(records)]);
const expectRejection = (file: Blob, code: ImportErrorCode, options?: ImportOptions) =>
  expect(importTakeout(file, options)).rejects.toMatchObject({ name: 'ImportError', code });
const parse = (overrides: Record<string, unknown>) => parseRecord({ ...syntheticRecord(1), ...overrides }, 1_000);

describe('JSON suelto', () => {
  it('importa y resume', async () => {
    const { records, summary } = await importTakeout(json(syntheticHistory(3)));
    expect(records[0]).toEqual({
      occurredAt: Date.UTC(2024, 0, 1),
      rawTitle: 'Watched Vídeo inventado número 0: 0',
      videoId: syntheticVideoId(0),
      channel: { id: 'UCsynthetic0', name: 'Canal inventado 0' },
      surface: 'youtube',
      header: 'YouTube',
      details: [],
    });
    expect(summary).toMatchObject({
      container: 'file',
      format: 'json',
      accepted: 3,
      period: { from: Date.UTC(2024, 0, 1), to: Date.UTC(2024, 0, 1, 0, 14) },
    });
  });

  it('acepta BOM y espacios alrededor', async () => {
    const file = new Blob(['\uFEFF \n', toTakeoutJson(syntheticHistory(2)), '\n\n']);
    expect((await importTakeout(file)).records).toHaveLength(2);
  });

  it.each<[string, string, ImportErrorCode]>([
    ['cortado entre registros', toTakeoutJson(syntheticHistory(3)).slice(0, -2), 'malformed_json'],
    ['cortado dentro de un registro', toTakeoutJson(syntheticHistory(3)).slice(0, -60), 'malformed_json'],
    ['con coma final', toTakeoutJson(syntheticHistory(3)).slice(0, -1) + ',]', 'malformed_json'],
    ['con una coma de más', '[1,,2]', 'malformed_json'],
    ['sin coma entre registros', '[{} {}]', 'malformed_json'],
    ['con cierres cruzados', '[{"a":[1}]]', 'malformed_json'],
    ['con contenido detrás', `${toTakeoutJson(syntheticHistory(3))} [1]`, 'malformed_json'],
    ['con sintaxis inválida', '[{"time": hola}]', 'malformed_json'],
    ['que es un objeto', '{"a":1}', 'unsupported_file'],
    ['vacío', '', 'unsupported_file'],
    ['con lista vacía', '[]', 'no_watch_records'],
  ])('rechaza un archivo %s', async (_, content, code) => {
    await expectRejection(new Blob([content]), code);
  });

  it('rechaza bytes que no son UTF-8', async () => {
    await expectRejection(new Blob(['[{"title":"', new Uint8Array([0xff, 0xfe]), '"}]']), 'malformed_json');
  });

  it('corta un texto interminable antes de acumularlo', async () => {
    await expectRejection(new Blob([`[{"title":"${'a'.repeat(3_000_000)}"}]`]), 'record_too_large');
  });

  it('corta un anidamiento extremo', async () => {
    await expectRejection(new Blob(['['.repeat(3_000_000)]), 'record_too_large');
  });

  it('rechaza un historial que solo tiene búsquedas', async () => {
    const searches = [syntheticRecord(1, { titleUrl: 'https://www.youtube.com/results?search_query=a' })];
    await expectRejection(json(searches), 'no_watch_records');
  });
});

describe('registros inválidos', () => {
  it('descarta y cuenta los aislados', async () => {
    const records = [...syntheticHistory(97), { title: 'sin hora' }, null, syntheticRecord(99, { time: 'ayer' })];
    const { summary } = await importTakeout(json(records));
    expect(summary.accepted).toBe(97);
    expect(summary.rejected).toEqual({ invalid_shape: 2, invalid_time: 1, field_too_long: 0 });
  });

  it('rechaza el archivo si superan el máximo', async () => {
    await expectRejection(json([...syntheticHistory(9), {}]), 'unrecognized_format');
  });
});

describe('parseRecord', () => {
  it.each([
    ['https://www.youtube.com/watch?v=SYN00000001&t=30s', 'SYN00000001', 'youtube'],
    ['https://youtu.be/SYN00000001', 'SYN00000001', 'youtube'],
    ['https://www.youtube.com/shorts/SYN00000001', 'SYN00000001', 'youtube'],
    ['https://music.youtube.com/watch?v=SYN00000001', 'SYN00000001', 'youtube_music'],
    ['https://www.youtube.com/post/abc', null, 'youtube'],
    ['https://ejemplo.invalid/watch?v=SYN00000001', null, 'other'],
    ['https://youtube.com.ejemplo.invalid/watch?v=SYN00000001', null, 'other'],
    ['no es un enlace', null, null],
  ])('interpreta %s', (titleUrl, videoId, surface) => {
    expect(parse({ titleUrl })).toMatchObject({ ok: true, record: { videoId, surface } });
  });

  it('acepta un vídeo eliminado, sin enlace ni canal', () => {
    expect(parse({ titleUrl: undefined, subtitles: undefined })).toMatchObject({
      ok: true,
      record: { videoId: null, channel: null, surface: null },
    });
  });

  it('conserva la procedencia publicitaria', () => {
    expect(parse({ details: [{ name: 'From Google Ads' }] })).toMatchObject({
      record: { details: ['From Google Ads'] },
    });
  });

  it.each(['2024-01-01T10:00:00', '2024-01-01', '2024-13-01T00:00:00Z', '1704067200000', ''])(
    'rechaza la hora ambigua o imposible %j',
    (time) => {
      expect(parse({ time })).toEqual({ ok: false, reason: 'invalid_time' });
    },
  );

  it('convierte un desfase horario al mismo instante', () => {
    expect(parse({ time: '2024-01-01T02:00:00+02:00' })).toMatchObject({
      record: { occurredAt: Date.UTC(2024, 0, 1) },
    });
  });

  it('rechaza tipos inesperados y textos demasiado largos', () => {
    expect(parse({ title: 5 })).toEqual({ ok: false, reason: 'invalid_shape' });
    expect(parse({ title: 'a'.repeat(1_001) })).toEqual({ ok: false, reason: 'field_too_long' });
  });
});

describe('lectura incremental', () => {
  it('da lo mismo que JSON.parse con cualquier corte de bloques', () => {
    fc.assert(
      fc.property(fc.array(fc.jsonValue(), { maxLength: 8 }), fc.integer({ min: 1, max: 40 }), (value, size) => {
        const text = JSON.stringify(value);
        const bytes = new TextEncoder().encode(text);
        const received: unknown[] = [];
        const reader = createRecordReader((item) => received.push(item), { maxRecordBytes: 1e6, maxRecords: 1e6 });
        for (let offset = 0; offset < bytes.length; offset += size) reader.write(bytes.subarray(offset, offset + size));
        reader.end();
        expect(received).toEqual(JSON.parse(text));
      }),
    );
  });

  it('acepta exactamente lo mismo que JSON.parse al alterar un byte', () => {
    const original = new TextEncoder().encode(JSON.stringify([{ a: [1, "x\\\"]"] }, null, "}", -2.5]));
    fc.assert(
      fc.property(fc.nat(original.length - 1), fc.constantFrom(...'[]{},:"\\ 0ae-'), (position, char) => {
        const bytes = original.slice();
        bytes[position] = char.charCodeAt(0);
        let expected: unknown = null;
        try {
          expected = JSON.parse(new TextDecoder().decode(bytes));
        } catch {
          // Se espera un rechazo.
        }
        const received: unknown[] = [];
        const read = () => {
          const reader = createRecordReader((item) => received.push(item), { maxRecordBytes: 1e6, maxRecords: 1e6 });
          reader.write(bytes);
          reader.end();
        };
        if (Array.isArray(expected)) {
          read();
          expect(received).toEqual(expected);
        } else {
          expect(read).toThrow(ImportError);
        }
      }),
      { numRuns: 2_000 },
    );
  });

  it('nunca acepta un prefijo incompleto', () => {
    const bytes = new TextEncoder().encode(toTakeoutJson(syntheticHistory(2)));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: bytes.length - 1 }), (length) => {
        const reader = createRecordReader(() => undefined, { maxRecordBytes: 1e6, maxRecords: 1e6 });
        expect(() => { reader.write(bytes.subarray(0, length)); reader.end(); }).toThrow(ImportError);
      }),
    );
  });
});
