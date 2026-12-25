/** Historiales inventados. Nada de aquí procede de una persona real. */

export interface SyntheticRecord {
  header?: string;
  title?: string;
  titleUrl?: string;
  subtitles?: { name: string; url?: string }[];
  time?: string;
  products?: string[];
  details?: { name: string }[];
  activityControls?: string[];
}

export const syntheticVideoId = (n: number) => `SYN${String(n).padStart(8, '0')}`;
export const watchUrl = (n: number) => `https://www.youtube.com/watch?v=${syntheticVideoId(n)}`;

const START = Date.UTC(2024, 0, 1);
const STEP_MS = 7 * 60 * 1000;

export function syntheticRecord(n: number, overrides: Partial<SyntheticRecord> = {}): SyntheticRecord {
  const channel = n % 40;
  return {
    header: 'YouTube',
    title: `Watched Vídeo inventado número ${n}: ${(n * 2654435761 % 4294967296).toString(36)}`,
    titleUrl: watchUrl(n),
    subtitles: [
      { name: `Canal inventado ${channel}`, url: `https://www.youtube.com/channel/UCsynthetic${channel}` },
    ],
    time: new Date(START + n * STEP_MS).toISOString(),
    products: ['YouTube'],
    activityControls: ['YouTube watch history'],
    ...overrides,
  };
}

export const syntheticHistory = (count: number) =>
  Array.from({ length: count }, (_, n) => syntheticRecord(n));

/** Google escribe "=" como \u003d dentro de su JSON. */
export const toTakeoutJson = (records: unknown) =>
  JSON.stringify(records, null, 2).replaceAll('=', '\\u003d');

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');

/** «22 dic 2026, 5:43:34 p.m. GMT-03:00», con el espacio estrecho que usa Google. */
export function spanishDate(iso: string): string {
  const local = new Date(Date.parse(iso) - 3 * 3_600_000);
  const hours = local.getUTCHours();
  const pad = (value: number) => String(value).padStart(2, '0');
  const time = `${hours % 12 || 12}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}`;
  return `${local.getUTCDate()} ${MONTHS[local.getUTCMonth()]} ${local.getUTCFullYear()}, ${time}\u202f${hours < 12 ? 'a' : 'p'}.m. GMT-03:00`;
}

/** Copia la estructura observada en un export real en español, con contenido inventado. */
export function toTakeoutHtml(records: SyntheticRecord[], formatDate = spanishDate): string {
  const link = (url: string | undefined, text: string) =>
    url === undefined ? escapeHtml(text) : `<a href="${escapeHtml(url)}">${escapeHtml(text)}</a>`;
  const cells = records.map(({ header = '', title = '', titleUrl, subtitles = [], time = '', details = [] }) => {
    const verb = titleUrl === undefined ? '' : (/^Watched /.exec(title)?.[0] ?? '');
    const lines = [verb + link(titleUrl, title.slice(verb.length)), ...subtitles.map(({ name, url }) => link(url, name)), formatDate(time)];
    const extra = details.map(({ name }) => `<b>Detalles:</b><br>&emsp;${escapeHtml(name)}<br>`).join('');
    return `<div class="outer-cell mdl-cell mdl-cell--12-col mdl-shadow--2dp"><div class="mdl-grid"><div class="header-cell mdl-cell mdl-cell--12-col"><p class="mdl-typography--title">${escapeHtml(header)}<br></p></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1">${lines.join('<br>')}<br></div><div class="content-cell mdl-cell mdl-cell--6-col mdl-typography--body-1 mdl-typography--text-right"></div><div class="content-cell mdl-cell mdl-cell--12-col mdl-typography--caption"><b>Productos:</b><br>&emsp;YouTube<br>${extra}<b>¿Por qué se grabó esta actividad?</b><br>&emsp;Se guardó esta actividad.&nbsp;Puedes controlarla <a href="https://myaccount.google.com/activitycontrols">aquí</a>.</div></div></div>`;
  });
  return `<html><head><title>Historial</title><style>.mdl-grid{\r\ndisplay:flex}</style></head><body><div class="mdl-grid">${cells.join('')}</div></body></html>`;
}
