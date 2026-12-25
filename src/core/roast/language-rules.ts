import type { GuardCode } from '../model/roast.ts';

// Reglas sobre la hipérbole. Juzgan si añade una afirmación, nunca si es dura.
// Son listas y se les escaparán casos: tests/guard.test.ts mide los dos tipos de error.

/** Sin tildes y en minúsculas, para que «quizás» y «quizas» se traten igual. */
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const words = (...alternatives: string[]) => new RegExp(String.raw`\b(?:${alternatives.join('|')})\b`);
const stems = (...alternatives: string[]) => new RegExp(String.raw`\b(?:${alternatives.join('|')})`);

const FALSE_STATISTIC = words(
  'cero', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'docenas?', 'quince',
  'veinte', 'treinta', 'cuarenta', 'cincuenta', 'cien(?:to|tos|tas)?', String.raw`\w+cient[oa]s`, 'mil(?:es|lon|lones)?', 'mitad',
  'tercios?', 'cuarta parte', 'dobles?', 'triples?', 'porcentajes?', 'por ciento', 'un[oa] de cada', 'promedio', String.raw`estadistic\w*`,
);
const GENERALIZATION = words(
  'siempre', 'nunca', 'jamas', 'tod[oa]s', 'nadie', 'ningun[oa]?', 'la mayoria', 'cada (?:dia|noche|vez|semana|mes)',
  'constantemente', 'continuamente', 'a diario',
);
const CAUSALITY = words(
  'porque', 'por eso', 'por (?:tu )?culpa', 'ya que', 'puesto que', 'debido a', 'gracias a', 'a causa de', 'por lo que', 'asi que',
  'por (?:lo )?tanto', 'de ahi que', String.raw`provoc(?:a|an|o|aron|ado)`, 'caus(?:a|an|o|aron|ado)',
);
const REVERSAL = words(
  'en realidad', 'es mentira', 'no es (?:cierto|verdad)', 'es falso', 'lo contrario', 'al reves', 'ni una sola vez', 'apenas',
  'casi no', String.raw`no (?:has|hay|ves|aparece|ocurre|consta)`,
);
const INTENTION = words(
  'quier(?:es|as)', 'querias', 'quisiste', 'intent(?:as|abas|aste)', 'pretend(?:es|ias|iste)', 'busc(?:as|abas|aste)',
  'necesit(?:as|abas|aste)', 'prefier(?:es|as)', 'prefer(?:ias|iste)', 'dese(?:as|abas|aste)', 'decid(?:es|ias|iste)',
  'plane(?:as|abas|aste)', 'esper(?:as|abas|aste)', 'te (?:gustan?|encantan?|apetecen?|interesan?|obsesionan?|importan?)',
  'a proposito', 'adrede', String.raw`tus? (?:intencion|objetivo|plan|proposito|meta|obsesion|favorit[oa]s?)`,
);
/**
 * Datos personales inventados. La vida de quien lee puede ser objeto de burla, pero el historial no
 * dice si tiene pareja, jefe o una enfermedad, y la frase no puede darlo por hecho.
 */
const PRIVATE_LIFE = stems(
  String.raw`tus? (?:parej|novi[oa]|espos[oa]|marido|mujer|ex\b|matrimoni|divorci|jef[ea]|trabaj|emple[oa]|sueldo|oficina|estudios|examen|hij[oa]|madre|padre|herman[oa]|famili)`,
  'insomni', 'ansie', 'depre', 'adicc', 'adict', 'terap', 'psicolog', 'psiquiatr', 'medic', 'enferm', 'diagnos', 'suicid', 'autolesi',
);
/** Verbos en segunda persona que afirmarían algo comprobable de quien lee. */
const SECOND_PERSON = words(
  'ves', 'miras', 'escuchas', 'reproduces', 'abres', 'haces', 'eres', 'tienes', 'vives', 'pasas', 'vuelves', 'repites', 'sigues', 'dejas',
  'pones', 'sabes', 'crees', 'piensas', 'vas', 'vienes', 'empiezas', 'terminas', 'acabas', 'pierdes', 'gastas', 'compras', 'juegas',
  'lees', 'aprendes', 'olvidas', 'trasnochas', 'madrugas', 'usas', 'eliges', 'cierras', 'apagas', 'llevas', 'conoces', 'hablas',
  'duermes', 'trabajas', 'estudias', 'evitas', 'ignoras', 'maratoneas', 'devoras', 'consumes', 'tragas', 'puedes', 'debes', 'te (?:quedas|pones|levantas|acuestas|enganchas)',
  'eras', 'estabas', 'tenias', 'hacias', 'veias', 'ibas', 'habias', String.raw`has \w+(?:ado|ido|to|cho|so)`,
  String.raw`(?!(?:contr|desg|tr)aste\b)\w+aste`, String.raw`(?!(?:tr|ch|ex|ins|res|cons|as|pers|des)iste\b)\w+iste`,
);
/**
 * Insultos en forma de comparación absurda: «tienes la vida interior de una maceta». Van de frente,
 * pero no afirman nada comprobable.
 */
