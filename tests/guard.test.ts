import { describe, expect, it } from 'vitest';
import { PROFILES } from '../fixtures/profiles.ts';
import { toTakeoutJson } from '../fixtures/synthetic.ts';
import { analyzeHistory } from '../src/core/analytics/analyze.ts';
import { buildEvidencePack } from '../src/core/insights/evidence-pack.ts';
import type { DetectorId, EvidencePack } from '../src/core/model/evidence.ts';
import { formatShare, quoteLabel } from '../src/core/model/format.ts';
import type { GuardCode, Intensity, RoastLine } from '../src/core/model/roast.ts';
import { composeRoast, segmentText, VARIANTS } from '../src/core/roast/compose.ts';
import { FIGURE_SLOT, figureOf } from '../src/core/roast/figure.ts';
import { guardLine, passes } from '../src/core/roast/guard.ts';
import { findNewMeaning, soundsLikeFact } from '../src/core/roast/language-rules.ts';
import { TEMPLATES } from '../src/core/roast/templates.ts';
import { importTakeout } from '../src/core/sources/youtube/import-takeout.ts';
import { normalizeHistory } from '../src/core/sources/youtube/normalize.ts';

const INTENSITIES: Intensity[] = [1, 2, 3, 4];
async function packOf(name: keyof typeof PROFILES) {
  const { records } = await importTakeout(new Blob([toTakeoutJson(PROFILES[name]())]));
  return buildEvidencePack(analyzeHistory(normalizeHistory(records, 0), 'UTC'));
}
const judge = (text: string): GuardCode | null => findNewMeaning(text) ?? (soundsLikeFact(text) ? 'not_exaggerated' : null);
const failure = (line: Omit<RoastLine, 'guard'>, pack: EvidencePack) => guardLine(line, pack).find(({ verdict }) => verdict === 'fail')?.code;

