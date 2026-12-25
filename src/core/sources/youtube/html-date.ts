// Fechas del Takeout en HTML, que Google escribe en el idioma de la cuenta.
// Solo se aceptan si el instante es inequívoco: mes reconocido y zona horaria conocida.

/** Tres primeras letras del mes, en español e inglés. */
const MONTHS: Record<string, number> = {
  ene: 0, jan: 0, feb: 1, mar: 2, abr: 3, apr: 3, may: 4, jun: 5, jul: 6,
  ago: 7, aug: 7, sep: 8, oct: 9, nov: 10, dic: 11, dec: 11,
};

/** Abreviaturas con un único significado. CST, por ejemplo, puede ser China o Chicago. */
const ZONE_HOURS: Record<string, number> = {
  Z: 0, UTC: 0, GMT: 0, WET: 0, WEST: 1, CET: 1, CEST: 2,
  EDT: -4, EST: -5, MDT: -6, MST: -7, PDT: -7, PST: -8,
};

const TIME = String.raw`(\d{1,2}):(\d{2}):(\d{2})(?: ([ap])\.? ?m\.?)? (\S+)`;
/** «22 dic 2026, 5:43:34 p.m. GMT-03:00» */
const DAY_FIRST = new RegExp(String.raw`^(\d{1,2}) (?:de )?(\p{L}{3,10})\.? (?:de )?(\d{4}),? ${TIME}$`, 'iu');
/** «Dec 22, 2026, 5:43:34 PM EST» */
const MONTH_FIRST = new RegExp(String.raw`^(\p{L}{3,10})\.? (\d{1,2}), (\d{4}),? ${TIME}$`, 'iu');
const OFFSET = /^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/;

function offsetMinutes(zone: string): number | null {
  const hours = ZONE_HOURS[zone];
  if (hours !== undefined) return hours * 60;
  const match = OFFSET.exec(zone);
  if (!match) return null;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
}

/** Devuelve el instante en ISO 8601, o `null` si no se puede interpretar sin adivinar. */
export function parseHtmlDate(text: string): string | null {
  // Google separa la hora de «p.m.» con un espacio estrecho (U+202F).
  const clean = text.replace(/\s+/g, ' ').trim();
  let day: string | undefined, month: string | undefined, rest: (string | undefined)[];
  const dayFirst = DAY_FIRST.exec(clean);
  if (dayFirst) [, day, month, ...rest] = dayFirst;
  else {
    const monthFirst = MONTH_FIRST.exec(clean);
    if (!monthFirst) return null;
    [, month, day, ...rest] = monthFirst;
  }
  const [year, hour, minute, second, half, zone = ''] = rest;

  const monthIndex = MONTHS[(month ?? '').slice(0, 3).toLowerCase()];
  const offset = offsetMinutes(zone);
  if (monthIndex === undefined || offset === null) return null;

  let hours = Number(hour);
  if (half) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (half.toLowerCase() === 'p' ? 12 : 0);
  }
  if (hours > 23 || Number(minute) > 59 || Number(second) > 59 || Math.abs(offset) > 14 * 60) return null;

  const local = new Date(Date.UTC(Number(year), monthIndex, Number(day), hours, Number(minute), Number(second)));
  // Date.UTC convierte el 31 de febrero en marzo en vez de rechazarlo.
  if (local.getUTCDate() !== Number(day)) return null;
  return new Date(local.getTime() - offset * 60_000).toISOString();
}
