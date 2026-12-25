# 0012. Temas fuera de la primera versión, cuatro detectores nuevos e IA local antes que la interfaz

**Fecha:** 2026-12-23 · **Estado:** aceptada por el usuario. El ADR 0013 sustituye la IA local por Gemini como guionista. Cambia las secciones 1, 3 a 12, 15 y 17 a 20 del plan, y aplaza lo decidido en los ADR 0010 y 0011

## Decisión

- **Los temas quedan fuera de la primera versión.** Darlos por fiables exige etiquetar 200 títulos y después otra tanda nueva.
- **Lo hecho se conserva sin conectar:** clasificador, piloto, página de etiquetado y guía. Ningún hallazgo los usa. Se retoman con las etiquetas humanas.
- **Reconocer temas con IA local también se aplaza,** porque no habría con qué comprobar si acierta.
- **La fase 7 pasa delante de la 5** y se limita a redactar remates. Los números de fase no cambian. La web debe seguir funcionando entera sin IA.

## Detectores nuevos

Cuentan registros, así que no pueden clasificar mal un título.

| Detector | Condición, antes del margen del 10 % |
|---|---|
| D7. Día récord | 30 días activos, 100 reproducciones en un día y un día corriente que no pase de un tercio |
| D8. Atracón de un canal | 20 reproducciones de un canal en un día y la mitad de las de ese día |
| D9. Racha de días | 180 días seguidos con alguna reproducción |
| D10. Canal abandonado | 50 reproducciones y, después de la última, 365 días con actividad sin él |

- **D10 cuenta días con actividad**, no de calendario: si quien falta es la persona, el canal no está abandonado. Ignora los canales sin enlace, que parecerían abandonados al cambiar de nombre.
- **El filtro de D10 es alto ya en `analytics`.** Con uno de 30 días, los canales más vistos con ausencias cortas llenaban la lista de 10 candidatos y ocultaban los abandonos de verdad. Se detectó con un historial real y tiene prueba.
- **Descartados:** «canales que solo aparecen una vez», que cumpliría casi cualquier historial; y «el mismo vídeo muchas veces en un día» y «fin de semana», que apenas aportaban.

## Medición

- **Historial real:** se comprobó que funcionan, sin mostrar su contenido.
- **Historiales al azar:** 40 en cada uno de cuatro escenarios, con canales de popularidad desigual y días muy irregulares. D8, D9 y D10 no se activan nunca. D7 se activa siempre en los dos escenarios con más de 20 reproducciones diarias de media y nunca en los otros dos: indica un día extremo, que es cierto, pero no una costumbre.
- **Límite:** una sola persona real no permite saber cuántos detectores se activarían de media.

## Contrato, versión 3.1

| Cambio | Motivo |
|---|---|
| `Metric.period` opcional | D7 a D10 se refieren a un día o a un tramo |
| `Measure` admite `numerator` | D8 y D10 exigen un mínimo de reproducciones dentro de una proporción |
| Predicados `count_of` y `ends_at` | Los emiten D7 y D10 |

El Guard comprueba también las fechas: si una no coincide con la de su métrica, rechaza la frase.

## Margen del 10 %

Se calculaba como `umbral * 1.1`, y los decimales dejaban fuera el valor exacto (180 × 1,1 = 198,00000000000003). Ahora es `umbral * 11 / 10`.

## Plantillas

Se añaden 32 y son 56. La página de valoración pasa a 98 preguntas y los votos de versiones anteriores no cuentan. El usuario aprobó el humor de las nuevas el 2026-12-23, al cerrar la fase 4, sin votos de la comparación ciega.
