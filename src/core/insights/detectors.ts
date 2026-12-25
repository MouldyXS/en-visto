import {
  isMet, measureOf,
  type Abstention, type Analysis, type AtomicClaim, type DetectorId, type Entity, type Finding, type Metric, type Premise,
} from '../model/evidence.ts';
import { formatCount, formatDate, formatShare, quoteLabel } from '../model/format.ts';
import { looksMusical, looksSensitive } from './eligibility.ts';

/** Umbrales provisionales (plan v3, sección 9, y ADR 0012). */
const MIN_PLAYS = 200;
const MIN_CREATOR_SHARE = 0.15;
const MAX_UNKNOWN_CREATOR = 0.2;
const MIN_VIDEO_DAYS = 5;
const MIN_ACTIVE_DAYS = 30;
const MIN_BUSIEST_PLAYS = 100;
/** Un día corriente no puede pasar de esta parte del día récord. */
const MAX_MEDIAN_TO_BUSIEST = 1 / 3;
const MIN_BINGE_PLAYS = 20;
const MIN_BINGE_SHARE = 0.5;
/** Medio año sin fallar un día. */
const MIN_STREAK_DAYS = 180;
const MIN_ABANDONED_PLAYS = 50;
const MIN_DAYS_AFTER_CREATOR = 365;
/** Lo que ocupan 6 de 24 horas: un historial sin patrón rondaría este valor. */
const NIGHT_BASELINE = 6 / 24;
/** Un resultado que cambiaría al mover el umbral un 10 % no se da por bueno. */
const withMargin = (minimum: number) => (minimum * 11) / 10;
const withMarginBelow = (maximum: number) => (maximum * 10) / 11;

type Result = { finding: Finding } | { abstention: Abstention };
type Reason = Abstention['reason'];

interface Requirement {
  premise: Premise;
  reason: Reason;
  required: string;
  /** Umbral sin margen: superarlo por poco es inestable, no débil. */
  bareThreshold?: number;
}

const percent = (value: number) => formatShare(value, 1);

function describe(value: number | null, measure: Premise['measure'], unit: Metric['unit'] | undefined): string {
  if (value === null) return 'No se puede calcular';
  if (measure === 'numerator' || measure === 'denominator' || unit === 'days' || unit === 'plays') return formatCount(value);
  return percent(value);
}

/** Comprueba los requisitos en orden. El primero que falla da el motivo de la abstención. */
function firstFailure(analysis: Analysis, requirements: Requirement[]): Omit<Abstention, 'detector'> | null {
  for (const { premise, reason, required, bareThreshold } of requirements) {
    const metric = analysis.metrics.find(({ id }) => id === premise.metricId);
    const observed = metric ? measureOf(metric, premise.measure) : null;
    if (isMet(premise, observed)) continue;
    const almost = bareThreshold !== undefined && isMet({ ...premise, threshold: bareThreshold }, observed);
    return {
      reason: almost ? 'unstable' : reason,
      required: almost ? `${required}, con un margen del 10 %` : required,
      observed: describe(observed, premise.measure, metric?.unit),
    };
  }
  return null;
}

const atLeast = (metricId: string, measure: Premise['measure'], threshold: number): Premise =>
  ({ metricId, measure, op: '>=', threshold });

function claim(
  fields: Pick<AtomicClaim, 'id' | 'predicate' | 'metricIds'> & { entityIds?: string[] },
  canonical: string,
  alternative: string,
): AtomicClaim {
  return {
    entityIds: [],
    ...fields,
    modality: 'fact',
    canonicalText: canonical,
    realizations: [{ id: 'canonical', text: canonical }, { id: 'counts', text: alternative }],
  };
}

const entityOf = (analysis: Analysis, metric: Metric | undefined): Entity | undefined =>
  analysis.entities.find(({ id }) => id === metric?.entityIds[0]);

