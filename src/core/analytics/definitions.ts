import type { MetricDefinition } from '../model/evidence.ts';

const NOT_WATCH_TIME = 'Tiempo de visualización ni vídeos vistos completos';

export const DEFINITIONS = [
  {
    id: 'plays',
    version: 1,
    meaning: 'Reproducciones registradas',
    formula: 'Registros con vídeo identificado, sin anuncios, YouTube Music ni duplicados',
    doesNotMean: [NOT_WATCH_TIME, 'Vídeos distintos'],
  },
  {
    id: 'active_days',
    version: 1,
    meaning: 'Días con alguna reproducción registrada',
    formula: 'Fechas locales distintas',
    doesNotMean: [NOT_WATCH_TIME, 'Días seguidos'],
  },
  {
    id: 'creator_share',
    version: 1,
    meaning: 'Parte de las reproducciones que corresponde a un canal',
    formula: 'Reproducciones del canal / reproducciones con canal conocido',
    doesNotMean: [NOT_WATCH_TIME, 'Preferencia por el canal', 'Suscripción'],
  },
  {
    id: 'creator_share_without_peak',
    version: 1,
    meaning: 'Cuota mínima de un canal al descartar un mes cualquiera',
    formula: 'La menor cuota del canal que resulta de quitar, uno a uno, cada mes',
    doesNotMean: ['Cuota de todo el periodo'],
  },
  {
    id: 'night_share',
    version: 1,
    meaning: 'Parte de las reproducciones registradas de madrugada',
    formula: 'Reproducciones entre las 00:00 y las 05:59, hora local / total',
    doesNotMean: [NOT_WATCH_TIME, 'Insomnio ni horas de sueño'],
  },
  {
    id: 'night_share_half',
    version: 1,
    meaning: 'Cuota de madrugada en cada mitad del periodo',
    formula: 'Como la cuota nocturna, solo con la primera o la segunda mitad de los días activos',
    doesNotMean: ['Cuota de todo el periodo'],
  },
  {
    id: 'video_days',
    version: 1,
    meaning: 'Días en que se repite un mismo vídeo',
    formula: 'Fechas locales distintas con ese vídeo',
    doesNotMean: [NOT_WATCH_TIME, 'Número total de reproducciones del vídeo'],
  },
  {
    id: 'busiest_day',
    version: 1,
    meaning: 'Reproducciones registradas en el día que más tiene',
    formula: 'El mayor recuento de una fecha local; si hay empate, la primera',
    doesNotMean: [NOT_WATCH_TIME, 'Reproducciones sin pausa entre ellas'],
  },
  {
    id: 'median_to_busiest_day',
    version: 1,
    meaning: 'Un día corriente comparado con el día récord',
    formula: 'Mediana de reproducciones por día activo / reproducciones del día récord',
    doesNotMean: [NOT_WATCH_TIME, 'Media diaria'],
  },
  {
    id: 'creator_day_share',
    version: 1,
    meaning: 'Parte de las reproducciones de un día que corresponde a un canal',
    formula: 'Reproducciones del canal ese día / reproducciones de ese día con canal conocido',
    doesNotMean: [NOT_WATCH_TIME, 'Cuota de todo el periodo', 'Vídeos distintos'],
  },
  {
    id: 'longest_streak',
    version: 1,
    meaning: 'Racha más larga de días seguidos con alguna reproducción registrada',
    formula: 'Fechas locales consecutivas con al menos una reproducción; si hay empate, la primera racha',
    doesNotMean: [NOT_WATCH_TIME, 'Actividad continua dentro de cada día'],
  },
  {
    id: 'days_after_creator',
    version: 1,
    meaning: 'Días con actividad después de la última reproducción de un canal',
    formula: 'Fechas locales posteriores con alguna reproducción de canal conocido',
    doesNotMean: ['Días de calendario', 'Que el canal siga publicando', 'Motivo de la ausencia'],
  },
  {
    id: 'plays_by_time',
    version: 1,
    meaning: 'Reparto de las reproducciones registradas en el tiempo',
    formula: 'Reproducciones por hora, día de la semana o mes, en hora local',
    doesNotMean: [NOT_WATCH_TIME, 'Tiempo de conexión'],
  },
] as const satisfies MetricDefinition[];

export type DefinitionId = (typeof DEFINITIONS)[number]['id'];
