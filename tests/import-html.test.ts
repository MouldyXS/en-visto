import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { syntheticHistory, syntheticRecord, toTakeoutHtml, toTakeoutJson } from '../fixtures/synthetic.ts';
import { buildZip } from '../fixtures/zip.ts';
import { ImportError, type ImportErrorCode } from '../src/core/model/import.ts';
import { parseHtmlDate } from '../src/core/sources/youtube/html-date.ts';
import { createHtmlRecordReader, parseCell } from '../src/core/sources/youtube/html-records.ts';
import { importTakeout, type ImportOptions } from '../src/core/sources/youtube/import-takeout.ts';

const FOLDER = 'Takeout/YouTube y YouTube Music/historial de videos';
const html = (records: Parameters<typeof toTakeoutHtml>[0]) => new Blob([toTakeoutHtml(records)]);
const expectRejection = (file: Blob, code: ImportErrorCode, options?: ImportOptions) =>
  expect(importTakeout(file, options)).rejects.toMatchObject({ name: 'ImportError', code });

const varied = [
  ...syntheticHistory(30),
  syntheticRecord(40, { title: 'Watched <script>alert("1")</script> & \'otros\' &amp; ñ 🎬' }),
  syntheticRecord(41, { title: 'Watched https://www.youtube.com/watch?v=SYN00000041', subtitles: undefined } as never),
  syntheticRecord(42, { title: 'Has visto una publicación que ya no está disponible', titleUrl: undefined, subtitles: undefined } as never),
  syntheticRecord(43, { titleUrl: 'https://www.youtube.com/post/inventado' }),
  syntheticRecord(44, { header: 'YouTube Music', titleUrl: 'https://music.youtube.com/watch?v=SYN00000044&t=3' }),
  syntheticRecord(45, { details: [{ name: 'De los anuncios de Google' }] }),
];

describe('historial en HTML', () => {
  it('da los mismos registros que el JSON', async () => {
    const fromHtml = await importTakeout(html(varied));
    const fromJson = await importTakeout(new Blob([toTakeoutJson(varied)]));
    expect(fromHtml.records).toEqual(fromJson.records);
    expect(fromHtml.summary).toEqual({ ...fromJson.summary, format: 'html' });
  });

  it('lo encuentra en el ZIP y descarta el de búsquedas, aunque incluya algún vídeo', async () => {
    const searches = Array.from({ length: 9 }, (_, n) =>
      syntheticRecord(n, { titleUrl: 'https://www.youtube.com/results?search_query=algo' }));
    const zip = await buildZip([
      { path: 'Takeout/archive_browser.html', content: '<html></html>' },
      { path: `${FOLDER}/historial de búsqueda.html`, content: toTakeoutHtml([...searches, syntheticRecord(10)]) },
      { path: `${FOLDER}/historial de reproducciones.html`, content: toTakeoutHtml(varied) },
    ]);
    const { summary } = await importTakeout(zip);
    expect(summary).toMatchObject({ container: 'zip', format: 'html', accepted: varied.length });
  });

  it('no confunde un historial de búsquedas con el de reproducciones', async () => {
    const searches = [1, 2, 3].map((n) => syntheticRecord(n, { titleUrl: 'https://www.youtube.com/results?search_query=a' }));
    const zip = await buildZip([{ path: 'a.html', content: toTakeoutHtml([...searches, syntheticRecord(4)]) }]);
    await expectRejection(zip, 'history_not_found');
  });

  it('prefiere el JSON si están los dos', async () => {
    const zip = await buildZip([
      { path: `${FOLDER}/a.html`, content: toTakeoutHtml(syntheticHistory(3)) },
      { path: `${FOLDER}/b.json`, content: toTakeoutJson(syntheticHistory(4)) },
    ]);
    expect((await importTakeout(zip)).summary).toMatchObject({ format: 'json', accepted: 4 });
  });

  it('da lo mismo con cualquier corte de bloques', () => {
    const bytes = new TextEncoder().encode(toTakeoutHtml(varied.slice(-8)));
    const read = (size: number) => {
      const received: unknown[] = [];
      const reader = createHtmlRecordReader((value) => received.push(value), { maxRecordBytes: 1e6, maxRecords: 1e6 });
      for (let offset = 0; offset < bytes.length; offset += size) reader.write(bytes.subarray(offset, offset + size));
      reader.end();
      return received;
    };
    const whole = read(bytes.length);
    expect(whole).toHaveLength(8);
    fc.assert(fc.property(fc.integer({ min: 1, max: 3_000 }), (size) => { expect(read(size)).toEqual(whole); }));
  });

  it('nunca acepta un prefijo incompleto', () => {
    const bytes = new TextEncoder().encode(toTakeoutHtml(syntheticHistory(2)));
    fc.assert(
      fc.property(fc.integer({ min: 0, max: bytes.length - 1 }), (length) => {
        const reader = createHtmlRecordReader(() => undefined, { maxRecordBytes: 1e6, maxRecords: 1e6 });
        expect(() => { reader.write(bytes.subarray(0, length)); reader.end(); }).toThrow(ImportError);
      }),
    );
  });
});

