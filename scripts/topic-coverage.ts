// Mide qué parte de un historial recibe tema. Solo imprime recuentos globales: ni títulos, ni canales, ni qué temas salen.
// Uso: npm run topics:coverage -- "C:\ruta\a\takeout.zip"
import { openAsBlob } from 'node:fs';
import { ImportError } from '../src/core/model/import.ts';
import { importTakeout } from '../src/core/sources/youtube/import-takeout.ts';
import { normalizeHistory } from '../src/core/sources/youtube/normalize.ts';
import { classify } from '../src/core/topics/classify.ts';

const [, , path] = process.argv;
if (!path) {
  console.error('Uso: npm run topics:coverage -- "C:\\ruta\\a\\takeout.zip"');
  process.exit(1);
}

try {
  const { records } = await importTakeout(await openAsBlob(path));
  const { plays } = normalizeHistory(records, 0);
  const start = performance.now();
  const counts = { classified: 0, ambiguous: 0, no_data: 0 };
  for (const { title, creator } of plays) {
    const { topic, state } = classify(title, creator?.name ?? null);
    counts[topic === null ? state ?? 'no_data' : 'classified'] += 1;
  }
  const share = (count: number) => `${count} (${((100 * count) / plays.length).toFixed(1)} %)`;
  console.log(`Reproducciones: ${plays.length}`);
  console.log(`Con tema: ${share(counts.classified)}`);
  console.log(`Indicios de varios temas: ${share(counts.ambiguous)}`);
  console.log(`Sin indicios: ${share(counts.no_data)}`);
  console.log(`Clasificación: ${Math.round(performance.now() - start)} ms`);
} catch (error) {
  // El mensaje original podría incluir rutas o contenido.
  console.error(`No se pudo medir: ${error instanceof ImportError ? error.code : 'unexpected'}`);
  process.exit(1);
}
