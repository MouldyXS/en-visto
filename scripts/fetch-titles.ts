// Reúne títulos públicos para etiquetar. No usa ningún historial ni la API de YouTube.
// Fuente: SponsorBlock YouTube Metadata (CC BY 4.0), leída por páginas desde el visor de Hugging Face.
// Uso: node scripts/fetch-titles.ts base|targeted <archivo de salida>
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';

const DATASET = 'ScriptSmith/sponsorblock-youtube-metadata-2024';
const PAGE = 100;
/** El servicio rechaza ráfagas: se pide de una en una y se espera si lo indica. */
const PAUSE_MS = 700;
const RETRY_MS = 10_000;
const TIMEOUT_MS = 40_000;
const MAX_RETRIES = 4;

/** Búsquedas dirigidas: en la muestra general casi no hay títulos con estos atributos. */
export type Target = 'sleep' | 'intro';

export interface PublicTitle {
  title: string;
  channel: string;
  language: 'es' | 'en';
  target?: Target;
}

interface Query extends Pick<PublicTitle, 'language' | 'target'> {
  config: 'video_metadata' | 'channel_playlists';
  where: string;
  pages: number;
}

/** Una consulta por expresión: juntas superan el tiempo de respuesta del servicio. */
const targeted = (language: 'es' | 'en', target: Target, ...expressions: string[]): Query[] =>
  expressions.map((expression) =>
    ({ config: 'channel_playlists', language, target, where: `"title" ILIKE '%${expression}%'`, pages: 3 }));

const QUERIES: Record<string, Query[]> = {
  base: (['es', 'en'] as const).map((language) =>
    ({ config: 'video_metadata', language, where: `"language"='${language}'`, pages: 20 })),
  targeted: [
    ...targeted('es', 'sleep', 'dormir mejor', 'cómo dormir', 'insomnio', 'dormir'),
    ...targeted('es', 'intro', 'principiantes', 'desde cero', 'aprende a'),
    ...targeted('en', 'sleep', 'how to sleep', 'sleep better', 'fall asleep', 'insomnia', ' sleep '),
    ...targeted('en', 'intro', 'beginner', 'from scratch', 'introduction to', 'learn to'),
  ],
};

interface Page {
  rows: { row: { title: string | null; channel: string | null } }[];
  num_rows_total: number;
}

const [, , mode = '', output] = process.argv;
const queries = QUERIES[mode];
if (!queries || !output) throw new Error('Uso: node scripts/fetch-titles.ts base|targeted <salida>');

async function fetchPage({ config, where }: Query, offset: number): Promise<Page> {
  const parameters = new URLSearchParams({
    dataset: DATASET, config, split: 'train', where, offset: String(offset), length: String(PAGE),
  });
  for (let attempt = 0; ; attempt += 1) {
    const url = `https://datasets-server.huggingface.co/filter?${parameters}`;
    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch(() => null);
    if (response?.ok) return await response.json() as Page;
    if (attempt === MAX_RETRIES) throw new Error(`El servicio respondió ${response?.status ?? 'fuera de plazo'}`);
    await sleep(RETRY_MS);
  }
}

const titles: PublicTitle[] = [];
for (const query of queries) {
  const { language, target } = query;
  const first = await fetchPage(query, 0);
  const total = first.num_rows_total;
  const pages = Math.max(1, Math.min(query.pages, Math.ceil(total / PAGE)));
  // Páginas repartidas por todo el conjunto, siempre las mismas.
  const step = Math.max(1, Math.floor(total / PAGE / pages)) * PAGE;
  const before = titles.length;
  for (let page = 0; page < pages; page += 1) {
    await sleep(PAUSE_MS);
    const { rows } = page === 0 ? first : await fetchPage(query, page * step);
    for (const { row: { title, channel } } of rows) {
      if (title && channel) titles.push({ title, channel, language, ...(target && { target }) });
    }
  }
  console.log(`${language} ${target ?? 'general'} ${query.where}: ${titles.length - before} de ${total}`);
}
await writeFile(output, JSON.stringify(titles));
