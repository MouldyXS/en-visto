# En visto

Web que analiza en el navegador el historial de YouTube exportado con Google Takeout y genera un roast sarcástico en español, con cada hecho respaldado por evidencia.

## Estado y autorización

- **Ninguna fase en curso; el MVP está cerrado.** Las fases 0 a 7 están cerradas; la 8 y la 9 no están autorizadas. Las páginas de votación y las herramientas de Gemini se retiraron; están en el commit `0bce7d8`. La interfaz es un wrap (ADR 0015). Los 44 remates de `templates.ts` los eligió el usuario, en estilo «directo con el dato» (ADR 0014); los de Gemini se descartaron (ADR 0013).
- **Los temas están aplazados** (ADR 0012): el código de `src/core/topics`, `labeling` y `datasets` se conserva sin conectar.
- Cada fase empieza solo cuando el usuario la autoriza de forma expresa en el chat. Al cerrarla, presenta el resultado frente a sus criterios obligatorios y espera.
- Git, instalar dependencias, publicar y desplegar requieren autorización propia. La de la fase 0 cubre Git local y dependencias; GitHub y publicación van aparte.
- **`main` es público** (`MouldyXS/en-visto`). Los commits llevan la fecha en UTC (`GIT_AUTHOR_DATE` y `GIT_COMMITTER_DATE` con `+0000`). La web se publica aparte, con `npm run publish:web` y permiso del usuario; sin workflows. La rama local `historial-local` guarda los commits anteriores: no se sube nunca, porque contiene datos retirados (ADR 0017).
- Al autorizarse o cerrarse una fase, actualiza esta sección y el estado de `docs/plan-v3.md`.

## Plan

[`docs/plan-v3.md`](docs/plan-v3.md) es la fuente de verdad del diseño. Lee la sección correspondiente antes de tocar esa parte:

| Al trabajar en | Sección |
|---|---|
| Alcance o una función nueva | 3 |
| Límites entre módulos | 4 |
| Tipos o `EvidencePack` | 6 |
| Métricas | 7 |
| Temas, etiquetado o su evaluación | 8 y 17, y [`docs/guia-etiquetado.md`](docs/guia-etiquetado.md) |
| Detectores | 9 |
| Plantillas, intensidad o Guard | 10 y 11 |
| Servicio local, claves o consentimiento | 12 y 13 |
| ZIP, parser o Takeout | 14 |
| Iniciar o cerrar una fase | 18 |

Si el código necesita apartarse del plan, propón el cambio al usuario y actualiza el plan cuando lo acepte.

## Datos privados

- La exportación de Takeout vive fuera del repositorio y **solo la lee el programa**: Claude nunca abre su contenido, porque enviaría el historial al modelo. Claude puede ejecutar el inspector y el importador sobre ella y trabajar con su salida, limitada a estructura, recuentos y textos repetidos de Google.
- Fixtures, datasets, ejemplos y capturas usan datos sintéticos o títulos públicos.
- Las claves API las introduce el usuario en su terminal. Nunca se piden por chat ni llegan al navegador.

## Invariantes

- **Los hechos los escribe el código.** Plantillas y LLM eligen un `AtomicClaim` y redactan solo la hipérbole; si repite la cifra, va en el hueco `{cifra}` y la pone el código.
- **Reproducción registrada** es el término para un registro del historial, en código e interfaz. Takeout no documenta duración, así que no se habla de horas vistas ni de vídeos completados.
- **Abstenerse es un resultado válido.** Sin muestra, cobertura o clase apta, el detector devuelve una `Abstention` con su motivo.
- **`contradiction` exige una intención explícita** y Takeout no contiene ninguna: el MVP no la emite. Para lo llamativo, usa `contrast` o `ironic_context`.
- **El Guard juzga veracidad, no dureza.** El nivel 4 termina en el golpe más fuerte, sin cumplidos ni moralejas.
- **El verificador LLM solo veta.** Las reglas deterministas deciden qué puede publicarse.
- **La importación es atómica.** Nada llega a la interfaz hasta que la lectura termina y el CRC es correcto.
- La web es estática, sin IA ni servidor, y solo con YouTube. La red está bloqueada en la página y en el Worker (ADR 0016).
- **Ningún texto de un modelo llega a la web sin que el usuario lo haya leído y elegido.** A Gemini solo se le envían hechos inventados.

## Valores provisionales

Los umbrales, límites y objetivos que el plan marca como provisionales son hipótesis. Decláralos como constantes con nombre y, al calibrarlos, anota en el plan la medición que los justifica.

## Convenciones

- Interfaz, roast y documentación en español; identificadores de código en inglés.
- Gestor de paquetes: npm.
- Los cambios en la lectura, el Worker o la cancelación se prueban también en un navegador real: hubo cierres de pestaña que Node no reproduce (ADR 0005).
- `src/core`, `fixtures`, `scripts` y `bench` se ejecutan también en Node sin compilar: importa con extensión `.ts` y sin sintaxis que exija transformación.
- Las etiquetas de `datasets/pilot-labels.txt` son solo humanas: Claude no las escribe ni las completa, porque medirían su criterio y no el del clasificador.
- `npm run check` reúne todas las comprobaciones salvo los recorridos; el hook de pre-commit lo ejecuta. Tras tocar `src/ui`, pasa también `npm run e2e`, que usa el Chrome instalado.
- Los identificadores de vídeo en fixtures y pruebas empiezan por `SYN` y tienen 11 caracteres. Los ZIP de prueba se generan en código.
- Un módulo nuevo en `src/` se añade a `ALLOWED_IMPORTS`, en `eslint.config.js`.
- Las decisiones técnicas que cambien o concreten el plan se anotan en `docs/adr/`.
