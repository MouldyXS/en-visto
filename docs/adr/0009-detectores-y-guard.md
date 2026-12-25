# 0009. Detectores, Guard y valoración del piloto

> **Retirado el 25-12-2026:** las páginas de votación y las herramientas que se citan aquí ya cumplieron. Están en el commit `0bce7d8`.

**Fecha:** 2026-12-22 · **Estado:** aceptada el 2026-12-23, al cerrar la fase 3; incorporada a las secciones 6, 9, 10 y 11 del plan

## Detectores

- **Margen de estabilidad del 10 %.** Un resultado que cambiaría al mover el umbral un 10 % se descarta como `unstable`. El plan pedía callarse en ese caso sin fijar cuánto.
- **Efecto en D3.** Sin margen, un historial uniforme daba positivo un 2,5 % de las veces. En 400 simulaciones por escenario, con entre 30 y 120 días y reproducciones sueltas o agrupadas, queda entre el 0 % y el 0,5 %.
- **Las comprobaciones de estabilidad son métricas**, `creator_share_without_peak` y `night_share_half`, para que el Guard pueda recalcular también las premisas.
- **Música y temas sensibles** se descartan con dos listas cortas de palabras. Fallarán a veces, así que cada hallazgo puede ocultarse a mano. La abstención no revela qué se descartó.

## Guard

- **La capa de exageración se invierte.** Exigir marcas de exageración rechazaba 10 de 20 chistes válidos. Ahora rechaza lo que suene a dato real sobre un canal o un vídeo.
- **Medición con 40 frases no usadas para ajustarlo:** 0 de 20 válidas rechazadas y 2 de 20 engañosas aceptadas («Tu cuenta es la de un sonámbulo», «Un cuarto de siglo después seguirá sonando»). La medida es optimista: la misma persona escribió reglas y frases.
- **Sin límite temático, por decisión del usuario.** El plan prohibía a la hipérbole tocar la vida privada. Ahora puede burlarse de la vida social, el carácter o las noches de quien lee. Se admite cualquier «tienes el/la/menos… de/que un…», porque una comparación absurda no afirma nada comprobable.
- **Se mantiene la veracidad.** Siguen bloqueados los datos personales que el historial no contiene: pareja, jefe, familia o diagnósticos («tu jefe», «tu insomnio»), y las afirmaciones directas («tienes pocos amigos»).
- Las 24 plantillas son texto cerrado y revisado. El riesgo real llegará con textos de un modelo, y antes habrá que ampliar el corpus con frases ajenas.

## Cambios en el contrato

| Cambio | Motivo |
|---|---|
| `Premise.measure` | Una premisa puede referirse al valor, al límite inferior, al denominador o a la parte desconocida |
| `Finding.alternatives` en todos los hallazgos | D1 a D3 también las necesitan |
| `Entity.creatorName` en los vídeos | Permite reconocer la música por el canal |
| Solo existen `observed_pattern` y los tres predicados en uso | Los demás tipos llegan con los detectores que los emitan |
| Sin conectores | Cada frase del piloto tiene un solo hecho |

## Comparación ciega

`npm run evaluate` abre 18 parejas de niveles contiguos y las 24 frases sueltas, en orden aleatorio y con perfiles inventados. Los votos se guardan por versión de las plantillas; la 1 y la 2 se reescribieron para que fueran más duras y personales. No es ciega del todo: los niveles altos son más largos, y la longitud puede delatarlos.

El usuario cerró la fase con la versión 3 de las plantillas y sin aportar el resumen de votos. El objetivo provisional del 75 % queda, por tanto, sin medir.
