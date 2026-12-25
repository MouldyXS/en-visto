import type { DetectorId, EvidencePack, Finding, Metric } from '../model/evidence.ts';
import { formatCount, formatShare } from '../model/format.ts';

/** Hueco de una plantilla. Quien redacta nunca escribe la cifra: la pone el código. */
export const FIGURE_SLOT = '{cifra}';

type Style = 'percent' | 'days' | 'plays';
const STYLES: Record<DetectorId, Style> = {
  dominant_creator: 'percent',
  recurrent_video: 'days',
  night_activity: 'percent',
  busiest_day: 'plays',
  creator_binge: 'plays',
  longest_streak: 'days',
  abandoned_creator: 'plays',
};

export interface Figure {
  value: string;
  /** Vacía en los porcentajes, que ya la llevan. */
  unit: '' | 'días' | 'reproducciones';
}

function write({ value }: Metric, style: Style): Figure | null {
  if (style === 'percent') return value.type === 'ratio' ? { value: formatShare(value.numerator, value.denominator), unit: '' } : null;
  const amount = value.type === 'ratio' ? value.numerator : value.value;
  return { value: formatCount(amount), unit: style === 'days' ? 'días' : 'reproducciones' };
}

/** La cifra de la que se ríe el remate, separada de su unidad. Sale de la métrica, no del texto del hecho. */
export function figurePartsOf(finding: Finding, pack: EvidencePack): Figure | null {
  const metric = pack.metrics.find(({ id }) => id === finding.atoms[0].metricIds[0]);
  return metric ? write(metric, STYLES[finding.detector.id]) : null;
}

/** «40 días» o «40 %». */
export function figureOf(finding: Finding, pack: EvidencePack): string | null {
  const parts = figurePartsOf(finding, pack);
  return parts && [parts.value, parts.unit].filter(Boolean).join(' ');
}

/** Sin cifra, el hueco se queda y el Guard rechaza el texto. */
export const fillFigure = (text: string, figure: string | null): string =>
  figure === null ? text : text.replaceAll(FIGURE_SLOT, figure);
