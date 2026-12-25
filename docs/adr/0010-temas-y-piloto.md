# 0010. Temas, clasificador inicial y piloto de etiquetado

**Fecha:** 2026-12-23 · **Estado:** aceptada; cambia la sección 9 del plan y concreta la 8. **Aplazada** por el ADR 0012: los temas quedan fuera de la primera versión

## Temas

- **Los siete del plan.** Se propuso dejar actualidad y deporte en *otro*, porque ningún detector los usa todavía, y el usuario decidió mantenerlos como temas propios. Actualidad se muestra solo agregada y no alimenta hallazgos, como dice el plan.
- **El clasificador nunca dice «otro».** Con un léxico no se distingue «trata de otra cosa» de «no lo reconozco», así que devuelve «sin tema» con su motivo: `no_data` o `ambiguous`.
- **Léxico:** un término fuerte basta; de los débiles hacen falta dos. El tema ganador debe sacar ventaja al segundo. Los atributos se buscan solo en el título.

## Cobertura en un historial real

Se midió antes de pedir etiquetas, para saber si merecían la pena. `npm run topics:coverage` solo imprime recuentos globales.

- Recibe tema bastante menos del 50 % de las reproducciones que exigía D4.
- Heredar el tema dominante del canal suma pocos puntos. No se incluye: complica el clasificador y no alcanza el mínimo.

## D4 deja de exigir una cobertura mínima

Aceptado por el usuario el 2026-12-23.

El plan exigía clasificar el 50 %. Ese mínimo protege afirmaciones sobre el reparto completo, como «tu tema principal es X», pero D4 solo afirma que dos temas coexisten.

- **Se quita** el mínimo del 50 %, con el que D4 casi nunca se activaría con este clasificador.
- **Se exige** una precisión alta en los dos temas, y el hecho dice «**al menos** el N %». Lo que no se clasifica sigue en el denominador, así que con buena precisión la cuota real solo puede ser mayor.
- **Se mantiene** la simulación de errores, que descarta el hallazgo si no aguanta la precisión medida.

## Piloto

- 200 títulos públicos, mitad en español y mitad en inglés, con un título por canal. Origen y licencia en `datasets/README.md`.
- **Dos muestras.** La general (140) mide los temas, con cuotas por tema y pesos que las compensan. La dirigida (60) busca títulos introductorios y sobre dormir, que en la general casi no aparecen, y limita el ASMR para que haya consejos de verdad; por eso el recall de los atributos solo vale para títulos parecidos.
- Quien etiqueta no ve lo que ha predicho el clasificador.
- Es un conjunto de **desarrollo**: sirve para corregir guía y léxico y para calcular el tamaño de la prueba. No habilita ninguna clase.
