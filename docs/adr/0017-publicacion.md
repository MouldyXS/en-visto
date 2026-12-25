# ADR 0017. Qué se revisa antes de publicar

- **Fecha:** 25-12-2026
- **Estado:** aceptado; el usuario autorizó publicar el 25-12-2026

## Revisión de fugas

Se revisó todo el historial de Git, no solo la última versión:

- **Claves, tokens, rutas de usuario y correos:** ninguno. Los commits usan un correo «noreply».
- **Comparación con un historial real:** el programa buscó cada identificador, título y canal en el repositorio e imprimió solo recuentos. Ningún identificador coincide. Las coincidencias de texto son una frase fija de Google y expresiones corrientes.
- **Web compilada:** sin rutas personales ni mapas de código.
- **Corregido:** la documentación daba cifras de la exportación real.

`scripts/check-private.mjs` bloquea también rutas de usuario y correos.

## Decisiones

- **Se publica un historial nuevo, con un solo commit y la hora en UTC.** Los commits locales llevan el desfase horario del equipo y las cifras que se han retirado. El historial completo se queda en local, así que las referencias a `0bce7d8` no se podrán seguir desde fuera.
- **Rutas relativas** en la compilación, para que sirva en cualquier carpeta.
- **`licencias.txt`** acompaña a la web con las licencias de las librerías, incluidas las del Worker.

## Nombre

El proyecto pasa de «YouTube Roast» a **En visto**, elegido por el usuario. Las [normas para la API de YouTube](https://developers.google.com/youtube/terms/branding-guidelines) prohíben usar «YouTube» o «YT» en el nombre de una aplicación, y admiten describirla como «para YouTube». Este proyecto no usa la API, pero las normas generales de Google también piden no incluir sus marcas en nombres de productos. Tampoco quieren que se imite su aspecto, así que la portada deja de ser roja y blanca.

«YouTube» se usa solo para describir qué hace. Una búsqueda rápida no encontró otro producto con el nombre exacto; no es una consulta en un registro de marcas.

## Dónde y cómo

- **Repositorio público** [`MouldyXS/en-visto`](https://github.com/MouldyXS/en-visto), con licencia MIT.
- **GitHub Pages**, en <https://mouldyxs.github.io/en-visto/>. Sirve la rama `gh-pages`, que contiene solo la web compilada. `npm run publish:web` la actualiza a mano, si no hay cambios sin guardar y pasan las comprobaciones. Sin workflows, por decisión del usuario.
- **Límite:** Pages no permite añadir cabeceras, así que el Worker no lleva la política de seguridad de la página. Lo cubre la anulación de sus funciones de red (ADR 0016).
