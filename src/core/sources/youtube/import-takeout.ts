import type { ActivityRecord } from '../../model/activity.ts';
import { ImportError, type ImportProgress, type ImportResult, type ImportSummary } from '../../model/import.ts';
import { readHistory } from './history.ts';
import { DEFAULT_LIMITS, type ImportLimits } from './limits.ts';
import { parseRecord } from './record.ts';

export interface ImportOptions {
  limits?: Partial<ImportLimits>;
  signal?: AbortSignal;
  onProgress?: (progress: ImportProgress) => void;
}

/**
 * Importa un ZIP, JSON o HTML de Takeout.
 * Es atómica: devuelve el historial completo o lanza `ImportError`, sin resultados parciales.
 */
export async function importTakeout(file: Blob, options: ImportOptions = {}): Promise<ImportResult> {
  const { signal, onProgress } = options;
  const limits = { ...DEFAULT_LIMITS, ...options.limits };
  const records: ActivityRecord[] = [];
  const rejected: ImportSummary['rejected'] = { invalid_shape: 0, invalid_time: 0, field_too_long: 0 };
  const period = { from: Infinity, to: -Infinity };
  let withVideo = 0;

  const collect = (value: unknown) => {
    const parsed = parseRecord(value, limits.maxFieldLength);
    if (!parsed.ok) {
      rejected[parsed.reason] += 1;
      return;
    }
    const { record } = parsed;
    records.push(record);
    if (record.videoId !== null) withVideo += 1;
    period.from = Math.min(period.from, record.occurredAt);
    period.to = Math.max(period.to, record.occurredAt);
  };

  const { container, format } = await readHistory(file, collect, {
    limits,
    signal,
    onProgress: onProgress && ((progress) => { onProgress({ ...progress, records: records.length }); }),
  });
  if (signal?.aborted) throw new ImportError('cancelled');

  const invalid = Object.values(rejected).reduce((sum, count) => sum + count, 0);
  const total = records.length + invalid;
  if (format === 'html' && total === 0) throw new ImportError('html_unsupported');
  if (total > 0 && invalid / total > limits.maxInvalidRatio) {
    // En HTML lo más probable es que la fecha esté en otro idioma, y el JSON lo resuelve.
    throw new ImportError(format === 'html' ? 'html_unsupported' : 'unrecognized_format');
  }
  if (withVideo === 0) throw new ImportError('no_watch_records');

  return { records, summary: { container, format, accepted: records.length, withVideo, rejected, period } };
}
