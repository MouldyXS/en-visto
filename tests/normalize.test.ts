import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { syntheticHistory, syntheticRecord, syntheticVideoId, type SyntheticRecord } from '../fixtures/synthetic.ts';
import type { ActivityRecord } from '../src/core/model/activity.ts';
import { normalizeHistory } from '../src/core/sources/youtube/normalize.ts';
import { parseRecord } from '../src/core/sources/youtube/record.ts';

const activity = (record: SyntheticRecord): ActivityRecord => {
  const parsed = parseRecord(record, 65_536);
  if (!parsed.ok) throw new Error(parsed.reason);
  return parsed.record;
};
const normalize = (records: SyntheticRecord[], invalid = 0) => normalizeHistory(records.map(activity), invalid);
const without = (n: number, ...keys: (keyof SyntheticRecord)[]): SyntheticRecord =>
  Object.fromEntries(Object.entries(syntheticRecord(n)).filter(([key]) => !keys.includes(key as keyof SyntheticRecord)));

describe('normalizeHistory', () => {
  it('da a cada registro excluido un único motivo', () => {
    const { plays, excluded } = normalize([
      ...syntheticHistory(5),
      syntheticRecord(0),
      syntheticRecord(10, { details: [{ name: 'De los anuncios de Google' }] }),
      syntheticRecord(11, { titleUrl: 'https://www.youtube.com/post/inventado' }),
      without(12, 'titleUrl', 'subtitles'),
      syntheticRecord(13, { titleUrl: 'https://music.youtube.com/watch?v=SYN00000013' }),
      syntheticRecord(14, { header: 'YouTube Music' }),
      // Anuncio y música a la vez: solo cuenta como anuncio.
      syntheticRecord(15, { header: 'YouTube Music', details: [{ name: 'From Google Ads' }] }),
    ], 3);
    expect(plays).toHaveLength(5);
    expect(excluded).toEqual([
      { reason: 'invalid_record', count: 3 },
      { reason: 'ad', count: 2 },
      { reason: 'no_video', count: 2 },
      { reason: 'music', count: 2 },
      { reason: 'duplicate', count: 1 },
    ]);
  });

  it('cuenta una repetición posterior, pero no el mismo instante', () => {
    const time = '2024-05-01T10:00:00Z';
    const { plays } = normalize([
      syntheticRecord(1, { time }),
      syntheticRecord(1, { time: '2024-05-01T12:00:00+02:00' }),
      syntheticRecord(1, { time: '2024-05-01T10:00:01Z' }),
      syntheticRecord(2, { time }),
    ]);
    expect(plays.map((play) => play.videoId)).toEqual([1, 2, 1].map(syntheticVideoId));
  });

  it('completa un duplicado con los datos del otro', () => {
    const { plays } = normalize([without(1, 'subtitles', 'title'), syntheticRecord(1)]);
    expect(plays[0]).toMatchObject({ title: expect.stringContaining('Vídeo inventado'), creator: { name: 'Canal inventado 1' } });
  });

  it.each([
    ['Watched Un vídeo', 'Un vídeo'],
    ['Has visto Un vídeo', 'Un vídeo'],
    ['Un vídeo que Has visto', 'Un vídeo que Has visto'],
    ['Has visto https://www.youtube.com/watch?v=SYN00000001', null],
    ['Has visto https://ejemplo.invalid explicado', 'https://ejemplo.invalid explicado'],
    ['Has visto ', null],
  ])('interpreta el título %j', (title, expected) => {
    expect(normalize([syntheticRecord(1, { title })]).plays[0]?.title).toBe(expected);
  });

  it('identifica por su nombre un canal sin identificador', () => {
    const { plays } = normalize([syntheticRecord(1, { subtitles: [{ name: 'Canal' }] })]);
    expect(plays[0]?.creator).toEqual({ id: 'name:Canal', name: 'Canal' });
  });

  it('cuadra siempre y no depende del orden', () => {
    const record = fc.record({
      n: fc.integer({ min: 0, max: 6 }),
      kind: fc.constantFrom('video', 'ad', 'post', 'music'),
    }).map(({ n, kind }) => syntheticRecord(n, {
      ...(kind === 'ad' && { details: [{ name: 'From Google Ads' }] }),
      ...(kind === 'post' && { titleUrl: 'https://www.youtube.com/post/x' }),
      ...(kind === 'music' && { header: 'YouTube Music' }),
    }));
    const shuffled = fc.array(record, { maxLength: 40 }).chain((records) =>
      fc.tuple(fc.constant(records), fc.shuffledSubarray(records, { minLength: records.length })));
    fc.assert(fc.property(shuffled, fc.nat(5), ([records, reordered], invalid) => {
      const result = normalize(records, invalid);
      const excluded = result.excluded.reduce((sum, { count }) => sum + count, 0);
      expect(result.plays.length + excluded).toBe(records.length + invalid);
      expect(normalize(reordered, invalid)).toEqual(result);
    }));
  });
});
