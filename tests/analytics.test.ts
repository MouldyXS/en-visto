import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { PROFILES } from '../fixtures/profiles.ts';
import { toTakeoutHtml, toTakeoutJson } from '../fixtures/synthetic.ts';
import { analyzeHistory } from '../src/core/analytics/analyze.ts';
import { ratioInterval } from '../src/core/analytics/interval.ts';
import { createLocalClock, formatDay, formatMonth } from '../src/core/analytics/local-time.ts';
import type { Analysis } from '../src/core/model/evidence.ts';
import type { NormalizedHistory, Play } from '../src/core/model/history.ts';
import { importTakeout } from '../src/core/sources/youtube/import-takeout.ts';
import { normalizeHistory } from '../src/core/sources/youtube/normalize.ts';

const play = (time: string, video = 'a', creator: string | null = 'x'): Play => ({
  occurredAt: Date.parse(time),
  videoId: video,
  title: `Título ${video}`,
  creator: creator === null ? null : { id: creator, name: `Canal ${creator}` },
});
const history = (...plays: Play[]): NormalizedHistory =>
  ({ plays: plays.sort((a, b) => a.occurredAt - b.occurredAt), excluded: [] });
const metric = (analysis: Analysis, id: string) => analysis.metrics.find((item) => item.id === id);
const buckets = (analysis: Analysis, id: string) =>
  Object.fromEntries(analysis.distributions.find((item) => item.id === id)?.buckets.map(({ key, count }) => [key, count]) ?? []);

async function analyzeProfile(name: keyof typeof PROFILES, format: 'json' | 'html' = 'json') {
  const records = PROFILES[name]();
  const file = new Blob([format === 'json' ? toTakeoutJson(records) : toTakeoutHtml(records)]);
  const imported = await importTakeout(file);
  return analyzeHistory(normalizeHistory(imported.records, 0), 'UTC');
}

describe('hora local', () => {
  it.each([
    ['Europe/Madrid', '2024-03-31T00:59:59Z', '2024-03-31', 1],
    ['Europe/Madrid', '2024-03-31T01:00:00Z', '2024-03-31', 3],
    ['Europe/Madrid', '2024-10-27T00:59:59Z', '2024-10-27', 2],
    ['Europe/Madrid', '2024-10-27T01:00:00Z', '2024-10-27', 2],
    ['Europe/Madrid', '2024-06-30T22:00:00Z', '2024-07-01', 0],
    ['America/New_York', '2024-03-10T06:59:59Z', '2024-03-10', 1],
    ['America/New_York', '2024-03-10T07:00:00Z', '2024-03-10', 3],
    // Cambia media hora, y no a una hora en punto UTC.
    ['Australia/Lord_Howe', '2024-04-06T14:59:59Z', '2024-04-07', 1],
    ['Australia/Lord_Howe', '2024-04-06T15:29:59Z', '2024-04-07', 1],
    ['Asia/Kathmandu', '2024-01-01T18:15:00Z', '2024-01-02', 0],
    // Samoa se saltó el 30 de diciembre de 2011.
    ['Pacific/Apia', '2011-12-30T09:59:59Z', '2011-12-29', 23],
    ['Pacific/Apia', '2011-12-30T10:00:00Z', '2011-12-31', 0],
  ])('%s, %s', (timeZone, time, day, hour) => {
    const local = createLocalClock(timeZone)(Date.parse(time));
    expect([formatDay(local.day), local.hour]).toEqual([day, hour]);
  });

  it('coincide con Intl en cualquier instante', () => {
    const zones = ['Europe/Madrid', 'America/Bogota', 'America/Santiago', 'Australia/Lord_Howe', 'Africa/Casablanca', 'America/Havana', 'Asia/Tehran', 'UTC'];
    const tools = new Map(zones.map((timeZone) => [timeZone, {
      clock: createLocalClock(timeZone),
      format: new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }),
    }]));
    fc.assert(
      fc.property(fc.constantFrom(...zones), fc.integer({ min: Date.UTC(2005, 1), max: Date.UTC(2027, 0) }), (zone, instant) => {
        const { clock, format } = tools.get(zone) ?? {};
        if (!clock || !format) throw new Error('Zona ausente');
        const parts = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, value]));
        const local = clock(instant);
        expect(formatDay(local.day)).toBe(`${parts['year']}-${parts['month']}-${parts['day']}`);
        expect(formatMonth(local.month)).toBe(`${parts['year']}-${parts['month']}`);
        expect(local.hour).toBe(Number(parts['hour']));
        expect(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][local.weekday]).toBe(parts['weekday']);
      }),
      { numRuns: 3_000 },
    );
  });

  it('rechaza una zona inexistente', () => {
    expect(() => analyzeHistory(history(), 'Marte/Olimpo')).toThrow(RangeError);
  });
});

