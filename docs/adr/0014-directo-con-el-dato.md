# ADR 0014. Remates directos con el dato

> **Retirado el 25-12-2026:** las páginas de votación y las herramientas que se citan aquí ya cumplieron. Están en el commit `0bce7d8`.

- **Fecha:** 24-12-2026
- **Estado:** en curso; faltan los votos del usuario
- **Origen:** en la votación del ADR 0013, 25 de 28 parejas acabaron en «ninguno tiene gracia». El usuario eligió el estilo «directo con el dato» y pidió que cambiara el nivel de agresividad.

## Decisión

- **El remate repite la cifra y le habla de tú a la persona.** «40 días con el mismo vídeo. Por si cambiaba el final.»
- **Lo que sube con el nivel es a qué ataca, no la longitud:** 1, el dato; 2, el gusto y las costumbres; 3, la forma de ser; 4, la vida entera, con el peor golpe al final.
- **La cifra la sigue poniendo el código.** La plantilla lleva un hueco, `{cifra}`, y `figureOf` lo rellena desde la métrica, con su unidad. El Guard la recalcula y rechaza cualquier otra.

## Cambios en el Guard

| Regla | Texto que nadie ha leído | Plantilla leída y elegida por el usuario |
|---|---|---|
| Otras cifras, duraciones, salud, personas concretas («tu jefe»), nombres ajenos, datos de un canal | Rechaza | Rechaza |
| Verbos en segunda persona, generalización, causalidad, inversión, intención | Rechaza | **Admite** |

Una lista de palabras no distingue «es lo único que te espera» de una afirmación. Una persona sí, y toda plantilla pasa por el usuario antes de publicarse. Si la fase 8 trae textos en directo, se les aplica la columna estricta.

**Coste:** si una plantilla afirma algo falso con un verbo en segunda persona, el Guard ya no lo detecta. Depende de quien la lee.

## Borradores

La primera ronda tuvo 28 remates, uno por hallazgo y nivel, escritos por Claude en `evaluation/drafts.ts`. Se leen y votan en `/borradores.html`. A petición del usuario, la página los rellena con su propio archivo, leído en el navegador; donde su historial no da para un hallazgo, usa un perfil inventado y lo dice. El historial no se guarda, y el resumen solo lleva votos. Las pruebas automáticas siguen con datos sintéticos, porque el historial no puede quedar en el repositorio.

**Versiones 2 y 3 (24-12-2026):** a petición del usuario, los siete de nivel 4 se reescribieron dos veces, más cortos y más crueles: de una a tres frases tras la cifra. Atacan la soledad, la pereza o la falta de planes. Siguen fuera la salud, las autolesiones, los rasgos protegidos, las personas reales y lo que el dato no dice.

## Votación de la primera ronda (24-12-2026)

| | Sí | Regular | No |
|---|---|---|---|
| Total | 16 | 10 | 2 |
| Nivel 4 | 4 | 2 | 1 |

- Los 16 «sí» pasan a `src/core/roast/templates.ts`. En esos huecos hay un solo remate, así que «Otra versión» solo cambia la forma de decir el hecho.
- En cinco de los siete hallazgos, a la escala de agresividad «le falta».
- El atracón de un canal fue «regular» en los cuatro niveles.
- La segunda ronda tiene 40: dos opciones para cada uno de los 12 huecos sin remate elegido y una alternativa para cada uno de los 16 elegidos.

## Votación de la segunda ronda (25-12-2026)

De 40: 23 «sí», 15 «regular» y 2 «no». Con las dos rondas hay 39 remates elegidos que cubren 23 de los 28 huecos, 16 de ellos con dos variantes. Faltan `creator_binge` 1, `dominant_creator` 4 y `night_activity` 1, 2 y 4: el usuario leyó en el chat tres opciones por hueco y pidió poner las recomendadas. Total: 44 remates, uno o dos por hueco.
