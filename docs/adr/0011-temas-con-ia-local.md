# 0011. Reconocer temas con IA local

**Fecha:** 2026-12-23 · **Estado:** aceptada a petición del usuario; se hará en la fase 7, que no está autorizada. Cambia las secciones 3, 4, 8, 13, 17, 18 y 19 del plan. **Aplazada** por el ADR 0012, junto con los temas

## Motivo

Las palabras clave reconocen menos de la mitad de las reproducciones de un historial real (ADR 0010). Muchos títulos no contienen ninguna palabra delatora, y ampliar el léxico no lo resuelve.

## Decisión

- **Las palabras clave van primero** y siguen siendo el único método sin IA. El modelo solo ve lo que ellas dejan sin tema.
- **Solo modelo local.** Los títulos nunca van a un proveedor externo para esto, ni con consentimiento: serían miles, y la fase 8 se basa en enviar lo mínimo.
- **Qué recibe:** título y canal, sin fechas, enlaces, identificadores ni recuentos. El servicio no los guarda ni los escribe en sus registros.
- **Activación expresa**, con aviso de que los títulos salen del navegador hacia el servicio de tu equipo.
- **Respuesta cerrada:** un tema de la lista, los atributos o «no se sabe». Un título con instrucciones ocultas puede, como mucho, recibir un tema equivocado.
- **No activa nada por sí mismo.** Se evalúa aparte, con el mismo conjunto de prueba y los mismos mínimos por clase. Si no supera a las palabras clave, no se incluye.

## Cantidad de títulos

Clasificar decenas de miles de títulos con un modelo local puede tardar demasiado. Se medirá al empezar la fase 7. Si es así, se clasificará una **muestra al azar** de reproducciones y la cuota se dará con su intervalo: con 1.000, el margen por muestreo es de unos 3 puntos, sin contar los errores del modelo. Basta para D4, pero no para D5 y D6, que necesitan encontrar títulos concretos.

## Alternativa descartada

**Modelo dentro del navegador.** Evitaría el servicio, pero obligaría a descargar un modelo en la web y a mantener dos formas de ejecutar IA. Se reconsiderará si la fase 7 no llega a hacerse.
