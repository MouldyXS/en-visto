/** Una reproducción registrada: consta que se reprodujo, no cuánto ni si se vio entera. */
export interface Play {
  /** Milisegundos desde epoch, en UTC. */
  occurredAt: number;
  videoId: string;
  /** Sin el prefijo de Google; `null` si Takeout solo da el enlace. */
  title: string | null;
  creator: { id: string; name: string } | null;
}

/** Motivos por los que un registro no cuenta. Cada registro excluido tiene exactamente uno. */
export type ExclusionReason = 'invalid_record' | 'ad' | 'no_video' | 'music' | 'duplicate' | 'no_creator';

export interface Exclusion {
  reason: ExclusionReason;
  count: number;
}

export interface NormalizedHistory {
  /** De la más antigua a la más reciente. */
  plays: Play[];
  /** `plays` más las exclusiones suman todos los registros del archivo. */
  excluded: Exclusion[];
}
