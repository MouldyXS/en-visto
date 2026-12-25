// Compara la lectura incremental con JSON.parse. Uso: npm run bench:import
import { fork } from 'node:child_process';
import { openAsBlob } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { syntheticHistory, toTakeoutJson } from '../fixtures/synthetic.ts';
import { buildZip, HISTORY_PATH } from '../fixtures/zip.ts';
import { importTakeout } from '../src/core/sources/youtube/import-takeout.ts';
import { parseRecord } from '../src/core/sources/youtube/record.ts';

const SIZES = [10_000, 50_000, 100_000, 250_000];
const RUNS = 5;
const MB = 1024 * 1024;
const MODES = [
  { name: 'ZIP incremental', extension: 'zip', incremental: true },
  { name: 'JSON incremental', extension: 'json', incremental: true },
  { name: 'JSON completo', extension: 'json', incremental: false },
];

interface Measurement { ms: number; peak: number; accepted: number }

async function measure(path: string, incremental: boolean): Promise<Measurement> {
  const file = await openAsBlob(path);
  const base = process.memoryUsage().rss;
  let peak = 0;
  const sample = () => { peak = Math.max(peak, process.memoryUsage().rss - base); };
  const sampler = setInterval(sample, 5);
  const start = performance.now();

  let accepted: number;
  if (incremental) {
    accepted = (await importTakeout(file)).records.length;
  } else {
    const values = JSON.parse(await file.text()) as unknown[];
    sample();
    accepted = values.map((value) => parseRecord(value, 65_536)).filter((parsed) => parsed.ok).length;
  }

  const ms = performance.now() - start;
  sample();
  clearInterval(sampler);
  return { ms, peak, accepted };
}

// Cada medición usa un proceso nuevo, para que la memoria de una no contamine a otra.
const measureInChild = (path: string, incremental: boolean) =>
  new Promise<Measurement>((resolve, reject) => {
    const child = fork(import.meta.filename, [path, String(incremental)]);
    child.once('message', (message) => { resolve(message as Measurement); });
    child.once('exit', (code) => { if (code !== 0) reject(new Error(`Salida ${code}`)); });
  });

const [, , childPath, childIncremental] = process.argv;
if (childPath) {
  process.send?.(await measure(childPath, childIncremental === 'true'));
} else {
  const directory = await mkdtemp(join(tmpdir(), 'en-visto-bench-'));
  const rows: unknown[] = [];
  try {
    for (const size of SIZES) {
      const json = toTakeoutJson(syntheticHistory(size));
      const zip = await buildZip([{ path: HISTORY_PATH, content: json }]);
      await writeFile(join(directory, `${size}.json`), json);
      await writeFile(join(directory, `${size}.zip`), zip.stream());
      for (const { name, extension, incremental } of MODES) {
        const runs: Measurement[] = [];
        for (let i = 0; i < RUNS; i += 1) {
          const run = await measureInChild(join(directory, `${size}.${extension}`), incremental);
          if (run.accepted !== size) throw new Error('Recuento inesperado');
          runs.push(run);
        }
        const times = runs.map((run) => run.ms).sort((a, b) => a - b);
        rows.push({
          registros: size,
          modo: name,
          'JSON (MB)': Math.round(Buffer.byteLength(json) / MB),
          'mediana (ms)': Math.round(times[Math.floor(RUNS / 2)] ?? 0),
          'máximo (ms)': Math.round(times.at(-1) ?? 0),
          'pico de memoria (MB)': Math.round(Math.max(...runs.map((run) => run.peak)) / MB),
        });
      }
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
  console.table(rows);
}
