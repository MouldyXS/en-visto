// Calidad del clasificador frente a las etiquetas humanas (plan v3, sección 17).
import { createRandom } from '../src/core/analytics/random.ts';
import { TOPICS } from '../src/core/model/topics.ts';
import { classify } from '../src/core/topics/classify.ts';
import type { HumanTopic, Label, Labels, PilotItem } from './labels.ts';

const RESAMPLES = 1_000;
const SEED = 17;

export interface Interval { low: number; high: number }

export interface ClassReport {
  id: string;
  predicted: number;
  actual: number;
  /** `null` si no hay casos con los que calcularlo. */
  precision: number | null;
  precisionInterval: Interval | null;
  recall: number | null;
  recallInterval: Interval | null;
  f1: number | null;
}

interface Case { channel: string; weight: number; predicted: boolean; actual: boolean }

/** Ponderadas: el piloto contiene más títulos de unas clases que de otras a propósito. */
function rates(cases: Iterable<Case>): { precision: number | null; recall: number | null } {
  let hits = 0;
  let predicted = 0;
  let actual = 0;
  for (const item of cases) {
    if (item.predicted) predicted += item.weight;
    if (item.actual) actual += item.weight;
    if (item.predicted && item.actual) hits += item.weight;
  }
  return { precision: predicted > 0 ? hits / predicted : null, recall: actual > 0 ? hits / actual : null };
}

/** Remuestrea canales enteros, porque los títulos de un mismo canal se parecen. */
function intervals(cases: Case[]): { precision: Interval | null; recall: Interval | null } {
  const channels = [...Map.groupBy(cases, ({ channel }) => channel).values()];
  const random = createRandom(SEED);
  const samples: { precision: number[]; recall: number[] } = { precision: [], recall: [] };
  for (let sample = 0; sample < RESAMPLES; sample += 1) {
    const drawn = Array.from(channels, () => channels[Math.floor(random() * channels.length)] ?? []).flat();
    const { precision, recall } = rates(drawn);
    if (precision !== null) samples.precision.push(precision);
    if (recall !== null) samples.recall.push(recall);
  }
  const toInterval = (values: number[]): Interval | null => {
    values.sort((a, b) => a - b);
    const low = values[Math.floor(values.length * 0.025)];
    const high = values[Math.ceil(values.length * 0.975) - 1];
    return low === undefined || high === undefined ? null : { low, high };
  };
  return { precision: toInterval(samples.precision), recall: toInterval(samples.recall) };
}

export function evaluate(items: PilotItem[], labels: Labels) {
  const rows = items.flatMap((item) => {
    const label = labels[item.id];
    return label ? [{ item, label, guess: classify(item.title, item.channel) }] : [];
  });
  type Row = (typeof rows)[number];

  const reportOf = (
    id: string,
    some: { row: Row; weight: number }[],
    isPredicted: (row: Row) => boolean,
    isActual: (label: Label) => boolean,
  ): ClassReport => {
    const cases = some.map(({ row, weight }): Case => ({
      channel: row.item.channel, weight, predicted: isPredicted(row), actual: isActual(row.label),
    }));
    const { precision, recall } = rates(cases);
    const { precision: precisionInterval, recall: recallInterval } = intervals(cases);
    return {
      id,
      predicted: cases.filter(({ predicted }) => predicted).length,
      actual: cases.filter(({ actual }) => actual).length,
      precision,
      precisionInterval,
      recall,
      recallInterval,
      f1: precision !== null && recall !== null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : null,
    };
  };

  // Los temas se miden en la muestra general, con pesos. Los atributos son tan raros en ella que se
  // miden sobre todo el piloto y sin pesos: su recall solo vale para títulos como los buscados.
  const general = rows.flatMap((row) => (row.item.weight === null ? [] : [{ row, weight: row.item.weight }]));
  const all = rows.map((row) => ({ row, weight: 1 }));

  const confusion = new Map<string, number>();
  for (const { label, guess } of rows) {
    const key = `${label.topic}>${guess.topic ?? 'none'}`;
    confusion.set(key, (confusion.get(key) ?? 0) + 1);
  }
  const sum = (some: typeof general) => some.reduce((total, { weight }) => total + weight, 0);
  return {
    labelled: rows.length,
    coverage: general.length > 0 ? sum(general.filter(({ row }) => row.guess.topic !== null)) / sum(general) : null,
    unsure: rows.filter(({ label }) => label.topic === 'unsure').length,
    classes: [
      ...TOPICS.map((topic) => reportOf(topic, general, ({ guess }) => guess.topic === topic, (label) => label.topic === topic)),
      reportOf('introductory', all, ({ guess }) => guess.introductory, (label) => label.introductory),
      reportOf('sleepAdvice', all, ({ guess }) => guess.sleepAdvice, (label) => label.sleepAdvice),
    ],
    /** Clave `etiqueta humana>predicción`. */
    confusion,
  };
}

/** Acuerdo entre dos series: por tema, y kappa de Cohen para descontar el azar. */
export function agreement(first: Labels, second: Labels) {
  const pairs = Object.entries(first).flatMap(([id, { topic }]): [HumanTopic, HumanTopic][] =>
    (second[id] ? [[topic, second[id].topic]] : []));
  if (pairs.length === 0) return null;
  const share = (count: number) => count / pairs.length;
  const topics = [...new Set(pairs.flat())];
  const observed = share(pairs.filter(([a, b]) => a === b).length);
  const expected = topics.reduce((total, topic) =>
    total + share(pairs.filter(([a]) => a === topic).length) * share(pairs.filter(([, b]) => b === topic).length), 0);
  return {
    compared: pairs.length,
    observed,
    kappa: expected === 1 ? 1 : (observed - expected) / (1 - expected),
    /** Por tema: veces que coinciden entre las que alguien lo eligió. */
    byTopic: topics.map((topic) => {
      const chosen = pairs.filter(([a, b]) => a === topic || b === topic);
      return { topic, agreed: chosen.filter(([a, b]) => a === b).length, chosen: chosen.length };
    }),
  };
}
