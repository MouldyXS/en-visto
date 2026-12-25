import { ImportError, type ImportProgress } from '../core/model/import.ts';
import type { ImportOutcome, WorkerMessage, WorkerRequest } from './protocol.ts';

/** Provisional. Sin noticias durante este tiempo, se da el Worker por bloqueado. */
export const STALL_TIMEOUT_MS = 30_000;
/** Provisional. Margen para que el Worker cierre sus lecturas antes de terminarlo a la fuerza. */
export const CANCEL_GRACE_MS = 5_000;

export interface ImportSession {
  /** Se rechaza siempre con `ImportError`. */
  outcome: Promise<ImportOutcome>;
  /** Cancela y descarta todo, también un historial ya importado. */
  dispose(): void;
}

const createImportWorker = () =>
  new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' });

export function startImport(
  file: File,
  onProgress: (progress: ImportProgress) => void,
  createWorker: () => Worker = createImportWorker,
): ImportSession {
  const worker = createWorker();
  const send = (request: WorkerRequest) => { worker.postMessage(request); };
  const { promise, resolve, reject } = Promise.withResolvers<ImportOutcome>();
  let state: 'reading' | 'cancelling' | 'done' | 'closed' = 'reading';
  let timer: ReturnType<typeof setTimeout> | undefined;

  const close = () => {
    state = 'closed';
    clearTimeout(timer);
    worker.terminate();
  };

  // Terminar un Worker con lecturas en curso puede cerrar la pestaña entera (ADR 0005), así que
  // primero se le pide que pare. Quien espera el resultado recibe la cancelación al momento.
  const cancel = (error: ImportError) => {
    state = 'cancelling';
    clearTimeout(timer);
    timer = setTimeout(close, CANCEL_GRACE_MS);
    send({ type: 'cancel' });
    reject(error);
  };

  const watch = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { cancel(new ImportError('stalled')); }, STALL_TIMEOUT_MS);
  };

  worker.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
    if (state === 'cancelling') {
      if (data.type !== 'progress') close();
    } else if (state === 'reading') {
      if (data.type === 'progress') {
        watch();
        onProgress(data.progress);
      } else if (data.type === 'done') {
        state = 'done';
        clearTimeout(timer);
        resolve(data.outcome);
      } else {
        close();
        reject(new ImportError(data.code));
      }
    }
  };
  worker.onerror = (event) => {
    event.preventDefault();
    if (state === 'closed') return;
    close();
    reject(new ImportError('unexpected'));
  };

  watch();
  send({ type: 'start', file });

  return {
    outcome: promise,
    dispose() {
      if (state === 'reading') cancel(new ImportError('cancelled'));
      else if (state === 'done') close();
    },
  };
}
