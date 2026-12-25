import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import type { EvidencePack } from '../core/model/evidence.ts';
import { formatCount } from '../core/model/format.ts';
import type { ExclusionReason } from '../core/model/history.ts';
import type { Intensity } from '../core/model/roast.ts';
import { EvidencePanel } from './EvidencePanel.tsx';
import { HoursChart } from './HoursChart.tsx';
import { IntensityPicker, LEVELS } from './IntensityPicker.tsx';
import { jokeAfterFigure, buildSlides, FINDING_TITLES, roastText, type Slide } from './slides.ts';
import { BASE, MUTED_OPACITY, themeAt } from './themes.ts';

const EXCLUSIONS: Record<ExclusionReason, string> = {
  invalid_record: 'registros incompletos',
  ad: 'anuncios',
  no_video: 'publicaciones y otros registros sin vídeo',
  music: 'YouTube Music',
  duplicate: 'duplicados',
  no_creator: 'sin canal',
};

const PRIMARY = 'cursor-pointer rounded-full bg-[var(--ink)] px-7 py-3 font-black text-[var(--background)] focus-visible:outline-2 focus-visible:outline-offset-4';
const SECONDARY = 'cursor-pointer rounded-full border-2 border-current px-5 py-2.5 font-bold focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-not-allowed disabled:opacity-40';
const LINK = 'cursor-pointer rounded-sm py-2 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4';

const INTERACTIVE = 'a, button, details, input, label, select, textarea';

interface Props {
  pack: EvidencePack;
  isDemo: boolean;
  onExit: () => void;
}

export function Wrap({ pack, isDemo, onExit }: Props) {
  const [intensity, setIntensity] = useState<Intensity>(3);
  const [variant, setVariant] = useState(0);
  const [hidden, setHidden] = useState<string[]>([]);
  const [requested, setRequested] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);

  const slides = buildSlides(pack, intensity, variant).filter(({ id }) => !hidden.includes(id));
  // Entrada, una pantalla por dato y final.
  const last = slides.length + 1;
  const page = Math.min(requested, last);
  const slide = slides[page - 1];
  const theme = slide ? themeAt(page - 1) : BASE;
  const pageId = slide?.id ?? (page === 0 ? 'start' : 'end');
  const goTo = (next: number) => { setRequested(Math.max(0, Math.min(next, last))); };

  // Sin recargar la página, un lector de pantalla no sabría que ha cambiado.
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [pageId]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, select, textarea')) return;
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (step === undefined) return;
      event.preventDefault();
      setRequested(Math.max(0, Math.min(page + step, last)));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.removeEventListener('keydown', onKeyDown); };
  }, [page, last]);

  /** Tocar el fondo avanza; el tercio izquierdo retrocede. */
  const onBackgroundClick = (event: MouseEvent) => {
    if (!slide || (event.target as Element).closest(INTERACTIVE) || window.getSelection()?.toString()) return;
    goTo(page + (event.clientX < window.innerWidth / 3 ? -1 : 1));
  };

  return (
    <main
      className="flex min-h-dvh flex-col bg-[var(--background)] text-[var(--ink)]"
      style={{ '--background': theme.background, '--ink': theme.ink } as React.CSSProperties}
      onClick={onBackgroundClick}
    >
      <header className="mx-auto grid w-full max-w-4xl gap-3 px-6 pt-5">
        <div className="flex gap-1" aria-hidden="true">
          {Array.from({ length: last + 1 }, (_, index) => (
            <span key={index} className={`h-1 flex-1 rounded-full bg-current ${index <= page ? '' : 'opacity-30'}`} />
          ))}
        </div>
        <div className="flex min-h-9 items-center justify-between gap-4 text-sm">
          <p>{page + 1} de {last + 1}{isDemo && ' · Demo'}</p>
          {page > 0 && (
            <label className="flex items-center gap-2">
              Nivel
              <select
                className="cursor-pointer rounded-full border border-current bg-[var(--background)] px-3 py-1.5 font-bold focus-visible:outline-2 focus-visible:outline-offset-2"
                value={intensity}
                onChange={(event) => { setIntensity(Number(event.target.value) as Intensity); }}
              >
                {LEVELS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          )}
        </div>
      </header>

      <div key={pageId} className="mx-auto grid w-full max-w-4xl flex-1 content-center gap-6 px-6 py-6 motion-safe:animate-rise">
        {page === 0 && (
          <section className="mx-auto grid w-full max-w-md gap-6">
            <h1 ref={heading} tabIndex={-1} className="text-sm outline-none" style={{ opacity: MUTED_OPACITY }}>
              Tu historial está leído. No ha salido de este navegador.
            </h1>
            <IntensityPicker value={intensity} onChange={setIntensity} />
            <button type="button" className={PRIMARY} onClick={() => { goTo(1); }}>Empezar</button>
          </section>
        )}
        {slide && <SlideView slide={slide} heading={heading} />}
        {page === last && (
          <End
            pack={pack}
            slides={slides}
            heading={heading}
            hasHidden={hidden.length > 0}
            onVariant={() => { setVariant(variant + 1); }}
            onRestart={() => { goTo(0); }}
            onUnhide={() => {
              setHidden([]);
              // El final se desplaza tantas pantallas como vuelven.
              setRequested(last + hidden.length);
            }}
            onExit={onExit}
          />
        )}
      </div>

      {slide && (
        <nav aria-label="Pantallas" className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-6 pb-6">
          <button type="button" className={SECONDARY} onClick={() => { goTo(page - 1); }}>Atrás</button>
          <button type="button" className={`${LINK} text-sm`} onClick={() => { setHidden([...hidden, slide.id]); }}>Ocultar esto</button>
          <button type="button" className={PRIMARY} onClick={() => { goTo(page + 1); }}>Siguiente</button>
        </nav>
      )}
    </main>
  );
}

