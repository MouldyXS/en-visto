import type { Topic } from '../model/topics.ts';

// Términos en minúsculas y sin tildes, en español e inglés. Los de varias palabras se separan con un espacio.
// Provisional: se ajusta con el piloto (docs/guia-etiquetado.md) y nunca con el conjunto de prueba.

interface Terms {
  /** Bastan por sí solos. */
  strong: string;
  /** Necesitan otro indicio del mismo tema. */
  weak: string;
}

export const TOPIC_TERMS: Record<Topic, Terms> = {
  programming: {
    strong: `python, javascript, typescript, java, kotlin, golang, rustlang, c++, c#, php, react js, reactjs, nextjs, next js,
      angular, vuejs, vue js, nodejs, node js, css, html, sql, mysql, postgresql, postgres, mongodb, docker, kubernetes, github, git,
      linux, ubuntu, debian, programar, programacion, programador, programadora, programadores, programming, programmer, programmers,
      coding, coder, software engineer, software engineering, software developer, ingeniero de software, ingenieria de software,
      desarrollo de software, desarrollo web, desarrollador web, web development, web developer, frontend, front end, backend, back end,
      full stack, fullstack, machine learning, deep learning, data science, ciencia de datos, vscode, vs code, visual studio, django,
      flask, laravel, devops, compiler, compilador, chatgpt, openai, llm, llms, raspberry pi, arduino, estructura de datos,
      data structures, base de datos, bases de datos, database, databases, freecodecamp, leetcode, regex, open source, codigo abierto`,
    weak: `software, code, codigo, developer, developers, desarrollador, desarrolladores, dev, api, apis, app, apps, algoritmo,
      algoritmos, algorithm, algorithms, rust, react, vue, node, swift, windows, excel, ai, ia, inteligencia artificial,
      artificial intelligence, aws, cloud, server, servidor, terminal, computer, computadora, hacker, hacking, ciberseguridad,
      cybersecurity, tutorial, curso, framework, web`,
  },
  science: {
    strong: `fisica, physics, quimica, chemistry, biologia, biology, matematicas, matematica, math, maths, mathematics, calculo diferencial,
      calculo integral, calculus, algebra, geometria, geometry, trigonometria, ecuacion, ecuaciones, equation, equations, teorema,
      theorem, science, ciencia, cientifico, cientificos, scientist, scientists, astronomia, astronomy, astrofisica, astrophysics,
      agujero negro, agujeros negros, black hole, black holes, quantum, cuantica, cuantico, relatividad, relativity, geografia,
      geography, geologia, geology, filosofia, philosophy, ingenieria, engineering, tedx, lecture, neurociencia, neuroscience,
      paleontologia, dinosaurios, dinosaurs, arqueologia, archaeology, imperio romano, roman empire, edad media, segunda guerra mundial,
      world war, documental, documentary, sistema solar, solar system, veritasium, kurzgesagt, vsauce, smarter every day`,
    weak: `universo, universe, espacio, space, nasa, planeta, planetas, planet, planets, evolucion, evolution, historia, history, atomo,
      atom, atoms, energia, energy, experimento, experiment, explicado, explicacion, explained, como funciona, como funcionan, how it works,
      por que, why, ted, clase, profesor, profe, teacher, academy, academia, universidad, university, school, educacion, education,
      curioso, curiosidades, facts, ancient, antiguo, cerebro, brain, economia, economics, animales, animals, sol, tierra, earth, ejercicios resueltos`,
  },
  news: {
    strong: `noticias, noticia, noticiero, telediario, ultima hora, news, breaking news, elecciones, election, elections, politica, politico,
      politicos, politics, political, geopolitica, geopolitics, gobierno, government, presidente, president, congreso, congress, senado,
      senate, ministro, primer ministro, prime minister, parlamento, parliament, casa blanca, white house, supreme court, trump, biden,
      kamala harris, putin, zelensky, milei, maduro, petro, amlo, sheinbaum, bukele, pedro sanchez, ucrania, ukraine, rusia, russia,
      israel, gaza, hamas, hezbollah, iran, otan, nato, sanciones, sanctions, protestas, protests, inmigrantes, immigration, bbc news,
      cnn, msnbc, fox news, al jazeera, visualpolitik`,
    weak: `guerra, war, crisis, china, corea del norte, north korea, militar, military, ejercito, army, inflacion, inflation, tribunal, court,
      juicio, trial, ley, law, reforma, reportaje, reporter, terremoto, earthquake, huracan, hurricane, pais, country, mundo, world,
      nacional, national, economia, economy, policia, police, ataque, attack, conflicto, conflict, bbc, dw, hoy, today`,
  },
  gaming: {
    strong: `gameplay, gaming, gamer, gamers, videojuego, videojuegos, video game, video games, videogame, videogames, minecraft, fortnite,
      roblox, league of legends, valorant, call of duty, warzone, black ops, modern warfare, grand theft auto, gta, gta 5, gta v, gta 6,
      among us, pokemon, zelda, super mario, mario kart, nintendo, playstation, ps4, ps5, xbox, speedrun, speedrunning, clash royale,
      clash of clans, free fire, elden ring, dark souls, bloodborne, resident evil, god of war, red dead, skyrim, fallout, terraria,
      hollow knight, silksong, counter strike, csgo, cs2, overwatch, apex legends, rocket league, ea fc, pubg, dota, dota 2, los sims,
      the sims, sims 4, playthrough, let s play, boss fight, esports, e sports, five nights at freddy s, fnaf, undertale, deltarune,
      genshin impact, genshin, smash bros, dead by daylight, cyberpunk 2077, cuphead, geometry dash, brawl stars, mortal kombat,
      street fighter, final fantasy, hearthstone, stardew valley, subnautica, half life, assassin s creed, football manager, juego de futbol, the witcher, baldur s gate,
      world of warcraft, runescape, escape from tarkov, tarkov, factorio, helldivers, lethal company, palworld, starfield, warhammer,
      honkai, metroid, sonic, kirby, civilization, hearts of iron, hoi4, crusader kings, rimworld, satisfactory, ironmouse, jugando, jugamos`,
    weak: `game, games, juego, juegos, jugar, play, playing, player, players, jugador, jugadores, steam, twitch, mod, mods, modded, boss,
      mario, fifa, sims, walkthrough, guia, guide, pc, console, consola, lol, rust, server, servidor, survival, supervivencia, hardcore,
      multiplayer, multijugador, dlc, update, patch, ranked, pro, noob, build, skin, skins, directo, stream, streamer, nivel, level, part, parte`,
  },
  entertainment: {
    strong: `comedia, comedy, comediante, comedian, comedians, stand up, standup, humor, gracioso, graciosos, funny, funniest, chiste, chistes,
      joke, jokes, parodia, parody, sketch, meme, memes, broma, bromas, prank, pranks, try not to laugh, trailer, late show, late night,
      tonight show, saturday night live, snl, jimmy kimmel, jimmy fallon, daily show, celebridades, celebrity, celebrities, pelicula,
      peliculas, movie, movies, netflix, anime, marvel, mcu, star wars, one piece, dragon ball, naruto, simpson, simpsons, los simpson,
      south park, family guy, mrbeast, reality show, farandula, famosos, impractical jokers, monologo, cinema, hot ones`,
    weak: `reaccion, reacciono, reacciona, reaccionando, reaction, reactions, reacting, reacts, react, vlog, vlogs, reto, challenge,
      podcast, film, films, serie, series, temporada, season, episodio, episode, ep, capitulo, entrevista, interview, show, tv, actor,
      actors, hollywood, disney, dc, batman, spiderman, spider man, superman, laugh, risa, reir, tiktok, tik tok, influencer, youtuber,
      youtubers, drama, storytime, viral, compilation, recopilacion, clips, best of, scene, escena, cast, crazy, loco, dia, 24 horas, 24 hours`,
  },
  self_improvement: {
    strong: `productividad, productivity, productive, productivo, habito, habitos, habit, habits, motivacion, motivation, motivacional,
      motivational, autodisciplina, self discipline, self improvement, desarrollo personal, crecimiento personal, personal development,
      personal growth, autoayuda, self help, morning routine, rutina de manana, time management, gestion del tiempo, procrastinar,
      procrastinacion, procrastination, procrastinating, procrastinate, estoicismo, estoico, stoicism, stoic, mindset, mentalidad,
      meditacion, meditation, mindfulness, como estudiar, how to study, libertad financiera, financial freedom, cambiar tu vida,
      cambia tu vida, cambiara tu vida, change your life, liderazgo, leadership, dopamina, dopamine, autoestima, self esteem,
      confianza en ti, dormir mejor, sleep better, life advice, consejos de vida, inteligencia emocional, emotional intelligence, jordan peterson`,
    weak: `disciplina, discipline, exito, success, successful, exitoso, metas, goals, rutina, routine, concentracion, concentrarse, focus,
      enfoque, mejorar, improve, better, mejor, consejos, tips, advice, vida, life, mente, mind, estudiar, study, studying, lecciones,
      lessons, libro, libros, books, book, millonario, millionaire, rich, dinero, money, ansioso, stress, estres, happiness, felicidad, dormir, sleep`,
  },
  sports: {
    strong: `futbol, football, soccer, nba, nfl, mlb, nhl, ufc, mma, wwe, smackdown, boxeo, boxing, boxeador, boxer, baloncesto, basketball,
      beisbol, baseball, tenis, tennis, golf, cricket, rugby, hockey, voleibol, volleyball, ciclismo, cycling, atletismo, natacion, formula 1,
      f1, motogp, nascar, champions league, premier league, la liga, laliga, libertadores, sudamericana, copa america, copa del rey, world cup,
      copa del mundo, super bowl, olympics, olimpicos, juegos olimpicos, olympic, real madrid, fc barcelona, barca, manchester united,
      messi, cristiano ronaldo, ronaldo, mbappe, neymar, lebron, lakers, wrestling, lucha libre, deporte, deportes, deportivo, sport,
      sports, espn, atleta, atletas, athlete, athletes, gol, goles, fichaje, fichajes, maraton, marathon, calistenia, calisthenics,
      bodybuilding, crossfit, workout, workouts`,
    weak: `partido, partidos, match, liga, league, copa, cup, mundial, final, equipo, team, entrenador, coach, entrenamiento, entrenar,
      training, running, runner, race, carrera, highlights, resumen, seleccion, penalti, penalty, goal, estadio, stadium, championship,
      campeon, champion, champions, torneo, tournament, knockout, fight, pelea, gym, gimnasio, fitness, ejercicio, ejercicios, exercise, barcelona`,
  },
};

