// Contenido del wrap, sin React: qué pantallas hay y qué prueba acompaña a cada una.
import type { Distribution, EvidencePack, Finding, Metric } from '../core/model/evidence.ts';
import { formatCount, formatDate, quoteLabel } from '../core/model/format.ts';
import type { Intensity, RoastLine } from '../core/model/roast.ts';
import { composeRoast, segmentText } from '../core/roast/compose.ts';
import { figurePartsOf, type Figure } from '../core/roast/figure.ts';

export interface EvidenceItem {
  data: string;
  formula: string;
  population: string;
  period: string;
  doesNotMean: string;
}

export interface Evidence {
  items: EvidenceItem[];
  limitations: string[];
  alternatives: string[];
}

interface Base {
  id: string;
  title: string;
  evidence: Evidence;
}
export type TotalsSlide = Base & { type: 'totals'; figure: Figure; text: string };
export type CreatorSlide = Base & { type: 'creator'; name: string; text: string };
export type HoursSlide = Base & { type: 'hours'; peak: number; buckets: Distribution['buckets']; text: string };
export type FindingSlide = Base & { type: 'finding'; figure: Figure | null; fact: string; joke: string | null };
export type Slide = TotalsSlide | CreatorSlide | HoursSlide | FindingSlide;

export const FINDING_TITLES: Record<Finding['detector']['id'], string> = {
  dominant_creator: 'Un solo canal',
  recurrent_video: 'Otra vez el mismo vídeo',
  night_activity: 'De madrugada',
  busiest_day: 'Tu día récord',
  creator_binge: 'El atracón',
  longest_streak: 'La racha',
  abandoned_creator: 'El canal abandonado',
};

type Period = { from: string; to: string } | null | undefined;
export const periodText = (period: Period) => {
  if (!period) return 'Sin datos';
  return period.from === period.to ? formatDate(period.from) : `Del ${formatDate(period.from)} al ${formatDate(period.to)}`;
};

const percent = (value: number) => `${(value * 100).toLocaleString('es', { maximumFractionDigits: 1 })} %`;

function dataText({ value, unit, interval }: Metric): string {
  if (value.type === 'count') return `${formatCount(value.value)} ${unit === 'days' ? 'días' : 'reproducciones registradas'}`;
  const margin = interval ? `; margen de error del ${percent(interval.low)} al ${percent(interval.high)}` : '';
  return `${formatCount(value.numerator)} de ${formatCount(value.denominator)}${margin}`;
}

function evidenceItem(pack: EvidencePack, definitionId: string, populationId: string, data: string, period?: Period): EvidenceItem {
  const definition = pack.definitions.find(({ id }) => id === definitionId);
  const population = pack.populations.find(({ id }) => id === populationId);
  return {
    data,
    formula: definition?.formula ?? '',
    population: population?.rule ?? '',
    period: periodText(period ?? population?.period),
    doesNotMean: definition?.doesNotMean.join('; ') ?? '',
  };
}
const metricItem = (pack: EvidencePack, metric: Metric) =>
  evidenceItem(pack, metric.definitionId, metric.populationId, dataText(metric), metric.period);
const plain = (items: EvidenceItem[]): Evidence => ({ items, limitations: [], alternatives: [] });

function totalsSlide(pack: EvidencePack): TotalsSlide[] {
  const plays = pack.populations.find(({ id }) => id === 'plays');
  const activeDays = pack.metrics.find(({ id }) => id === 'active_days');
  if (!plays?.period || activeDays?.value.type !== 'count') return [];
  const days = activeDays.value.value;
  return [{
    type: 'totals',
    id: 'totals',
    title: 'Esto es lo que hay',
    figure: { value: formatCount(plays.included), unit: 'reproducciones' },
    text: `Registradas en ${formatCount(days)} ${days === 1 ? 'día' : 'días'} con actividad. ${periodText(plays.period)}.`,
    evidence: plain([
      evidenceItem(pack, 'plays', 'plays', `${formatCount(plays.included)} reproducciones registradas`),
      metricItem(pack, activeDays),
    ]),
  }];
}

