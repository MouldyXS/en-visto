import { expect, test, type Page } from '@playwright/test';
import { PROFILES } from '../fixtures/profiles.ts';
import { syntheticHistory, toTakeoutHtml, toTakeoutJson } from '../fixtures/synthetic.ts';
import { buildZip, HISTORY_PATH } from '../fixtures/zip.ts';

const fileOf = (name: string, content: string) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(content) });
const upload = (page: Page, name: string, content: string) => page.getByLabel(/Elegir (archivo|otro)/).setInputFiles(fileOf(name, content));
const next = (page: Page) => page.getByRole('button', { name: 'Siguiente' });
const position = (page: Page) => page.locator('header p');
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function openDemo(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Probar con una persona inventada' }).click();
  await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible();
}

test('recorre la demostración entera, con evidencia en cada pantalla', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => { errors.push(error.message); });
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await openDemo(page);
  await page.getByText('Sin piedad').click();
  await page.getByRole('button', { name: 'Empezar' }).click();
  for (let index = 2; index <= 10; index += 1) {
    await expect(position(page)).toHaveText(`${index} de 11 · Demo`);
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    expect(await fits(page)).toBe(true);
    await expect(next(page)).toBeInViewport();
    await page.getByText('Ver evidencia').click();
    await expect(page.getByText('No significa').first()).toBeVisible();
    await next(page).click();
  }
  await expect(page.getByRole('heading', { name: 'Tu roast, entero' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(7);
  expect(await fits(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('funciona solo con el teclado', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Probar con una persona inventada' }).press('Enter');
  await page.getByRole('radio', { name: /Despiadado/ }).press('ArrowDown');
  await expect(page.getByRole('radio', { name: /Sin piedad/ })).toBeChecked();
  await expect(position(page)).toHaveText(/^1 de/);
  await page.getByRole('button', { name: 'Empezar' }).press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(position(page)).toHaveText(/^3 de/);
  await page.keyboard.press('ArrowLeft');
  await expect(position(page)).toHaveText(/^2 de/);
  // En el selector, las flechas cambian el nivel y no la pantalla.
  await page.getByLabel('Nivel').focus();
  await page.keyboard.press('ArrowRight');
  await expect(position(page)).toHaveText(/^2 de/);
});

test('cambiar el nivel cambia el chiste al momento y conserva la pantalla', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('button', { name: 'Empezar' }).click();
  for (let step = 0; step < 2; step += 1) await next(page).click();
  const article = page.getByRole('article');
  const before = await article.innerText();
  const place = await position(page).innerText();
  await page.getByLabel('Nivel').selectOption({ label: 'Sarcástico' });
  await expect(article).not.toHaveText(before);
  await expect(position(page)).toHaveText(place);
});

test('tocar el fondo avanza, y a la izquierda retrocede', async ({ page }) => {
  await openDemo(page);
  await page.getByRole('button', { name: 'Empezar' }).click();
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.click(width - 5, height / 2);
  await expect(position(page)).toHaveText(/^3 de/);
  await page.mouse.click(5, height / 2);
  await expect(position(page)).toHaveText(/^2 de/);
});

test('ocultar quita la pantalla y el texto que se copia', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openDemo(page);
  await page.getByRole('button', { name: 'Empezar' }).click();
  for (let step = 0; step < 2; step += 1) await next(page).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Un solo canal');
  await page.getByRole('button', { name: 'Ocultar esto' }).click();
  await expect(position(page)).toHaveText(/^4 de 10/);
  for (let step = 0; step < 6; step += 1) await next(page).click();
  await page.getByRole('button', { name: 'Copiar el texto' }).click();
  await expect(page.getByText('Copiado.')).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain('sábana ajustable');
  expect(copied).not.toContain('La Cocina de Ramiro');
  await page.getByRole('button', { name: 'Mostrar lo ocultado' }).click();
  await expect(page.getByRole('heading', { name: 'Tu roast, entero' })).toBeVisible();
  await expect(page.getByText('La Cocina de Ramiro')).toBeVisible();
});

for (const format of ['HTML', 'ZIP'] as const) {
  test(`lee un historial en ${format} sin ninguna petición de red ni guardar nada`, async ({ page }) => {
    const html = toTakeoutHtml(PROFILES.devotee());
    const zip = await buildZip([{ path: HISTORY_PATH, content: toTakeoutJson(PROFILES.devotee()) }]);
    const file = format === 'HTML' ? fileOf('historial.html', html) : { ...fileOf('takeout.zip', ''), buffer: Buffer.from(await zip.arrayBuffer()) };
    await page.goto('/');
    const requests: string[] = [];
    page.on('request', (request) => { requests.push(request.url()); });
    await page.getByLabel('Elegir archivo de Takeout').setInputFiles(file);
    await page.getByRole('button', { name: 'Empezar' }).click();
    await expect(page.getByText('Demo')).toHaveCount(0);
    while (await next(page).isVisible()) await next(page).click();
    await expect(page.getByText('De qué no digo nada (6)')).toBeVisible();
    // Solo el código del propio lector, que se descarga la primera vez.
    expect(requests.filter((url) => !/^http:\/\/localhost:4313\/assets\/import\.worker-[\w-]+\.js$/.test(url))).toEqual([]);
    expect(await page.evaluate(async () => [localStorage.length, sessionStorage.length, document.cookie, (await indexedDB.databases()).length])).toEqual([0, 0, '', 0]);
  });
}

test('el navegador impide que la página o el lector se conecten', async ({ page }) => {
  await openDemo(page);
  expect(await page.evaluate(() => fetch('/').then(() => 'conectado', () => 'bloqueado'))).toBe('bloqueado');
  const [worker] = page.workers();
  expect(await worker?.evaluate(() => [typeof fetch, typeof XMLHttpRequest, typeof WebSocket])).toEqual(['undefined', 'undefined', 'undefined']);
});

test('un historial sin nada que criticar lo dice', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'historial.json', toTakeoutJson(PROFILES.minimal()));
  await page.getByRole('button', { name: 'Empezar' }).click();
  while (await next(page).isVisible()) await next(page).click();
  await expect(page.getByRole('heading', { name: 'Te has librado' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copiar el texto' })).toHaveCount(0);
});

test('explica un archivo que no sirve y deja probar otro', async ({ page }) => {
  await page.goto('/');
  await upload(page, 'foto.png', 'no es un historial');
  await expect(page.getByRole('alert')).toContainText('Este archivo no es un ZIP, JSON ni HTML');
  await upload(page, 'historial.json', toTakeoutJson(PROFILES.devotee()));
  await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible();
});

// Terminar el lector a medias llegó a cerrar la pestaña, y Node no lo reproduce (ADR 0005).
test('cancelar a media lectura no enseña nada y deja volver a empezar', async ({ page }) => {
  const zip = await buildZip([{ path: HISTORY_PATH, content: toTakeoutJson(syntheticHistory(60_000)) }]);
  const file = { ...fileOf('takeout.zip', ''), buffer: Buffer.from(await zip.arrayBuffer()) };
  await page.goto('/');
  for (let attempt = 0; attempt < 5; attempt += 1) {
    await page.getByLabel(/Elegir (archivo|otro)/).setInputFiles(file);
    await expect(page.getByRole('status')).toHaveText(/registros leídos/);
    await page.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByLabel(/Elegir (archivo|otro)/)).toBeAttached();
    await expect(page.getByRole('button', { name: 'Empezar' })).toHaveCount(0);
  }
  await page.getByLabel(/Elegir (archivo|otro)/).setInputFiles(file);
  await expect(page.getByRole('button', { name: 'Empezar' })).toBeVisible();
});
