import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint();

async function rulesFor(filePath: string, code: string) {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((message) => message.ruleId) ?? [];
}

describe('límites entre módulos', () => {
  it.each([
    ['src/core/roast/guard.ts', '../sources/youtube/parser'],
    ['src/core/roast/guard.ts', '../sources'],
    ['src/core/roast/guard.ts', '../insights/detectors'],
    ['src/core/sources/youtube/parser.ts', '../../analytics/metrics'],
    ['src/core/model/evidence.ts', '../roast/guard'],
    ['src/core/analytics/metrics.ts', '../../ui/App'],
    ['src/core/analytics/metrics.ts', 'react'],
    ['src/core/analytics/metrics.ts', 'react-dom/client'],
    ['src/worker/index.ts', '../ui/App'],
    ['src/ui/App.tsx', '../core/analytics/metrics'],
  ])('%s no puede importar %s', async (file, target) => {
    expect(await rulesFor(file, `export * from '${target}';`)).toContain('no-restricted-imports');
    expect(await rulesFor(file, `import type { X } from '${target}';\nexport type Y = X;`)).toContain(
      'no-restricted-imports',
    );
  });

  it.each([
    ['src/core/roast/guard.ts', '../model/evidence'],
    ['src/core/insights/detectors.ts', '../topics/classify'],
    ['src/core/insights/detectors.ts', './night'],
    ['src/worker/index.ts', '../core/sources/youtube/parser'],
    ['src/ui/App.tsx', '../core/roast/templates'],
    ['src/ui/App.tsx', 'react'],
  ])('%s puede importar %s', async (file, target) => {
    expect(await rulesFor(file, `export * from '${target}';`)).toEqual([]);
  });

  it('impide eludir los límites con import dinámico', async () => {
    const code = `export const load = () => import('../sources/youtube/parser');`;
    expect(await rulesFor('src/core/roast/guard.ts', code)).toContain('no-restricted-syntax');
  });

  it('impide que core use la red', async () => {
    const code = `export const send = () => fetch('/');`;
    expect(await rulesFor('src/core/analytics/metrics.ts', code)).toContain('no-restricted-globals');
    expect(await rulesFor('src/worker/import.worker.ts', code)).toContain('no-restricted-globals');
    expect(await rulesFor('src/ui/App.tsx', code)).toContain('no-restricted-globals');
  });
});