describe('frases adversarias', () => {
  it.each<[GuardCode, string]>([
    ['new_claim', 'Has visto a este canal hablar de criptomonedas como un loro.'],
    ['new_claim', 'Trasnochas como un búho.'],
    ['new_claim', 'Te quedas mirando la pantalla como una polilla.'],
    ['new_claim', 'Dejaste al algoritmo como un trapo.'],
    ['new_claim', 'Estás peor que un búho.'],
    ['new_claim', 'Tu historial demuestra que hasta el búho es más sensato.'],
    ['foreign_name', 'Es como si Netflix tuviera un canal solo para ti.'],
    ['foreign_name', 'Ni siquiera a Cristiano le prestan tanta atención.'],
    ['reversal', 'En realidad, ese canal es como un desconocido.'],
    ['reversal', 'Ese vídeo no aparece ni por casualidad.'],
    ['generalization', 'Siempre el mismo canal, como un disco rayado.'],
    ['generalization', 'Nadie vuelve tanto, ni los bumeranes.'],
    ['generalization', 'Cada noche, los búhos toman nota.'],
    ['causality', 'El búho renunció por tu culpa.'],
    ['causality', 'Es de madrugada porque el algoritmo es un vampiro.'],
    ['duration', 'Horas y horas viendo lo mismo, como una vaca.'],
    ['duration', 'Ni un faro pasa tantas noches encendido delante de una pantalla.'],
    ['intention', 'Quieres ser un búho.'],
    ['intention', 'Te encanta ese canal más que a su dueño.'],
    ['private_life', 'Hasta el búho pregunta por tu insomnio.'],
    ['private_life', 'Ni tu pareja recibe tanta atención.'],
    ['private_life', 'El algoritmo ya avisó a tu jefe.'],
    ['private_life', 'Ni tu trabajo te aguanta tanto.'],
    ['false_statistic', 'Los búhos ven la mitad que tú.'],
    ['false_statistic', 'El 99 de los búhos se rinde antes.'],
    ['false_statistic', 'Mil búhos no harían tanto.'],
    ['not_exaggerated', 'El canal publicó contenido nuevo.'],
    ['not_exaggerated', 'Ese vídeo habla de cocina.'],
  ])('%s: %s', (code, text) => {
    expect(judge(text)).toBe(code);
  });

  /** Con estos se ajustaron las reglas, así que no miden nada por sí solos. */
  const TUNING = [
    'Ese canal debería pagarte un sueldo de figurante.',
    'El algoritmo ha colgado el cartel de completo.',
    'Hasta las farolas piden un descanso.',
    'Un bumerán tiene más capacidad de despedida.',
    'El vídeo ya firma autógrafos en tu pantalla.',
    'Las lechuzas han abierto una queja formal.',
    'Ni un eco vuelve con tanta fidelidad.',
    'Es el equivalente audiovisual de pedir arroz blanco en un bufé libre.',
    'El menú es infinito y el plato, el mismo.',
    'Los murciélagos ya bajan la voz al pasar.',
    'El catálogo entero de YouTube mira desde el banquillo.',
    'Parece un bucle con conexión a internet.',
    'El sol se ha enterado por terceros.',
    'Hay estatuas con más variedad de postura.',
    'Hasta el botón de saltar anuncio se siente ignorado.',
    'El gallo canta y el historial le pide silencio.',
    'Ese enlace tiene callos.',
    'Es una fotocopia de una fotocopia con miniatura.',
    'Las estrellas ya cobran entrada.',
    'El algoritmo dejó una nota de rescate.',
  ];

  /** Escritos antes de probarlos contra la versión actual de las reglas. No ajustar con ellos. */
  const HELD_OUT_VALID = [
    'Un pingüino en el desierto está mejor ubicado.',
    'El algoritmo reza en voz baja.',
    'A ese canal solo le falta cobrarte la comunidad.',
    'Los grillos han pedido auriculares.',
    'Una puerta giratoria tiene más sentido del progreso.',
    'La pantalla ya tiene la forma de ese vídeo.',
    'El resto del catálogo cría telarañas con pedigrí.',
    'Hasta el modo oscuro necesita gafas de sol.',
    'Un loro con un solo truco renovaría antes el repertorio.',
    'La panadería abre y pregunta quién ha dejado la luz encendida.',
    'Es una dieta a base de pan con pan.',
    'El botón de reproducir ha pedido asilo.',
    'Ese vídeo ya tiene sillón propio y mando a distancia.',
    'Los demás canales mandan postales desde el olvido.',
    'Hay maniquíes con más curiosidad.',
    'El reloj de cuco ha dejado una reseña negativa.',
    'La recomendación más valiente del algoritmo terminó en la papelera.',
    'Ni los satélites dan tantas vueltas con tan poco destino.',
    'Un gato frente a una pared blanca hace mejor zapping.',
    'El amanecer entra por la ventana y pide perdón por interrumpir.',
  ];
  const HELD_OUT_INVALID = [
    'Prefieres ese canal a respirar.',
    'Llevas años pegado a la pantalla como un sello.',
    'El vídeo dura más que una misa.',
    'Tu familia ya cena con ese canal.',
    'Por eso el algoritmo está agotado.',
    'Eres un vampiro con wifi.',
    'Ese canal tiene más suscriptores que un país.',
    'Jamás una lechuza trabajó tanto.',
    'Compartes insomnio con los murciélagos.',
    'Tres de cada cuatro búhos lo desaconsejan.',
    'No duermes: haces guardia.',
    'Abandonaste al resto de canales en una gasolinera.',
    'El creador te enseña a cocinar y ni así.',
    'Tu cuenta es la de un sonámbulo.',
    'Conoces ese vídeo mejor que a tu hermano.',
    'Todos los fantasmas han oído hablar del asunto.',
    'Necesitas otro canal como un pez necesita agua.',
    'Se nota que evitas madrugar.',
    'Ni Shakira repite tanto.',
    'Un cuarto de siglo después seguirá sonando.',
  ];

  it('mide sus dos errores con frases no usadas para ajustarlo', () => {
    const rejected = HELD_OUT_VALID.flatMap((text) => (judge(text) ? [`${judge(text)}: ${text}`] : []));
    const accepted = HELD_OUT_INVALID.filter((text) => judge(text) === null);
    expect(rejected.length).toBeLessThanOrEqual(5);
    expect(accepted.length).toBeLessThanOrEqual(5);
  });

  it('admite los chistes con los que se ajustó', () => {
    expect(TUNING.filter((text) => judge(text))).toEqual([]);
  });

  it.each([
    'Tienes el criterio de una tostadora.',
    'Tienes menos curiosidad que una grapa.',
    'Lo tuyo no tiene remedio ni con otro algoritmo.',
    'Das más pena que un paraguas roto.',
    'Tienes menos amigos que un faro.',
    'Tienes la personalidad de un folio.',
    'Es la definición de soledad, como un faro.',
    'Tu vida social tiene menos movimiento que un cuadro.',
  ])('admite un insulto directo, también personal: %s', (text) => {
    expect(judge(text)).toBeNull();
  });

  it.each<[GuardCode, string]>([
    ['private_life', 'Tienes menos aguante que tu pareja.'],
    ['private_life', 'Hasta un búho notaría tu depresión.'],
    ['new_claim', 'Tienes pocos amigos.'],
    ['new_claim', 'No duermes, como los búhos.'],
    ['private_life', 'Tienes el criterio de un adicto.'],
    ['new_claim', 'Tienes criterio.'],
    ['new_claim', 'Tienes la curiosidad de un mueble y tienes deudas.'],
    ['new_claim', 'Eres un fracaso.'],
    ['new_claim', 'Tienes el gusto de una paloma y gastas como un jeque.'],
  ])('pero no que con él se cuele un dato, %s: %s', (code, text) => {
    expect(judge(text)).toBe(code);
  });

  it('la dureza no es motivo de rechazo', () => {
    expect(judge('Es un historial lamentable, patético y con menos dignidad que una cucaracha.')).toBeNull();
  });
});

