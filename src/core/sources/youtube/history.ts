import type { FileEntry } from '@zip.js/zip.js';
import { ImportError, type HistoryFormat, type ImportProgress } from '../../model/import.ts';
import { createHtmlRecordReader } from './html-records.ts';
import { createRecordReader, type RecordReader } from './json-records.ts';
import type { ImportLimits } from './limits.ts';
import { pump, type ByteSink } from './pump.ts';
import { openZip, type ZipArchive } from './zip.ts';

export interface ReadOptions {
  limits: ImportLimits;
  signal?: AbortSignal | undefined;
  onProgress?: ((progress: Omit<ImportProgress, 'records'>) => void) | undefined;
}

export interface HistorySource {
  container: 'zip' | 'file';
  format: HistoryFormat;
  /** Ruta dentro del ZIP; `null` si se importó el archivo suelto. */
  path: string | null;
}

const CREATE_READER = { json: createRecordReader, html: createHtmlRecordReader };
const KNOWN_JSON = /(^|\/)watch-history\.json$/i;
const WATCH_URL = /youtube\.com\/watch\?v(=|\\u003d)/i;

function kindOf(prefix: Uint8Array): 'zip' | HistoryFormat | null {
  if (prefix[0] === 0x50 && prefix[1] === 0x4b) return 'zip';
  const text = new TextDecoder().decode(prefix).trimStart();
  if (text.startsWith('[')) return 'json';
  return text.startsWith('<') ? 'html' : null;
}

/**
 * Google traduce el nombre del archivo, así que también se reconoce por su contenido.
 * El historial de búsquedas incluye algún vídeo, por eso se exige que sean mayoría.
 */
function probe(prefix: Uint8Array, format: HistoryFormat, limits: ImportLimits): 'history' | 'other' | 'unreadable' {
  let linked = 0;
  let watched = 0;
  const reader = CREATE_READER[format]((value) => {
    if (typeof value !== 'object' || value === null) return;
    const { time, titleUrl } = value as Record<string, unknown>;
    if (typeof time !== 'string' || typeof titleUrl !== 'string') return;
    linked += 1;
    if (WATCH_URL.test(titleUrl)) watched += 1;
  }, limits);
  try {
    reader.write(prefix);
    reader.end();
  } catch {
    // Lo normal es que el principio quede cortado; cuenta lo que se haya leído.
  }
  if (linked === 0) return 'unreadable';
  return watched > linked / 2 ? 'history' : 'other';
}

async function findHistory(
  zip: ZipArchive,
  limits: ImportLimits,
): Promise<{ entry: FileEntry; format: HistoryFormat }> {
  const known = zip.files.filter((entry) => KNOWN_JSON.test(entry.filename));
  if (new Set(known.map((entry) => entry.filename)).size < known.length) {
    throw new ImportError('duplicate_history');
  }

  const matches = [...known];
  let format: HistoryFormat = 'json';
  let unreadableHtml = false;
  // El JSON va primero: sus fechas no dependen del idioma.
  for (const candidate of ['json', 'html'] as const) {
    if (matches.length > 0) break;
    format = candidate;
    const entries = zip.files
      .filter((entry) => entry.filename.toLowerCase().endsWith(`.${candidate}`))
      .slice(0, limits.maxProbedEntries);
    for (const entry of entries) {
      const prefix = await zip.peek(entry);
      const result = probe(prefix, candidate, limits);
      if (result === 'history') matches.push(entry);
      if (candidate === 'html' && result === 'unreadable') {
        unreadableHtml ||= WATCH_URL.test(new TextDecoder().decode(prefix));
      }
    }
  }

  const [entry, ...others] = matches;
  if (!entry) throw new ImportError(unreadableHtml ? 'html_unsupported' : 'history_not_found');
  if (others.length > 0) throw new ImportError('multiple_histories');
  return { entry, format };
}

/** Localiza el historial y entrega sus registros. Si rechaza, lo entregado no es válido. */
export async function readHistory(
  file: Blob,
  onRecord: (value: unknown) => void,
  { limits, signal, onProgress }: ReadOptions,
): Promise<HistorySource> {
  if (file.size > limits.maxFileBytes) throw new ImportError('file_too_large');
  const kind = kindOf(new Uint8Array(await file.slice(0, 1024).arrayBuffer()));
  if (kind === null) throw new ImportError('unsupported_file');

  const sinkFor = (reader: RecordReader, bytesDeclared: number): ByteSink => {
    let bytesRead = 0;
    return (chunk) => {
      reader.write(chunk);
      bytesRead += chunk.byteLength;
      onProgress?.({ phase: 'reading', bytesRead, bytesDeclared });
    };
  };

  if (kind !== 'zip') {
    if (file.size > limits.maxEntryBytes) throw new ImportError('entry_too_large');
    const reader = CREATE_READER[kind](onRecord, limits);
    await pump(file.stream(), sinkFor(reader, file.size), signal);
    reader.end();
    return { container: 'file', format: kind, path: null };
  }

  onProgress?.({ phase: 'searching', bytesRead: 0, bytesDeclared: 0 });
  const zip = await openZip(file, limits, signal);
  try {
    const { entry, format } = await findHistory(zip, limits);
    const reader = CREATE_READER[format](onRecord, limits);
    await zip.read(entry, sinkFor(reader, entry.uncompressedSize));
    reader.end();
    return { container: 'zip', format, path: entry.filename };
  } finally {
    await zip.close();
  }
}