describe('métricas con resultado conocido', () => {
  const known = {
    ...history(
      play('2024-01-01T05:59:59Z', 'a', 'x'), // lunes
      play('2024-01-01T06:00:00Z', 'a', 'x'),
      play('2024-01-02T00:00:00Z', 'a', 'y'),
      play('2024-01-02T23:59:59Z', 'b', 'x'),
      play('2024-03-03T12:00:00Z', 'b', null), // domingo
    ),
    excluded: [{ reason: 'ad' as const, count: 2 }],
  };

  it('en UTC', () => {
    const analysis = analyzeHistory(known, 'UTC');
    expect(metric(analysis, 'plays')?.value).toEqual({ type: 'count', value: 5 });
    expect(metric(analysis, 'active_days')?.value).toEqual({ type: 'count', value: 3 });
    expect(metric(analysis, 'night_share')?.value).toEqual({ type: 'ratio', numerator: 2, denominator: 5 });
    expect(metric(analysis, 'creator_share:x')).toMatchObject({
      value: { numerator: 3, denominator: 4 }, unknown: 1, entityIds: ['creator:x'], populationId: 'plays_with_known_creator',
    });
    expect(metric(analysis, 'video_days:a')?.value).toEqual({ type: 'count', value: 2 });
    expect(metric(analysis, 'video_days:b')?.value).toEqual({ type: 'count', value: 2 });
    expect(buckets(analysis, 'plays_by_hour')).toMatchObject({ '00': 1, '05': 1, '06': 1, '12': 1, '23': 1, '01': 0 });
    expect(buckets(analysis, 'plays_by_weekday')).toEqual({ 1: 2, 2: 2, 3: 0, 4: 0, 5: 0, 6: 0, 7: 1 });
    expect(buckets(analysis, 'plays_by_month')).toEqual({ '2024-01': 4, '2024-02': 0, '2024-03': 1 });
    expect(analysis.populations).toMatchObject([
      { included: 5, period: { from: '2024-01-01', to: '2024-03-03' }, excluded: [{ reason: 'ad', count: 2 }] },
      { included: 4, period: { from: '2024-01-01', to: '2024-01-02' }, excluded: [{ reason: 'ad', count: 2 }, { reason: 'no_creator', count: 1 }] },
    ]);
  });

  it('cambian de día y de hora con la zona', () => {
    const analysis = analyzeHistory(known, 'America/Bogota');
    expect(metric(analysis, 'night_share')?.value).toEqual({ type: 'ratio', numerator: 2, denominator: 5 });
    expect(buckets(analysis, 'plays_by_hour')).toMatchObject({ '00': 1, '01': 1, '19': 1, '18': 1, '07': 1 });
    // Las 00:00 UTC del día 2 son las 19:00 del día 1 en Bogotá.
    expect(metric(analysis, 'video_days:a')).toBeUndefined();
  });

  it('usa el nombre más reciente del canal', () => {
    const renamed = play('2025-01-01T00:00:00Z');
    renamed.creator = { id: 'x', name: 'Nombre nuevo' };
    const analysis = analyzeHistory(history(renamed, play('2024-01-01T00:00:00Z')), 'UTC');
    expect(analysis.entities).toContainEqual({ id: 'creator:x', kind: 'creator', label: 'Nombre nuevo' });
  });

  it('sin reproducciones no inventa proporciones', () => {
    const analysis = analyzeHistory({ plays: [], excluded: [{ reason: 'music', count: 9 }] }, 'UTC');
    expect(analysis.metrics.map(({ id, value }) => [id, value])).toEqual([
      ['plays', { type: 'count', value: 0 }],
      ['active_days', { type: 'count', value: 0 }],
    ]);
    expect(analysis.populations[0]).toMatchObject({ included: 0, period: null });
  });
});

