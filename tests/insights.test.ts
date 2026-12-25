import { describe, expect, it } from 'vitest';
import { PROFILES } from '../fixtures/profiles.ts';
import { toTakeoutJson } from '../fixtures/synthetic.ts';
import { analyzeHistory } from '../src/core/analytics/analyze.ts';
import { looksMusical, looksSensitive } from '../src/core/insights/eligibility.ts';
import { buildEvidencePack } from '../src/core/insights/evidence-pack.ts';
import type { Play } from '../src/core/model/history.ts';
import { importTakeout } from '../src/core/sources/youtube/import-takeout.ts';
import { normalizeHistory } from '../src/core/sources/youtube/normalize.ts';

const DAY = 86_400_000;
const START = Date.UTC(2024, 0, 1);

async function packOf(name: keyof typeof PROFILES) {
  const { records } = await importTakeout(new Blob([toTakeoutJson(PROFILES[name]())]));
  return buildEvidencePack(analyzeHistory(normalizeHistory(records, 0), 'UTC'));
}

interface Options {
  days: number;
  perDay: number | ((day: number) => number);
  /** El id también sirve de nombre. */
  hour?: (day: number, index: number) => number;
  creator?: (day: number, index: number) => string | null;
  video?: (day: number, index: number) => string | null;
  title?: string;
}
function packFrom({ days, perDay, hour = () => 12, creator = (d, i) => `c${(d * 7 + i) % 50}`, video = () => null, title }: Options) {
  const plays: Play[] = [];
  for (let day = 0; day < days; day += 1) {
    for (let index = 0; index < (typeof perDay === 'number' ? perDay : perDay(day)); index += 1) {
      const id = creator(day, index);
      plays.push({
        occurredAt: START + day * DAY + hour(day, index) * 3_600_000 + index * 1_000,
        videoId: video(day, index) ?? `v${day}-${index}`,
        title: title ?? 'Un vídeo cualquiera',
        creator: id === null ? null : { id, name: `Canal ${id}` },
      });
    }
  }
  plays.sort((a, b) => a.occurredAt - b.occurredAt);
  return buildEvidencePack(analyzeHistory({ plays, excluded: [] }, 'UTC'));
}
const outcome = (pack: ReturnType<typeof packFrom>, detector: string) =>
  pack.findings.some(({ id }) => id === detector) ? 'finding' : pack.abstentions.find((item) => item.detector.id === detector)?.reason;

describe('perfiles', () => {
  it.each([
    ['devotee', 'dominant_creator'],
    ['nightOwl', 'night_activity'],
    ['repeater', 'recurrent_video'],
    ['marathoner', 'busiest_day'],
    ['binger', 'creator_binge'],
    ['streaker', 'longest_streak'],
    ['deserter', 'abandoned_creator'],
  ] as const)('%s activa solo %s', async (profile, detector) => {
    const pack = await packOf(profile);
    expect(pack.findings.map(({ id }) => id)).toEqual([detector]);
    expect(pack.abstentions).toHaveLength(6);
  });

  it.each(['scattered', 'minimal', 'eternalBeginner', 'controlUniform', 'controlDaytime'] as const)(
    '%s no activa ninguno y explica por qué',
    async (profile) => {
      const pack = await packOf(profile);
      expect(pack.findings).toEqual([]);
      expect(pack.abstentions.map(({ detector }) => detector.id)).toEqual([
        'dominant_creator', 'recurrent_video', 'night_activity', 'busiest_day', 'creator_binge', 'longest_streak', 'abandoned_creator',
      ]);
      for (const { required, observed } of pack.abstentions) expect(required && observed).toBeTruthy();
    },
  );
});

describe('canal dominante', () => {
  const favorite = (share: number) => (day: number, index: number) => (index < share ? 'fan' : `c${(day * 7 + index) % 50}`);

  it.each([
    ['pocas reproducciones', { days: 19, perDay: 10, creator: favorite(5) }, 'small_sample'],
    ['cuota baja', { days: 100, perDay: 10, creator: favorite(1) }, 'weak_effect'],
    ['cuota que roza el umbral', { days: 100, perDay: 100, creator: favorite(15) }, 'unstable'],
    ['cuota suficiente', { days: 100, perDay: 10, creator: favorite(2) }, 'finding'],
    ['un solo mes con datos', { days: 25, perDay: 10, creator: favorite(5) }, 'unstable'],
    ['demasiados sin canal', { days: 100, perDay: 10, creator: (_: number, i: number) => (i < 5 ? 'fan' : i < 8 ? null : 'otro') }, 'low_coverage'],
    ['un mes intenso diluido en muchos', { days: 300, perDay: 10, creator: (d: number, i: number) => (d < 31 ? 'fan' : `c${(d * 7 + i) % 50}`) }, 'weak_effect'],
    ['un mes intenso que supera el umbral', { days: 120, perDay: 10, creator: (d: number, i: number) => (d < 31 ? 'fan' : `c${(d * 7 + i) % 50}`) }, 'unstable'],
  ])('%s', (_, options, expected) => {
    expect(outcome(packFrom(options), 'dominant_creator')).toBe(expected);
  });

  // La interfaz enseña el canal principal aunque no dé para un hallazgo, salvo que se descarte por esto.
  it.each([['de sobra', 5], ['de menos', 1]])('descarta un canal de tema sensible con cuota %s', (_, share) => {
    const pack = packFrom({ days: 100, perDay: 10, creator: (day, index) => (index < share ? 'sobre la ansiedad' : `c${(day * 7 + index) % 50}`) });
    expect(outcome(pack, 'dominant_creator')).toBe('class_not_eligible');
  });
});

