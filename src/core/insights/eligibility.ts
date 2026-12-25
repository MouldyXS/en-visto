import type { Entity } from '../model/evidence.ts';

// Listas cortas y provisionales. Se les escaparán casos: por eso cada hallazgo puede ocultarse a mano.

const MUSIC_TITLE =
  /\b(official (music |lyric )?(video|audio)|(video|audio)(clip)? oficial|videoclip|lyrics?|letra|karaoke|remix|visualizer|full album|[aá]lbum completo|feat|ft)\b/i;
const MUSIC_CREATOR = /(\s-\s(topic|tema)$|vevo$|\brecords$|\bmusic$|\bm[uú]sica$)/i;

/** Temas que no deben acabar en un chiste: salud, sexualidad, religión, ideología y violencia. */
const SENSITIVE = new RegExp(
  String.raw`(?<!\p{L})(${[
    'ansiedad', 'anxiety', 'depresi[oó]n', 'depression', 'suicid\\p{L}*', 'autolesi\\p{L}*', 'self.?harm', 'trauma\\p{L}*',
    'c[aá]ncer', 'tumor\\p{L}*', 'enfermedad\\p{L}*', 's[ií]ndrome', 'trastorno\\p{L}*', 'disorder', 'autis\\p{L}*', 'tdah', 'adhd',
    'anorexia', 'bulimia', 'adicci[oó]n\\p{L}*', 'addiction', 'alcoholi\\p{L}*', 'embarazo', 'pregnan\\p{L}*', 'aborto', 'abortion',
    'vih', 'hiv', 'sexo', 'sexual\\p{L}*', 'sexy', 'porn\\p{L}*', 'gay', 'lesbian\\p{L}*', 'transg[eé]nero', 'transgender', 'lgb\\p{L}*',
    'dios', 'jes[uú]s', 'cristian\\p{L}*', 'cat[oó]lic\\p{L}*', 'iglesia', 'church', 'biblia', 'bible', 'islam\\p{L}*', 'musulm\\p{L}*',
    'muslim\\p{L}*', 'cor[aá]n', 'quran', 'jud[ií]\\p{L}*', 'jewish', 'oraci[oó]n', 'prayer', 'elecci[oó]n\\p{L}*', 'election\\p{L}*',
    'president\\p{L}*', 'partido pol[ií]tico', 'pol[ií]tic\\p{L}*', 'politic\\p{L}*', 'izquierda', 'derecha', 'comunis\\p{L}*',
    'fascis\\p{L}*', 'abuso\\p{L}*', 'abuse', 'violaci[oó]n', 'rape', 'maltrato', 'duelo', 'grief', 'funeral', 'divorcio', 'divorce',
  ].join('|')})(?!\p{L})`,
  'iu',
);

export const looksMusical = ({ kind, label, creatorName }: Entity) =>
  MUSIC_TITLE.test(label ?? '') || MUSIC_CREATOR.test((kind === 'creator' ? label : creatorName) ?? '');

export const looksSensitive = ({ label, creatorName }: Entity) =>
  SENSITIVE.test(label ?? '') || SENSITIVE.test(creatorName ?? '');