describe('récords', () => {
  const at = (day: string, count: number, creator: string | null = 'x') =>
    Array.from({ length: count }, (_, n) => play(`${day}T10:00:${String(n).padStart(2, '0')}Z`, `${day}-${creator}-${n}`, creator));
  const analysis = analyzeHistory(history(
    ...at('2024-02-27', 1), ...at('2024-02-28', 2), ...at('2024-02-29', 3), ...at('2024-03-01', 3, 'y'),
    ...at('2024-03-03', 1, 'y'), ...at('2024-03-04', 3, 'y'), ...at('2024-03-04', 1, null),
  ), 'UTC');

  it('día con más reproducciones y día corriente', () => {
    expect(metric(analysis, 'busiest_day')).toMatchObject({ value: { value: 4 }, unit: 'plays', period: { from: '2024-03-04', to: '2024-03-04' } });
    // Por día: 1, 1, 2, 3, 3, 4. De los dos centrales, el mayor.
    expect(metric(analysis, 'median_to_busiest_day')?.value).toEqual({ type: 'ratio', numerator: 3, denominator: 4 });
  });

  it('en un empate gana el primero', () => {
    const tied = analyzeHistory(history(...at('2024-05-01', 2), ...at('2024-05-03', 2)), 'UTC');
    expect(metric(tied, 'busiest_day')?.period?.from).toBe('2024-05-01');
    expect(metric(tied, 'longest_streak')).toMatchObject({ value: { value: 1 }, period: { from: '2024-05-01', to: '2024-05-01' } });
  });

  it('racha que cruza el 29 de febrero', () => {
    expect(metric(analysis, 'longest_streak')).toMatchObject({ value: { value: 4 }, period: { from: '2024-02-27', to: '2024-03-01' } });
  });

  it('cuota de un canal en un día, sin contar lo que no tiene canal', () => {
    expect(metric(analysis, 'creator_day_share:y:2024-03-04')).toMatchObject({ value: { numerator: 3, denominator: 3 }, unknown: 1, entityIds: ['creator:y'] });
    expect(metric(analysis, 'creator_day_share:x:2024-02-27')).toBeUndefined();
  });

  it('días con actividad tras la última vez de un canal', () => {
    const days = Array.from({ length: 365 }, (_, n) => at(new Date(Date.UTC(2024, 5, 1) + n * 2 * 86_400_000).toISOString().slice(0, 10), 1, 'y'));
    const long = analyzeHistory(history(...at('2024-05-01', 2), ...days.flat()), 'UTC');
    expect(metric(long, 'days_after_creator:x')).toMatchObject({ value: { value: 365 }, period: { from: '2024-05-01', to: '2026-05-30' } });
    expect(metric(long, 'days_after_creator:y')).toBeUndefined();
  });
});

describe('propiedades', () => {
  const plays = fc.array(
    fc.record({
      occurredAt: fc.integer({ min: Date.UTC(2023, 0), max: Date.UTC(2024, 11) }),
      videoId: fc.constantFrom('a', 'b', 'c'),
      title: fc.constant(null),
      creator: fc.option(fc.constantFrom({ id: 'x', name: 'X' }, { id: 'y', name: 'Y' })),
    }),
    { maxLength: 60 },
  );

  it('todo cuadra con su población y con el total del archivo', () => {
    fc.assert(fc.property(plays, fc.constantFrom('UTC', 'Europe/Madrid', 'Asia/Kolkata'), fc.nat(9), (list, zone, ads) => {
      const analysis = analyzeHistory({ ...history(...list), excluded: [{ reason: 'ad', count: ads }] }, zone);
      for (const { included, excluded } of analysis.populations) {
        expect(included + excluded.reduce((sum, { count }) => sum + count, 0)).toBe(list.length + ads);
      }
      for (const { buckets: parts } of analysis.distributions) {
        expect(parts.reduce((sum, { count }) => sum + count, 0)).toBe(list.length);
      }
      const shares = analysis.metrics.filter((item) => item.definitionId === 'creator_share');
      const known = list.filter(({ creator }) => creator).length;
      expect(shares.reduce((sum, { value }) => sum + (value.type === 'ratio' ? value.numerator : 0), 0)).toBe(known);
      const ids = new Set(analysis.entities.map(({ id }) => id));
      for (const item of analysis.metrics) {
        expect(analysis.populations.some(({ id }) => id === item.populationId)).toBe(true);
        expect(analysis.definitions.some(({ id }) => id === item.definitionId)).toBe(true);
        expect(item.entityIds.every((id) => ids.has(id))).toBe(true);
        if (item.value.type === 'ratio') expect(item.value.numerator).toBeLessThanOrEqual(item.value.denominator);
      }
    }));
  });
});

