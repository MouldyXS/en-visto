import { useState } from 'react';
import { formatCount } from '../core/model/format.ts';
import { hourRange, type HoursSlide } from './slides.ts';

const TICKS = [0, 6, 12, 18, 23];

/** Una sola serie: la hora punta va en tinta plena y el resto, atenuado. */
export function HoursChart({ buckets, peak }: Pick<HoursSlide, 'buckets' | 'peak'>) {
  const [selected, setSelected] = useState(peak);
  const max = buckets[peak]?.count ?? 1;
  const current = buckets[selected];

  return (
    <figure className="grid gap-3" onPointerLeave={() => { setSelected(peak); }}>
      <figcaption className="text-sm" aria-hidden="true">
        {current && <><strong>{formatCount(current.count)}</strong> {hourRange(current.key)}</>}
      </figcaption>
      <div className="flex h-[20dvh] min-h-28 items-stretch border-b border-current" aria-hidden="true">
        {buckets.map(({ key, count }, hour) => (
          <div key={key} className="flex flex-1 items-end px-px" onPointerEnter={() => { setSelected(hour); }}>
            <div
              className="w-full rounded-t-[4px] bg-current transition-opacity"
              style={{ height: `${(count / max) * 100}%`, opacity: hour === peak || hour === selected ? 1 : 0.55 }}
            />
          </div>
        ))}
      </div>
      <div className="relative h-5 text-xs" aria-hidden="true">
        {TICKS.map((hour) => (
          <span key={hour} className="absolute -translate-x-1/2" style={{ left: `${((hour + 0.5) / buckets.length) * 100}%` }}>{hour}</span>
        ))}
      </div>
      {/* Una tabla ignora la altura de sr-only y alargaría la página. */}
      <div className="sr-only">
        <table>
          <caption>Reproducciones registradas por hora</caption>
          <thead><tr><th scope="col">Hora</th><th scope="col">Reproducciones</th></tr></thead>
          <tbody>{buckets.map(({ key, count }) => <tr key={key}><th scope="row">{key}:00</th><td>{formatCount(count)}</td></tr>)}</tbody>
        </table>
      </div>
    </figure>
  );
}
