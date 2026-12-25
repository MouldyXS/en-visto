import { ImportError } from '../../model/import.ts';
import { parseHtmlDate } from './html-date.ts';
import type { RecordReader } from './json-records.ts';
import type { ImportLimits } from './limits.ts';

/** Empieza cada registro. No puede salir de un título: Google escapa «<» como «&lt;». */
const CELL_START = '<div class="outer-cell';
const DOCUMENT_END = /<\/body>\s*<\/html>\s*$/;
const DETAILS_LABEL = /^(detalles|details):?$/i;

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', emsp: '\u2003',
};

function decodeEntities(text: string): string {
  return text.replace(/&(?:#(\d{1,7})|#x([\da-f]{1,6})|([a-z]{2,6}));/gi, (entity, decimal, hex, name) => {
    if (typeof name === 'string') return ENTITIES[name] ?? entity;
    const code = typeof decimal === 'string' ? Number(decimal) : Number.parseInt(String(hex), 16);
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  });
}

// Excluir «<» dentro de una etiqueta evita un coste cuadrático si llegan muchas sin cerrar.
const textOf = (html: string) => decodeEntities(html.replace(/<[^<>]*>/g, ''));

function hrefOf(html: string): string | undefined {
  const href = /<a href="([^"<]*)"/.exec(html)?.[1];
  return href === undefined ? undefined : decodeEntities(href);
}

function between(text: string, start: string, end: string): string | null {
  const from = text.indexOf(start);
  if (from < 0) return null;
  const to = text.indexOf(end, from + start.length);
  return to < 0 ? null : text.slice(from + start.length, to);
}

/** Traduce una celda al mismo objeto que daría el JSON. Lo que falte lo rechaza `parseRecord`. */
export function parseCell(cell: string): unknown {
  // Título, canal si lo hay y fecha, cada uno en una línea.
  const lines = (between(cell, 'mdl-typography--body-1">', '</div>') ?? '').split('<br>');
  while (lines.length > 0 && lines.at(-1)?.trim() === '') lines.pop();
  const [title, ...others] = lines;
  const time = others.pop();
  if (title === undefined || time === undefined) return {};

  const header = between(cell, 'mdl-typography--title">', '</p>');
  const sections = (between(cell, 'mdl-typography--caption">', '</div>') ?? '').split('<b>').slice(1);
  const details = sections.flatMap((section) => {
    const [label = '', ...values] = section.split('<br>').map((line) => textOf(line).trim());
    return DETAILS_LABEL.test(label) ? values.filter(Boolean).map((name) => ({ name })) : [];
  });

  const record = {
    header: header === null ? undefined : textOf(header).trim(),
    title: textOf(title),
    titleUrl: hrefOf(title),
    subtitles: others.length > 0 ? others.map((line) => ({ name: textOf(line), url: hrefOf(line) })) : undefined,
    time: parseHtmlDate(textOf(time)) ?? textOf(time),
    details: details.length > 0 ? details : undefined,
  };
  // Un trozo de texto mantiene vivo en memoria el bloque del que salió; la copia lo libera.
  return JSON.parse(JSON.stringify(record));
}

/** Lee el historial en HTML celda a celda, sin DOM: el Worker no lo tiene (ADR 0007). */
export function createHtmlRecordReader(
  onRecord: (value: unknown) => void,
  limits: Pick<ImportLimits, 'maxRecordBytes' | 'maxRecords'>,
): RecordReader {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '';
  let inside = false;
  let count = 0;

  function decode(chunk?: Uint8Array): string {
    try {
      return chunk ? decoder.decode(chunk, { stream: true }) : decoder.decode();
    } catch {
      throw new ImportError('malformed_html');
    }
  }

  function takeCell(cell: string) {
    if (cell.length > limits.maxRecordBytes) throw new ImportError('record_too_large');
    count += 1;
    if (count > limits.maxRecords) throw new ImportError('too_many_records');
    onRecord(parseCell(cell));
  }

  return {
    write(chunk) {
      // La marca puede llegar partida entre dos bloques.
      let from = Math.max(inside ? 1 : 0, buffer.length - CELL_START.length + 1);
      buffer += decode(chunk);
      let start = 0;
      for (;;) {
        const next = buffer.indexOf(CELL_START, from);
        if (next < 0) break;
        if (inside) takeCell(buffer.slice(start, next));
        inside = true;
        start = next;
        from = next + 1;
      }
      // Antes de la primera celda solo hay estilos: basta con guardar una posible marca partida.
      buffer = inside ? buffer.slice(start) : buffer.slice(-(CELL_START.length - 1));
      if (buffer.length > limits.maxRecordBytes) throw new ImportError('record_too_large');
    },
    end() {
      buffer += decode();
      if (!DOCUMENT_END.test(buffer.slice(-1024))) throw new ImportError('malformed_html');
      if (inside) takeCell(buffer);
    },
  };
}
