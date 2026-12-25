import { createRandom } from './random.ts';

/** Provisionales (plan v3, sección 7). */
const RESAMPLES = 1_000;
const MIN_DAYS = 30;
/** Fija, para que el mismo historial dé siempre el mismo intervalo. */
const SEED = 20_261_222;

export const INTERVAL_METHOD = `95 %, remuestreo de días completos (${RESAMPLES} repeticiones)`;

/**
 * Intervalo de una proporción. Remuestrea días y no reproducciones, porque las de un mismo día no
 * son independientes. Devuelve `null` si los datos no permiten estimar la variación.
 */
export function ratioInterval(days: { part: number; whole: number }[]): { low: number; high: number } | null {
  const part = days.reduce((sum, day) => sum + day.part, 0);
  const whole = days.reduce((sum, day) => sum + day.whole, 0);
  // Con 0 % o 100 % el remuestreo daría un intervalo de anchura cero, una certeza falsa.
  if (days.length < MIN_DAYS || part === 0 || part === whole) return null;

  const random = createRandom(SEED);
  const ratios = new Float64Array(RESAMPLES);
  for (let sample = 0; sample < RESAMPLES; sample += 1) {
    let sampledPart = 0;
    let sampledWhole = 0;
    for (let draw = 0; draw < days.length; draw += 1) {
      const day = days[Math.floor(random() * days.length)];
      if (!day) continue;
      sampledPart += day.part;
      sampledWhole += day.whole;
    }
    ratios[sample] = sampledPart / sampledWhole;
  }
  ratios.sort();
  return {
    low: ratios[Math.floor(RESAMPLES * 0.025)] ?? 0,
    high: ratios[Math.ceil(RESAMPLES * 0.975) - 1] ?? 1,
  };
}
