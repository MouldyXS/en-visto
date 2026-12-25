import type { Intensity } from '../core/model/roast.ts';

export const LEVELS: { value: Intensity; label: string; hint: string }[] = [
  { value: 1, label: 'Sarcástico', hint: 'Se ríe del dato' },
  { value: 2, label: 'Ácido', hint: 'Va a por tus gustos' },
  { value: 3, label: 'Despiadado', hint: 'Va a por ti' },
  { value: 4, label: 'Sin piedad', hint: 'No deja nada en pie' },
];

interface Props {
  value: Intensity;
  onChange: (value: Intensity) => void;
}

export function IntensityPicker({ value, onChange }: Props) {
  return (
    <fieldset className="grid w-full gap-3">
      <legend className="mb-4 text-3xl leading-none font-black sm:text-4xl">¿Cuánto aguantas?</legend>
      {LEVELS.map((level) => (
        <label
          key={level.value}
          className="flex cursor-pointer items-baseline justify-between gap-4 rounded-2xl border-2 border-current/40 px-5 py-3 text-left has-checked:border-red-500 has-checked:bg-red-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-current"
        >
          <input
            type="radio"
            name="intensity"
            className="sr-only"
            checked={value === level.value}
            onChange={() => { onChange(level.value); }}
          />
          <span className="text-xl font-black">{level.label}</span>
          <span className="text-sm">{level.hint}</span>
        </label>
      ))}
    </fieldset>
  );
}
