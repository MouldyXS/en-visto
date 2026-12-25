# 0013. Gemini escribe el banco de remates; la IA en directo se aplaza

> **Retirado el 25-12-2026:** las páginas de votación y las herramientas que se citan aquí ya cumplieron. Están en el commit `0bce7d8`.

**Fecha:** 2026-12-23 · **Estado:** aceptada por el usuario. Cambia las secciones 1, 3, 4, 10, 12, 13, 17, 18, 19 y 20 del plan, y sustituye la parte del ADR 0012 sobre la IA local

## Decisión

- **Un modelo potente escribe remates una sola vez**, sobre hechos inventados. El usuario elige los buenos y se guardan como plantillas en la web.
- **La web sigue siendo estática**, sin IA, claves ni servidor. El servicio local y la IA en directo pasan a la fase 8.
- **Primero, una prueba:** 12 remates por detector con Gemini 3.8 Flash y comparación a ciegas contra las plantillas actuales. Objetivo provisional: que gane o empate en la mitad de las parejas. Si no llega, se mantienen las plantillas.

## Motivo

La IA en directo no iba a recibir nombres de canales ni de vídeos, solo hechos como «un canal, 40 vídeos en un día». Aporta poco frente a un banco amplio ya revisado, y exigiría a cada persona una clave y un servicio instalado.

## Prueba previa con modelos locales

Se hizo con perfiles inventados y tres remates por detector y nivel, 84 en total.

| Modelo | Superan el Guard | Casos con un remate válido y propio |
|---|---|---|
| Gemma 4 12B, primer encargo | 71 | 26 de 28 |
| Gemma 4 12B, encargo corregido | 65 | 27 de 28 |
| Qwen 3.5 9B | 34 | 16 de 28 |

- **El encargo importa.** El primero casi imponía «tienes la X de un Y» y salían insultos genéricos. Explicar qué tiene de ridículo cada hecho lo mejoró, aunque se ajustó con los mismos perfiles.
- **El Guard deja pasar errores de un modelo:** dio por bueno «un año de disciplina» para una racha de 300 días. Por eso ningún texto de un modelo llega a la web sin que una persona lo lea.
- Nadie ha votado los remates de Gemma. El script de los modelos locales se ha retirado.

## La API no responde (23-12-2026)

Con una clave válida, Gemini 3.8 Flash y Gemini Hydrogen devolvieron errores 503 o no contestaron en dos minutos, también tras los reintentos. No llegó ningún remate. Hay informes públicos iguales de otros desarrolladores con 3.8 Flash.

Alternativa sin clave ni coste: `npm run jokes:prompt` escribe un encargo único con los siete hechos inventados, el usuario lo pega en la página de Gemini y `npm run jokes:paste` convierte la respuesta en parejas, con los mismos filtros. Sus ejemplos de tono no salen de las plantillas, porque aquí los siete hechos van juntos y el modelo vería el texto contra el que compite. La vía con API se conserva: `npm run jokes:gemini -- <modelo>`.

Se envió dos veces desde un chat temporal, con el modelo Helio elegido; la página no confirma cuál respondió.

| Versión | Superan el Guard | Defectos que el Guard no mira |
|---|---|---|
| Primera | 82 de 84 | 10 comparaciones mal escritas («que contigo»), los 21 remates del nivel 4 con el mismo molde, 29 fuera de longitud |
| Encargo corregido | 77 de 84 | Casi sin tildes ni eñes; 14 de 21 del nivel 4 aún con «Hasta un...» y 3 fuera de longitud |

- **La votación usa la segunda.** El encargo se corrigió después de leer la primera, así que el resultado mide a Gemini con un encargo ya ajustado, no a la primera.
- **La ortografía de la segunda se restauró a mano**, para que no se reconociera en la comparación a ciegas. Un programa comprobó que solo cambiaban tildes y eñes; la única letra corregida fue «cambo» por «cambió».

## Resultado de la votación (24-12-2026)

Un votante, 28 parejas: **25 «Ninguno tiene gracia»**, 2 gana Gemini, 1 empate, 0 gana la plantilla. Gemini gana o empata en 3 de 28; el objetivo era la mitad. No se cumple.

El dato importante es otro: las plantillas actuales tampoco hacen gracia, así que «quedarse con las plantillas» no es una salida. Los dos bancos comparten encargo y reglas:

- Ningún remate usa la cifra del hecho ni le habla a la persona de lo que hizo: lo descarta el Guard (`SECOND_PERSON`, `FALSE_STATISTIC`).
- Casi todos siguen la misma idea: un objeto o un animal sale mejor parado que la persona.

Hipótesis sin probar: el chiste queda desconectado del dato, y pedir más remates con el mismo estilo no lo arregla. Siguiente paso: que el usuario elija un estilo antes de escribir más.

## Datos y clave

- **Solo salen hechos inventados**, sin nombres, y se pide a Google que no conserve la petición (`store: false`). En la opción gratuita, Google puede usar lo enviado para mejorar sus productos; aquí no importa, porque no hay datos de nadie.
- **La clave la escribe el usuario en su terminal.** Se ve un asterisco por carácter, no se guarda y solo viaja en la cabecera, a una dirección fija y sin seguir redirecciones. Los errores no enseñan la respuesta de Google.
- El control de datos privados busca también claves que empiecen por `AQ.`, además de `AIza`.
