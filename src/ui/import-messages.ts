import type { ImportErrorCode } from '../core/model/import.ts';

const TOO_BIG = 'Vuelve a exportar en Google Takeout eligiendo solo el historial de YouTube.';
const DOWNLOAD_AGAIN = 'Descárgalo de nuevo desde Google Takeout.';

export const IMPORT_MESSAGES: Record<ImportErrorCode, { title: string; hint: string }> = {
  unsupported_file: { title: 'Este archivo no es un ZIP, JSON ni HTML', hint: 'Elige el ZIP que te dio Google Takeout.' },
  html_unsupported: {
    title: 'No puedo interpretar este historial en HTML',
    hint: 'Solo reconozco las fechas en español e inglés. Repite la exportación y, en «Varios formatos», cambia el historial a JSON.',
  },
  corrupt_zip: { title: 'El ZIP está dañado o incompleto', hint: DOWNLOAD_AGAIN },
  encrypted_zip: { title: 'El ZIP tiene contraseña', hint: 'Usa el archivo original, sin cifrar.' },
  split_zip: { title: 'El ZIP está dividido en partes', hint: 'Exporta en un único archivo.' },
  unsafe_path: { title: 'El ZIP contiene rutas peligrosas', hint: DOWNLOAD_AGAIN },
  overlapping_entries: { title: 'El ZIP tiene una estructura sospechosa', hint: DOWNLOAD_AGAIN },
  duplicate_history: { title: 'El ZIP contiene dos veces el mismo historial', hint: DOWNLOAD_AGAIN },
  multiple_histories: {
    title: 'Hay más de un historial en el ZIP',
    hint: 'Descomprímelo y elige el archivo que quieras analizar.',
  },
  history_not_found: {
    title: 'No encuentro tu historial en este ZIP',
    hint: 'Comprueba que incluiste el historial de YouTube.',
  },
  file_too_large: { title: 'El archivo es demasiado grande', hint: TOO_BIG },
  too_many_entries: { title: 'El ZIP contiene demasiados archivos', hint: TOO_BIG },
  entry_too_large: { title: 'El historial supera el tamaño admitido', hint: 'Exporta un periodo más corto.' },
  total_too_large: { title: 'El contenido supera el tamaño admitido', hint: TOO_BIG },
  expansion_too_high: { title: 'El ZIP se expande de forma anómala', hint: DOWNLOAD_AGAIN },
  record_too_large: { title: 'Hay un registro anormalmente grande', hint: DOWNLOAD_AGAIN },
  too_many_records: { title: 'El historial tiene demasiados registros', hint: 'Exporta un periodo más corto.' },
  malformed_json: { title: 'El JSON está dañado o incompleto', hint: DOWNLOAD_AGAIN },
  malformed_html: { title: 'El HTML está dañado o incompleto', hint: DOWNLOAD_AGAIN },
  unrecognized_format: {
    title: 'No reconozco el formato del historial',
    hint: 'Comprueba que es el historial de reproducciones de YouTube.',
  },
  no_watch_records: {
    title: 'Este archivo no contiene reproducciones',
    hint: 'Puede ser el historial de búsquedas: elige el de reproducciones.',
  },
  cancelled: { title: 'Importación cancelada', hint: 'No se ha conservado nada.' },
  stalled: { title: 'La lectura se quedó bloqueada', hint: 'La hemos detenido. Vuelve a intentarlo.' },
  unexpected: { title: 'Algo ha fallado al leer el archivo', hint: 'Vuelve a intentarlo.' },
};