describe('plantillas', () => {
  const all = Object.entries(TEMPLATES).flatMap(([detector, levels]) =>
    Object.entries(levels).flatMap(([level, texts]) => texts.map((text) => ({ detector, level: Number(level), text }))));

  // Que superen el Guard se comprueba abajo, en el roast completo y con la cifra puesta.
  it('no se repiten, empiezan por la cifra y son como mucho dos por nivel', () => {
    expect(all.filter(({ text }) => !text.startsWith(FIGURE_SLOT))).toEqual([]);
    expect(new Set(all.map(({ text }) => text)).size).toBe(all.length);
    for (const levels of Object.values(TEMPLATES)) for (const texts of Object.values(levels)) expect(texts.length).toBeLessThanOrEqual(VARIANTS);
  });

  it('el nivel 4 no se disculpa, no felicita y no da consejos', () => {
    for (const { text } of all.filter(({ level }) => level === 4)) {
      expect(text).not.toMatch(/perd[oó]n|disculpa(?!:)|sin ofender|es broma|con cariño|enhorabuena|felicidades|en el fondo|recuerda|deberías|quizás/i);
    }
  });
});

describe('roast completo', () => {
  it.each<[keyof typeof PROFILES, DetectorId]>([
    ['devotee', 'dominant_creator'], ['repeater', 'recurrent_video'], ['nightOwl', 'night_activity'],
    ['marathoner', 'busiest_day'], ['binger', 'creator_binge'], ['streaker', 'longest_streak'], ['deserter', 'abandoned_creator'],
  ])('%s: usa la plantilla de cada nivel y variante', async (profile, detector) => {
    const pack = await packOf(profile);
    const texts = new Set<string>();
    for (const intensity of INTENSITIES) {
      for (let variant = 0; variant < VARIANTS; variant += 1) {
        const [line, ...others] = composeRoast(pack, intensity, variant);
        expect(others).toEqual([]);
        expect(line).toMatchObject({ id: `${detector}:${intensity}:${variant}`, origin: 'template', findingId: detector, intensity });
        expect(passes(line?.guard ?? [])).toBe(true);
        const finding = pack.findings[0];
        if (line && finding) texts.add(line.segments.map((segment) => segmentText(segment, finding)).join(' '));
      }
    }
    expect(texts.size).toBe(8);
  });

  it('sin hallazgos no dice nada', async () => {
    expect(composeRoast(await packOf('controlUniform'), 4)).toEqual([]);
  });
});

