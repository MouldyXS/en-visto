import type { Evidence } from './slides.ts';

export function EvidencePanel({ evidence }: { evidence: Evidence }) {
  const { items, limitations, alternatives } = evidence;
  return (
    <details className="group text-left text-sm">
      <summary className="inline-block cursor-pointer rounded-sm py-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
        Ver evidencia
      </summary>
      <div className="mt-2 grid gap-4 border-t border-current/40 pt-4">
        {items.map(({ data, formula, population, period, doesNotMean }) => (
          <dl key={formula + data} className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="font-bold">Dato</dt><dd>{data}</dd>
            <dt className="font-bold">Cálculo</dt><dd>{formula}</dd>
            <dt className="font-bold">Sobre</dt><dd>{population}</dd>
            <dt className="font-bold">Periodo</dt><dd>{period}</dd>
            <dt className="font-bold">No significa</dt><dd>{doesNotMean}</dd>
          </dl>
        ))}
        {limitations.length > 0 && <p><strong>Límites.</strong> {limitations.join(' ')}</p>}
        {alternatives.length > 0 && <p><strong>Otras causas posibles.</strong> {alternatives.join('; ')}.</p>}
      </div>
    </details>
  );
}