describe('HTML incorrecto u hostil', () => {
  const document = toTakeoutHtml(syntheticHistory(3));

  it.each<[string, BlobPart[], ImportErrorCode]>([
    ['cortado', [document.slice(0, -300)], 'malformed_html'],
    ['con bytes que no son UTF-8', [document.slice(0, -300), new Uint8Array([0xff]), document.slice(-300)], 'malformed_html'],
    ['de otra página', ['<!doctype html><html><body>Hola</body></html>'], 'html_unsupported'],
    ['con celdas de otra estructura', [document.replaceAll('body-1', 'body-2')], 'html_unsupported'],
    ['con fechas en otro idioma', [toTakeoutHtml(syntheticHistory(3), () => '22 déc. 2026, 17:43:34 CET')], 'html_unsupported'],
    ['con un registro interminable', [document.slice(0, -300), 'a'.repeat(3_000_000)], 'record_too_large'],
  ])('rechaza un archivo %s', async (_, parts, code) => {
    await expectRejection(new Blob(parts), code);
  });

  it('respeta el máximo de registros y de tamaño', async () => {
    await expectRejection(new Blob([document]), 'too_many_records', { limits: { maxRecords: 2 } });
    await expectRejection(new Blob([document]), 'entry_too_large', { limits: { maxEntryBytes: 100 } });
  });

  it('descifra las entidades conocidas y deja intactas las que no lo son', () => {
    const cell = (title: string) => parseCell(`<div class="mdl-typography--body-1">${title}<br>1 ene 2024, 10:00:00 UTC<br></div>`);
    expect(cell('&#241; &#xF1; &quot;a&quot;')).toMatchObject({ title: 'ñ ñ "a"' });
    expect(cell('&#0; &#x110000; &raro;')).toMatchObject({ title: '&#0; &#x110000; &raro;' });
  });

  it('descarta y cuenta una fecha aislada que no entiende', async () => {
    const records = syntheticHistory(100);
    let index = 0;
    const file = new Blob([toTakeoutHtml(records, () => (index++ === 5 ? 'ayer' : '1 ene 2024, 10:00:00 UTC'))]);
    expect((await importTakeout(file)).summary).toMatchObject({ accepted: 99, rejected: { invalid_time: 1 } });
  });

  it.each(['<a href="', '<', '<b>', '&', '<br>', ' '])('no se atasca con %j repetido', async (piece) => {
    const cell = `<div class="outer-cell"><div class="mdl-typography--body-1">${piece.repeat(900_000 / piece.length)}</div></div>`;
    const start = performance.now();
    await expectRejection(new Blob([`<html><body>${cell}</body></html>`]), 'html_unsupported');
    expect(performance.now() - start).toBeLessThan(2_000);
  }, 5_000);
});

describe('fechas del HTML', () => {
  it.each([
    ['22 dic 2026, 5:43:34\u202fp.m. GMT-03:00', '2026-12-22T20:43:34.000Z'],
    ['1 ene 2024, 12:00:00\u202fa.m. GMT-03:00', '2024-01-01T03:00:00.000Z'],
    ['1 ene 2024, 12:00:00\u202fp.m. GMT+05:30', '2024-01-01T06:30:00.000Z'],
    ['3 sept 2023, 17:05:09 CEST', '2023-09-03T15:05:09.000Z'],
    ['29 de febrero de 2024, 0:00:00 UTC', '2024-02-29T00:00:00.000Z'],
    ['Dec 22, 2026, 5:43:34\u202fPM EST', '2026-12-22T22:43:34.000Z'],
    ['22 Dec 2026, 17:43:34 GMT', '2026-12-22T17:43:34.000Z'],
  ])('interpreta %j', (text, expected) => {
    expect(parseHtmlDate(text)).toBe(expected);
  });

  it.each([
    ['sin zona', '22 dic 2026, 5:43:34 p.m.'],
    ['con zona ambigua', 'Dec 22, 2026, 5:43:34 PM CST'],
    ['con desfase imposible', '22 dic 2026, 5:43:34 p.m. GMT-25:00'],
    ['con día imposible', '31 feb 2024, 10:00:00 UTC'],
    ['con hora imposible', '1 ene 2024, 13:00:00 p.m. UTC'],
    ['con el mes en otro idioma', '22 déc. 2026, 17:43:34 CET'],
    ['numérica', '12/11/2026, 17:43:34 UTC'],
    ['vacía', ''],
  ])('rechaza una fecha %s', (_, text) => {
    expect(parseHtmlDate(text)).toBeNull();
  });
});
