# 0008. Qué cuenta como reproducción y cómo se calculan las métricas

**Fecha:** 2026-12-22 · **Estado:** aceptada; amplía el contrato de la sección 6 del plan

**Contexto.** El export real contiene actividad que el plan no preveía: publicaciones de la comunidad y registros sin vídeo. Ambos deben quedar fuera sin descuadrar el total.

**Decisión**

- **Una reproducción exige un vídeo identificado.** Cada registro excluido tiene un solo motivo, el primero que se cumpla: `invalid_record`, `ad`, `no_video`, `music` o `duplicate`. `no_creator` solo resta en la población con canal conocido.
- **Todo registro con `details` se trata como anuncio.** En el export observado no hay otro uso, y así no depende del idioma.
- **Un título que solo es el enlace del vídeo pasa a `null`.** El vídeo sigue contando.
- **Hora local:** se consulta `Intl` dos veces por día y, en los días con cambio de hora, por cuartos de hora.
- **Intervalo de la cuota nocturna:** remuestreo de días completos con semilla fija. No se calcula con menos de 30 días ni con 0 % o 100 %, porque daría una certeza falsa.

**Cambios en el contrato del plan**

| Cambio | Motivo |
|---|---|
| `invalid_time` pasa a `invalid_record` | También hay registros con otros defectos |
| Nuevo motivo `no_video` | Publicaciones y registros sin enlace |
| Nuevo tipo `Distribution` | El reparto por hora, día y mes no cabe en `MetricValue` |
| `period` y `label` admiten `null` | Puede no haber reproducciones o faltar el título |

**Medición** (250.000 registros sintéticos, Node 24): normalizar 0,2 s y calcular 0,2 s.

**Consecuencias**

- La música escuchada en YouTube normal no se separa: Takeout no la distingue.
- En un historial repartido por igual entre las 24 horas, el límite inferior de la cuota nocturna supera el 25 % un 2,5 % de las veces, solo por azar. La fase 3 debe tenerlo en cuenta al fijar el umbral de D3.
- El cálculo ya admite cualquier zona horaria. El selector llega con la interfaz completa, en la fase 5.
