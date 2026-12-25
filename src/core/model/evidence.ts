// Contrato del plan v3, sección 6, con los cambios de los ADR 0008, 0009 y 0012.
import type { Exclusion } from './history.ts';

/** De más firme a más débil. Un resultado hereda la naturaleza más débil de sus datos. */
export type Basis = 'observed' | 'derived' | 'estimated';

/** Sobre qué registros se calcula una métrica. */
export interface Population {
  id: string;
  rule: string;
  included: number;
  excluded: Exclusion[];
  /** Fechas locales, inclusive; `null` si no hay registros. */
  period: { from: string; to: string } | null;
}

export interface MetricDefinition {
  id: string;
  version: number;
  meaning: string;
  formula: string;
  doesNotMean: string[];
}

export type MetricValue =
  | { type: 'count'; value: number }
  /** Sin porcentaje guardado, para que no pueda discrepar de sus partes. */
  | { type: 'ratio'; numerator: number; denominator: number };

export interface Metric {
  id: string;
  definitionId: string;
  populationId: string;
  value: MetricValue;
  unit: 'plays' | 'days' | 'ratio';
  basis: Basis;
  /** Reproducciones sin el dato necesario. */
  unknown: number;
  /** Fechas locales a las que se limita, inclusive, si no abarca toda la población. */
  period?: { from: string; to: string };
  interval?: { low: number; high: number; method: string };
  entityIds: string[];
}

/** Recuento por intervalos, sin huecos: suma siempre `included` de su población. */
export interface Distribution {
  id: string;
  definitionId: string;
  populationId: string;
  basis: Basis;
  buckets: { key: string; count: number }[];
}

export interface Entity {
  id: string;
  kind: 'creator' | 'video';
  /** `null` si Takeout no da el nombre. */
  label: string | null;
  /** Solo en vídeos: canal que lo publica, si consta. */
  creatorName?: string;
}

export interface Analysis {
  timeZone: string;
  definitions: MetricDefinition[];
  populations: Population[];
  metrics: Metric[];
  distributions: Distribution[];
  entities: Entity[];
}

/** Qué cifra de una métrica se compara con el umbral. */
export type Measure = 'value' | 'interval_low' | 'numerator' | 'denominator' | 'unknown_share';

export interface Premise {
  metricId: string;
  measure: Measure;
  op: '>=' | '<=';
  threshold: number;
}

/** Afirmación mínima. El texto lo escribe el código, nunca una plantilla ni un modelo. */
export interface AtomicClaim {
  id: string;
  predicate: 'share_of' | 'count_of' | 'recurs_over' | 'occurs_during' | 'ends_at';
  metricIds: [string, ...string[]];
  entityIds: string[];
  modality: 'fact';
  canonicalText: string;
  /** Formas aprobadas de decir lo mismo. La primera es la canónica. */
  realizations: [Realization, ...Realization[]];
}

export interface Realization {
  id: string;
  text: string;
}

export interface Finding {
  id: string;
  detector: { id: DetectorId; version: number };
  kind: 'observed_pattern';
  premises: Premise[];
  atoms: [AtomicClaim, ...AtomicClaim[]];
  limitations: string[];
  /** Otras explicaciones posibles. */
  alternatives: string[];
}

export type DetectorId =
  | 'dominant_creator' | 'recurrent_video' | 'night_activity'
  | 'busiest_day' | 'creator_binge' | 'longest_streak' | 'abandoned_creator';

export interface Abstention {
  detector: { id: DetectorId; version: number };
  reason: 'small_sample' | 'low_coverage' | 'weak_effect' | 'unstable' | 'class_not_eligible';
  required: string;
  observed: string;
}

export interface EvidencePack extends Analysis {
  schemaVersion: { major: 3; minor: number };
  engineVersion: string;
  source: 'youtube';
  findings: Finding[];
  abstentions: Abstention[];
}

/** Lee la cifra que usa una premisa; `null` si la métrica no la tiene. */
export function measureOf({ value, unknown, interval }: Metric, measure: Measure): number | null {
  if (measure === 'interval_low') return interval?.low ?? null;
  if (value.type === 'count') return measure === 'value' ? value.value : null;
  if (measure === 'numerator') return value.numerator;
  if (measure === 'denominator') return value.denominator;
  if (measure === 'unknown_share') return unknown / (value.denominator + unknown);
  return value.numerator / value.denominator;
}

export function isMet({ op, threshold }: Premise, observed: number | null): boolean {
  return observed !== null && (op === '>=' ? observed >= threshold : observed <= threshold);
}