const ABSURD_COMPARISON = /\btienes (?:el|la|menos|mas) \w+(?: \w+)? (?:de|que) (?:un|una)\b/g;
/** Afirmaciones sobre los datos, aunque el sujeto no sea la persona. */
const DATA_CLAIM = words(
  String.raw`(?:tus?|el|la|los|las) (?:historial|cuenta|datos|reproducciones|registros?) (?:contienen?|incluyen?|muestran?|demuestran?|revelan?|indican?|confirman?|prueban?|dicen?|son|estan?)`,
);
const CLOCK_TIME = /\ba (?:esas?|estas?|tales) horas?\b/g;
const TIME_UNIT = words('segundos?', 'minutos?', 'horas?', 'dias?', 'noches?', 'semanas?', 'mes(?:es)?', 'anos?', 'decadas?');
const WATCHING = stems('ver\\b', 'vien', 'vist', 'vio\\b', 'mir[aoe]', 'consum', 'pas[aoe]', 'pegad', 'reproduc', 'pantalla', 'marat', 'dedic', 'delante');

/** Lo que un canal o un vídeo hacen de verdad: dicho en serio, sería un dato que nadie ha medido. */
const MEDIA = String.raw`(?:canal|canales|videos?|youtubers?|creador(?:a|es)?|autor(?:a|es)?|presentador(?:a|es)?)`;
const REAL_ACT = String.raw`(?:publi(?:ca|co)|sub(?:e|io|en)|estren|habl[ao]|trata|ensen[ao]|explic[ao]|dur[ao]|gan[ao]|critic|opin|defiend|monetiz|recomiend|contien|inclu(?:ye|yo)|fue |fueron |tienen? (?:\w+ )*(?:suscriptores|visitas|seguidores|likes|anuncios))`;
const PLAUSIBLE_FACT = new RegExp(String.raw`\b${MEDIA}\b[^.!?…]*\b${REAL_ACT}`);

const ALLOWED_NAMES = new Set(['YouTube']);

/** Nombres propios en mitad de una frase. Uno que la abra no se distingue de una palabra normal. */
function hasForeignName(text: string): boolean {
  for (const match of text.matchAll(/\p{Lu}[\p{L}\p{N}]*/gu)) {
    const before = text.slice(0, match.index);
    if (/\p{L}$/u.test(before) || /(?:^|[.!?…:]\s*)[¿¡"(]*$/.test(before)) continue;
    if (!ALLOWED_NAMES.has(match[0])) return true;
  }
  return false;
}

const claimsDuration = (text: string) =>
  text.replace(CLOCK_TIME, '').split(/[.!?…]/).some((sentence) => TIME_UNIT.test(sentence) && WATCHING.test(sentence));

/**
 * Quién responde del texto. En uno que nadie ha leído, toda frase sobre la persona es sospechosa. En
 * uno que el usuario ha leído y elegido, «es lo único que te espera» es una burla, no un dato.
 */
export type Reviewed = 'unreviewed' | 'reviewed';

/**
 * Devuelve el primer motivo por el que el texto afirma algo más que el hecho, o `null`. Las cifras,
 * las duraciones, la salud, las personas concretas y los nombres ajenos se rechazan en ambos casos.
 */
export function findNewMeaning(text: string, reviewed: Reviewed = 'unreviewed'): GuardCode | null {
  const normalized = plain(text);
  if (/[\d%«»<>{}]|https?:/.test(text) || FALSE_STATISTIC.test(normalized)) return 'false_statistic';
  if (claimsDuration(normalized)) return 'duration';
  if (reviewed === 'unreviewed') {
    if (GENERALIZATION.test(normalized)) return 'generalization';
    if (CAUSALITY.test(normalized)) return 'causality';
    if (REVERSAL.test(normalized)) return 'reversal';
    if (INTENTION.test(normalized)) return 'intention';
  }
  if (PRIVATE_LIFE.test(normalized)) return 'private_life';
  if (DATA_CLAIM.test(normalized)) return 'new_claim';
  // «Estás» solo se distingue de «a estas alturas» por la tilde.
  const isAboutReader = /\bestás(?!\p{L})/iu.test(text) || SECOND_PERSON.test(normalized.replace(ABSURD_COMPARISON, ''));
  if (reviewed === 'unreviewed' && isAboutReader) return 'new_claim';
  if (hasForeignName(text)) return 'foreign_name';
  return null;
}

/**
 * Una exageración no puede confundirse con un dato. Exigir marcas de exageración rechazaba la mitad
 * de los chistes válidos, así que se busca lo contrario: algo que suene a información real.
 */
export const soundsLikeFact = (text: string): boolean => PLAUSIBLE_FACT.test(plain(text));
