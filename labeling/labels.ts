// Formato de las etiquetas humanas (docs/guia-etiquetado.md).
import type { Topic } from '../src/core/model/topics.ts';

/** Título público del piloto. `stratum` y `weight` indican cómo se eligió; quien etiqueta no los ve. */
export interface PilotItem {
  id: string;
  title: string;
  channel: string;
  language: 'es' | 'en';
  stratum: string;
  /** Cuántos títulos de la muestra general representa; `null` si viene de una búsqueda dirigida. */
  weight: number | null;
}

export type HumanTopic = Topic | 'other' | 'unsure';

export interface Label {
  topic: HumanTopic;
  introductory: boolean;
  sleepAdvice: boolean;
}

export const TOPIC_CODES = {
  programming: 'P', science: 'C', news: 'A', gaming: 'V', entertainment: 'E', self_improvement: 'D', sports: 'T',
  other: 'O', unsure: 'N',
} as const satisfies Record<HumanTopic, string>;

export const TOPIC_NAMES: Record<HumanTopic, string> = {
  programming: 'Programación y software',
  science: 'Ciencia y educación',
  news: 'Actualidad y política',
  gaming: 'Videojuegos',
  entertainment: 'Comedia y entretenimiento',
  self_improvement: 'Desarrollo personal',
  sports: 'Deporte',
  other: 'Otro',
  unsure: 'No se sabe',
};

export type Labels = Record<string, Label>;

/** Texto corto para pegar en el chat: `serie:a 001P 002Vi 003Ds…`, sin títulos. */
export function encodeLabels(series: string, labels: Labels): string {
  const codes = Object.entries(labels)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, { topic, introductory, sleepAdvice }]) =>
      `${id}${TOPIC_CODES[topic]}${introductory ? 'i' : ''}${sleepAdvice ? 's' : ''}`);
  return [`serie:${series}`, ...codes].join(' ');
}

export function decodeLabels(text: string): { series: string; labels: Labels } {
  const [head = '', ...codes] = text.trim().split(/\s+/);
  const series = /^serie:(\w+)$/.exec(head)?.[1];
  if (series === undefined) throw new Error('Falta «serie:» al principio');
  const labels: Labels = {};
  for (const code of codes) {
    const match = /^(\d{3})([A-Z])(i?)(s?)$/.exec(code);
    const topic = (Object.keys(TOPIC_CODES) as HumanTopic[]).find((key) => TOPIC_CODES[key] === match?.[2]);
    const id = match?.[1];
    if (id === undefined || topic === undefined) throw new Error(`Etiqueta no reconocida: ${code}`);
    if (labels[id]) throw new Error(`Etiqueta repetida: ${id}`);
    labels[id] = { topic, introductory: match?.[3] === 'i', sleepAdvice: match?.[4] === 's' };
  }
  return { series, labels };
}
