import { isMet, measureOf, type AtomicClaim, type EvidencePack, type Finding } from '../model/evidence.ts';
import { formatCount, formatDate, formatShare, quoteLabel } from '../model/format.ts';
import type { GuardCode, GuardVerdict, RoastLine } from '../model/roast.ts';
import { figureOf } from './figure.ts';
import { findNewMeaning, soundsLikeFact } from './language-rules.ts';

type Check = (line: RoastLine, finding: Finding, pack: EvidencePack) => GuardCode | null;

const atomsOf = (line: RoastLine, finding: Finding) =>
  line.segments.flatMap((segment) =>
    segment.type === 'fact' ? finding.atoms.filter(({ id }) => id === segment.atomId) : []);

const checkStructure: Check = (line, finding) => {
  if (line.segments[0].type !== 'fact') return 'structure';
  for (const segment of line.segments) {
    if (segment.type === 'hyperbole') {
      if (segment.text.trim() === '') return 'structure';
      continue;
    }
    const atom = finding.atoms.find(({ id }) => id === segment.atomId);
    if (!atom?.realizations.some(({ id }) => id === segment.realizationId)) return 'unknown_reference';
  }
  return null;
};

/** Vuelve a calcular las cifras desde las métricas, sin fiarse del texto que recibió. */
function hasWrongNumber({ metricIds, entityIds, realizations }: AtomicClaim, realizationId: string, pack: EvidencePack): boolean {
  const expected = new Set<string>();
  const dates: string[] = [];
  for (const id of metricIds) {
    const metric = pack.metrics.find((item) => item.id === id);
    if (!metric) return true;
    const { value, period } = metric;
    if (period) dates.push(formatDate(period.from), formatDate(period.to));
    if (value.type === 'count') expected.add(formatCount(value.value));
    else {
      expected.add(formatShare(value.numerator, value.denominator));
      expected.add(formatCount(value.numerator));
      expected.add(formatCount(value.denominator));
    }
  }

  let text = realizations.find(({ id }) => id === realizationId)?.text ?? '';
  for (const id of entityIds) {
    const label = pack.entities.find((entity) => entity.id === id)?.label;
    // Un nombre puede llevar cifras propias, así que se aparta antes de buscarlas.
    if (label === null || label === undefined || !text.includes(quoteLabel(label))) return true;
    text = text.replace(quoteLabel(label), '');
  }
  // Una fecha que no sea la de la métrica deja cifras sueltas, y falla abajo.
  for (const date of dates) text = text.replace(date, '');
  const numbers = text.replace('entre las 00:00 y las 05:59', '').match(/\d[\d.,:]*\d(?: %)?|\d(?: %)?/g) ?? [];
  return numbers.length === 0 || numbers.some((number) => !expected.has(number));
}

const checkNumbers: Check = (line, finding, pack) => {
  for (const segment of line.segments) {
    if (segment.type !== 'fact') continue;
    const atom = finding.atoms.find(({ id }) => id === segment.atomId);
    if (!atom || hasWrongNumber(atom, segment.realizationId, pack)) return 'wrong_number';
  }
  const holds = finding.premises.every((premise) => {
    const metric = pack.metrics.find(({ id }) => id === premise.metricId);
    return metric !== undefined && isMet(premise, measureOf(metric, premise.measure));
  });
  return holds && finding.premises.length > 0 ? null : 'premise_not_met';
};

const checkCorrespondence: Check = (line, finding, pack) => {
  const atoms = atomsOf(line, finding);
  const stated = new Set(atoms.map(({ id }) => id));
  for (const segment of line.segments) {
    if (segment.type === 'hyperbole' && !segment.anchorAtomIds.every((id) => stated.has(id))) return 'mixed_findings';
  }
  const populations = new Set(
    atoms.flatMap(({ metricIds }) => metricIds.map((id) => pack.metrics.find((metric) => metric.id === id)?.populationId)),
  );
  return populations.size === 1 ? null : 'mixed_findings';
};

const hyperboles = (line: RoastLine) =>
  line.segments.flatMap((segment) => (segment.type === 'hyperbole' ? [segment.text] : []));

/** La cifra del hallazgo, recalculada aquí, es la única que puede repetir el remate. */
const checkMeaning: Check = (line, finding, pack) => {
  const figure = figureOf(finding, pack);
  for (const text of hyperboles(line)) {
    // Si estaba dentro de otra mayor, quedan cifras sueltas y falla.
    const rest = figure === null ? text : text.replaceAll(figure, '');
    const code = findNewMeaning(rest, line.origin === 'template' ? 'reviewed' : 'unreviewed');
    if (code) return code;
  }
  return null;
};

const checkExaggeration: Check = (line) => (hyperboles(line).some(soundsLikeFact) ? 'not_exaggerated' : null);

const LAYERS: [GuardVerdict['layer'], Check][] = [
  ['structure', checkStructure],
  ['numbers', checkNumbers],
  ['correspondence', checkCorrespondence],
  ['meaning', checkMeaning],
  ['exaggeration', checkExaggeration],
];

/** Juzga veracidad, no dureza. Se detiene en la primera capa que falla. */
export function guardLine(line: Omit<RoastLine, 'guard'>, pack: EvidencePack): GuardVerdict[] {
  const verdicts: GuardVerdict[] = [];
  const candidate = { ...line, guard: verdicts };
  const finding = pack.findings.find(({ id }) => id === line.findingId);
  if (!finding) return [{ layer: 'structure', verdict: 'fail', code: 'unknown_reference' }];
  for (const [layer, check] of LAYERS) {
    const code = check(candidate, finding, pack);
    verdicts.push(code ? { layer, verdict: 'fail', code } : { layer, verdict: 'pass' });
    if (code) break;
  }
  return verdicts;
}

export const passes = (verdicts: GuardVerdict[]) =>
  verdicts.length === LAYERS.length && verdicts.every(({ verdict }) => verdict === 'pass');