/** Solo si ningún hallazgo habla ya de él, y nunca con un canal que el detector descartó por su tema. */
function creatorSlide(pack: EvidencePack): CreatorSlide[] {
  const isTaken = pack.findings.some(({ detector }) => detector.id === 'dominant_creator');
  const isUnfit = pack.abstentions.some(({ detector, reason }) => detector.id === 'dominant_creator' && reason === 'class_not_eligible');
  const share = pack.metrics.find(({ definitionId }) => definitionId === 'creator_share');
  const label = pack.entities.find(({ id }) => id === share?.entityIds[0])?.label;
  if (isTaken || isUnfit || !label || share?.value.type !== 'ratio') return [];
  return [{
    type: 'creator',
    id: 'creator',
    title: 'El canal que más se repite',
    name: quoteLabel(label).slice(1, -1),
    text: `${formatCount(share.value.numerator)} de tus ${formatCount(share.value.denominator)} reproducciones registradas con canal conocido.`,
    evidence: plain([metricItem(pack, share)]),
  }];
}

export const hourRange = (hour: number | string) => `entre las ${String(hour).padStart(2, '0')}:00 y las ${String(hour).padStart(2, '0')}:59`;

function hoursSlide(pack: EvidencePack): HoursSlide[] {
  const hours = pack.distributions.find(({ id }) => id === 'plays_by_hour');
  if (!hours) return [];
  const counts = hours.buckets.map(({ count }) => count);
  const max = Math.max(...counts);
  if (max <= 0) return [];
  const peak = counts.indexOf(max);
  return [{
    type: 'hours',
    id: 'hours',
    title: 'Tu hora punta',
    peak,
    buckets: hours.buckets,
    text: `${formatCount(max)} reproducciones registradas ${hourRange(peak)}. Ninguna otra hora tiene más.`,
    evidence: {
      ...plain([evidenceItem(pack, hours.definitionId, hours.populationId, `${formatCount(max)} reproducciones registradas ${hourRange(peak)}`)]),
      limitations: ['Usa la zona horaria de este navegador; los viajes no se detectan.'],
    },
  }];
}

const textOf = (line: RoastLine, finding: Finding, type: 'fact' | 'hyperbole') =>
  line.segments.filter((segment) => segment.type === type).map((segment) => segmentText(segment, finding)).join(' ');

function findingSlide(pack: EvidencePack, line: RoastLine): FindingSlide[] {
  const finding = pack.findings.find(({ id }) => id === line.findingId);
  if (!finding) return [];
  const ids = finding.atoms.flatMap(({ metricIds }) => metricIds);
  return [{
    type: 'finding',
    id: finding.id,
    title: FINDING_TITLES[finding.detector.id],
    figure: figurePartsOf(finding, pack),
    fact: textOf(line, finding, 'fact'),
    joke: textOf(line, finding, 'hyperbole') || null,
    evidence: {
      items: pack.metrics.filter(({ id }) => ids.includes(id)).map((metric) => metricItem(pack, metric)),
      limitations: finding.limitations,
      alternatives: finding.alternatives,
    },
  }];
}

export function buildSlides(pack: EvidencePack, intensity: Intensity, variant: number): Slide[] {
  return [
    ...totalsSlide(pack),
    ...creatorSlide(pack),
    ...hoursSlide(pack),
    ...composeRoast(pack, intensity, variant).flatMap((line) => findingSlide(pack, line)),
  ];
}

/** El remate sin la cifra con la que empieza: en su pantalla ya la dice, en grande, el titular. */
export function jokeAfterFigure({ figure, joke }: FindingSlide): string | null {
  const opening = figure && [figure.value, figure.unit].filter(Boolean).join(' ');
  return opening && joke?.startsWith(`${opening} `) ? joke.slice(opening.length + 1) : joke;
}

/** Lo que se copia al terminar. Cada remate va junto a su hecho. */
export const roastText = (slides: Slide[]): string => [
  'En visto: mi historial de YouTube',
  ...slides.flatMap((slide) => (slide.type === 'finding' ? [[slide.fact, slide.joke].filter(Boolean).join('\n')] : [])),
].join('\n\n');
