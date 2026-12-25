// Elige los títulos del piloto a partir de lo reunido por fetch-titles.ts.
// Uso: node scripts/build-pilot.ts <general.json> <dirigida.json> datasets/pilot.json
import { readFile, writeFile } from 'node:fs/promises';
import type { PilotItem } from '../labeling/labels.ts';
import { createRandom } from '../src/core/analytics/random.ts';
import { looksSensitive } from '../src/core/insights/eligibility.ts';
import { TOPICS } from '../src/core/model/topics.ts';
import { classify } from '../src/core/topics/classify.ts';
import type { PublicTitle, Target } from './fetch-titles.ts';

/** Por idioma: 70 títulos de la muestra general y 30 de la dirigida. */
const BASE = 70;
const PER_TOPIC = 7;
/** Los que suenan a consejo se eligen aparte: entre los que hablan de dormir abunda el ASMR. */
const ADVICE = /dormir mejor|c[oó]mo dormir|dormir bien|dormir r[aá]pido|how to (sleep|fall asleep)|sleep better|better sleep|can't sleep|sleep tips/i;
const AID = /asmr|m[uú]sica|music|sounds?|sonidos?|noise|ruido|\bhz\b/i;
const TARGETED: { stratum: string; target: Target; quota: number; accepts: (title: string) => boolean }[] = [
  { stratum: 'sleep_advice', target: 'sleep', quota: 8, accepts: (title) => ADVICE.test(title) && !AID.test(title) },
  { stratum: 'sleep_aid', target: 'sleep', quota: 3, accepts: (title) => AID.test(title) },
  { stratum: 'sleep_other', target: 'sleep', quota: 4, accepts: (title) => !ADVICE.test(title) && !AID.test(title) },
  { stratum: 'intro', target: 'intro', quota: 15, accepts: () => true },
];
/** Las búsquedas por palabra traen otros idiomas, sobre todo portugués. */
const IS_LANGUAGE = {
  es: (title: string) => /(?<!\p{L})(el|la|los|las|qué|cómo|para|desde|con|una?|mi|tu|por|en|y)(?!\p{L})/iu.test(title)
    && !/[ãõçêâàèîûß]|(?<!\p{L})(você|voce|nao|pra|uma?|com|em|na|da|do|eu|até|foi|muito|tava|restaurante monalisa|jeux|pour|sans|besoin|stresses|quebrando|ovos|come|riuscire|the|and|di|il)(?!\p{L})/iu.test(title),
  en: (title: string) => !/[^\p{ASCII}\p{P}\p{S}\p{Emoji}\p{M}\s]|\b(el|los|las|como|para|der|die|und|von|bis|les|pour|yang|untuk|dan)\b/iu.test(title),
};
const SEED = 180;

const [, , baseInput, targetedInput, output] = process.argv;
if (!baseInput || !targetedInput || !output) throw new Error('Uso: node scripts/build-pilot.ts <general> <dirigida> <salida>');

const random = createRandom(SEED);
const shuffled = <T>(values: T[]) =>
  values.map((value) => ({ value, key: random() })).sort((a, b) => a.key - b.key).map(({ value }) => value);

async function readPool(path: string): Promise<PublicTitle[]> {
  const titles = JSON.parse(await readFile(path, 'utf8')) as PublicTitle[];
  return [...new Map(titles.map((item) => [item.title, item])).values()]
    // La política es sensible, pero sin ella no se podría medir el tema de actualidad.
    .filter(({ title, channel }) => classify(title, channel).topic === 'news'
      || !looksSensitive({ id: '', kind: 'video', label: title, creatorName: channel }));
}
const base = await readPool(baseInput);
const targeted = await readPool(targetedInput);

const usedChannels = new Set<string>();
/** Como mucho un título por canal en todo el piloto. */
function pick(available: PublicTitle[], quota: number): PublicTitle[] {
  const picked: PublicTitle[] = [];
  for (const item of shuffled(available)) {
    if (picked.length === quota) break;
    if (usedChannels.has(item.channel)) continue;
    usedChannels.add(item.channel);
    picked.push(item);
  }
  return picked;
}

const chosen: Omit<PilotItem, 'id'>[] = [];
for (const language of ['es', 'en'] as const) {
  for (const { stratum, target, quota, accepts } of TARGETED) {
    const picked = pick(targeted.filter(({ title, channel, ...item }) =>
      item.language === language && item.target === target && accepts(title) && IS_LANGUAGE[language](`${title} ${channel}`)), quota);
    chosen.push(...picked.map(({ title, channel }) => ({ title, channel, language, stratum: `${language}:${stratum}`, weight: null })));
  }
  // Sin cuotas por tema, la mayoría de los títulos serían de los que el clasificador no reconoce.
  const strata = Map.groupBy(
    base.filter((item) => item.language === language),
    ({ title, channel }) => classify(title, channel).topic ?? 'none',
  );
  let left = BASE;
  for (const stratum of [...TOPICS, 'none'] as const) {
    const available = strata.get(stratum) ?? [];
    const picked = pick(available, stratum === 'none' ? left : PER_TOPIC);
    left -= picked.length;
    const weight = Math.round((100 * available.length) / Math.max(picked.length, 1)) / 100;
    chosen.push(...picked.map(({ title, channel }) => ({ title, channel, language, stratum: `${language}:${stratum}`, weight })));
  }
}

const pilot = shuffled(chosen).map((item, index): PilotItem => ({ id: String(index + 1).padStart(3, '0'), ...item }));
await writeFile(output, `[\n${pilot.map((item) => `  ${JSON.stringify(item)}`).join(',\n')}\n]\n`);
const strata = Map.groupBy(pilot, ({ stratum }) => stratum);
console.log([...strata].map(([stratum, items]) => `${stratum}: ${items.length}`).sort().join('\n'));
console.log(`Total: ${pilot.length}`);
