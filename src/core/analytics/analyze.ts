import type { Analysis, Distribution, Entity, Metric, Population } from '../model/evidence.ts';
import type { NormalizedHistory } from '../model/history.ts';
import { DEFINITIONS, type DefinitionId } from './definitions.ts';
import { INTERVAL_METHOD, ratioInterval } from './interval.ts';
import { createLocalClock, formatDay, formatMonth } from './local-time.ts';

/** Provisional. Canales y vídeos que se conservan en el resultado. */
const TOP_ENTITIES = 10;
/** Un vídeo en un solo día no es recurrente. */
const MIN_RECURRENT_DAYS = 2;
/**
 * Días con actividad que deben pasar sin un canal para tenerlo en cuenta. Con un mínimo bajo, los
 * canales más vistos con ausencias cortas llenan la lista y ocultan los abandonos de verdad.
 */
const MIN_DAYS_AFTER = 365;
/** Un canal acapara un día si le corresponde al menos esta parte. */
const BINGE_SHARE = 0.5;
/** La madrugada va de las 00:00 a las 05:59. */
const NIGHT_END_HOUR = 6;
/** Mayor que cualquier número de día, para unir vídeo y día en una sola clave numérica. */
const DAY_KEY_SPAN = 100_000;

interface Tally {
  count: number;
  label: string | null;
  creatorName?: string;
}

/** Los empates se resuelven por identificador, para que el resultado sea reproducible. */
function top<T extends Tally>(tallies: Map<string, T>, minimum: number): [string, T][] {
  return [...tallies]
    .filter(([, { count }]) => count >= minimum)
    .sort(([idA, a], [idB, b]) => b.count - a.count || (idA < idB ? -1 : 1))
    .slice(0, TOP_ENTITIES);
}

/**
 * Cuota de un canal quitando el mes que más la reduce, para saber si depende de uno solo.
 * `null` si no hay al menos dos meses.
 */
function shareWithoutPeak(
  creatorMonths: Map<number, number>,
  allMonths: Map<number, number>,
): { numerator: number; denominator: number } | null {
  if (allMonths.size < 2) return null;
  const sum = (counts: Map<number, number>) => [...counts.values()].reduce((total, count) => total + count, 0);
  const creatorTotal = sum(creatorMonths);
  const total = sum(allMonths);
  const [lowest] = [...allMonths]
    .map(([month, count]) => ({ numerator: creatorTotal - (creatorMonths.get(month) ?? 0), denominator: total - count }))
    .sort((a, b) => a.numerator / a.denominator - b.numerator / b.denominator);
  return lowest ?? null;
}

/** Primer tramo más largo de días consecutivos. Los días llegan ordenados y sin repetir. */
function longestStreak(days: number[]): { from: number; to: number } | null {
  let best: { from: number; to: number } | null = null;
  let from = days[0];
  for (const [index, day] of days.entries()) {
    if (from === undefined || days[index - 1] !== day - 1) from = day;
    if (!best || day - from > best.to - best.from) best = { from, to: day };
  }
  return best;
}

const ascending = (values: Iterable<number>) => [...values].sort((a, b) => a - b);

const bucketsOf = (counts: number[], key: (index: number) => string) =>
  counts.map((count, index) => ({ key: key(index), count }));

