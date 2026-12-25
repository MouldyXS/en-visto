import type { EvidencePack } from '../core/model/evidence.ts';
import type { ImportErrorCode, ImportProgress, ImportSummary } from '../core/model/import.ts';

export type WorkerRequest = { type: 'start'; file: File } | { type: 'cancel' };

export interface ImportOutcome {
  summary: ImportSummary;
  pack: EvidencePack;
}

/** Los registros no salen del Worker: la interfaz recibe métricas y los nombres que las respaldan. */
export type WorkerMessage =
  | { type: 'progress'; progress: ImportProgress }
  | { type: 'done'; outcome: ImportOutcome }
  | { type: 'error'; code: ImportErrorCode };
