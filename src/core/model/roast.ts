export type Intensity = 1 | 2 | 3 | 4;

export type Segment =
  /** El texto se busca en el hallazgo; aquí solo consta cuál es. */
  | { type: 'fact'; atomId: string; realizationId: string }
  | { type: 'hyperbole'; text: string; anchorAtomIds: [string, ...string[]] };

export type GuardCode =
  | 'structure' | 'unknown_reference' | 'wrong_number' | 'premise_not_met' | 'mixed_findings'
  | 'new_claim' | 'reversal' | 'generalization' | 'causality' | 'duration'
  | 'private_life' | 'intention' | 'false_statistic' | 'foreign_name' | 'not_exaggerated';

export interface GuardVerdict {
  layer: 'structure' | 'numbers' | 'correspondence' | 'meaning' | 'exaggeration';
  verdict: 'pass' | 'fail';
  /** Lista cerrada: ningún código se refiere al tono. */
  code?: GuardCode;
}

export interface RoastLine {
  id: string;
  findingId: string;
  intensity: Intensity;
  segments: [Segment, ...Segment[]];
  /** `canonical` es solo el hecho, cuando ninguna plantilla supera el Guard. */
  origin: 'template' | 'canonical';
  guard: GuardVerdict[];
}
