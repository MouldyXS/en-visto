/** Perfiles inventados con patrones conocidos. Las horas están pensadas para la zona UTC. */
import { syntheticVideoId, type SyntheticRecord } from './synthetic.ts';

const DAY = 86_400_000;
const START = Date.UTC(2024, 0, 1);

/** Generador con semilla, para que cada perfil sea siempre idéntico. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 48_271) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

interface Shape {
  seed: number;
  days: number;
  perDay: number | ((day: number) => number);
  /** Hora local de cada reproducción, de 0 a 23; `position` es su número de orden. */
  hour: (random: () => number, position: number) => number;
  channel: (random: () => number, day: number) => number;
  /** Número de vídeo; por defecto, uno nuevo cada vez. */
  video?: (random: () => number, day: number, index: number) => number | null;
  title?: (video: number) => string;
  channelName?: (channel: number) => string;
}

function buildProfile({ seed, days, perDay, hour, channel, video, title, channelName }: Shape): SyntheticRecord[] {
  const random = createRandom(seed);
  const records: SyntheticRecord[] = [];
  let position = 0;
  for (let day = 0; day < days; day += 1) {
    const today = typeof perDay === 'number' ? perDay : perDay(day);
    for (let index = 0; index < today; index += 1) {
      const fresh = 1_000 + position;
      const id = video?.(random, day, index) ?? fresh;
      // Los segundos dependen del índice para que nunca coincidan dos registros.
      const time = START + day * DAY + hour(random, position) * 3_600_000 + Math.floor(random() * 60) * 60_000 + index * 1_000;
      const creator = channel(random, day);
      position += 1;
      records.push({
        header: 'YouTube',
        title: `Watched ${title?.(id) ?? `Vídeo inventado ${id}`}`,
        titleUrl: `https://www.youtube.com/watch?v=${syntheticVideoId(id)}`,
        subtitles: [{ name: channelName?.(creator) ?? `Canal inventado ${creator}`, url: `https://www.youtube.com/channel/UCsynthetic${creator}` }],
        time: new Date(time).toISOString(),
      });
    }
  }
  return records;
}

const anyChannel = (random: () => number) => 1 + Math.floor(random() * 60);
const daytime = (random: () => number) => 9 + Math.floor(random() * 14);
/** Recorre las 24 horas por turno: al azar, un perfil de cada cuarenta parecería nocturno. */
const everyHour = (_: () => number, position: number) => position % 24;
const BEGINNER_TOPICS = ['guitarra', 'ajedrez', 'cerámica'];

export const PROFILES = {
  /** El 40 % de lo que ve es del canal 0. */
  devotee: () => buildProfile({
    seed: 1, days: 120, perDay: 10, hour: daytime,
    channel: (random) => (random() < 0.4 ? 0 : anyChannel(random)),
  }),
  /** El 60 % ocurre entre las 00:00 y las 05:59. */
  nightOwl: () => buildProfile({
    seed: 2, days: 120, perDay: 10, channel: anyChannel,
    hour: (random) => (random() < 0.6 ? Math.floor(random() * 6) : daytime(random)),
  }),
  /** Ve el vídeo 7 un día de cada tres. */
  repeater: () => buildProfile({
    seed: 3, days: 120, perDay: 10, hour: daytime, channel: anyChannel,
    video: (_, day, index) => (index === 0 && day % 3 === 0 ? 7 : null),
  }),
  /** El día 50 tiene 150 reproducciones; los demás, 10. */
  marathoner: () => buildProfile({
    seed: 9, days: 120, perDay: (day) => (day === 50 ? 150 : 10), hour: daytime, channel: anyChannel,
  }),
  /** El día 50 ve 40 vídeos del canal 0; los demás, 10 de cualquiera. */
  binger: () => buildProfile({
    seed: 10, days: 120, perDay: (day) => (day === 50 ? 40 : 10), hour: daytime,
    channel: (random, day) => (day === 50 ? 0 : anyChannel(random)),
  }),
  /** No falla un solo día durante 300. */
  streaker: () => buildProfile({ seed: 11, days: 300, perDay: 3, hour: daytime, channel: anyChannel }),
  /** Solo ve el canal 0 durante 40 días y después lo olvida. Descansa un día por semana. */
  deserter: () => buildProfile({
    seed: 12, days: 560, perDay: (day) => (day % 7 === 6 ? 0 : 4), hour: daytime,
    channel: (random, day) => (day < 40 ? 0 : anyChannel(random)),
  }),
  /** Empieza de cero una y otra vez con tres aficiones. */
  eternalBeginner: () => buildProfile({
    seed: 4, days: 180, perDay: 5, hour: daytime, channel: anyChannel,
    title: (video) => video % 4 === 0
      ? `Introducción a ${BEGINNER_TOPICS[video % 3] ?? ''} para principiantes, clase ${video}`
      : `Vídeo inventado ${video}`,
  }),
  /** Demostración de la web: reúne los siete hallazgos en una misma persona inventada. */
  showcase: () => buildProfile({
    seed: 21, days: 640,
    perDay: (day) => (day === 300 ? 150 : day === 420 ? 40 : day === 90 || day === 560 ? 0 : 7),
    hour: (random) => (random() < 0.42 ? Math.floor(random() * 6) : daytime(random)),
    channel: (random, day) => {
      if (day === 420) return 101;
      const chance = random();
      if (chance < 0.28) return 100;
      return day < 130 && chance < 0.45 ? 102 : anyChannel(random);
    },
    video: (_, day, index) => (index === 0 && day % 13 === 0 && day !== 420 ? 7 : null),
    title: (video) => (video === 7 ? 'Cómo doblar una sábana ajustable' : `Vídeo inventado ${video}`),
    channelName: (channel) => ({ 100: 'La Cocina de Ramiro', 101: 'Trenes de Aldea', 102: 'Acuarios con Maite' })[channel] ?? `Canal inventado ${channel}`,
  }),
  /** Mil canales y ninguna costumbre. */
  scattered: () => buildProfile({
    seed: 5, days: 120, perDay: 10, hour: daytime, channel: (random) => 1 + Math.floor(random() * 1_000),
  }),
  minimal: () => buildProfile({ seed: 6, days: 3, perDay: 2, hour: daytime, channel: anyChannel }),
  /** Control sin patrones: todas las horas por igual, justo el 25 % de madrugada. */
  controlUniform: () => buildProfile({ seed: 7, days: 120, perDay: 10, hour: everyHour, channel: anyChannel }),
  /** Control sin patrones y solo de día. */
  controlDaytime: () => buildProfile({ seed: 8, days: 120, perDay: 10, hour: daytime, channel: anyChannel }),
} satisfies Record<string, () => SyntheticRecord[]>;
