import { ImportError } from '../../model/import.ts';
import type { ImportLimits } from './limits.ts';

const QUOTE = 0x22;
const COMMA = 0x2c;
const OPEN_BRACKET = 0x5b;
const BACKSLASH = 0x5c;
const CLOSE_BRACKET = 0x5d;
const OPEN_BRACE = 0x7b;
const CLOSE_BRACE = 0x7d;
const BOM = [0xef, 0xbb, 0xbf];
const isWhitespace = (byte: number) => byte === 0x20 || byte === 0x0a || byte === 0x0d || byte === 0x09;

export interface RecordReader {
  write(chunk: Uint8Array): void;
  /** Obligatorio al terminar: detecta un archivo cortado. */
  end(): void;
}

/**
 * Lee una lista JSON y entrega cada elemento sin cargar el archivo entero.
 *
 * Solo busca dónde termina cada elemento; `JSON.parse` lo interpreta y rechaza cualquier error de
 * sintaxis. Así la memoria depende del registro más grande y no del archivo (ADR 0006).
 */
export function createRecordReader(
  onRecord: (value: unknown) => void,
  limits: Pick<ImportLimits, 'maxRecordBytes' | 'maxRecords'>,
): RecordReader {
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let state: 'before' | 'inside' | 'after' = 'before';
  let depth = 0;
  let inString = false;
  let escaped = false;
  let count = 0;
  let bomIndex = 0;
  /** Partes del elemento actual que llegaron en bloques anteriores. */
  let pending: Uint8Array[] = [];
  let pendingBytes = 0;

  function keep(part: Uint8Array) {
    pendingBytes += part.length;
    if (pendingBytes > limits.maxRecordBytes) throw new ImportError('record_too_large');
    // Se copia para no retener el bloque completo.
    pending.push(part.slice());
  }

  function takeElement(tail: Uint8Array, isLast: boolean) {
    let bytes = tail;
    if (pending.length > 0) {
      keep(tail);
      bytes = new Uint8Array(pendingBytes);
      let offset = 0;
      for (const part of pending) {
        bytes.set(part, offset);
        offset += part.length;
      }
      pending = [];
      pendingBytes = 0;
    }
    if (bytes.length > limits.maxRecordBytes) throw new ImportError('record_too_large');
    // "[]" es la única lista en la que puede faltar un elemento.
    if (isLast && count === 0 && bytes.every(isWhitespace)) return;

    let value: unknown;
    try {
      value = JSON.parse(decoder.decode(bytes));
    } catch {
      throw new ImportError('malformed_json');
    }
    count += 1;
    if (count > limits.maxRecords) throw new ImportError('too_many_records');
    onRecord(value);
  }

  return {
    write(chunk) {
      let index = 0;
      while (state === 'before' && index < chunk.length) {
        const byte = chunk[index] ?? 0;
        index += 1;
        if (byte === BOM[bomIndex]) bomIndex += 1;
        else if (byte === OPEN_BRACKET) state = 'inside';
        else if (!isWhitespace(byte)) throw new ImportError('unrecognized_format');
      }

      let start = index;
      for (; state === 'inside' && index < chunk.length; index += 1) {
        const byte = chunk[index];
        if (inString) {
          if (escaped) escaped = false;
          else if (byte === BACKSLASH) escaped = true;
          else if (byte === QUOTE) inString = false;
        } else if (byte === QUOTE) {
          inString = true;
        } else if (byte === OPEN_BRACE || byte === OPEN_BRACKET) {
          depth += 1;
        } else if (depth > 0) {
          // Un cierre que no corresponda lo detecta JSON.parse.
          if (byte === CLOSE_BRACE || byte === CLOSE_BRACKET) depth -= 1;
        } else if (byte === COMMA || byte === CLOSE_BRACKET) {
          const isLast = byte === CLOSE_BRACKET;
          takeElement(chunk.subarray(start, index), isLast);
          start = index + 1;
          if (isLast) state = 'after';
        }
      }

      if (state === 'inside') keep(chunk.subarray(start));
      else if (state === 'after' && !chunk.subarray(start).every(isWhitespace)) {
        throw new ImportError('malformed_json');
      }
    },
    end() {
      if (state !== 'after') throw new ImportError('malformed_json');
    },
  };
}
