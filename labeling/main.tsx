import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../src/ui/styles.css';
import pilot from '../datasets/pilot.json';
import { encodeLabels, TOPIC_NAMES, type HumanTopic, type Label, type Labels } from './labels.ts';

const TOPIC_KEYS = Object.keys(TOPIC_NAMES) as HumanTopic[];
const HINTS: Record<HumanTopic, string> = {
  programming: 'Programar, herramientas, sistemas, IA',
  science: 'Ciencia, historia, clases, documentales',
  news: 'Noticias, política, conflictos, sucesos',
  gaming: 'Partidas, guías, noticias, esports',
  entertainment: 'Humor, retos, vlogs, cine, series, famosos',
  self_improvement: 'Hábitos, motivación, bienestar, cómo estudiar',
  sports: 'Partidos, equipos, deportistas, entrenar',
  other: 'Cocina, coches, viajes, música, dinero…',
  unsure: 'No se puede decidir, o encajan dos',
};

/** `?serie=b` sirve para una segunda persona o para repetir días después. */
const series = /^\w{1,12}$/.exec(new URLSearchParams(location.search).get('serie') ?? '')?.[0] ?? 'a';
const STORAGE_KEY = `topic-labels-v2-${series}`;

function load(): Labels {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Labels;
  } catch {
    return {};
  }
}

const box = 'rounded-2xl border border-neutral-600 p-4 text-left hover:border-red-500 focus-visible:outline-2 focus-visible:outline-white';

function App() {
  const [labels, setLabels] = useState(load);
  const firstPending = pilot.findIndex(({ id }) => !labels[id]);
  const [position, setPosition] = useState(firstPending < 0 ? pilot.length : firstPending);
  const item = pilot[position];
  const [attributes, setAttributes] = useState({ introductory: false, sleepAdvice: false });

  const goTo = (next: number) => {
    const saved = labels[pilot[next]?.id ?? ''];
    setAttributes({ introductory: saved?.introductory ?? false, sleepAdvice: saved?.sleepAdvice ?? false });
    setPosition(next);
  };
  const choose = (topic: HumanTopic) => {
    if (!item) return;
    const label: Label = { topic, ...attributes };
    const next = { ...labels, [item.id]: label };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setLabels(next);
    goTo(position + 1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const topic = TOPIC_KEYS[Number(event.key) - 1];
      if (topic) choose(topic);
      else if (event.key === 'i') setAttributes((current) => ({ ...current, introductory: !current.introductory }));
      else if (event.key === 's') setAttributes((current) => ({ ...current, sleepAdvice: !current.sleepAdvice }));
      else if (event.key === 'ArrowLeft' && position > 0) goTo(position - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  });

  const done = Object.keys(labels).length;
  if (!item) {
    const text = encodeLabels(series, labels);
    return (
      <section className="grid gap-4">
        <h1 className="text-3xl font-black">Terminado. Gracias.</h1>
        <p>{done} de {pilot.length} etiquetados. Copia este texto y pégalo en el chat.</p>
        <textarea readOnly aria-label="Etiquetas" className="h-60 rounded-xl bg-neutral-900 p-4 font-mono text-sm" value={text} />
        <div className="flex gap-4">
          <button type="button" className="rounded-full bg-red-600 px-6 py-2 font-bold" onClick={() => { void navigator.clipboard.writeText(text); }}>Copiar</button>
          <button type="button" className="underline" onClick={() => { goTo(pilot.length - 1); }}>Volver a la anterior</button>
        </div>
      </section>
    );
  }

  return (
    <section className="grid gap-6">
      <p className="text-sm text-neutral-400">{position + 1} de {pilot.length} · Serie {series} · Se guarda solo</p>
      <div className="grid min-h-28 content-center gap-2">
        <h1 className="text-2xl leading-snug font-black break-words">{item.title}</h1>
        <p className="text-neutral-400">{item.channel}</p>
      </div>
      <fieldset className="flex flex-wrap gap-6">
        <legend className="mb-2 text-sm text-neutral-400">Márcalos antes de elegir el tema, solo si se cumplen</legend>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-5 accent-red-600" checked={attributes.introductory}
            onChange={() => { setAttributes({ ...attributes, introductory: !attributes.introductory }); }} />
          Introductorio (tecla I)
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" className="size-5 accent-red-600" checked={attributes.sleepAdvice}
            onChange={() => { setAttributes({ ...attributes, sleepAdvice: !attributes.sleepAdvice }); }} />
          Aconseja sobre dormir (tecla S)
        </label>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        {TOPIC_KEYS.map((topic, index) => (
          <button key={topic} type="button" className={`${box} ${labels[item.id]?.topic === topic ? 'border-red-500' : ''}`} onClick={() => { choose(topic); }}>
            <span className="font-bold">{index + 1}. {TOPIC_NAMES[topic]}</span>
            <span className="block text-sm text-neutral-400">{HINTS[topic]}</span>
          </button>
        ))}
      </div>
      {position > 0 && <button type="button" className="justify-self-start text-sm underline" onClick={() => { goTo(position - 1); }}>Volver a la anterior (←)</button>}
    </section>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('Falta #root');
createRoot(root).render(
  <StrictMode>
    <main className="mx-auto grid min-h-dvh max-w-4xl content-center bg-neutral-950 p-6 text-neutral-100">
      <App />
    </main>
  </StrictMode>,
);
