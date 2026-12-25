import { describe, expect, it } from 'vitest';
import { classify } from '../src/core/topics/classify.ts';

describe('tema', () => {
  it.each([
    ['Curso de Python: listas y diccionarios', 'programming'],
    ['Learn C++ in one video', 'programming'],
    ['What happens inside a BLACK HOLE?', 'science'],
    ['Física cuántica para curiosos', 'science'],
    ['Minecraft, pero todo es lava', 'gaming'],
    ['Stand-up: mi suegra y yo', 'entertainment'],
    ['7 hábitos que cambian tu mañana', 'self_improvement'],
    ['Última hora: el gobierno anuncia cambios', 'news'],
    ['Resumen del partido: todos los goles', 'sports'],
    ['La Segunda Guerra Mundial en diez mapas', 'science'],
    ['Rocket League: mi primer torneo', 'gaming'],
  ])('«%s» es %s', (title, topic) => {
    expect(classify(title, null).topic).toBe(topic);
  });

  it('usa también el nombre del canal', () => {
    expect(classify('Episodio inventado', 'Canal Gaming Inventado').topic).toBe('gaming');
  });

  it.each([
    ['Receta de pan casero', 'no_data'],
    ['Un juego', 'no_data'],
    ['', 'no_data'],
    ['Python contra Minecraft', 'ambiguous'],
  ])('se abstiene con «%s»', (title, state) => {
    expect(classify(title, null)).toMatchObject({ topic: null, state });
  });

  it('admite que falten el título y el canal', () => {
    expect(classify(null, null)).toMatchObject({ topic: null, state: 'no_data' });
  });

  it('solo cuenta palabras completas', () => {
    expect(classify('Digital javanés', null).topic).toBeNull();
  });
});

describe('atributos', () => {
  it.each(['Excel desde cero', 'Guitar for beginners', 'Introducción a la botánica'])('«%s» es introductorio', (title) => {
    expect(classify(title, null).introductory).toBe(true);
  });

  it('no hace introductorio a un vídeo por el nombre de su canal', () => {
    expect(classify('Vídeo inventado', 'Crash Course').introductory).toBe(false);
  });

  it.each(['Cómo dormir mejor', 'How to fall asleep fast'])('«%s» aconseja sobre dormir', (title) => {
    expect(classify(title, null).sleepAdvice).toBe(true);
  });

  it.each(['Música para dormir mejor', 'Rain sounds to fall asleep', 'Qué pasa cuando duermes'])('«%s» no aconseja nada', (title) => {
    expect(classify(title, null).sleepAdvice).toBe(false);
  });
});
