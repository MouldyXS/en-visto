/** Un registro del historial tal como lo da la fuente, ya validado pero sin interpretar. */
export interface ActivityRecord {
  /** Milisegundos desde epoch, en UTC. */
  occurredAt: number;
  /** Incluye el prefijo localizado de Google, por ejemplo "Watched". */
  rawTitle: string | null;
  videoId: string | null;
  channel: { id: string | null; name: string } | null;
  /** Se deduce del dominio del enlace; `null` si el registro no tiene enlace. */
  surface: 'youtube' | 'youtube_music' | 'other' | null;
  header: string | null;
  details: string[];
}
