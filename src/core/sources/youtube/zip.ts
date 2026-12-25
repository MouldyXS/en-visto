import {
  BlobReader,
  ERR_AMBIGUOUS_ARCHIVE,
  ERR_ENCRYPTED,
  ERR_ENCRYPTED_CENTRAL_DIRECTORY,
  ERR_SPLIT_ZIP_FILE,
  ERR_UNSAFE_FILENAME,
  ERR_UNSUPPORTED_ENCRYPTION,
  ZipReader,
  type FileEntry,
  // La variante nativa: la completa trae WebAssembly y sabe descargarlo.
} from '@zip.js/zip.js/lib/zip-core-native.js';
import { ImportError, type ImportErrorCode } from '../../model/import.ts';
import { crc32 } from './crc32.ts';
import type { ImportLimits } from './limits.ts';
import { pump, type ByteSink } from './pump.ts';

const LOCAL_HEADER_BYTES = 30;
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const STORED = 0;
const DEFLATED = 8;

const ERROR_CODES = new Map<string, ImportErrorCode>([
  [ERR_ENCRYPTED, 'encrypted_zip'],
  [ERR_ENCRYPTED_CENTRAL_DIRECTORY, 'encrypted_zip'],
  [ERR_UNSUPPORTED_ENCRYPTION, 'encrypted_zip'],
  [ERR_SPLIT_ZIP_FILE, 'split_zip'],
  [ERR_UNSAFE_FILENAME, 'unsafe_path'],
  [ERR_AMBIGUOUS_ARCHIVE, 'corrupt_zip'],
]);

function toImportError(error: unknown, signal: AbortSignal | undefined): ImportError {
  if (error instanceof ImportError) return error;
  if (signal?.aborted) return new ImportError('cancelled');
  const message = error instanceof Error ? error.message : '';
  return new ImportError(ERROR_CODES.get(message) ?? 'corrupt_zip');
}

function isUnsafePath(path: string): boolean {
  return /^([/\\]|[a-z]:)/i.test(path) || path.split(/[/\\]/).includes('..');
}

function assertNoOverlap(entries: FileEntry[]): void {
  const sorted = [...entries].sort((a, b) => a.offset - b.offset);
  let previousEnd = 0;
  for (const entry of sorted) {
    if (entry.offset < previousEnd) throw new ImportError('overlapping_entries');
    previousEnd =
      entry.offset + LOCAL_HEADER_BYTES + entry.rawFilename.length + entry.compressedSize;
  }
}

/** Localiza los datos de una entrada con su cabecera local, que debe coincidir con el índice. */
async function openEntry(file: Blob, entry: FileEntry): Promise<ReadableStream<Uint8Array>> {
  const nameLength = entry.rawFilename.length;
  const header = new DataView(
    await file.slice(entry.offset, entry.offset + LOCAL_HEADER_BYTES + nameLength).arrayBuffer(),
  );
  if (
    header.byteLength < LOCAL_HEADER_BYTES + nameLength ||
    header.getUint32(0, true) !== LOCAL_HEADER_SIGNATURE ||
    header.getUint16(8, true) !== entry.compressionMethod ||
    header.getUint16(26, true) !== nameLength ||
    entry.rawFilename.some((byte, index) => header.getUint8(LOCAL_HEADER_BYTES + index) !== byte)
  ) {
    throw new ImportError('corrupt_zip');
  }
  const start = entry.offset + LOCAL_HEADER_BYTES + nameLength + header.getUint16(28, true);
  if (start + entry.compressedSize > file.size) throw new ImportError('corrupt_zip');

  const data = file.slice(start, start + entry.compressedSize).stream();
  if (entry.compressionMethod === STORED) return data;
  if (entry.compressionMethod === DEFLATED) return data.pipeThrough(new DecompressionStream('deflate-raw'));
  throw new ImportError('corrupt_zip');
}

export interface ZipArchive {
  files: FileEntry[];
  /** Entrega el contenido por bloques. Si algo falla, lo ya entregado debe descartarse. */
  read(entry: FileEntry, sink: ByteSink): Promise<void>;
  /** Lee solo el principio, para reconocer el contenido. */
  peek(entry: FileEntry): Promise<Uint8Array>;
  close(): Promise<void>;
}

export async function openZip(
  file: Blob,
  limits: ImportLimits,
  signal?: AbortSignal,
): Promise<ZipArchive> {
  const reader = new ZipReader(new BlobReader(file), signal && { signal });
  const files: FileEntry[] = [];
  let totalBytes = 0;

  try {
    let count = 0;
    for await (const entry of reader.getEntriesGenerator()) {
      count += 1;
      if (count > limits.maxEntries) throw new ImportError('too_many_entries');
      if (isUnsafePath(entry.filename)) throw new ImportError('unsafe_path');
      if (entry.encrypted) throw new ImportError('encrypted_zip');
      if (!entry.directory) files.push(entry);
    }
    assertNoOverlap(files);
  } catch (error) {
    await reader.close().catch(() => undefined);
    throw toImportError(error, signal);
  }

  /**
   * Extrae con los flujos nativos y no con `getData` de zip.js: detener su lectura a medias
   * cerraba la pestaña en Chromium (ADR 0005).
   */
  async function extract(entry: FileEntry, sink: ByteSink): Promise<void> {
    let entryBytes = 0;
    let crc = 0;
    await pump(
      await openEntry(file, entry),
      (chunk) => {
        // Se cuentan los bytes realmente producidos: los declarados pueden ser falsos.
        entryBytes += chunk.byteLength;
        totalBytes += chunk.byteLength;
        if (entryBytes > limits.maxEntryBytes) throw new ImportError('entry_too_large');
        if (totalBytes > limits.maxTotalBytes) throw new ImportError('total_too_large');
        if (
          entryBytes > limits.expansionCheckFromBytes &&
          entryBytes > entry.compressedSize * limits.maxExpansionRatio
        ) {
          throw new ImportError('expansion_too_high');
        }
        crc = crc32(chunk, crc);
        sink(chunk);
      },
      signal,
    );
    if (entryBytes !== entry.uncompressedSize || crc !== entry.crc32) throw new ImportError('corrupt_zip');
  }

  return {
    files,
    async read(entry, sink) {
      try {
        await extract(entry, sink);
      } catch (error) {
        throw toImportError(error, signal);
      }
    },
    async peek(entry) {
      const prefix = new Uint8Array(limits.probeBytes);
      let length = 0;
      const enough = new Error('enough');
      try {
        await extract(entry, (chunk) => {
          const part = chunk.subarray(0, prefix.length - length);
          prefix.set(part, length);
          length += part.length;
          if (length === prefix.length) throw enough;
        });
      } catch (error) {
        if (error !== enough) throw toImportError(error, signal);
      }
      return prefix.subarray(0, length);
    },
    async close() {
      await reader.close().catch(() => undefined);
    },
  };
}
