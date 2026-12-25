import type { ActivityRecord } from '../../model/activity.ts';
import type { ExclusionReason, NormalizedHistory, Play } from '../../model/history.ts';

/** Lo que Google antepone al título, en los idiomas conocidos. */
const TITLE_PREFIX = /^(Has visto|Watched)\s+/;

function titleOf({ rawTitle, videoId }: ActivityRecord): string | null {
  const title = rawTitle?.replace(TITLE_PREFIX, '').trim();
  if (!title) return null;
  // Si el vídeo ya no está disponible, Google pone el enlace en lugar del título.
  const isOwnLink = videoId !== null && /^https?:\/\/\S+$/.test(title) && title.includes(videoId);
  return isOwnLink ? null : title;
}

/** Primer motivo que se cumple, para que ningún registro se descuente dos veces. */
function exclusionOf(record: ActivityRecord): 'ad' | 'no_video' | 'music' | null {
  // Google solo usa `details` para señalar anuncios, según el export observado.
  if (record.details.length > 0) return 'ad';
  if (record.videoId === null) return 'no_video';
  if (record.surface === 'youtube_music' || record.header === 'YouTube Music') return 'music';
  return null;
}

/**
 * Separa las reproducciones de vídeo del resto de la actividad.
 * El resultado no depende del orden de los registros.
 */
export function normalizeHistory(records: ActivityRecord[], invalidRecords: number): NormalizedHistory {
  const counts: Record<Exclude<ExclusionReason, 'no_creator'>, number> = {
    invalid_record: invalidRecords,
    ad: 0,
    no_video: 0,
    music: 0,
    duplicate: 0,
  };
  const seen = new Map<string, Play>();

  for (const record of records) {
    const reason = exclusionOf(record);
    if (reason !== null || record.videoId === null) {
      counts[reason ?? 'no_video'] += 1;
      continue;
    }
    const { occurredAt, videoId, channel } = record;
    const play: Play = {
      occurredAt,
      videoId,
      title: titleOf(record),
      creator: channel && { id: channel.id ?? `name:${channel.name}`, name: channel.name },
    };
    // Mismo vídeo en el mismo instante. Una repetición posterior sí cuenta.
    const key = `${videoId}@${occurredAt}`;
    const twin = seen.get(key);
    if (twin) {
      counts.duplicate += 1;
      twin.title ??= play.title;
      twin.creator ??= play.creator;
    } else {
      seen.set(key, play);
    }
  }

  const plays = [...seen.values()].sort(
    (a, b) => a.occurredAt - b.occurredAt || (a.videoId < b.videoId ? -1 : 1),
  );
  const excluded = Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([reason, count]) => ({ reason: reason as ExclusionReason, count }));
  return { plays, excluded };
}