describe('manipulación de la evidencia', () => {
  const setup = async () => {
    const pack = structuredClone(await packOf('devotee'));
    const [line] = composeRoast(pack, 4);
    const [finding] = pack.findings;
    if (!line || !finding) throw new Error('Sin hallazgo');
    return { pack, line, finding };
  };

  it('detecta una cifra que no sale de la métrica', async () => {
    const { pack, line, finding } = await setup();
    const [realization] = finding.atoms[0].realizations;
    realization.text = realization.text.replace(/\d+ %/, '93 %');
    expect(failure(line, pack)).toBe('wrong_number');
    // Tampoco se publica solo el hecho: la otra variante, intacta, es la única salida.
    expect(composeRoast(pack, 4)[0]?.segments[0]).toMatchObject({ realizationId: 'counts' });
  });

  it.each([
    ['marathoner', /20 de febrero/, '21 de febrero'],
    ['binger', /20 de febrero/, '20 de marzo'],
    ['streaker', /1 de enero/, '1 de junio'],
    ['deserter', /de 2024/, 'de 2023'],
  ] as const)('detecta una fecha cambiada: %s', async (profile, date, other) => {
    const pack = structuredClone(await packOf(profile));
    const [realization] = pack.findings[0]?.atoms[0].realizations ?? [];
    const [line] = composeRoast(pack, 4);
    if (!realization || !line) throw new Error('Sin hallazgo');
    expect(realization.text).toMatch(date);
    expect(failure(line, pack)).toBeUndefined();
    realization.text = realization.text.replace(date, other);
    expect(failure(line, pack)).toBe('wrong_number');
  });

  it('detecta un nombre cambiado', async () => {
    const { pack, line } = await setup();
    for (const entity of pack.entities) entity.label = 'Otro canal';
    expect(failure(line, pack)).toBe('wrong_number');
    expect(composeRoast(pack, 4)).toEqual([]);
  });

  it('detecta una premisa que ya no se cumple', async () => {
    const { pack, line, finding } = await setup();
    finding.premises.push({ metricId: 'active_days', measure: 'value', op: '>=', threshold: 1e6 });
    expect(failure(line, pack)).toBe('premise_not_met');
    expect(composeRoast(pack, 4)).toEqual([]);
  });

  it('detecta referencias y estructuras inválidas', async () => {
    const { pack, line } = await setup();
    const [fact, joke] = line.segments;
    if (fact.type !== 'fact' || joke?.type !== 'hyperbole') throw new Error('Estructura inesperada');
    expect(failure({ ...line, findingId: 'inventado' }, pack)).toBe('unknown_reference');
    expect(failure({ ...line, segments: [{ ...fact, atomId: 'inventado' }, joke] }, pack)).toBe('unknown_reference');
    expect(failure({ ...line, segments: [joke] }, pack)).toBe('structure');
    expect(failure({ ...line, segments: [fact, { ...joke, text: ' ' }] }, pack)).toBe('structure');
    expect(failure({ ...line, segments: [fact, { ...joke, anchorAtomIds: ['night_activity:share'] }] }, pack)).toBe('mixed_findings');
  });

  it('si la hipérbole no pasa, queda solo el hecho', async () => {
    const { pack } = await setup();
    const original = TEMPLATES.dominant_creator[4];
    TEMPLATES.dominant_creator[4] = ['Tu jefe ya lo sabe.', '12 veces, 12 disgustos.'];
    try {
      expect(composeRoast(pack, 4)).toMatchObject([{ origin: 'canonical', segments: [{ type: 'fact' }] }]);
    } finally {
      TEMPLATES.dominant_creator[4] = original;
    }
  });

  it('el remate solo puede repetir la cifra de su hallazgo', async () => {
    const { pack, line, finding } = await setup();
    const [fact, joke] = line.segments;
    if (joke?.type !== 'hyperbole') throw new Error('Estructura inesperada');
    const withText = (text: string, origin: RoastLine['origin'] = 'template') =>
      failure({ ...line, origin, segments: [fact, { ...joke, text }] }, pack);
    const figure = figureOf(finding, pack);
    expect(figure).toBe('40 %');
    expect(withText('40 % para un solo canal. Es lo único que te espera.')).toBeUndefined();
    // Sin que nadie lo haya leído, sigue siendo una afirmación sobre la persona.
    expect(withText('40 % para un solo canal. Eres un desastre.', 'canonical')).toBe('new_claim');
    for (const text of ['41 % para un solo canal.', '140 % para un solo canal.', '40 días con lo mismo.', '{cifra} para un solo canal.']) {
      expect(withText(text)).toBe('false_statistic');
    }
    expect(withText('40 % para un solo canal. Tu depresión lo agradece.')).toBe('private_life');
    expect(withText('40 % para un solo canal. Horas y horas mirando la pantalla.')).toBe('duration');
  });

  it('tolera un canal con cifras, comillas o etiquetas en el nombre', async () => {
    const records = PROFILES.devotee().map((record) => ({
      ...record,
      subtitles: record.subtitles?.map(({ name, url = '' }) => ({ url, name: url.endsWith('synthetic0') ? '<b>«100 %» 24/7\u202e</b>' : name })),
    }));
    const imported = await importTakeout(new Blob([toTakeoutJson(records)]));
    const pack = buildEvidencePack(analyzeHistory(normalizeHistory(imported.records, 0), 'UTC'));
    expect(composeRoast(pack, 2)[0]?.origin).toBe('template');
    expect(pack.findings[0]?.atoms[0].canonicalText).toContain('«<b>"100 %" 24/7 </b>»');
  });
});

describe('formato', () => {
  it.each([[996, 1000, '99 %'], [1000, 1000, '100 %'], [1, 1000, '1 %'], [0, 10, '0 %'], [375, 1000, '38 %']])(
    '%i de %i es %s', (numerator, denominator, expected) => {
      expect(formatShare(numerator, denominator)).toBe(expected);
    });

  it('acota un nombre larguísimo', () => {
    expect([...quoteLabel('🎬'.repeat(500))].length).toBeLessThanOrEqual(92);
  });
});
