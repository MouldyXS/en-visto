// Compara el clasificador con las etiquetas humanas. Uso: npm run label:report
import { readFile } from 'node:fs/promises';
import { decodeLabels, TOPIC_NAMES, type HumanTopic, type PilotItem } from '../labeling/labels.ts';
import { agreement, evaluate, type Interval } from '../labeling/metrics.ts';
import { TOPICS } from '../src/core/model/topics.ts';

const items = JSON.parse(await readFile('datasets/pilot.json', 'utf8')) as PilotItem[];
const lines = (await readFile('datasets/pilot-labels.txt', 'utf8')).split('\n').filter((line) => line.startsWith('serie:'));
const series = lines.map(decodeLabels);

const percent = (value: number | null) => (value === null ? '—' : `${Math.round(value * 100)} %`);
const range = (interval: Interval | null) => (interval ? ` (${percent(interval.low)}–${percent(interval.high)})` : '');

for (const { series: name, labels } of series) {
  const { labelled, coverage, unsure, classes, confusion } = evaluate(items, labels);
  console.log(`\nSerie ${name}: ${labelled} de ${items.length} etiquetados; ${unsure} «No se sabe»; cobertura estimada ${percent(coverage)}`);
  console.table(Object.fromEntries(classes.map((item) => [item.id, {
    predichos: item.predicted,
    reales: item.actual,
    precisión: percent(item.precision) + range(item.precisionInterval),
    recall: percent(item.recall) + range(item.recallInterval),
    F1: percent(item.f1),
  }])));
  console.log('Filas: etiqueta humana. Columnas: predicción.');
  console.table(Object.fromEntries((Object.keys(TOPIC_NAMES) as HumanTopic[]).map((topic) => [topic,
    Object.fromEntries([...TOPICS, 'none'].map((guess) => [guess, confusion.get(`${topic}>${guess}`) ?? 0]))])));
}

const [first, second] = series;
const agreed = first && second ? agreement(first.labels, second.labels) : null;
if (agreed) {
  console.log(`\nAcuerdo entre series: ${percent(agreed.observed)} de ${agreed.compared}; kappa ${agreed.kappa.toFixed(2)}`);
  console.table(Object.fromEntries(agreed.byTopic.map(({ topic, ...counts }) => [topic, counts])));
}
console.log('\nEs un piloto: sirve para corregir la guía y calcular el tamaño de la prueba, no para dar por apta una clase.');
