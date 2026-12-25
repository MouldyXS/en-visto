# 0006. El JSON se lee registro a registro con `JSON.parse`

**Fecha:** 2026-12-22 · **Estado:** aceptada

**Contexto.** El plan proponía `@streamparser/json` y compararlo con `JSON.parse`. Funcionaba, pero V8 dejaba de optimizarlo: en la misma pestaña, la segunda importación tardaba 8,5 s frente a 5 s de la primera.

**Decisión.** Un lector propio busca dónde termina cada elemento de la lista y `JSON.parse` lo interpreta. Se descarta la dependencia.

**Medición** (Node 24, equipo de desarrollo, 250.000 registros sintéticos, 108 MB; `npm run bench:import`):

| Lectura | Mediana | Pico de memoria |
|---|---:|---:|
| ZIP por registros | 2,3 s | 220 MB |
| JSON por registros | 1,8 s | 211 MB |
| JSON completo | 1,1 s | 797 MB |

En Chromium, el mismo ZIP tarda unos 5,3 s, estable al repetir. Falta medir con CPU limitada.

**Consecuencias.** La memoria depende de los registros conservados y no del archivo. La equivalencia con `JSON.parse` se comprueba con pruebas de propiedades.