/** Calcula todas las métricas. Lanza `RangeError` si la zona horaria no existe. */
export function analyzeHistory({ plays, excluded }: NormalizedHistory, timeZone: string): Analysis {
  const localTime = createLocalClock(timeZone);
  const hours = new Array<number>(24).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  const months = new Map<number, number>();
  const days = new Map<number, { part: number; whole: number }>();
  const creators = new Map<string, Tally & { index: number; lastDay: number; months: Map<number, number> }>();
  const creatorMonths = new Map<number, number>();
  const videos = new Map<string, Tally & { index: number }>();
  const videoDays = new Set<number>();
  const creatorDays = new Map<number, { id: string; day: number; count: number }>();
  const knownDays = new Map<number, number>();
  let withCreator = 0;
  let night = 0;

  // Van de la más antigua a la más reciente: el último nombre visto es el vigente.
  for (const { occurredAt, videoId, title, creator } of plays) {
    const { day, hour, weekday, month } = localTime(occurredAt);
    const isNight = hour < NIGHT_END_HOUR;
    hours[hour] = (hours[hour] ?? 0) + 1;
    weekdays[weekday] = (weekdays[weekday] ?? 0) + 1;
    months.set(month, (months.get(month) ?? 0) + 1);
    if (isNight) night += 1;

    const today = days.get(day) ?? { part: 0, whole: 0 };
    today.whole += 1;
    if (isNight) today.part += 1;
    days.set(day, today);

    if (creator) {
      withCreator += 1;
      knownDays.set(day, (knownDays.get(day) ?? 0) + 1);
      const tally = creators.get(creator.id) ??
        { count: 0, label: null, index: creators.size, lastDay: day, months: new Map<number, number>() };
      tally.count += 1;
      tally.label = creator.name;
      tally.lastDay = Math.max(tally.lastDay, day);
      tally.months.set(month, (tally.months.get(month) ?? 0) + 1);
      creatorMonths.set(month, (creatorMonths.get(month) ?? 0) + 1);
      creators.set(creator.id, tally);
      const creatorDay = creatorDays.get(tally.index * DAY_KEY_SPAN + day) ?? { id: creator.id, day, count: 0 };
      creatorDay.count += 1;
      creatorDays.set(tally.index * DAY_KEY_SPAN + day, creatorDay);
    }

    const video = videos.get(videoId) ?? { count: 0, label: null, index: videos.size };
    const videoDay = video.index * DAY_KEY_SPAN + day;
    if (!videoDays.has(videoDay)) {
      videoDays.add(videoDay);
      video.count += 1;
    }
    video.label = title ?? video.label;
    if (creator) video.creatorName = creator.name;
    videos.set(videoId, video);
  }

  const total = plays.length;
  const unknownCreator = total - withCreator;
  const activeDays = ascending(days.keys());
  const activeKnownDays = ascending(knownDays.keys());
  const periodOf = (from: number, to: number) =>
    from > to ? null : { from: formatDay(from), to: formatDay(to) };

  const populations: Population[] = [
    {
      id: 'plays',
      rule: 'Reproducciones de vídeo en YouTube, sin anuncios, música ni duplicados',
      included: total,
      excluded,
      period: periodOf(activeDays[0] ?? Infinity, activeDays.at(-1) ?? -Infinity),
    },
    {
      id: 'plays_with_known_creator',
      rule: 'Reproducciones de vídeo en YouTube con canal conocido, sin anuncios, música ni duplicados',
      included: withCreator,
      excluded: unknownCreator > 0 ? [...excluded, { reason: 'no_creator', count: unknownCreator }] : excluded,
      period: periodOf(activeKnownDays[0] ?? Infinity, activeKnownDays.at(-1) ?? -Infinity),
    },
  ];

  const metric = (
    definitionId: DefinitionId,
    fields: Pick<Metric, 'value' | 'unit'> & Partial<Metric>,
  ): Metric => ({
    id: definitionId,
    definitionId,
    populationId: 'plays',
    basis: 'derived',
    unknown: 0,
    entityIds: [],
    ...fields,
  });

  const metrics = [
    metric('plays', { value: { type: 'count', value: total }, unit: 'plays' }),
    metric('active_days', { value: { type: 'count', value: activeDays.length }, unit: 'days' }),
  ];
  const entities: Entity[] = [];

  // Sin reproducciones no hay proporción que calcular.
  if (total > 0) {
    // El orden de los días afecta al remuestreo, así que se fija.
    const interval = ratioInterval(activeDays.map((day) => days.get(day) ?? { part: 0, whole: 0 }));
    metrics.push(metric('night_share', {
      value: { type: 'ratio', numerator: night, denominator: total },
      unit: 'ratio',
      ...(interval && { interval: { ...interval, method: INTERVAL_METHOD } }),
    }));
    const middle = Math.ceil(activeDays.length / 2);
    for (const [half, halfDays] of [['first', activeDays.slice(0, middle)], ['second', activeDays.slice(middle)]] as const) {
      if (halfDays.length === 0) continue;
      const sum = (key: 'part' | 'whole') => halfDays.reduce((count, day) => count + (days.get(day)?.[key] ?? 0), 0);
      metrics.push(metric('night_share_half', {
        id: `night_share_half:${half}`,
        value: { type: 'ratio', numerator: sum('part'), denominator: sum('whole') },
        unit: 'ratio',
      }));
    }
  }
  const addCreator = (id: string, label: string | null) => {
    const entityId = `creator:${id}`;
    if (!entities.some((entity) => entity.id === entityId)) entities.push({ id: entityId, kind: 'creator', label });
    return entityId;
  };
  const addCreatorShare = (id: string, { count, label }: Tally) => {
    const entityId = addCreator(id, label);
    if (metrics.some((item) => item.id === `creator_share:${id}`)) return entityId;
    metrics.push(metric('creator_share', {
      id: `creator_share:${id}`,
      populationId: 'plays_with_known_creator',
      value: { type: 'ratio', numerator: count, denominator: withCreator },
      unit: 'ratio',
      unknown: unknownCreator,
      entityIds: [entityId],
    }));
    return entityId;
  };
  for (const [id, tally] of top(creators, 1)) {
    const entityId = addCreatorShare(id, tally);
    const robust = shareWithoutPeak(tally.months, creatorMonths);
    if (robust) {
      metrics.push(metric('creator_share_without_peak', {
        id: `creator_share_without_peak:${id}`,
        populationId: 'plays_with_known_creator',
        value: { type: 'ratio', ...robust },
        unit: 'ratio',
        unknown: unknownCreator,
        entityIds: [entityId],
      }));
    }
  }

  const daySpan = (from: number, to: number) => ({ from: formatDay(from), to: formatDay(to) });
  const streak = longestStreak(activeDays);
  if (streak) {
    metrics.push(metric('longest_streak', {
      value: { type: 'count', value: streak.to - streak.from + 1 },
      unit: 'days',
      period: daySpan(streak.from, streak.to),
    }));
    const wholeOf = (day: number) => days.get(day)?.whole ?? 0;
    const busiest = activeDays.reduce((best, day) => (wholeOf(day) > wholeOf(best) ? day : best));
    const counts = ascending([...days.values()].map(({ whole }) => whole));
    metrics.push(
      metric('busiest_day', {
        value: { type: 'count', value: wholeOf(busiest) },
        unit: 'plays',
        period: daySpan(busiest, busiest),
      }),
      // Con un número par de días se toma el mayor de los dos centrales: es entero y no exagera la diferencia.
      metric('median_to_busiest_day', {
        value: { type: 'ratio', numerator: counts[Math.floor(counts.length / 2)] ?? 0, denominator: wholeOf(busiest) },
        unit: 'ratio',
      }),
    );
  }

  const binges = new Map<string, Tally & { id: string; day: number }>();
  for (const { id, day, count } of creatorDays.values()) {
    if (count < BINGE_SHARE * (knownDays.get(day) ?? 0)) continue;
    binges.set(`${id}:${formatDay(day)}`, { id, day, count, label: creators.get(id)?.label ?? null });
  }
  for (const [key, { id, day, count, label }] of top(binges, 2)) {
    const known = knownDays.get(day) ?? 0;
    metrics.push(metric('creator_day_share', {
      id: `creator_day_share:${key}`,
      populationId: 'plays_with_known_creator',
      value: { type: 'ratio', numerator: count, denominator: known },
      unit: 'ratio',
      unknown: (days.get(day)?.whole ?? 0) - known,
      period: daySpan(day, day),
      entityIds: [addCreator(id, label)],
    }));
  }

  // Sin enlace, un canal que cambia de nombre parecería abandonado, así que solo valen los identificados.
  const position = new Map(activeKnownDays.map((day, index) => [day, index]));
  const daysAfter = (day: number) => activeKnownDays.length - 1 - (position.get(day) ?? 0);
  const gone = new Map([...creators].filter(([id, { lastDay }]) => !id.startsWith('name:') && daysAfter(lastDay) >= MIN_DAYS_AFTER));
  for (const [id, tally] of top(gone, 2)) {
    metrics.push(metric('days_after_creator', {
      id: `days_after_creator:${id}`,
      populationId: 'plays_with_known_creator',
      value: { type: 'count', value: daysAfter(tally.lastDay) },
      unit: 'days',
      unknown: unknownCreator,
      period: daySpan(tally.lastDay, activeKnownDays.at(-1) ?? tally.lastDay),
      entityIds: [addCreatorShare(id, tally)],
    }));
  }

  for (const [id, { count, label, creatorName }] of top(videos, MIN_RECURRENT_DAYS)) {
    const entityId = `video:${id}`;
    entities.push({ id: entityId, kind: 'video', label, ...(creatorName !== undefined && { creatorName }) });
    metrics.push(metric('video_days', {
      id: `video_days:${id}`,
      value: { type: 'count', value: count },
      unit: 'days',
      entityIds: [entityId],
    }));
  }

  const distribution = (id: string, buckets: Distribution['buckets']): Distribution => ({
    id,
    definitionId: 'plays_by_time' satisfies DefinitionId,
    populationId: 'plays',
    basis: 'derived',
    buckets,
  });
  const firstMonth = Math.min(...months.keys());
  const monthCount = months.size === 0 ? 0 : Math.max(...months.keys()) - firstMonth + 1;

  return {
    timeZone,
    definitions: [...DEFINITIONS],
    populations,
    metrics,
    distributions: [
      distribution('plays_by_hour', bucketsOf(hours, (hour) => String(hour).padStart(2, '0'))),
      distribution('plays_by_weekday', bucketsOf(weekdays, (weekday) => String(weekday + 1))),
      distribution('plays_by_month', Array.from({ length: monthCount }, (_, index) => ({
        key: formatMonth(firstMonth + index),
        count: months.get(firstMonth + index) ?? 0,
      }))),
    ],
    entities,
  };
}
