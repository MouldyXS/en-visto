// Describe la forma de un historial sin revelar su contenido.
import { DEFAULT_LIMITS } from '../src/core/sources/youtube/limits.ts';
import { parseRecord } from '../src/core/sources/youtube/record.ts';

/** Un valor literal solo se muestra si se repite tanto que tiene que ser texto de Google. */
const MIN_COUNT = 5;
const LABEL_MIN_RATIO = 0.01;
const TITLE_MIN_RATIO = 0.2;

/** Campos con etiquetas de Google. En los demás nunca se muestra un valor. */
const LABEL_FIELDS = new Set(['header', 'products[]', 'details[].name', 'activityControls[]']);

class Counter extends Map<string, number> {
  add(key: string) { this.set(key, (this.get(key) ?? 0) + 1); }
  sorted() { return [...this].sort((a, b) => b[1] - a[1]); }
}

interface FieldShape {
  records: number;
  types: Counter;
  shapes: Counter;
  labels: Counter;
}

function shapeOf(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) return `fecha ${value.replace(/\d/g, '9')}`;
  if (URL.canParse(value)) {
    const url = new URL(value);
    const [, first = ''] = url.pathname.split('/');
    // El dominio y el tipo de página informan; los identificadores, no.
    const known = /^(watch|channel|results|shorts|post|playlist|user|c)$/.test(first) ? first : '…';
    const host = /(^|\.)(youtube\.com|youtu\.be|google\.com)$/.test(url.hostname) ? url.hostname : 'otro dominio';
    const hasMore = url.pathname.split('/').length > 2;
    return `enlace ${host}/${known}${hasMore ? '/…' : ''}${url.searchParams.has('v') ? '?v=…' : ''}`;
  }
  return 'texto';
}

const percent = (part: number, total: number) => `${((part / total) * 100).toFixed(1)} %`;

export function createShapeCollector() {
  const fields = new Map<string, FieldShape>();
  const combinations = new Counter();
  const outcomes = new Counter();
  const titleStarts = new Counter();
  const titleEnds = new Counter();
  const unlinkedTitles = new Counter();
  let total = 0;
  let unlinked = 0;

  function visit(path: string, value: unknown, seen: Set<string>) {
    if (path !== '') {
      let field = fields.get(path);
      if (!field) {
        field = { records: 0, types: new Counter(), shapes: new Counter(), labels: new Counter() };
        fields.set(path, field);
      }
      if (!seen.has(path)) field.records += 1;
      seen.add(path);
      field.types.add(value === null ? 'null' : Array.isArray(value) ? 'lista' : typeof value === 'object' ? 'objeto' : typeof value);
      if (typeof value === 'string') {
        field.shapes.add(shapeOf(value));
        if (LABEL_FIELDS.has(path)) field.labels.add(value);
      }
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(`${path}[]`, item, seen);
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, item] of Object.entries(value)) visit(path ? `${path}.${key}` : key, item, seen);
    }
  }

  return {
    add(value: unknown) {
      total += 1;
      visit('', value, new Set());
      const parsed = parseRecord(value, DEFAULT_LIMITS.maxFieldLength);
      outcomes.add(parsed.ok ? 'aceptado' : `rechazado: ${parsed.reason}`);
      if (typeof value !== 'object' || value === null) return;

      const { title, titleUrl, subtitles, details } = value as Record<string, unknown>;
      const mark = (present: unknown, name: string) => `${present === undefined ? 'sin' : 'con'} ${name}`;
      combinations.add([mark(titleUrl, 'enlace'), mark(subtitles, 'canal'), mark(details, 'detalles')].join(', '));
      if (typeof title !== 'string') return;
      const words = title.trim().split(/\s+/);
      titleStarts.add(words[0] ?? '');
      titleEnds.add(words.at(-1) ?? '');
      if (titleUrl === undefined) {
        unlinked += 1;
        unlinkedTitles.add(title);
      }
    },

    report(): string {
      const lines: string[] = [`Registros: ${total}`, '', 'Resultado con el importador actual'];
      const list = (entries: [string, number][], base: number) => {
        for (const [name, count] of entries) lines.push(`  ${percent(count, base).padStart(8)}  ${name}`);
      };
      const frequent = (counter: Counter, base: number, ratio: number) =>
        counter.sorted().filter(([, count]) => count >= MIN_COUNT && count / base >= ratio);
      const labels = (counter: Counter, base: number, ratio: number) => {
        const shown = frequent(counter, base, ratio);
        list(shown.map(([text, count]) => [`«${text}»`, count]), base);
        const hidden = counter.size - shown.length;
        if (hidden > 0) lines.push(`            (${hidden} valores distintos ocultos)`);
      };

      list(outcomes.sorted(), total);
      lines.push('', 'Campos (presencia, tipo y forma)');
      const visible = [...fields].filter(([, field]) => field.records >= MIN_COUNT);
      for (const [path, field] of visible.sort((a, b) => b[1].records - a[1].records)) {
        lines.push(`  ${percent(field.records, total).padStart(8)}  ${path}  [${[...field.types.keys()].join(', ')}]`);
        for (const [shape, count] of field.shapes.sorted().slice(0, 8)) lines.push(`              - ${shape}: ${count}`);
      }
      if (visible.length < fields.size) lines.push(`  (${fields.size - visible.length} campos poco frecuentes ocultos)`);

      lines.push('', 'Combinaciones');
      list(combinations.sorted(), total);

      for (const [path, field] of fields) {
        if (!LABEL_FIELDS.has(path)) continue;
        lines.push('', `Etiquetas de Google en ${path}`);
        labels(field.labels, total, LABEL_MIN_RATIO);
      }
      lines.push('', 'Primera palabra repetida de los títulos');
      labels(titleStarts, total, TITLE_MIN_RATIO);
      lines.push('', 'Última palabra repetida de los títulos');
      labels(titleEnds, total, TITLE_MIN_RATIO);
      if (unlinked > 0) {
        lines.push('', 'Textos repetidos en registros sin enlace');
        labels(unlinkedTitles, unlinked, TITLE_MIN_RATIO);
      }
      return lines.join('\n');
    },
  };
}
