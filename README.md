# En visto

Un roast de tu historial de YouTube, en forma de wrap. No te va a gustar. Se lee entero en el navegador: nada se sube ni se guarda.

**[Probarlo en la web](https://mouldyxs.github.io/en-visto/)**

![Cinco pantallas del wrap con datos inventados: portada, canal dominante, vídeo repetido, madrugada y racha](docs/img/wrap.jpg)

*Datos inventados. Nivel «Sin piedad».*

## Qué hace

1. Lee tu exportación de [Google Takeout](https://takeout.google.com), en ZIP, JSON o HTML.
2. Busca siete patrones: un canal dominante, un vídeo repetido, madrugadas, tu día récord, un atracón, una racha y un canal abandonado.
3. Te los cuenta uno por pantalla, con la cifra en grande y un chiste. Hay cuatro niveles de agresividad.

Cada pantalla enseña su evidencia: el dato, cómo se calcula y qué **no** significa. Si no hay datos suficientes para afirmar algo, se calla y dice por qué.

## Ejecutarlo en tu equipo

Requiere Node 24 o posterior.

```sh
npm install
npm run dev
```

Abre `http://localhost:4310` y pulsa «Probar con una persona inventada». No hace falta tener una exportación.

## Las decisiones que lo sostienen

**Los hechos los escribe el código.** Los chistes nunca llevan cifras propias: tienen un hueco que rellena el cálculo. Antes de mostrar una frase, un verificador vuelve a calcular sus números y sus condiciones. Si algo no cuadra, el chiste no sale.

**No se inventa lo que Takeout no dice.** El historial no incluye cuánto tiempo viste cada vídeo, así que la web habla de «reproducciones registradas» y nunca de horas.

**Prefiere callarse.** Un patrón que desaparecería al mover un poco el umbral se descarta. Así, un historial sin nada raro casi nunca da un falso positivo.

**Un archivo ajeno es un archivo hostil.** Hay límites de tamaño, expansión y número de registros medidos sobre los bytes reales, comprobación de integridad y rechazo de rutas peligrosas. O se lee entero y bien, o no se muestra nada.

## Privacidad

No es solo una promesa. Tres barreras impiden que el historial salga:

- La página publicada lleva una política de seguridad que prohíbe cualquier conexión.
- El proceso que lee el archivo apaga sus funciones de red y almacenamiento antes de empezar.
- El análisis de código rechaza cualquier uso de red o almacenamiento en `src/`.

Las pruebas importan un historial en Chrome y comprueban que no hay peticiones ni datos guardados. Los temas sensibles se excluyen con una lista de palabras que puede fallar, así que cualquier pantalla se puede ocultar a mano.

## Rendimiento

Web compilada en Chrome de escritorio, con historiales inventados dentro de un ZIP:

| Registros | JSON | HTML |
|---|---|---|
| 10.000 | 0,2 s | 0,8 s |
| 50.000 | 0,8 s | 1,4 s |
| 100.000 | 1,9 s | 2,4 s |
| 250.000 | 3,4 s | 5,9 s |

La lectura va en un Worker y la interfaz no se detiene: el hueco más largo entre fotogramas fue de 23 ms. Se repite con `npm run bench:browser`.

## Cómo está hecho

React, TypeScript, Vite y Tailwind. Es una web estática, sin servidor.

```text
src/core/sources    lee ZIP, JSON y HTML por partes
src/core/analytics  calcula las métricas
src/core/insights   detecta patrones o se abstiene
src/core/roast      elige el chiste y lo verifica
src/worker          ejecuta la importación fuera de la interfaz
src/ui              el wrap
```

ESLint impide que un módulo importe lo que no le toca.

| Comando | Qué hace |
|---|---|
| `npm run check` | Datos privados, tipos, estilo y pruebas |
| `npm run e2e` | Recorridos en el Chrome instalado, en escritorio y móvil |
| `npm run coverage` | Cobertura de la lógica; exige el 90 % de ramas |
| `npm run build` | Compila en `dist/` |
| `npm run publish:web` | Publica la web en GitHub Pages |

El diseño completo está en [`docs/plan-v3.md`](docs/plan-v3.md), y el porqué de cada decisión, en [`docs/adr/`](docs/adr/).

## Límites conocidos

- El HTML está contrastado con una exportación real en español. El JSON solo se ha probado con datos inventados.
- En HTML se admiten español e inglés; en otros idiomas hay que exportar en JSON.
- La música escuchada en YouTube normal no se puede separar: Takeout no la distingue.
- Hay uno o dos chistes por patrón y nivel, así que se repiten si vuelves.

## Sobre los chistes

Los escribió un modelo de IA y los eligió una persona, uno a uno. La web no usa IA: son textos fijos. El primer intento fracasó: en una votación a ciegas, 25 de 28 parejas acabaron en «ninguno tiene gracia» ([ADR 0013](docs/adr/0013-gemini-como-guionista.md)). Lo que funcionó fue acortar y atacar desde el dato ([ADR 0014](docs/adr/0014-directo-con-el-dato.md)).

---

Código con [licencia MIT](LICENSE). Los títulos públicos de `datasets/` tienen la suya, [CC BY 4.0](datasets/README.md).

Proyecto personal, sin relación con YouTube ni con Google.
