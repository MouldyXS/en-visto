import type { Analysis, EvidencePack } from '../model/evidence.ts';
import { detect } from './detectors.ts';

const ENGINE_VERSION = '0.4.0';

export const buildEvidencePack = (analysis: Analysis): EvidencePack => ({
  ...analysis,
  schemaVersion: { major: 3, minor: 1 },
  engineVersion: ENGINE_VERSION,
  source: 'youtube',
  ...detect(analysis),
});
