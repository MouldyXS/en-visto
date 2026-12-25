import { useEffect, useRef, useState } from 'react';
import type { EvidencePack } from '../core/model/evidence.ts';
import { formatCount } from '../core/model/format.ts';
import { ImportError, type ImportErrorCode, type ImportProgress } from '../core/model/import.ts';
import { startImport, type ImportSession } from '../worker/import-session.ts';
import { createDemoFile } from './demo.ts';
import { Landing } from './Landing.tsx';
import { Wrap } from './Wrap.tsx';

type State =
  | { step: 'idle' }
  | { step: 'importing'; progress: ImportProgress | null }
  | { step: 'failed'; code: ImportErrorCode }
  | { step: 'done'; pack: EvidencePack; isDemo: boolean };

export function App() {
  const [state, setState] = useState<State>({ step: 'idle' });
  const session = useRef<ImportSession | null>(null);

  useEffect(() => () => { session.current?.dispose(); }, []);

  async function handleFile(file: File, isDemo = false) {
    session.current?.dispose();
    const current = startImport(file, (progress) => { setState({ step: 'importing', progress }); });
    session.current = current;
    setState({ step: 'importing', progress: null });
    try {
      const { pack } = await current.outcome;
      if (session.current === current) setState({ step: 'done', pack, isDemo });
    } catch (error) {
      if (session.current !== current) return;
      setState({ step: 'failed', code: error instanceof ImportError ? error.code : 'unexpected' });
    }
  }

  if (state.step === 'done') {
    const exit = () => {
      session.current?.dispose();
      setState({ step: 'idle' });
    };
    return <Wrap pack={state.pack} isDemo={state.isDemo} onExit={exit} />;
  }
  if (state.step === 'importing') return <Reading progress={state.progress} onCancel={() => { session.current?.dispose(); }} />;
  return (
    <Landing
      error={state.step === 'failed' ? state.code : null}
      onFile={(file) => { void handleFile(file); }}
      onDemo={() => { void handleFile(createDemoFile(), true); }}
    />
  );
}

function Reading({ progress, onCancel }: { progress: ImportProgress | null; onCancel: () => void }) {
  const fraction = progress?.bytesDeclared ? Math.min(progress.bytesRead / progress.bytesDeclared, 1) : null;
  return (
    <main className="grid min-h-dvh place-content-center justify-items-center gap-6 bg-[#0b0a0a] p-6 text-center text-[#fffaf0]">
      <h1 className="text-4xl leading-none font-black sm:text-6xl">Leyendo tus vergüenzas</h1>
      <p role="status">
        {progress?.phase === 'reading' ? `${formatCount(progress.records)} registros leídos` : 'Buscando tu historial…'}
      </p>
      <progress aria-label="Progreso de lectura" className="w-72 accent-red-500" max={1} {...(fraction !== null && { value: fraction })} />
      <button
        type="button"
        className="cursor-pointer rounded-full border-2 border-current px-6 py-2.5 font-bold focus-visible:outline-2 focus-visible:outline-offset-4"
        onClick={onCancel}
      >
        Cancelar
      </button>
    </main>
  );
}