/** D1. Un canal concentra buena parte de las reproducciones. */
function detectDominantCreator(analysis: Analysis): Result {
  const detector = { id: 'dominant_creator', version: 1 } as const;
  const share = analysis.metrics.find(({ definitionId }) => definitionId === 'creator_share');
  const entity = entityOf(analysis, share);
  if (!share || share.value.type !== 'ratio' || !entity) {
    return { abstention: { detector, reason: 'low_coverage', required: 'Reproducciones con canal conocido', observed: 'Ninguna' } };
  }
  // Antes que el tamaño: la interfaz tampoco enseña el canal principal si se descarta por esto.
  if (looksSensitive(entity)) {
    return { abstention: { detector, reason: 'class_not_eligible', required: 'Un canal sin temas sensibles', observed: 'El canal principal no se usa para bromear' } };
  }
  const threshold = withMargin(MIN_CREATOR_SHARE);
  const requirements: Requirement[] = [
    { premise: atLeast(share.id, 'denominator', MIN_PLAYS), reason: 'small_sample', required: `Al menos ${MIN_PLAYS} reproducciones con canal conocido` },
    { premise: { metricId: share.id, measure: 'unknown_share', op: '<=', threshold: MAX_UNKNOWN_CREATOR }, reason: 'low_coverage', required: `Como mucho un ${percent(MAX_UNKNOWN_CREATOR)} sin canal` },
    { premise: atLeast(share.id, 'value', threshold), bareThreshold: MIN_CREATOR_SHARE, reason: 'weak_effect', required: `Un canal con al menos el ${percent(MIN_CREATOR_SHARE)}` },
    { premise: atLeast(share.id.replace('creator_share:', 'creator_share_without_peak:'), 'value', MIN_CREATOR_SHARE), reason: 'unstable', required: `Al menos el ${percent(MIN_CREATOR_SHARE)} aunque se quite cualquier mes` },
  ];
  const failure = firstFailure(analysis, requirements);
  if (failure) return { abstention: { detector, ...failure } };
  if (entity.label === null) throw new Error('Canal sin nombre');

  const { numerator, denominator } = share.value;
  const name = quoteLabel(entity.label);
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises: requirements.map(({ premise }) => premise),
      atoms: [claim(
        { id: 'dominant_creator:share', predicate: 'share_of', metricIds: [share.id], entityIds: [entity.id] },
        `El ${formatShare(numerator, denominator)} de tus reproducciones registradas con canal conocido es de ${name}.`,
        `De ${formatCount(denominator)} reproducciones registradas con canal conocido, ${formatCount(numerator)} son de ${name}.`,
      )],
      limitations: ['No indica preferencia ni tiempo de visualización.'],
      alternatives: ['Reproducción automática', 'Cuenta compartida'],
    },
  };
}

/** D2. Un mismo vídeo reaparece en días distintos. */
function detectRecurrentVideo(analysis: Analysis): Result {
  const detector = { id: 'recurrent_video', version: 1 } as const;
  const candidates = analysis.metrics.filter(({ definitionId }) => definitionId === 'video_days');
  const isEligible = (metric: Metric) => {
    const entity = entityOf(analysis, metric);
    return entity !== undefined && entity.label !== null && !looksMusical(entity) && !looksSensitive(entity);
  };
  const best = candidates.find(isEligible);
  const requirementFor = (metricId: string): Requirement => ({
    premise: atLeast(metricId, 'value', withMargin(MIN_VIDEO_DAYS)),
    bareThreshold: MIN_VIDEO_DAYS,
    reason: 'weak_effect',
    required: `Un mismo vídeo en al menos ${MIN_VIDEO_DAYS} días distintos`,
  });

  const [overall] = candidates;
  const requirement = requirementFor((best ?? overall)?.id ?? '');
  const failure = firstFailure(analysis, [requirement]);
  if (!overall) {
    return { abstention: { detector, reason: 'weak_effect', required: requirement.required, observed: 'Ningún vídeo se repite en días distintos' } };
  }
  const reachesOverall = firstFailure(analysis, [requirementFor(overall.id)]) === null;
  if ((failure || !best) && reachesOverall) {
    return { abstention: { detector, reason: 'class_not_eligible', required: 'Un vídeo con título, que no parezca música ni un tema sensible', observed: 'Los que más se repiten no lo cumplen' } };
  }
  if (failure) return { abstention: { detector, ...failure } };

  const entity = entityOf(analysis, best);
  if (!best || best.value.type !== 'count' || !entity || entity.label === null) throw new Error('Candidato incoherente');
  const name = quoteLabel(entity.label);
  const days = formatCount(best.value.value);
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises: [requirement.premise],
      atoms: [claim(
        { id: 'recurrent_video:days', predicate: 'recurs_over', metricIds: [best.id], entityIds: [entity.id] },
        `${name} aparece en tu historial en ${days} días distintos.`,
        `En ${days} días distintos consta una reproducción de ${name}.`,
      )],
      limitations: ['No indica que se viera completo.'],
      alternatives: ['Una lista de reproducción', 'Uso infantil', 'Música que no se ha podido separar'],
    },
  };
}

