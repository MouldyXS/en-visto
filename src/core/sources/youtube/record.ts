import { z } from 'zod';
import type { ActivityRecord } from '../../model/activity.ts';
import type { RejectionReason } from '../../model/import.ts';

// Campos según el esquema de Google; falta contrastarlos con un export real.
// Los campos desconocidos se ignoran; uno conocido con otro tipo invalida el registro.
const takeoutRecord = z.object({
  time: z.string(),
  title: z.string().optional(),
  titleUrl: z.string().optional(),
  header: z.string().optional(),
  subtitles: z.array(z.object({ name: z.string(), url: z.string().optional() })).optional(),
  details: z.array(z.object({ name: z.string() })).optional(),
});

// Sin zona horaria el instante es ambiguo, así que se exige "Z" o un desfase.
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const CHANNEL_PATH = /^\/channel\/([A-Za-z0-9_-]+)/;

function parseUrl(value: string | undefined): URL | null {
  return value !== undefined && URL.canParse(value) ? new URL(value) : null;
}

function surfaceOf(url: URL | null): ActivityRecord['surface'] {
  if (!url) return null;
  if (url.hostname === 'music.youtube.com') return 'youtube_music';
  if (/^((www|m)\.)?youtube\.com$/.test(url.hostname) || url.hostname === 'youtu.be') return 'youtube';
  return 'other';
}

function videoIdOf(url: URL | null): string | null {
  const surface = surfaceOf(url);
  if (!url || surface === null || surface === 'other') return null;
  const [, first = '', second = ''] = url.pathname.split('/');
  const candidate =
    url.hostname === 'youtu.be' ? first
    : first === 'shorts' ? second
    : first === 'watch' ? (url.searchParams.get('v') ?? '')
    : '';
  return VIDEO_ID.test(candidate) ? candidate : null;
}

export type ParsedRecord = { ok: true; record: ActivityRecord } | { ok: false; reason: RejectionReason };

export function parseRecord(value: unknown, maxFieldLength: number): ParsedRecord {
  const parsed = takeoutRecord.safeParse(value);
  if (!parsed.success) return { ok: false, reason: 'invalid_shape' };

  const { time, title, titleUrl, header, subtitles = [], details = [] } = parsed.data;
  const texts = [title, titleUrl, header, ...subtitles.flatMap((s) => [s.name, s.url]), ...details.map((d) => d.name)];
  if (texts.some((text) => text !== undefined && text.length > maxFieldLength)) {
    return { ok: false, reason: 'field_too_long' };
  }

  const occurredAt = ISO_INSTANT.test(time) ? Date.parse(time) : Number.NaN;
  if (Number.isNaN(occurredAt)) return { ok: false, reason: 'invalid_time' };

  const url = parseUrl(titleUrl);
  const channel = subtitles[0];
  return {
    ok: true,
    record: {
      occurredAt,
      rawTitle: title ?? null,
      videoId: videoIdOf(url),
      channel: channel
        ? { id: parseUrl(channel.url)?.pathname.match(CHANNEL_PATH)?.[1] ?? null, name: channel.name }
        : null,
      surface: surfaceOf(url),
      header: header ?? null,
      details: details.map((detail) => detail.name),
    },
  };
}
