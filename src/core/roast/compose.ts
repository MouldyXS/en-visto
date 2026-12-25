import type { EvidencePack, Finding } from '../model/evidence.ts';
import type { Intensity, RoastLine, Segment } from '../model/roast.ts';
import { figureOf, fillFigure } from './figure.ts';
import { guardLine, passes } from './guard.ts';
import { TEMPLATES } from './templates.ts';

/** La segunda variante también dice el hecho de otra forma. */
const REALIZATIONS = ['canonical', 'counts'] as const;
export const VARIANTS = REALIZATIONS.length;

function templateLine(finding: Finding, pack: EvidencePack, intensity: Intensity, variant: number): Omit<RoastLine, 'guard'> {
  const index = variant % 2 === 0 ? 0 : 1;
  const [{ id: atomId }] = finding.atoms;
  const texts = TEMPLATES[finding.detector.id][intensity];
  return {
    id: `${finding.id}:${intensity}:${index}`,
    findingId: finding.id,
    intensity,
    origin: 'template',
    segments: [
      { type: 'fact', atomId, realizationId: REALIZATIONS[index] },
      { type: 'hyperbole', text: fillFigure(texts[index] ?? texts[0], figureOf(finding, pack)), anchorAtomIds: [atomId] },
    ],
  };
}

/**
 * Una frase por hallazgo. Si la variante no supera el Guard se prueba la otra; después, solo el
 * hecho; y si ni el hecho se sostiene, nada.
 */
export function composeRoast(pack: EvidencePack, intensity: Intensity, variant = 0): RoastLine[] {
  return pack.findings.flatMap((finding) => {
    const canonical: Omit<RoastLine, 'guard'> = {
      id: `${finding.id}:canonical`,
      findingId: finding.id,
      intensity,
      origin: 'canonical',
      segments: [{ type: 'fact', atomId: finding.atoms[0].id, realizationId: 'canonical' }],
    };
    const candidates = [templateLine(finding, pack, intensity, variant), templateLine(finding, pack, intensity, variant + 1), canonical];
    for (const candidate of candidates) {
      const guard = guardLine(candidate, pack);
      if (passes(guard)) return [{ ...candidate, guard }];
    }
    return [];
  });
}

export function segmentText(segment: Segment, finding: Finding): string {
  if (segment.type === 'hyperbole') return segment.text;
  const atom = finding.atoms.find(({ id }) => id === segment.atomId);
  return atom?.realizations.find(({ id }) => id === segment.realizationId)?.text ?? '';
}