/** D3. La madrugada pesa más de lo que ocupa en el reloj. */
function detectNightActivity(analysis: Analysis): Result {
  const detector = { id: 'night_activity', version: 1 } as const;
  const baseline = percent(NIGHT_BASELINE);
  const requirements: Requirement[] = [
    { premise: atLeast('active_days', 'value', MIN_ACTIVE_DAYS), reason: 'small_sample', required: `Al menos ${MIN_ACTIVE_DAYS} días activos` },
    // El margen también evita el azar: sin él, 1 de cada 40 historiales uniformes daría positivo.
    { premise: atLeast('night_share', 'interval_low', withMargin(NIGHT_BASELINE)), bareThreshold: NIGHT_BASELINE, reason: 'weak_effect', required: `Más del ${baseline} de madrugada, contando el margen de error` },
    ...(['first', 'second'] as const).map((half): Requirement => ({
      premise: atLeast(`night_share_half:${half}`, 'value', NIGHT_BASELINE),
      reason: 'unstable',
      required: `Más del ${baseline} en las dos mitades del periodo`,
    })),
  ];
  const failure = firstFailure(analysis, requirements);
  const share = analysis.metrics.find(({ id }) => id === 'night_share');
  if (failure) return { abstention: { detector, ...failure } };
  if (share?.value.type !== 'ratio') throw new Error('Cuota nocturna incoherente');

  const { numerator, denominator } = share.value;
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises: requirements.map(({ premise }) => premise),
      atoms: [claim(
        { id: 'night_activity:share', predicate: 'occurs_during', metricIds: [share.id] },
        `El ${formatShare(numerator, denominator)} de tus reproducciones registradas ocurre entre las 00:00 y las 05:59.`,
        `De ${formatCount(denominator)} reproducciones registradas, ${formatCount(numerator)} caen entre las 00:00 y las 05:59.`,
      )],
      limitations: ['No mide sueño ni tiempo de visualización.', 'Usa la zona horaria de este navegador; los viajes no se detectan.'],
      alternatives: ['Turnos de noche', 'Viajes', 'Reproducción automática'],
    },
  };
}

/** D7. Un día con muchas más reproducciones que uno corriente. */
function detectBusiestDay(analysis: Analysis): Result {
  const detector = { id: 'busiest_day', version: 1 } as const;
  const requirements: Requirement[] = [
    { premise: atLeast('active_days', 'value', MIN_ACTIVE_DAYS), reason: 'small_sample', required: `Al menos ${MIN_ACTIVE_DAYS} días activos` },
    { premise: atLeast('busiest_day', 'value', withMargin(MIN_BUSIEST_PLAYS)), bareThreshold: MIN_BUSIEST_PLAYS, reason: 'weak_effect', required: `Un día con al menos ${MIN_BUSIEST_PLAYS} reproducciones` },
    {
      premise: { metricId: 'median_to_busiest_day', measure: 'value', op: '<=', threshold: withMarginBelow(MAX_MEDIAN_TO_BUSIEST) },
      bareThreshold: MAX_MEDIAN_TO_BUSIEST,
      reason: 'weak_effect',
      required: `Un día corriente por debajo del ${percent(MAX_MEDIAN_TO_BUSIEST)} del día récord`,
    },
  ];
  const failure = firstFailure(analysis, requirements);
  if (failure) return { abstention: { detector, ...failure } };
  const busiest = analysis.metrics.find(({ id }) => id === 'busiest_day');
  const median = analysis.metrics.find(({ id }) => id === 'median_to_busiest_day');
  if (busiest?.value.type !== 'count' || !busiest.period || median?.value.type !== 'ratio') throw new Error('Día récord incoherente');

  const date = formatDate(busiest.period.from);
  const plays = formatCount(busiest.value.value);
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises: requirements.map(({ premise }) => premise),
      atoms: [claim(
        { id: 'busiest_day:plays', predicate: 'count_of', metricIds: [busiest.id, median.id] },
        `El ${date} constan ${plays} reproducciones registradas.`,
        `Al menos la mitad de tus días activos no pasa de ${formatCount(median.value.numerator)} reproducciones registradas. El ${date} constan ${plays}.`,
      )],
      limitations: ['No indica cuánto duró cada una ni que fueran seguidas.'],
      alternatives: ['Vídeos muy cortos', 'Reproducción automática', 'Varias personas o dispositivos'],
    },
  };
}

