# ADR 0016. Barreras de red y presupuesto de rendimiento

- **Fecha:** 25-12-2026
- **Estado:** aceptado, dentro de la fase 6
- **Afecta a:** secciones 13, 14 y 16 del plan

## Privacidad

«Cero peticiones con datos importados» dependía de no escribir código que las hiciera. Ahora se impide:

| Barrera | Dónde | Qué cubre |
|---|---|---|
| Política de seguridad (CSP) sin conexiones | `vite.config.ts`, solo en la compilación | La página |
| `fetch`, `WebSocket`, `indexedDB` y similares anulados | `src/worker/import.worker.ts` | El Worker, que no hereda la política de la página |
| Red y almacenamiento prohibidos | `eslint.config.js` | Todo `src/` |

- **Límite:** la anulación del Worker frena un descuido o una librería normal, no un código malicioso que busque otra vía. Al publicar en un sitio que admita cabeceras, conviene enviar también la política con el Worker.
- **zip.js** se importa en su variante nativa: la completa sabe descargar su WebAssembly. La web compilada ya no contiene ninguna llamada a `fetch`.
- **Canal principal sensible:** el tema se comprueba antes que el tamaño. Si no, un canal sensible sin peso para un hallazgo aparecía igualmente en la pantalla del canal principal.

## Rendimiento

Web compilada, Chrome instalado, ZIP con historiales inventados, mediana de 3 (`npm run bench:browser`):

| Registros | JSON | HTML | Sin comprimir, JSON / HTML |
|---|---|---|---|
| 10.000 | 0,2 s | 0,8 s | 4 / 9 MB |
| 50.000 | 0,8 s | 1,4 s | 21 / 43 MB |
| 100.000 | 1,9 s | 2,4 s | 42 / 87 MB |
| 250.000 | 3,4 s | 5,9 s | 107 / 218 MB |

- Peor hueco entre fotogramas durante la lectura: 23 ms. Peor cambio de pantalla: 21 ms.
- **Presupuesto:** 250.000 registros en menos de 10 s, y ningún hueco ni cambio de pantalla de más de 100 ms, en un equipo de escritorio. No está medido en un móvil real.
- **Límites de tamaño:** se mantienen. El de 300 MB por archivo deja pasar 250.000 registros en HTML con margen.
- **Cancelación:** 160 interrupciones a media lectura en Chrome, sin cerrar ninguna pestaña.

## Cobertura

92 % de ramas en `src/core`. `npm run coverage` falla por debajo del 90 %. Lo que falta son sobre todo protecciones que exige el tipado y a las que no se puede llegar.
