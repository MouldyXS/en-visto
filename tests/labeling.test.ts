import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { decodeLabels, encodeLabels, type HumanTopic, type Labels, type PilotItem } from '../labeling/labels.ts';
import { agreement, evaluate } from '../labeling/metrics.ts';

const label = (topic: HumanTopic) => ({ topic, introductory: false, sleepAdvice: false });
const item = (id: string, title: string, weight: number | null = 1): PilotItem =>
  ({ id, title, channel: `Canal ${id}`, language: 'es', stratum: 'es:prueba', weight });

describe('texto de etiquetas', () => {
  const labels: Labels = {
    '002': { topic: 'self_improvement', introductory: true, sleepAdvice: true },
    '001': label('gaming'),
  };

  it('conserva las etiquetas al ir y volver', () => {
    const text = encodeLabels('a', labels);
    expect(text).toBe('serie:a 001V 002Dis');
    expect(decodeLabels(text)).toEqual({ series: 'a', labels });
  });

  it.each(['001V', 'serie:a 001X', 'serie:a 1V', 'serie:a 001V 001P'])('rechaza «%s»', (text) => {
    expect(() => decodeLabels(text)).toThrow();
  });
});

describe('métricas', () => {
  const items = [item('001', 'Minecraft uno'), item('002', 'Minecraft dos'), item('003', 'Partida inventada', 4), item('004', 'Receta de pan', 4)];
  const report = evaluate(items, { '001': label('gaming'), '002': label('other'), '003': label('gaming'), '004': label('other') });
  const gaming = report.classes.find(({ id }) => id === 'gaming');

  it('pondera la precisión y el recall con el peso de cada título', () => {
    expect(gaming).toMatchObject({ predicted: 2, actual: 2, precision: 1 / 2, recall: 1 / 5 });
    expect(report.coverage).toBe(2 / 10);
  });

  it('da un intervalo que contiene el valor', () => {
    expect(gaming?.precisionInterval?.low).toBeLessThanOrEqual(1 / 2);
    expect(gaming?.precisionInterval?.high).toBeGreaterThanOrEqual(1 / 2);
  });

  it('no inventa cifras de una clase sin casos', () => {
    expect(report.classes.find(({ id }) => id === 'science')).toMatchObject({ predicted: 0, actual: 0, precision: null, recall: null, f1: null });
  });

  it('cuenta como error clasificar lo que una persona no sabe clasificar', () => {
    const { classes } = evaluate([item('001', 'Minecraft uno')], { '001': label('unsure') });
    expect(classes.find(({ id }) => id === 'gaming')?.precision).toBe(0);
  });
});

it('mide los temas solo en la muestra general y los atributos en todo el piloto', () => {
  const items = [item('001', 'Minecraft uno'), item('002', 'Minecraft desde cero', null)];
  const { classes } = evaluate(items, { '001': label('gaming'), '002': { ...label('gaming'), introductory: true } });
  expect(classes.find(({ id }) => id === 'gaming')).toMatchObject({ predicted: 1, precision: 1 });
  expect(classes.find(({ id }) => id === 'introductory')).toMatchObject({ predicted: 1, actual: 1, precision: 1, recall: 1 });
});

describe('acuerdo entre series', () => {
  it('descuenta el azar', () => {
    const first = { '001': label('gaming'), '002': label('gaming'), '003': label('other'), '004': label('other') };
    const second = { ...first, '002': label('other') };
    expect(agreement(first, second)).toMatchObject({ compared: 4, observed: 0.75, kappa: 0.5 });
  });

  it('no compara series sin títulos en común', () => {
    expect(agreement({ '001': label('gaming') }, { '002': label('gaming') })).toBeNull();
  });
});

describe('piloto', () => {
  const pilot = JSON.parse(readFileSync('datasets/pilot.json', 'utf8')) as PilotItem[];

  it('tiene 200 títulos distintos, mitad en cada idioma y uno por canal', () => {
    expect(pilot).toHaveLength(200);
    expect(new Set(pilot.map(({ title }) => title)).size).toBe(200);
    expect(new Set(pilot.map(({ channel }) => channel)).size).toBe(200);
    expect(pilot.filter(({ language }) => language === 'es')).toHaveLength(100);
    expect(new Set(pilot.map(({ id }) => id)).size).toBe(200);
  });
});
