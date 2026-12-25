import { TOPICS, type Classification, type Topic } from '../model/topics.ts';
import { INTRODUCTORY_TERMS, SLEEP_ADVICE_TERMS, SLEEP_AID_TERMS, TOPIC_TERMS } from './lexicon.ts';

/** Provisional. Un término fuerte basta; de los débiles hacen falta dos. */
const STRONG = 2;
const WEAK = 1;
const MIN_SCORE = 2;
/** Ventaja mínima sobre el segundo tema. */
const MIN_MARGIN = 1;

const splitTerms = (terms: string) => terms.split(',').map((term) => term.trim().replace(/\s+/g, ' '));

/** Minúsculas, sin tildes y sin puntuación, conservando `c++` y `c#`. */
export const normalizeText = (text: string): string[] =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+[+#]*/gu) ?? [];

const WEIGHTS = new Map<string, Map<Topic, number>>();
for (const topic of TOPICS) {
  for (const [weight, terms] of [[WEAK, TOPIC_TERMS[topic].weak], [STRONG, TOPIC_TERMS[topic].strong]] as const) {
    for (const term of splitTerms(terms)) {
      WEIGHTS.set(term, (WEIGHTS.get(term) ?? new Map<Topic, number>()).set(topic, weight));
    }
  }
}
const INTRODUCTORY = new Set(splitTerms(INTRODUCTORY_TERMS));
const SLEEP_ADVICE = new Set(splitTerms(SLEEP_ADVICE_TERMS));
const SLEEP_AID = new Set(splitTerms(SLEEP_AID_TERMS));
const MAX_WORDS = Math.max(
  ...[...WEIGHTS.keys(), ...INTRODUCTORY, ...SLEEP_ADVICE, ...SLEEP_AID].map((term) => term.split(' ').length),
);

/** Términos distintos del texto. El más largo gana: «react js» no cuenta además como «react». */
function termsIn(words: string[], isTerm: (term: string) => boolean): Set<string> {
  const found = new Set<string>();
  for (let start = 0; start < words.length;) {
    let length = Math.min(MAX_WORDS, words.length - start);
    while (length > 0 && !isTerm(words.slice(start, start + length).join(' '))) length -= 1;
    if (length > 0) found.add(words.slice(start, start + length).join(' '));
    start += Math.max(length, 1);
  }
  return found;
}

export function classify(title: string | null, creatorName: string | null): Classification {
  const titleWords = normalizeText(title ?? '');
  const isWeighted = (term: string) => WEIGHTS.has(term);
  const terms = new Set([...termsIn(titleWords, isWeighted), ...termsIn(normalizeText(creatorName ?? ''), isWeighted)]);

  const scores = new Map<Topic, number>();
  for (const term of terms) {
    for (const [topic, weight] of WEIGHTS.get(term) ?? []) scores.set(topic, (scores.get(topic) ?? 0) + weight);
  }
  const [best, second] = [...scores].sort(([, a], [, b]) => b - a);
  const has = (set: Set<string>) => termsIn(titleWords, (term) => set.has(term)).size > 0;
  const attributes = { introductory: has(INTRODUCTORY), sleepAdvice: has(SLEEP_ADVICE) && !has(SLEEP_AID) };

  if (!best || best[1] < MIN_SCORE) return { topic: null, state: 'no_data', ...attributes };
  if (best[1] - (second?.[1] ?? 0) < MIN_MARGIN) return { topic: null, state: 'ambiguous', ...attributes };
  return { topic: best[0], ...attributes };
}
