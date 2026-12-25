import { ImportError } from '../../model/import.ts';

export type ByteSink = (chunk: Uint8Array) => void;

const YIELD_EVERY_MS = 50;

/** Pasa un flujo al destino bloque a bloque. Si algo falla, cierra el flujo y propaga el error. */
export async function pump(
  stream: ReadableStream<Uint8Array>,
  sink: ByteSink,
  signal?: AbortSignal,
): Promise<void> {
  const reader = stream.getReader();
  let lastYield = performance.now();
  try {
    for (;;) {
      if (signal?.aborted) throw new ImportError('cancelled');
      const { done, value } = await reader.read();
      if (done) return;
      sink(value);
      // Leer datos ya disponibles no cede el turno: sin esta pausa no llegaría el aviso de cancelar.
      if (performance.now() - lastYield > YIELD_EVERY_MS) {
        await new Promise((resolve) => setTimeout(resolve));
        lastYield = performance.now();
      }
    }
  } finally {
    void reader.cancel().catch(() => undefined);
  }
}
