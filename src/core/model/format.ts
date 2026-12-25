// Formato de las cifras de un hecho. Lo comparten quien las escribe y el Guard, que las recalcula.

const count = new Intl.NumberFormat('es', { useGrouping: 'always' });
const longDate = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeZone: 'UTC' });
const MAX_LABEL = 90;

export const formatCount = (value: number) => count.format(value);

/** «12 de marzo de 2024», a partir de una fecha local como `2024-03-12`. */
export const formatDate = (day: string) => longDate.format(Date.parse(day));

/** Porcentaje entero que nunca redondea hasta afirmar «todo» o «nada» si no es exacto. */
export function formatShare(numerator: number, denominator: number): string {
  const rounded = Math.round((numerator / denominator) * 100);
  if (rounded === 100 && numerator < denominator) return '99 %';
  if (rounded === 0 && numerator > 0) return '1 %';
  return `${rounded} %`;
}

/** Un nombre del historial es texto ajeno: va entre comillas, en una línea y con longitud acotada. */
export function quoteLabel(label: string): string {
  const clean = label.replace(/[\s\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu, ' ').replace(/[«»]/g, '"').trim();
  const characters = [...clean];
  return `«${characters.length > MAX_LABEL ? `${characters.slice(0, MAX_LABEL - 1).join('').trimEnd()}…` : clean}»`;
}
