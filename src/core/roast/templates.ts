import type { DetectorId } from '../model/evidence.ts';
import type { Intensity } from '../model/roast.ts';

// 7 detectores × 4 niveles, con una o dos variantes, elegidas por el usuario (ADR 0014). El hecho lo
// pone el código. Todas empiezan por la cifra, porque el wrap la pinta en grande y sigue con el resto.
// Lo que sube con el nivel es a qué ataca: 1, el dato; 2, el gusto; 3, la forma de ser; 4, la vida entera,
// con el peor golpe al final, sin cumplidos, disculpas ni moralejas.

export const TEMPLATES: Record<DetectorId, Record<Intensity, [string, ...string[]]>> = {
  dominant_creator: {
    1: [
      '{cifra} para un solo canal. Hay todo un internet ahí fuera, por si nadie te lo ha dicho.',
      '{cifra} para un solo canal. Ya que estás, pide las llaves.',
    ],
    2: [
      '{cifra} para un solo canal. Eres de quien va a un bufé libre y se llena el plato de pan.',
    ],
    3: ['{cifra} para un solo canal. No es fidelidad: es que conocer algo nuevo te da pereza, y se nota cuando hablas.'],
    4: ['{cifra} para un solo canal. Cuando te pregunten quién eres, pasa el enlace. Es más corto y cae mejor que tú.'],
  },
  recurrent_video: {
    1: [
      '{cifra} con el mismo vídeo. Por si cambiaba el final.',
      '{cifra} con el mismo vídeo. A este paso te ponen en los créditos.',
    ],
    2: [
      '{cifra} con el mismo vídeo. Ni quien lo editó lo ha visto tanto, y a esa persona le pagaban.',
      '{cifra} con el mismo vídeo. El algoritmo ya no te recomienda nada: se ha rendido contigo.',
    ],
    3: ['{cifra} con el mismo vídeo. Es la relación más larga que has tenido con algo que no puede irse.'],
    4: ['{cifra} con el mismo vídeo. Vuelves a él como nadie ha vuelto nunca a ti: con ganas.'],
  },
  night_activity: {
    1: ['{cifra} de madrugada. Tu cama te tiene en visto.'],
    2: ['{cifra} de madrugada. A esa hora ni el algoritmo se esfuerza: te pone lo que sobra, y te gusta.'],
    3: ['{cifra} de madrugada. No es que no tengas sueño: es que apagar la pantalla te deja a solas contigo, y ni tú te aguantas.'],
    4: ['{cifra} de madrugada. Mañana irás con sueño a todas partes. Menos mal que no te esperan en ninguna.'],
  },
  busiest_day: {
    1: [
      '{cifra} en un día. Y seguro que dijiste "uno más y lo dejo".',
      '{cifra} en un día. Al menos el pulgar hizo deporte.',
    ],
    2: [
      '{cifra} en un día. Cuando YouTube preguntó si seguías ahí, no era un aviso: era preocupación.',
      '{cifra} en un día. A partir de cierto punto ya no elegías vídeos: te los servían como el pienso.',
    ],
    3: [
      '{cifra} en un día. Y al acabar seguro que dijiste que no te da la vida.',
      '{cifra} en un día. Tienes la fuerza de voluntad de una puerta automática: basta con que algo se mueva delante.',
    ],
    4: ['{cifra} en un día. Nadie preguntó dónde te habías metido. Quien te conoce ya sabe que en ninguna parte, y quien no te conoce no se pierde nada.'],
  },
  creator_binge: {
    1: ['{cifra} del mismo canal en un día. En algunos países eso ya cuenta como pareja de hecho.'],
    2: [
      '{cifra} del mismo canal en un día. Te gustó un bombón y te comiste la caja entera, con el cartón.',
      '{cifra} del mismo canal en un día. Ni quien lo hace se aguantaría tanto.',
    ],
    3: [
      '{cifra} del mismo canal en un día. Así eres con todo: te obsesionas, lo exprimes y luego preguntas por qué la gente se agobia.',
      '{cifra} del mismo canal en un día. Si alguien te escribiera a ti con esa insistencia, le bloquearías. Tú a eso lo llamas interés.',
    ],
    4: [
      '{cifra} del mismo canal en un día. Fue tu mejor conversación en mucho tiempo, y no dijiste ni una palabra. Por eso salió bien.',
      '{cifra} del mismo canal en un día. Esa persona habla sola en una habitación y la escucha un montón de gente. Tú también hablas a solas, pero a ti no te escucha nadie.',
    ],
  },
  longest_streak: {
    1: [
      '{cifra} sin fallar. Ni el cartero.',
      '{cifra} sin fallar. Los dentistas matarían por esa constancia.',
    ],
    2: [
      '{cifra} sin fallar. Con esa constancia se aprende un idioma. Tú has aprendido dónde está el botón de saltar anuncios.',
      '{cifra} sin fallar. A todas las plantas que se te han secado les gustaría hacerte unas preguntas.',
    ],
    3: [
      '{cifra} sin fallar. Por fin algo que no dejas a medias, y era esto.',
      '{cifra} sin fallar. El gimnasio, el inglés y la guitarra no llegaron ni a la primera semana.',
    ],
    4: [
      '{cifra} sin fallar. Ni un día tuviste nada mejor que hacer, ni a nadie mejor con quien estar. Y esta era tu época buena.',
      '{cifra} sin fallar. Si alguna vez alguien te hubiera necesitado de verdad, habría un hueco.',
    ],
  },
  abandoned_creator: {
    1: [
      '{cifra} y adiós. Se te enfría el amor antes que el café.',
      '{cifra} y adiós. Eso se llama irse sin pagar.',
    ],
    2: ['{cifra} y luego, nada. Cambias de ídolo como de calcetines, y ojalá los calcetines más a menudo.'],
    3: [
      '{cifra} y te fuiste sin una explicación. Luego dirás que el problema son los demás.',
      '{cifra} y te fuiste. Te entusiasmas fuerte y desapareces rápido. Pregunta en cualquiera de tus grupos, si te queda alguno.',
    ],
    4: [
      '{cifra} y desapareciste. Así acaba todo lo tuyo: te cansas, te vas y el sitio mejora.',
      '{cifra} y te fuiste. No se ha notado. Con tus despedidas siempre ocurre lo mismo: solo te enteras tú.',
    ],
  },
};
