# 0003. Un control propio bloquea datos privados antes del commit

**Fecha:** 2026-12-22 · **Estado:** aceptada

**Contexto.** `.gitignore` no protege de `git add -f` ni de un historial renombrado.

**Decisión.** Un hook ejecuta `scripts/check-private.mjs` sobre el contenido preparado. Rechaza nombres de Takeout, claves reconocibles y cualquier identificador de vídeo que no empiece por `SYN`. Los ZIP de prueba se generan en código.

**Consecuencias.** Los datos sintéticos deben usar identificadores `SYN` de 11 caracteres. No detecta títulos sueltos ni formatos de clave desconocidos, y `git commit --no-verify` lo omite.
