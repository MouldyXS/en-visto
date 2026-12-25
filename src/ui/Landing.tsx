import type { ImportErrorCode } from '../core/model/import.ts';
import { IMPORT_MESSAGES } from './import-messages.ts';

interface Props {
  error: ImportErrorCode | null;
  onFile: (file: File) => void;
  onDemo: () => void;
}

export function Landing({ error, onFile, onDemo }: Props) {
  return (
    <main className="min-h-dvh bg-[#ffc53d] text-[#17110b]">
      <div className="mx-auto grid min-h-dvh w-full max-w-4xl content-center gap-8 px-6 py-10">
        <h1 className="font-poster text-[clamp(4.5rem,21vw,13rem)] leading-[0.85] tracking-tight">En visto</h1>
        <p className="max-w-prose text-xl leading-snug font-bold sm:text-2xl">
          Tu historial de YouTube, en un resumen que no te va a gustar. Cada golpe sale de un dato tuyo, y puedes comprobarlo.
        </p>

        {error && (
          <div role="alert" className="grid max-w-prose gap-1 rounded-2xl bg-[#17110b] p-5 text-[#fffaf0]">
            <p className="text-xl font-black">{IMPORT_MESSAGES[error].title}</p>
            <p>{IMPORT_MESSAGES[error].hint}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <label className="cursor-pointer rounded-full bg-[#17110b] px-7 py-3.5 font-black text-[#ffc53d] has-focus-visible:outline-2 has-focus-visible:outline-offset-4">
            {error ? 'Elegir otro archivo' : 'Elegir archivo de Takeout'}
            <input
              type="file"
              accept=".zip,.json,.html"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) onFile(file);
              }}
            />
          </label>
          <button
            type="button"
            className="cursor-pointer rounded-full border-2 border-current px-7 py-3 font-black focus-visible:outline-2 focus-visible:outline-offset-4"
            onClick={onDemo}
          >
            Probar con una persona inventada
          </button>
        </div>

        <div className="grid gap-3">
          <p className="max-w-prose">
            <strong>Se lee en tu navegador.</strong> No se sube a ningún sitio ni se guarda: al cerrar la pestaña, desaparece.
          </p>
          <details className="max-w-prose">
            <summary className="inline-block cursor-pointer rounded-sm py-2 font-bold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4">
              ¿Cómo consigo mi archivo?
            </summary>
            <ol className="mt-3 grid list-decimal gap-2 pl-5">
              <li>
                Entra en{' '}
                <a className="underline underline-offset-4 focus-visible:outline-2" href="https://takeout.google.com" target="_blank" rel="noreferrer">Google Takeout</a>
                {' '}y pulsa «Desmarcar todo».
              </li>
              <li>Marca solo «YouTube y YouTube Music». En sus opciones, deja solo el historial.</li>
              <li>En «Varios formatos» puedes cambiar el historial a JSON. El HTML también vale si tu cuenta está en español o inglés.</li>
              <li>Crea la exportación en un ZIP. Google te avisa por correo cuando está lista.</li>
              <li>Vuelve aquí y elige el ZIP, sin descomprimir.</li>
            </ol>
          </details>
        </div>
      </div>
    </main>
  );
}
