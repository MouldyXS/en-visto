import { analyzeHistory } from '../core/analytics/analyze.ts';
import { buildEvidencePack } from '../core/insights/evidence-pack.ts';
import { ImportError } from '../core/model/import.ts';
import { importTakeout } from '../core/sources/youtube/import-takeout.ts';
import { normalizeHistory } from '../core/sources/youtube/normalize.ts';
import type { WorkerMessage, WorkerRequest } from './protocol.ts';

// Aquí está el historial entero, y la política de la página no alcanza a los Workers.
for (const name of ['fetch', 'XMLHttpRequest', 'WebSocket', 'WebTransport', 'EventSource', 'importScripts', 'indexedDB', 'caches']) {
  Object.defineProperty(self, name, { value: undefined });
}

const PROGRESS_INTERVAL_MS = 100;
const post = (message: WorkerMessage) => { self.postMessage(message); };
const controller = new AbortController();

async function start(file: File) {
  let lastProgress = -Infinity;
  try {
    const { records, summary } = await importTakeout(file, {
      signal: controller.signal,
      onProgress(progress) {
        const now = performance.now();
        if (now - lastProgress < PROGRESS_INTERVAL_MS) return;
        lastProgress = now;
        post({ type: 'progress', progress });
      },
    });
    const invalid = Object.values(summary.rejected).reduce((sum, count) => sum + count, 0);
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const pack = buildEvidencePack(analyzeHistory(normalizeHistory(records, invalid), timeZone));
    post({ type: 'done', outcome: { summary, pack } });
  } catch (error) {
    post({ type: 'error', code: error instanceof ImportError ? error.code : 'unexpected' });
  }
}

self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.type === 'start') void start(data.file);
  else controller.abort();
};