type HeadingRef = React.RefObject<HTMLHeadingElement | null>;

function BigNumber({ children }: { children: string }) {
  return (
    <span className="block font-poster leading-[0.9] tracking-tight" style={{ fontSize: `min(${Math.min(38, 165 / children.length)}vw, 32dvh, 15rem)` }}>
      {children}
    </span>
  );
}

function SlideView({ slide, heading }: { slide: Slide; heading: HeadingRef }) {
  const title = (extra?: ReactNode) => (
    <h1 ref={heading} tabIndex={-1} className="grid gap-3 outline-none">
      <span className="text-lg font-bold">{slide.title}</span>
      {extra}
    </h1>
  );
  const joke = slide.type === 'finding' ? jokeAfterFigure(slide) : null;
  const figure = (value: string, unit: string) => (
    <span>
      <BigNumber>{value}</BigNumber>
      {unit && <span className="block text-2xl font-black sm:text-3xl">{unit}</span>}
    </span>
  );

  return (
    <article className="grid gap-5">
      {slide.type === 'totals' && (
        <>
          {title(figure(slide.figure.value, slide.figure.unit))}
          <p className="max-w-prose text-lg">{slide.text}</p>
        </>
      )}
      {slide.type === 'creator' && (
        <>
          {title(<span className="text-[clamp(2.25rem,9vw,5.5rem)] leading-none font-black text-balance wrap-anywhere">{slide.name}</span>)}
          <p className="max-w-prose text-lg">{slide.text}</p>
        </>
      )}
      {slide.type === 'hours' && (
        <>
          {title(figure(`${String(slide.peak).padStart(2, '0')}:00`, ''))}
          <p className="max-w-prose text-lg">{slide.text}</p>
          <HoursChart buckets={slide.buckets} peak={slide.peak} />
        </>
      )}
      {slide.type === 'finding' && (
        <>
          {title(slide.figure && figure(slide.figure.value, slide.figure.unit))}
          {joke && (
            <p className={`leading-snug font-black text-pretty ${joke.length > 170 ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-4xl'}`}>
              {joke}
            </p>
          )}
          <p className="max-w-prose border-l-4 border-current/60 pl-4 text-base wrap-anywhere sm:text-lg">{slide.fact}</p>
        </>
      )}
      <EvidencePanel evidence={slide.evidence} />
    </article>
  );
}

interface EndProps {
  pack: EvidencePack;
  slides: Slide[];
  heading: HeadingRef;
  hasHidden: boolean;
  onVariant: () => void;
  onRestart: () => void;
  onUnhide: () => void;
  onExit: () => void;
}

function End({ pack, slides, heading, hasHidden, onVariant, onRestart, onUnhide, onExit }: EndProps) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const findings = slides.filter((slide) => slide.type === 'finding');
  const excluded = pack.populations.find(({ id }) => id === 'plays')?.excluded ?? [];
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(roastText(slides));
      setCopied('yes');
    } catch {
      setCopied('no');
    }
  };

  return (
    <section className="grid gap-8">
      <h1 ref={heading} tabIndex={-1} className="text-5xl leading-none font-black outline-none sm:text-7xl">
        {findings.length > 0 ? 'Tu roast, entero' : 'Te has librado'}
      </h1>
      {findings.length === 0 && (
        <p className="max-w-prose text-lg">
          {hasHidden ? 'Has ocultado todo lo que había.' : 'No hay nada sólido con lo que meterse. Abajo se explica por qué.'}
        </p>
      )}
      <ul className="grid gap-6">
        {findings.map((slide) => (
          <li key={slide.id} className="grid gap-1 border-l-4 border-red-500 pl-4">
            <p className="text-sm wrap-anywhere" style={{ opacity: MUTED_OPACITY }}>{slide.fact}</p>
            {slide.joke && <p className="text-lg leading-snug font-black">{slide.joke}</p>}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        {findings.length > 0 && (
          <>
            <button type="button" className={PRIMARY} onClick={() => { void copy(); }}>Copiar el texto</button>
            <button type="button" className={SECONDARY} onClick={onVariant}>Otra versión</button>
          </>
        )}
        <button type="button" className={SECONDARY} onClick={onRestart}>Volver al principio</button>
        <p role="status" className="text-sm">
          {copied === 'yes' && 'Copiado.'}
          {copied === 'no' && 'El navegador no deja copiar. Selecciona el texto a mano.'}
        </p>
      </div>
      <div className="grid justify-items-start gap-2 text-sm">
        {pack.abstentions.length > 0 && (
          <details>
            <summary className={LINK}>De qué no digo nada ({pack.abstentions.length})</summary>
            <ul className="mt-3 grid gap-3">
              {pack.abstentions.map(({ detector, required, observed }) => (
                <li key={detector.id}><strong>{FINDING_TITLES[detector.id]}.</strong> Hacía falta: {required}. Hay: {observed}.</li>
              ))}
            </ul>
          </details>
        )}
        {excluded.length > 0 && (
          <details>
            <summary className={LINK}>Qué no he contado</summary>
            <ul className="mt-3 grid gap-1">
              {excluded.map(({ reason, count }) => <li key={reason}>{formatCount(count)}: {EXCLUSIONS[reason]}</li>)}
            </ul>
          </details>
        )}
        {hasHidden && <button type="button" className={LINK} onClick={onUnhide}>Mostrar lo ocultado</button>}
        <button type="button" className={LINK} onClick={onExit}>Borrar estos datos y elegir otro archivo</button>
      </div>
    </section>
  );
}
