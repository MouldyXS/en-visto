import { BlobWriter, configure, TextReader, ZipWriter, type ZipWriterAddDataOptions } from '@zip.js/zip.js';

configure({ useWebWorkers: false });

export const HISTORY_PATH = 'Takeout/YouTube and YouTube Music/history/watch-history.json';

export interface ZipFile {
  path: string;
  content: string;
  options?: ZipWriterAddDataOptions;
}

export async function buildZip(files: ZipFile[]): Promise<Blob> {
  const writer = new ZipWriter(new BlobWriter('application/zip'));
  for (const { path, content, options } of files) {
    await writer.add(path, new TextReader(content), options);
  }
  return writer.close();
}

/** Busca una firma y aplica un cambio sobre una copia de los bytes. */
export async function patchZip(zip: Blob, patch: (bytes: Uint8Array, view: DataView) => void): Promise<Blob> {
  const bytes = new Uint8Array(await zip.arrayBuffer());
  patch(bytes, new DataView(bytes.buffer));
  return new Blob([bytes]);
}

export function findSignatures(view: DataView, signature: number): number[] {
  const offsets: number[] = [];
  for (let offset = 0; offset + 4 <= view.byteLength; offset += 1) {
    if (view.getUint32(offset, true) === signature) offsets.push(offset);
  }
  return offsets;
}

export const CENTRAL_HEADER = 0x02014b50;

/** Cambia nombres del mismo tamaño en todas las cabeceras: el escritor no deja crear rutas hostiles. */
export function renameBytes(bytes: Uint8Array, from: string, to: string): void {
  const source = new TextEncoder().encode(from);
  const target = new TextEncoder().encode(to);
  if (source.length !== target.length) throw new Error('Los nombres deben medir lo mismo');
  for (let offset = 0; offset + source.length <= bytes.length; offset += 1) {
    if (source.every((byte, index) => bytes[offset + index] === byte)) bytes.set(target, offset);
  }
}
