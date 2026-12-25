const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Todos los cambios de hora desde que existe YouTube caen en un múltiplo de 15 minutos. */
const SLOT = 15 * MINUTE;

export interface LocalTime {
  /** Días desde el 1 de enero de 1970, en fecha local. */
  day: number;
  hour: number;
  /** 0 es lunes. */
  weekday: number;
  /** Meses desde enero del año 0, para poder recorrerlos sin huecos. */
  month: number;
}

/**
 * Convierte instantes a hora local. Consultar `Intl` es lento, así que solo lo hace dos veces por
 * día y, cuando hay cambio de hora, por cada cuarto de hora de ese día.
 */
export function createLocalClock(timeZone: string): (instant: number) => LocalTime {
  const format = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' });
  const offsets = new Map<number, number>();

  function offsetAt(instant: number): number {
    const known = offsets.get(instant);
    if (known !== undefined) return known;
    const name = format.formatToParts(instant).find((part) => part.type === 'timeZoneName')?.value ?? '';
    const match = /^GMT(?:([+-])(\d{2}):(\d{2}))?$/.exec(name);
    if (!match) throw new Error('Desfase horario no reconocido');
    const minutes = Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
    const offset = (match[1] === '-' ? -minutes : minutes) * MINUTE;
    offsets.set(instant, offset);
    return offset;
  }

  return (instant) => {
    const dayStart = Math.floor(instant / DAY) * DAY;
    let offset = offsetAt(dayStart);
    if (offset !== offsetAt(dayStart + DAY)) offset = offsetAt(Math.floor(instant / SLOT) * SLOT);
    const local = new Date(instant + offset);
    const day = Math.floor((instant + offset) / DAY);
    return {
      day,
      hour: local.getUTCHours(),
      weekday: (day + 3) % 7,
      month: local.getUTCFullYear() * 12 + local.getUTCMonth(),
    };
  };
}

export const formatDay = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

export const formatMonth = (month: number) =>
  `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`;
