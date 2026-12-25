import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ImportProgress } from '../src/core/model/import.ts';
import { CANCEL_GRACE_MS, STALL_TIMEOUT_MS, startImport } from '../src/worker/import-session.ts';
import type { ImportOutcome, WorkerMessage } from '../src/worker/protocol.ts';

class FakeWorker {
  onmessage: ((event: { data: WorkerMessage }) => void) | null = null;
  onerror: ((event: { preventDefault(): void }) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();
  emit(data: WorkerMessage) { this.onmessage?.({ data }); }
}

const progress: ImportProgress = { phase: 'reading', bytesRead: 1, bytesDeclared: 2, records: 1 };
const outcome: ImportOutcome = {
  summary: {
    container: 'file',
    format: 'json',
    accepted: 1,
    withVideo: 1,
    rejected: { invalid_shape: 0, invalid_time: 0, field_too_long: 0 },
    period: { from: 0, to: 0 },
  },
  pack: {
    schemaVersion: { major: 3, minor: 0 },
    engineVersion: 'x',
    source: 'youtube',
    timeZone: 'UTC',
    definitions: [],
    populations: [],
    metrics: [],
    distributions: [],
    entities: [],
    findings: [],
    abstentions: [],
  },
};

let worker: FakeWorker;
const onProgress = vi.fn();
const start = () => startImport(new File([], 'x.json'), onProgress, () => worker as unknown as Worker);

beforeEach(() => {
  vi.useFakeTimers();
  onProgress.mockClear();
  worker = new FakeWorker();
});
afterEach(() => { vi.useRealTimers(); });

describe('startImport', () => {
  it('entrega el resumen y conserva el Worker con los datos', async () => {
    const session = start();
    worker.emit({ type: 'progress', progress });
    worker.emit({ type: 'done', outcome });
    await expect(session.outcome).resolves.toEqual(outcome);
    expect(onProgress).toHaveBeenCalledExactlyOnceWith(progress);
    vi.advanceTimersByTime(STALL_TIMEOUT_MS * 2);
    expect(worker.terminate).not.toHaveBeenCalled();
  });

  it('al cancelar avisa al momento y termina el Worker solo cuando ha parado', async () => {
    const session = start();
    session.dispose();
    await expect(session.outcome).rejects.toMatchObject({ code: 'cancelled' });
    expect(worker.postMessage).toHaveBeenLastCalledWith({ type: 'cancel' });
    worker.emit({ type: 'progress', progress });
    expect(onProgress).not.toHaveBeenCalled();
    expect(worker.terminate).not.toHaveBeenCalled();
    worker.emit({ type: 'error', code: 'cancelled' });
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('termina a la fuerza un Worker que no atiende la cancelación', async () => {
    const session = start();
    session.dispose();
    await expect(session.outcome).rejects.toMatchObject({ code: 'cancelled' });
    vi.advanceTimersByTime(CANCEL_GRACE_MS);
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('descarta un historial ya importado', async () => {
    const session = start();
    worker.emit({ type: 'done', outcome });
    await session.outcome;
    session.dispose();
    session.dispose();
    expect(worker.terminate).toHaveBeenCalledOnce();
  });

  it('propaga el código de error y termina el Worker', async () => {
    const session = start();
    worker.emit({ type: 'error', code: 'corrupt_zip' });
    await expect(session.outcome).rejects.toMatchObject({ code: 'corrupt_zip' });
    expect(worker.terminate).toHaveBeenCalled();
  });

  it('detiene un Worker que deja de responder', async () => {
    const session = start();
    vi.advanceTimersByTime(STALL_TIMEOUT_MS - 1);
    worker.emit({ type: 'progress', progress });
    vi.advanceTimersByTime(STALL_TIMEOUT_MS - 1);
    expect(worker.terminate).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    await expect(session.outcome).rejects.toMatchObject({ code: 'stalled' });
  });

  it('convierte un fallo del Worker en un error conocido', async () => {
    const session = start();
    worker.onerror?.({ preventDefault: () => undefined });
    await expect(session.outcome).rejects.toMatchObject({ code: 'unexpected' });
  });
});
