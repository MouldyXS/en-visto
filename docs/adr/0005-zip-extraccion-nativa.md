# 0005. zip.js lee el índice y el navegador extrae

**Fecha:** 2026-12-22 · **Estado:** aceptada

**Contexto.** Con `getData` de zip.js, terminar el Worker a mitad de lectura cerraba la pestaña de forma intermitente (Chromium 156), también con su descompresor WASM. A veces la cancelación tampoco respondía. Los flujos nativos soportaron 120 terminaciones sin fallo. No se ha identificado la causa última dentro de zip.js.

**Decisión.** zip.js solo interpreta el índice del ZIP. La extracción usa `Blob.slice`, `DecompressionStream` y un bucle propio que cuenta bytes reales y comprueba cabecera local, tamaño y CRC. Al cancelar, primero se pide al Worker que pare; se termina cuando responde o tras un margen.

**Consecuencias.** Hay unas líneas más de código propio, cubiertas con ZIP hostiles. Las pruebas en Node no detectan este fallo: cualquier cambio en la lectura o en la cancelación debe probarse en un navegador real.
