/** Lo que no encaja en ninguno es `other` al etiquetar (docs/guia-etiquetado.md). `news` nunca alimenta hallazgos. */
export const TOPICS = ['programming', 'science', 'news', 'gaming', 'entertainment', 'self_improvement', 'sports'] as const;
export type Topic = (typeof TOPICS)[number];

export interface Classification {
  /** `null` si no hay indicios suficientes; no significa «otro tema». */
  topic: Topic | null;
  /** Por qué no hay tema: indicios de varios, o ninguno. */
  state?: 'ambiguous' | 'no_data';
  introductory: boolean;
  sleepAdvice: boolean;
}