/** Solo en el título: un canal puede llamarse «Crash Course» sin que todo sea introductorio. */
export const INTRODUCTORY_TERMS = `para principiantes, principiante, principiantes, for beginners, beginner, beginners, beginner s,
  desde cero, from scratch, introduccion, introduction, intro to, basico, basicos, conceptos basicos, the basics, basics, primeros pasos,
  getting started, get started, fundamentos, fundamentals, 101, crash course, clase 1, leccion 1, lesson 1, lecture 1, for dummies,
  tu primer, tu primera, your first, aprende a, learn to, learn how to, nivel basico`;

export const SLEEP_ADVICE_TERMS = `dormir mejor, como dormir, dormir rapido, dormir bien, dormirte rapido, quedarte dormido, conciliar el sueno,
  higiene del sueno, mejorar el sueno, mejorar tu sueno, insomnio, how to sleep, sleep better, better sleep, fall asleep, falling asleep,
  sleep hygiene, improve your sleep, sleep schedule, sleep habits, sleep tips, perfect sleep, insomnia, por que no puedes dormir, why you can t sleep`;

/** Música, sonidos o relatos para dormir: acompañan el sueño, pero no aconsejan nada. */
export const SLEEP_AID_TERMS = `musica, music, sonido, sonidos, sound, sounds, asmr, lluvia, rain, ruido, noise, noises, relajante, relaxing,
  meditacion guiada, guided meditation, frecuencia, hz, nanas, lullaby, lullabies, cuento, cuentos, stories, story, cancion, canciones`;
