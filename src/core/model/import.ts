import type { ActivityRecord } from './activity.ts';

export type ImportErrorCode =
  | 'unsupported_file'
  | 'html_unsupported'
  | 'corrupt_zip'
  | 'encrypted_zip'
  | 'split_zip'
  | 'unsafe_path'
  | 'overlapping_entries'
  | 'duplicate_history'
  | 'multiple_histories'
  | 'history_not_found'
  | 'file_too_large'
  | 'too_many_entries'
  | 'entry_too_large'
  | 'total_too_large'
  | 'expansion_too_high'
  | 'record_too_large'
  | 'too_many_records'
  | 'malformed_json'
  | 'malformed_html'
  | 'unrecognized_format'
  | 'no_watch_records'
  | 'cancelled'
  | 'stalled'
  | 'unexpected';

/** Error sin datos del archivo: solo un código, para poder mostrarlo o registrarlo sin riesgo. */
export class ImportError extends Error {
  readonly code: ImportErrorCode;
  constructor(code: ImportErrorCode) {
    super(code);
    this.name = 'ImportError';
    this.code = code;
  }
}

export type RejectionReason = 'invalid_shape' | 'invalid_time' | 'field_too_long';

export interface ImportProgress {
  phase: 'searching' | 'reading';
  bytesRead: number;
  /** Tamaño declarado por el archivo: sirve para mostrar avance, nunca como garantía. */
  bytesDeclared: number;
  records: number;
}

export type HistoryFormat = 'json' | 'html';

export interface ImportSummary {
  container: 'zip' | 'file';
  format: HistoryFormat;
  accepted: number;
  withVideo: number;
  rejected: Record<RejectionReason, number>;
  period: { from: number; to: number };
}

export interface ImportResult {
  records: ActivityRecord[];
  summary: ImportSummary;
}