describe('vídeo recurrente', () => {
  const repeated = (days: number) => (day: number, index: number) => (index === 0 && day < days ? 'fijo' : null);

  it.each([
    ['ninguno', 0, undefined, 'weak_effect'],
    ['cuatro días', 4, undefined, 'weak_effect'],
    ['cinco días, justo en el umbral', 5, undefined, 'unstable'],
    ['seis días', 6, undefined, 'finding'],
    ['seis días de música', 6, 'Canción (Official Video)', 'class_not_eligible'],
    ['seis días de un tema sensible', 6, 'Cómo superar la ansiedad', 'class_not_eligible'],
  ])('%s', (_, days, title, expected) => {
    const pack = packFrom({ days: 30, perDay: 5, video: repeated(days), ...(title !== undefined && { title }) });
    expect(outcome(pack, 'recurrent_video')).toBe(expected);
  });

  it('no revela en la abstención el contenido que ha descartado', () => {
    const pack = packFrom({ days: 30, perDay: 5, video: repeated(9), title: 'Vivir con depresión' });
    expect(JSON.stringify(pack.abstentions)).not.toMatch(/depresi/i);
  });
});

describe('actividad nocturna', () => {
  it.each([
    ['pocos días', { days: 29, perDay: 10, hour: () => 2 }, 'small_sample'],
    ['lo esperado por azar', { days: 120, perDay: 24, hour: (_: number, i: number) => i }, 'unstable'],
    ['muy poca', { days: 120, perDay: 10, hour: (_: number, i: number) => (i < 1 ? 3 : 15) }, 'weak_effect'],
    ['la mitad de madrugada', { days: 120, perDay: 10, hour: (d: number, i: number) => (i < 4 + (d % 3) ? 3 : 15) }, 'finding'],
    ['solo la primera mitad', { days: 120, perDay: 10, hour: (d: number, i: number) => (d < 60 && i < 9 ? 3 : 15) }, 'unstable'],
  ])('%s', (_, options, expected) => {
    expect(outcome(packFrom(options), 'night_activity')).toBe(expected);
  });
});

describe('día récord', () => {
  const peak = (plays: number, usual: number) => ({ days: 60, perDay: (day: number) => (day === 30 ? plays : usual) });

  it.each([
    ['pocos días', { days: 29, perDay: (day: number) => (day === 5 ? 200 : 5) }, 'small_sample'],
    ['pocas reproducciones', peak(99, 5), 'weak_effect'],
    ['roza el umbral', peak(109, 5), 'unstable'],
    ['supera el umbral', peak(110, 5), 'finding'],
    ['muchas, pero como cualquier otro día', peak(200, 120), 'weak_effect'],
    ['apenas el triple de lo corriente', peak(180, 60), 'unstable'],
  ])('%s', (_, options, expected) => {
    expect(outcome(packFrom(options), 'busiest_day')).toBe(expected);
  });
});

describe('atracón de un canal', () => {
  const binge = (own: number, all: number, id = 'fan', unknown = 0) => ({
    days: 40,
    perDay: (day: number) => (day === 20 ? all : 5),
    creator: (day: number, index: number) => (day !== 20 ? `c${day * 7 + index}` : index < own ? id : index < all - unknown ? `c${index}` : null),
  });

  it.each([
    ['pocos vídeos', binge(19, 19), 'weak_effect'],
    ['roza el umbral', binge(21, 21), 'unstable'],
    ['suficientes', binge(22, 22), 'finding'],
    ['suficientes, pero menos de la mitad del día', binge(30, 61), 'weak_effect'],
    ['justo la mitad del día', binge(30, 60), 'unstable'],
    ['demasiados sin canal', binge(30, 60, 'fan', 25), 'low_coverage'],
    ['canal de música', binge(30, 30, 'Artista - Topic'), 'class_not_eligible'],
    ['tema sensible', binge(30, 30, 'sobre la ansiedad'), 'class_not_eligible'],
  ])('%s', (_, options, expected) => {
    expect(outcome(packFrom(options), 'creator_binge')).toBe(expected);
  });

  it('si el mayor no es apto, usa el siguiente', () => {
    const pack = packFrom({
      days: 40,
      perDay: (day) => (day === 10 ? 50 : day === 20 ? 30 : 5),
      creator: (day, index) => (day === 10 ? 'Artista - Topic' : day === 20 ? 'fan' : `c${day * 7 + index}`),
    });
    expect(pack.findings.find(({ id }) => id === 'creator_binge')?.atoms[0].canonicalText)
      .toBe('El 21 de enero de 2024 constan 30 reproducciones registradas de «Canal fan».');
  });
});