type CandidateResult = { metric: Metric; label: string; premises: Premise[] } | { failure: Omit<Abstention, 'detector'> };

/**
 * Primer canal apto que cumple los requisitos. Los candidatos llegan ordenados; si ninguno los
 * cumple, se explica qué le faltó al primero.
 */
function firstCreator(
  analysis: Analysis,
  definitionId: string,
  requirementsFor: (metric: Metric) => Requirement[],
  missing: Omit<Abstention, 'detector' | 'reason'>,
): CandidateResult {
  const candidates = analysis.metrics.filter((metric) => metric.definitionId === definitionId);
  let failure: Omit<Abstention, 'detector'> | null = null;
  let isDiscarded = false;
  for (const metric of candidates) {
    const requirements = requirementsFor(metric);
    const own = firstFailure(analysis, requirements);
    const entity = entityOf(analysis, metric);
    if (own) failure ??= own;
    else if (!entity || entity.label === null || looksMusical(entity) || looksSensitive(entity)) isDiscarded = true;
    else return { metric, label: entity.label, premises: requirements.map(({ premise }) => premise) };
  }
  if (isDiscarded) {
    return { failure: { reason: 'class_not_eligible', required: 'Un canal que no parezca de música ni de un tema sensible', observed: 'Los que destacan no lo cumplen' } };
  }
  return { failure: failure ?? { reason: 'weak_effect', ...missing } };
}

/** D8. Un canal acapara un día entero. */
function detectCreatorBinge(analysis: Analysis): Result {
  const detector = { id: 'creator_binge', version: 1 } as const;
  const required = `Un canal con al menos ${MIN_BINGE_PLAYS} reproducciones en un día`;
  const result = firstCreator(analysis, 'creator_day_share', ({ id }) => [
    { premise: atLeast(id, 'numerator', withMargin(MIN_BINGE_PLAYS)), bareThreshold: MIN_BINGE_PLAYS, reason: 'weak_effect', required },
    { premise: atLeast(id, 'value', withMargin(MIN_BINGE_SHARE)), bareThreshold: MIN_BINGE_SHARE, reason: 'weak_effect', required: `Al menos el ${percent(MIN_BINGE_SHARE)} de las reproducciones de ese día` },
    { premise: { metricId: id, measure: 'unknown_share', op: '<=', threshold: MAX_UNKNOWN_CREATOR }, reason: 'low_coverage', required: `Como mucho un ${percent(MAX_UNKNOWN_CREATOR)} sin canal ese día` },
  ], { required, observed: 'Ninguno acapara un día' });
  if ('failure' in result) return { abstention: { detector, ...result.failure } };

  const { metric, label, premises } = result;
  if (metric.value.type !== 'ratio' || !metric.period) throw new Error('Día de un canal incoherente');
  const date = formatDate(metric.period.from);
  const own = formatCount(metric.value.numerator);
  const all = formatCount(metric.value.denominator);
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises,
      atoms: [claim(
        { id: 'creator_binge:share', predicate: 'share_of', metricIds: [metric.id], entityIds: metric.entityIds },
        `El ${date} constan ${own} reproducciones registradas de ${quoteLabel(label)}.`,
        `De las ${all} reproducciones registradas con canal conocido del ${date}, ${own} son de ${quoteLabel(label)}.`,
      )],
      limitations: ['No indica cuánto duró cada una ni que fueran vídeos distintos.'],
      alternatives: ['Una lista de reproducción', 'Reproducción automática', 'Vídeos muy cortos'],
    },
  };
}