describe('intervalo por días', () => {
  const days = (count: number, part: number, whole: number) => Array.from({ length: count }, () => ({ part, whole }));

  it('contiene la proporción observada y es reproducible', () => {
    const sample = [...days(50, 1, 10), ...days(50, 5, 10)];
    const interval = ratioInterval(sample);
    expect(interval?.low).toBeLessThan(0.3);
    expect(interval?.high).toBeGreaterThan(0.3);
    expect(ratioInterval(sample)).toEqual(interval);
  });

  it('es más ancho si la madrugada se concentra en pocos días', () => {
    const width = (sample: { part: number; whole: number }[]) => {
      const interval = ratioInterval(sample);
      return (interval?.high ?? 0) - (interval?.low ?? 0);
    };
    const steady = Array.from({ length: 100 }, (_, n) => ({ part: 2 + (n % 2), whole: 10 }));
    expect(width([...days(25, 10, 10), ...days(75, 0, 10)])).toBeGreaterThan(width(steady) * 5);
  });

  it.each([
    ['pocos días', days(29, 1, 2)],
    ['0 %', days(40, 0, 5)],
    ['100 %', days(40, 5, 5)],
  ])('no se calcula con %s', (_, sample) => {
    expect(ratioInterval(sample)).toBeNull();
  });

  it('acierta cerca del 95 % de las veces', () => {
    // Cada día tiene su propia tendencia, como en un historial real. La proporción verdadera es 0,3.
    let state = 42;
    const random = () => (state = (state * 48_271) % 2_147_483_647) / 2_147_483_647;
    let hits = 0;
    const trials = 300;
    for (let trial = 0; trial < trials; trial += 1) {
      const sample = Array.from({ length: 60 }, () => {
        const tendency = random() * 0.6;
        return { part: Array.from({ length: 10 }).filter(() => random() < tendency).length, whole: 10 };
      });
      const interval = ratioInterval(sample);
      if (interval && interval.low <= 0.3 && interval.high >= 0.3) hits += 1;
    }
    expect(hits / trials).toBeGreaterThan(0.9);
    expect(hits / trials).toBeLessThan(0.99);
  });
});

describe('perfiles sintéticos', () => {
  const share = (analysis: Analysis, id: string) => {
    const value = metric(analysis, id)?.value;
    return value?.type === 'ratio' ? value.numerator / value.denominator : Number.NaN;
  };
  const topShare = (analysis: Analysis) =>
    share(analysis, analysis.metrics.find((item) => item.definitionId === 'creator_share')?.id ?? '');

  it('cada patrón plantado aparece en su métrica', async () => {
    expect(share(await analyzeProfile('devotee'), 'creator_share:UCsynthetic0')).toBeCloseTo(0.4, 1);
    expect(share(await analyzeProfile('nightOwl'), 'night_share')).toBeCloseTo(0.6, 1);
    expect(metric(await analyzeProfile('repeater'), 'video_days:SYN00000007')?.value).toEqual({ type: 'count', value: 40 });
    expect(topShare(await analyzeProfile('scattered'))).toBeLessThan(0.02);
    expect(metric(await analyzeProfile('minimal'), 'plays')?.value).toEqual({ type: 'count', value: 6 });
  });

  it.each(['controlUniform', 'controlDaytime'] as const)('%s no contiene ninguno', async (name) => {
    const analysis = await analyzeProfile(name);
    expect(topShare(analysis)).toBeLessThan(0.05);
    expect(analysis.metrics.some((item) => item.definitionId === 'video_days')).toBe(false);
    expect(metric(analysis, 'night_share')?.interval?.low ?? 0).toBeLessThan(0.25);
  });

  it('da el mismo análisis desde JSON y desde HTML', async () => {
    expect(await analyzeProfile('nightOwl', 'html')).toEqual(await analyzeProfile('nightOwl'));
  });
});
