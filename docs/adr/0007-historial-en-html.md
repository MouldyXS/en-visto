# 0007. El historial en HTML se lee celda a celda, sin DOM

**Fecha:** 2026-12-22 · **Estado:** aceptada

**Contexto.** El plan dejaba el HTML fuera del MVP y solo pedía explicar cómo reexportar. Es el formato que trae la primera exportación real, y el usuario pidió admitirlo. Un Worker no tiene `DOMParser` y el archivo ocupa del orden de 1 KB por registro, así que cargarlo entero no es viable.

**Decisión.**
- Un lector propio corta el archivo por cada `outer-cell` y traduce la celda al mismo objeto que da el JSON. La validación, los límites, el Worker y el inspector son comunes.
- El HTML solo se interpreta como texto y nunca se inserta en la página.
- Las fechas se aceptan si el mes está en español o inglés y la zona es inequívoca. No se adivina: `CST` se rechaza porque puede ser China o Chicago.
- Si están los dos formatos, se usa el JSON, cuyas fechas no dependen del idioma.
- El historial se reconoce por contenido, con mayoría de enlaces a vídeos, porque el de búsquedas también puede incluir alguno. Se aplica a ambos formatos.

**Medición** (export real, Node 24, equipo de desarrollo): 3,5 s, 178 MB de pico y ningún registro descartado. En Chromium 156, 145.000 registros sintéticos (125 MB): entre 4,6 y 5,9 s.

**Consecuencias.** Dependemos de clases CSS que Google puede cambiar. En ese caso, o con otro idioma, la importación se rechaza entera y se recomienda el JSON. Las expresiones regulares excluyen «<» dentro de una etiqueta: sin eso, un registro hostil tardaba 50 s.
