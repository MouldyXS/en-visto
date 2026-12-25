# Formato de Google Takeout

| Formato | Estado |
|---|---|
| HTML en español | **Verificado** el 2026-12-22 con un export real, sin registros rechazados |
| HTML en inglés | Sin verificar |
| JSON | Sin verificar; sigue el esquema de Google |

Los ejemplos de este documento son inventados.

## Cómo verificar un export

1. Exporta en Google Takeout solo el historial de YouTube.
2. Guarda el ZIP fuera del repositorio.
3. Ejecuta `npm run inspect -- "C:\ruta\al\takeout.zip"`. Funciona en local, sin red, y oculta los valores.
4. Revisa la salida y decide si la compartes.

## HTML

Ruta observada: `Takeout/YouTube y YouTube Music/historial de videos/historial de reproducciones.html`. Una exportación puede llegar en varios ZIP, con el historial en uno solo.

Cada registro es un `<div class="outer-cell …">` con estas partes útiles:

| Parte | Contenido | Campo equivalente |
|---|---|---|
| `mdl-typography--title` | `YouTube` o `YouTube Music` | `header` |
| `mdl-typography--body-1`, primera línea | `Has visto <a href="…">Título</a>` | `title`, `titleUrl` |
| Líneas intermedias, si las hay | `<a href="…/channel/…">Canal</a>` | `subtitles` |
| Última línea | `22 dic 2026, 5:43:34 p.m. GMT-03:00` | `time` |
| `mdl-typography--caption` | Secciones con etiqueta: `Productos:`, `Detalles:` | `details` |

Las líneas se separan con `<br>`. Antes de `a.m.` y `p.m.` hay un espacio estrecho (U+202F). Los registros van del más reciente al más antiguo.

**Casos observados**

| Caso | Cómo aparece |
|---|---|
| Vídeo sin título, probablemente no disponible | El título es el propio enlace |
| Publicación de la comunidad | Enlace `/post/…`; no es un vídeo |
| Publicación no disponible | «Has visto una publicación que ya no está disponible», sin enlace |
| YouTube Music | Enlace a `music.youtube.com` |
| Anuncio | `Detalles:` con «De los anuncios de Google», sin canal |

## JSON

Procede del [esquema de Google](https://developers.google.com/data-portability/schema-reference/my_activity), que describe su API de portabilidad y no garantiza que Takeout sea idéntico.

| Campo | Uso | Si falta |
|---|---|---|
| `time` | Instante; exige zona horaria | Registro descartado |
| `title` | Título, con prefijo localizado | Se acepta |
| `titleUrl` | Identificador del vídeo y servicio | Se acepta sin vídeo |
| `subtitles[0]` | Nombre e identificador del canal | Se acepta sin canal |
| `header` | Producto | Se acepta |
| `details[].name` | Procedencia, como «From Google Ads» | Se acepta |

Los demás campos se ignoran. Ningún formato incluye duración de visualización.

## Preguntas abiertas

- Los Shorts no se distinguen: no se observó ningún enlace `/shorts/`, y no se sabe si aparecen como vídeos normales.
- Si todos los anuncios llevan `Detalles:`.
- Si una cuenta con varios canales genera varios historiales. Hoy se rechazan con un aviso.
- El límite de 300 MB por archivo equivale a unos 270.000 registros en HTML; un historial mayor se rechaza.
