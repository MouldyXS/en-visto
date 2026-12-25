// Muestra la estructura de una exportación de Takeout sin enseñar su contenido.
// Se ejecuta en local y no usa la red ni escribe archivos.
// Uso: npm run inspect -- "C:\ruta\a\takeout.zip"
import { openAsBlob } from 'node:fs';
import { ImportError } from '../src/core/model/import.ts';
import { readHistory } from '../src/core/sources/youtube/history.ts';
import { DEFAULT_LIMITS } from '../src/core/sources/youtube/limits.ts';
import { createShapeCollector } from './history-shape.ts';

const [, , path] = process.argv;
if (!path) {
  console.error('Uso: npm run inspect -- "C:\\ruta\\a\\takeout.zip"');
  process.exit(1);
}

try {
  const collector = createShapeCollector();
  const source = await readHistory(await openAsBlob(path), (value) => { collector.add(value); }, {
    limits: DEFAULT_LIMITS,
  });

  console.log('Estructura de tu historial. Los títulos, canales, identificadores y fechas están ocultos.');
  console.log('Solo se muestran textos muy repetidos. Revísalo antes de compartirlo.\n');
  console.log(`Contenedor: ${source.container}, formato: ${source.format}`);
  if (source.path !== null) console.log(`Ruta del historial: ${source.path}`);
  console.log(collector.report());
} catch (error) {
  // El mensaje original podría incluir rutas o contenido.
  console.error(`No se pudo inspeccionar: ${error instanceof ImportError ? error.code : 'unexpected'}`);
  process.exit(1);
}