/** D9. Muchos días seguidos sin faltar uno. */
function detectLongestStreak(analysis: Analysis): Result {
  const detector = { id: 'longest_streak', version: 1 } as const;
  const requirement: Requirement = {
    premise: atLeast('longest_streak', 'value', withMargin(MIN_STREAK_DAYS)),
    bareThreshold: MIN_STREAK_DAYS,
    reason: 'weak_effect',
    required: `Al menos ${MIN_STREAK_DAYS} días seguidos con alguna reproducción`,
  };
  const failure = firstFailure(analysis, [requirement]);
  if (failure) return { abstention: { detector, ...failure } };
  const streak = analysis.metrics.find(({ id }) => id === 'longest_streak');
  if (streak?.value.type !== 'count' || !streak.period) throw new Error('Racha incoherente');

  const days = formatCount(streak.value.value);
  const from = formatDate(streak.period.from);
  const to = formatDate(streak.period.to);
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises: [requirement.premise],
      atoms: [claim(
        { id: 'longest_streak:days', predicate: 'recurs_over', metricIds: [streak.id] },
        `Del ${from} al ${to} hay ${days} días seguidos con alguna reproducción registrada.`,
        `${days} días seguidos con alguna reproducción registrada, del ${from} al ${to}.`,
      )],
      limitations: ['Basta una reproducción para que un día cuente.', 'Usa la zona horaria de este navegador; los viajes no se detectan.'],
      alternatives: ['Cuenta compartida', 'Reproducción automática'],
    },
  };
}

/** D10. Un canal muy reproducido que desaparece mientras el historial continúa. */
function detectAbandonedCreator(analysis: Analysis): Result {
  const detector = { id: 'abandoned_creator', version: 1 } as const;
  const required = `Un canal con al menos ${MIN_ABANDONED_PLAYS} reproducciones`;
  const shareId = (id: string) => id.replace('days_after_creator:', 'creator_share:');
  const result = firstCreator(analysis, 'days_after_creator', ({ id }) => [
    { premise: atLeast(shareId(id), 'numerator', withMargin(MIN_ABANDONED_PLAYS)), bareThreshold: MIN_ABANDONED_PLAYS, reason: 'weak_effect', required },
    { premise: atLeast(id, 'value', withMargin(MIN_DAYS_AFTER_CREATOR)), bareThreshold: MIN_DAYS_AFTER_CREATOR, reason: 'weak_effect', required: `Al menos ${MIN_DAYS_AFTER_CREATOR} días con actividad después de la última` },
    { premise: { metricId: shareId(id), measure: 'unknown_share', op: '<=', threshold: MAX_UNKNOWN_CREATOR }, reason: 'low_coverage', required: `Como mucho un ${percent(MAX_UNKNOWN_CREATOR)} sin canal` },
  ], { required: `${required} que después falte en ${MIN_DAYS_AFTER_CREATOR} días con actividad`, observed: 'Ninguno' });
  if ('failure' in result) return { abstention: { detector, ...result.failure } };

  const { metric, label, premises } = result;
  const share = analysis.metrics.find(({ id }) => id === shareId(metric.id));
  if (metric.value.type !== 'count' || !metric.period || share?.value.type !== 'ratio') throw new Error('Canal abandonado incoherente');
  const plays = formatCount(share.value.numerator);
  const date = formatDate(metric.period.from);
  return {
    finding: {
      id: detector.id,
      detector,
      kind: 'observed_pattern',
      premises,
      atoms: [claim(
        { id: 'abandoned_creator:end', predicate: 'ends_at', metricIds: [share.id, metric.id], entityIds: metric.entityIds },
        `De ${quoteLabel(label)} constan ${plays} reproducciones registradas, y la última es del ${date}.`,
        `Tras ${plays} reproducciones registradas de ${quoteLabel(label)}, la última el ${date}, no consta ninguna más en ${formatCount(metric.value.value)} días con actividad.`,
      )],
      limitations: ['No indica el motivo.', 'Las reproducciones sin canal conocido no se pueden atribuir.'],
      alternatives: ['El canal dejó de publicar', 'Otra persona usaba la cuenta', 'Vídeos retirados'],
    },
  };
}

const DETECTORS: Record<DetectorId, (analysis: Analysis) => Result> = {
  dominant_creator: detectDominantCreator,
  recurrent_video: detectRecurrentVideo,
  night_activity: detectNightActivity,
  busiest_day: detectBusiestDay,
  creator_binge: detectCreatorBinge,
  longest_streak: detectLongestStreak,
  abandoned_creator: detectAbandonedCreator,
};

export function detect(analysis: Analysis): { findings: Finding[]; abstentions: Abstention[] } {
  const results = Object.values(DETECTORS).map((run) => run(analysis));
  return {
    findings: results.flatMap((result) => ('finding' in result ? [result.finding] : [])),
    abstentions: results.flatMap((result) => ('abstention' in result ? [result.abstention] : [])),
  };
}