describe('racha de días', () => {
  it.each([
    ['corta', 179, 'weak_effect'],
    ['roza el umbral', 197, 'unstable'],
    ['suficiente', 198, 'finding'],
  ])('%s', (_, days, expected) => {
    expect(outcome(packFrom({ days, perDay: 1 }), 'longest_streak')).toBe(expected);
  });

  it('un solo día sin nada la corta', () => {
    expect(outcome(packFrom({ days: 300, perDay: (day) => (day === 150 ? 0 : 2) }), 'longest_streak')).toBe('weak_effect');
  });
});

describe('canal abandonado', () => {
  const leaves = (plays: number, after: number, id = 'fan') => ({
    days: plays + after, perDay: 2, creator: (day: number, index: number) => (index === 0 && day < plays ? id : `c${day % 90}`),
  });

  it.each([
    ['pocas reproducciones', leaves(49, 500), 'weak_effect'],
    ['roza el mínimo de reproducciones', leaves(54, 500), 'unstable'],
    ['poco tiempo después', leaves(60, 300), 'weak_effect'],
    ['roza el tiempo mínimo', leaves(60, 401), 'unstable'],
    ['abandonado', leaves(60, 402), 'finding'],
    ['tema sensible', leaves(60, 402, 'sobre la ansiedad'), 'class_not_eligible'],
  ])('%s', (_, options, expected) => {
    expect(outcome(packFrom(options), 'abandoned_creator')).toBe(expected);
  });

  it('no lo ocultan canales más vistos con ausencias cortas', () => {
    const pack = packFrom({
      days: 600, perDay: 20,
      creator: (day, index) => (index === 0 && day < 60 ? 'fan' : index < 13 && day < 500 ? `popular${index}` : `c${day % 90}`),
    });
    expect(pack.findings.find(({ id }) => id === 'abandoned_creator')?.atoms[0].entityIds).toEqual(['creator:fan']);
  });

  it('no cuenta el tiempo sin actividad: quien falta es la persona, no el canal', () => {
    const pack = packFrom({
      days: 900, perDay: (day) => (day < 60 || day > 850 ? 2 : 0), creator: (day, index) => (index === 0 && day < 60 ? 'fan' : `c${day % 90}`),
    });
    expect(outcome(pack, 'abandoned_creator')).toBe('weak_effect');
  });

  it('no usa canales sin enlace, porque un cambio de nombre parecería un abandono', () => {
    expect(outcome(packFrom(leaves(60, 402, 'name:fan')), 'abandoned_creator')).toBe('weak_effect');
  });
});

describe('filtros de contenido', () => {
  const entity = (label: string, creatorName = 'Canal') => ({ id: 'video:x', kind: 'video' as const, label, creatorName });

  it.each(['Tema (Lyrics)', 'Tema feat. Alguien', 'Tema - Videoclip oficial', 'Tema | Audio Oficial'])('música: %s', (title) => {
    expect(looksMusical(entity(title))).toBe(true);
  });
  it('música por el canal', () => {
    expect(looksMusical(entity('Tema', 'Artista - Topic'))).toBe(true);
    expect(looksMusical(entity('Tema', 'ArtistaVEVO'))).toBe(true);
  });
  it.each(['Cómo montar un armario', 'Reparar un grifo en casa', 'Letras del alfabeto griego'])('no es música: %s', (title) => {
    expect(looksMusical(entity(title))).toBe(false);
  });
  it.each(['Vivir con ansiedad', 'Educación sexual', 'Debate de las elecciones', 'Los síntomas del cáncer'])('sensible: %s', (title) => {
    expect(looksSensitive(entity(title))).toBe(true);
  });
  it.each(['Cómo hacer pan', 'El sexto sentido explicado', 'Partida rápida de ajedrez', 'Adiós al verano'])('no es sensible: %s', (title) => {
    expect(looksSensitive(entity(title))).toBe(false);
  });
});
