import { describe, expect, it } from 'vitest';
import { PROFILES } from '../fixtures/profiles.ts';
import { toTakeoutJson } from '../fixtures/synthetic.ts';
import { analyzeHistory } from '../src/core/analytics/analyze.ts';
import { buildEvidencePack } from '../src/core/insights/evidence-pack.ts';
import { importTakeout } from '../src/core/sources/youtube/import-takeout.ts';
import { normalizeHistory } from '../src/core/sources/youtube/normalize.ts';
import { createDemoFile } from '../src/ui/demo.ts';
import { buildSlides, jokeAfterFigure, roastText } from '../src/ui/slides.ts';
import { BASE, MUTED_OPACITY, THEMES } from '../src/ui/themes.ts';

async function packOf(source: Blob, timeZone = 'UTC') {
  const { records } = await importTakeout(source);
  return buildEvidencePack(analyzeHistory(normalizeHistory(records, 0), timeZone));
}
const profile = (name: keyof typeof PROFILES) => packOf(new Blob([toTakeoutJson(PROFILES[name]())]));
const idsOf = async (name: keyof typeof PROFILES) => buildSlides(await profile(name), 2, 0).map(({ id }) => id);

describe('pantallas del wrap', () => {
  it('la demostración reúne los siete hallazgos en la zona horaria de quien mira', async () => {
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
    const pack = await packOf(createDemoFile(), timeZone);
    expect(pack.findings).toHaveLength(7);
    const slides = buildSlides(pack, 4, 0);
    expect(slides.map(({ type }) => type)).toEqual(['totals', 'hours', ...Array.from({ length: 7 }, () => 'finding')]);
    for (const { evidence } of slides) {
      expect(evidence.items.length).toBeGreaterThan(0);
      for (const item of evidence.items) expect(Object.values(item).every((text) => text !== '' && text !== 'Sin datos')).toBe(true);
    }
  });

  it('la cifra grande es la del hecho', async () => {
    for (const slide of buildSlides(await packOf(createDemoFile(), Intl.DateTimeFormat().resolvedOptions().timeZone), 1, 0)) {
      if (slide.type !== 'finding') continue;
      expect(slide.fact).toContain(slide.figure?.value);
      const rest = jokeAfterFigure(slide);
      expect(rest).not.toContain(slide.figure?.value);
      expect([slide.figure?.value, slide.figure?.unit, rest].filter(Boolean).join(' ')).toBe(slide.joke);
    }
  });

  it('el canal principal no se repite si ya es un hallazgo', async () => {
    expect(await idsOf('devotee')).toEqual(['totals', 'hours', 'dominant_creator']);
    expect(await idsOf('controlDaytime')).toEqual(['totals', 'creator', 'hours']);
  });

  it('no enseña un canal que el detector descartó por su tema', async () => {
    const pack = await profile('controlDaytime');
    const abstention = pack.abstentions.find(({ detector }) => detector.id === 'dominant_creator');
    if (!abstention) throw new Error('Se esperaba una abstención');
    abstention.reason = 'class_not_eligible';
    expect(buildSlides(pack, 1, 0).map(({ id }) => id)).toEqual(['totals', 'hours']);
  });

  it('la hora punta coincide con el reparto', async () => {
    const hours = buildSlides(await profile('nightOwl'), 1, 0).find(({ type }) => type === 'hours');
    if (hours?.type !== 'hours') throw new Error('Falta la pantalla');
    expect(hours.buckets).toHaveLength(24);
    expect(hours.buckets[hours.peak]?.count).toBe(Math.max(...hours.buckets.map(({ count }) => count)));
    expect(hours.peak).toBeLessThan(6);
  });

  it('copia cada chiste con su hecho, y nada más', async () => {
    const slides = buildSlides(await profile('devotee'), 1, 0);
    const [finding] = slides.filter((slide) => slide.type === 'finding');
    expect(roastText(slides)).toBe(`En visto: mi historial de YouTube\n\n${finding?.fact}\n${finding?.joke}`);
  });
});

describe('contraste', () => {
  const channels = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  const luminance = (rgb: number[]) => {
    const [r = 0, g = 0, b = 0] = rgb.map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (ink: string, background: string, opacity = 1) => {
    const back = channels(background);
    const front = channels(ink).map((value, index) => value * opacity + (back[index] ?? 0) * (1 - opacity));
    const [light = 0, dark = 0] = [luminance(front), luminance(back)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
  };

  it.each([...THEMES, BASE])('$background admite texto normal, y barras atenuadas', ({ background, ink }) => {
    expect(contrast(ink, background)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink, background, 0.55)).toBeGreaterThanOrEqual(2);
  });
  it('el texto secundario se lee sobre el fondo base', () => {
    expect(contrast(BASE.ink, BASE.background, MUTED_OPACITY)).toBeGreaterThanOrEqual(4.5);
  });
});
