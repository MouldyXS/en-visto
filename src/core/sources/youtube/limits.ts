const KB = 1024;
const MB = 1024 * KB;
const GB = 1024 * MB;

export interface ImportLimits {
  maxFileBytes: number;
  maxEntries: number;
  maxEntryBytes: number;
  maxTotalBytes: number;
  maxExpansionRatio: number;
  /** Por debajo de este tamaño real no se evalúa la expansión: un archivo pequeño no agota nada. */
  expansionCheckFromBytes: number;
  /** Bytes sin completar un registro. Acota también la longitud de un texto y la profundidad. */
  maxRecordBytes: number;
  maxRecords: number;
  maxFieldLength: number;
  maxInvalidRatio: number;
  /** Archivos que se exploran por contenido si ninguno tiene el nombre esperado. */
  maxProbedEntries: number;
  probeBytes: number;
}

/** Valores provisionales (plan v3, sección 14): se calibran con mediciones y un export real. */
export const DEFAULT_LIMITS: ImportLimits = {
  maxFileBytes: 4 * GB,
  maxEntries: 100_000,
  maxEntryBytes: 300 * MB,
  maxTotalBytes: 400 * MB,
  maxExpansionRatio: 100,
  expansionCheckFromBytes: 10 * MB,
  maxRecordBytes: 1 * MB,
  maxRecords: 2_000_000,
  maxFieldLength: 64 * KB,
  maxInvalidRatio: 0.05,
  maxProbedEntries: 200,
  probeBytes: 256 * KB,
};
