# Títulos públicos

`pilot.json` contiene 200 títulos de YouTube con el nombre de su canal. Sirven para medir el clasificador de temas. **Ninguno procede de un historial personal.**

- **Fuente:** [SponsorBlock YouTube Metadata](https://huggingface.co/datasets/ScriptSmith/sponsorblock-youtube-metadata-2024), de ScriptSmith, con licencia [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Cambios:** se han seleccionado 200 filas y conservado solo título, canal e idioma. `id`, `stratum` y `weight` son propios.
- **Cómo se eligieron:** `scripts/fetch-titles.ts` y `scripts/build-pilot.ts`, con semilla fija y un título por canal como máximo. Se excluyen los que contienen palabras de temas sensibles, salvo los de actualidad.
- **Sesgo conocido:** son vídeos con patrocinios de 2024, con mucho videojuego y tecnología. No representan un historial cualquiera.

`pilot-labels.txt` guardará las etiquetas humanas, una serie por línea.
