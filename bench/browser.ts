// Mide la web compilada en el Chrome instalado, con historiales inventados. Uso: npm run bench:browser
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { build, preview } from 'vite';
import { PROFILES } from '../fixtures/profiles.ts';
import { syntheticHistory, toTakeoutHtml, toTakeoutJson } from '../fixtures/synthetic.ts';
import { buildZip, HISTORY_PATH } from '../fixtures/zip.ts';

const SIZES = [10_000, 50_000, 100_000, 250_000];
const RUNS = 3;
const MB = 1024 * 1024;

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** Milisegundos entre pulsar y el siguiente fotograma pintado. */
const clickToPaint = (page: Page, name: string) => page.evaluate(async (label) => {
  const button = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === label);
  if (!button) throw new Error(`Falta el botón ${label}`);
  const start = performance.now();
  button.click();
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  return performance.now() - start;
}, name);

async function measure(browser: Browser, url: string, path: string) {
  const page = await browser.newPage();
  try {
    await page.goto(url);
    // El hueco más largo entre fotogramas es lo que la persona nota como un tirón.
    await page.evaluate(() => {
      const state = { last: performance.now(), gap: 0 };
      const tick = () => {
        const now = performance.now();
        state.gap = Math.max(state.gap, now - state.last);
        state.last = now;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      Object.assign(window, { frames: state });
    });
    const start = performance.now();
    await page.getByLabel('Elegir archivo de Takeout').setInputFiles(path);
    await page.getByRole('button', { name: 'Empezar' }).waitFor({ timeout: 60_000 });
    const ready = performance.now() - start;
    const gap = await page.evaluate(() => (window as unknown as { frames: { gap: number } }).frames.gap);
    const steps = [await clickToPaint(page, 'Empezar')];
    while (await page.getByRole('button', { name: 'Siguiente' }).isVisible()) steps.push(await clickToPaint(page, 'Siguiente'));
    return { ready, gap, step: Math.max(...steps) };
  } finally {
    await page.close();
  }
}

const directory = await mkdtemp(join(tmpdir(), 'en-visto-browser-'));
const outDir = join(directory, 'web');
await build({ logLevel: 'error', build: { outDir } });
const server = await preview({ logLevel: 'error', build: { outDir }, preview: { port: 4314, strictPort: true } });
const browser = await chromium.launch({ channel: 'chrome' });
const rows: unknown[] = [];
try {
  for (const size of SIZES) {
    // El perfil de la demostración asegura hallazgos en todos los tamaños.
    const showcase = PROFILES.showcase();
    const records = [...showcase, ...syntheticHistory(size - showcase.length)];
    for (const [format, content] of [['JSON', toTakeoutJson(records)], ['HTML', toTakeoutHtml(records)]] as const) {
      const zipPath = join(directory, `${size}-${format}.zip`);
      const entry = format === 'JSON' ? HISTORY_PATH : HISTORY_PATH.replace(/\.json$/, '.html');
      await writeFile(zipPath, (await buildZip([{ path: entry, content }])).stream());
      const runs = [];
      for (let run = 0; run < RUNS; run += 1) runs.push(await measure(browser, 'http://localhost:4314/', zipPath));
      rows.push({
        registros: size,
        formato: `ZIP con ${format}`,
        'sin comprimir (MB)': Math.round(Buffer.byteLength(content) / MB),
        'hasta el wrap (ms)': Math.round(median(runs.map(({ ready }) => ready))),
        'peor tirón al leer (ms)': Math.round(Math.max(...runs.map(({ gap }) => gap))),
        'peor cambio de pantalla (ms)': Math.round(Math.max(...runs.map(({ step }) => step))),
      });
      await rm(zipPath);
    }
  }
} finally {
  await browser.close();
  await server.close();
  await rm(directory, { recursive: true, force: true });
}
console.table(rows);
