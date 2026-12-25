# En visto: plan técnico v3

> El proyecto se llamó «YouTube Roast» hasta el 25-12-2026 (ADR 0017).

> **Estado (2026-12-25):** MVP cerrado: fases 0 a 7. El formato HTML en español está contrastado con un export real; el JSON sigue sin verificar. El objetivo provisional de la fase 3, nivel 4 más duro que el 3 en el 75 % de las parejas, queda sin medir con las plantillas actuales. La fase 4 cambió los temas por cuatro detectores que no los necesitan. La fase 5 se cerró el 2026-12-24 con formato de wrap (ADR 0015); la fluidez con historiales grandes se midió en la fase 6. La fase 7 se cerró el 2026-12-25: ni Gemini ni las plantillas gustaron en la votación a ciegas, y se escribieron remates con otro estilo. Los 44 de la web cubren los 28 huecos y los ha elegido el usuario (ADR 0014); son uno o dos por hueco, lejos de los 20 provisionales. La fase 6 se cerró el 2026-12-25 con las mediciones, las barreras de red, la limpieza y el README (ADR 0016); no constan resultados de la prueba con personas. Publicado el 2026-12-25 en GitHub, con licencia MIT (ADR 0017). Las demás no están autorizadas.
> Cambios respecto al plan presentado: ADR 0005 y 0006, sobre la sección 14, y ADR 0007, que incorpora el HTML al MVP a petición del usuario (secciones 3, 14 y 15). El ADR 0008 amplía el contrato de datos (secciones 6 y 7). El ADR 0009 concreta los detectores y quita al Guard el límite temático (secciones 6, 9, 10 y 11). El ADR 0010 cambia la condición de D4 (sección 9). El ADR 0011 añade a la fase 7 el reconocimiento de temas con IA local (secciones 3, 4, 8, 13, 17, 18 y 19). El ADR 0012 aplaza los temas, añade D7 a D10 y adelanta la IA local a la interfaz (secciones 1, 3 a 12, 15 y 17 a 20). El ADR 0013 usa Gemini como guionista y aplaza la IA en directo (secciones 1, 3, 4, 10, 12, 13, 17, 18, 19 y 20).
> El resto del texto es la copia íntegra del plan presentado en la conversación.

He revisado el v2 y el directorio `YT roast`, que sigue vacío y sin Git. No he modificado ni instalado nada. Todo valor marcado como **provisional** es una hipótesis que habrá que medir.

---

## 1. Resumen ejecutivo y viabilidad

El producto es viable, con tres incógnitas que ningún diseño resuelve sobre el papel:

1. Cómo es realmente tu exportación de Takeout.
2. Si las plantillas hacen gracia.
3. Si los títulos permiten clasificar temas con fiabilidad.

El v3 las ataca en ese orden, con puntos de control antes de invertir más.

**Tres cambios importantes:**
- **Los hechos los escribe el código.** El LLM solo elige qué hecho usar y redacta la exageración.
- **El MVP no lleva IA ni servidor.** Es una web estática con plantillas. Un modelo ayuda a escribirlas antes de publicar (ADR 0013).
- **El MVP no emitirá contradicciones.** El historial no contiene intenciones explícitas, que es lo que tu definición exige.

| Área | Viabilidad |
|---|---|
| Importación y métricas | Alta, pendiente del formato real |
| Detectores sin temas | Alta |
| Clasificación temática | Media, por demostrar |
| Humor por plantillas | Incierta hasta probarlo |

---

## 2. Decisiones corregidas respecto al v2

- Las tres «contradicciones» del v2 no lo eran. La del sueño pasa a `ironic_context`; las otras dos se aplazan.
- El Guard dependía demasiado de un verificador LLM. Ahora ese verificador solo puede vetar, nunca aprobar.
- El hash de la vista previa no probaba el consentimiento. Se sustituye por contenido congelado en el servidor y un token de un solo uso.
- Las cifras de clasificación pasan a ser hipótesis con método de cálculo.
- Los límites del ZIP se amplían y el procesamiento pasa a ser incremental.
- Las 120 plantillas bajan a un piloto de 24.

La tabla completa está en el apartado A.

---

## 3. Alcance y exclusiones del MVP

**Incluye**
- Importación segura de ZIP, JSON o HTML.
- Normalización y métricas deterministas.
- Siete detectores que no dependen de temas, con abstenciones.
- Roast por plantillas en cuatro intensidades.
- Remates escritos por personas o por un modelo, siempre revisados.
- Interfaz con estadísticas, evidencia y perfiles sintéticos de demostración.

**Queda para después**

| Elemento | Motivo |
|---|---|
| IA en directo, local o externa | Un banco de remates revisado da casi lo mismo sin claves ni servicio (ADR 0013) |
| Temas, con palabras clave o IA local | Darlos por fiables exige dos tandas de etiquetas humanas (ADR 0012) |
| Sesiones y rabbit holes | Dependen de estimaciones que ningún detector inicial necesita |
| Evolución de intereses por tema | Requiere una clasificación ya validada |
| Tarjetas PNG y exportación completa | No validan el producto; el MVP permite copiar el texto |
| Benchmark avanzado | Necesita IA |

**Excluido:** Spotify, tiempo de visualización, base de datos, cuentas de usuario e IA pública.

---

## 4. Arquitectura y responsabilidades

```mermaid
flowchart LR
  subgraph N[Navegador]
    UI[ui]
    subgraph W[Web Worker]
      S[sources] --> A[analytics]
      A --> T[topics]
      A --> I[insights]
      T --> I
    end
    I --> E[(EvidencePack)]
    E --> R[roast: plantillas y Guard]
    R --> UI
  end
  subgraph L[Servicio local, posterior al MVP]
    V[Vista previa] --> G[Generador] --> K[Guard]
  end
  E -. privacy y consentimiento .-> V
  G -.-> M[Modelo local o externo]
  K -.-> UI
```

| Módulo | Responsabilidad | Prohibición |
|---|---|---|
| `sources/youtube` | Extraer, validar y normalizar | Calcular métricas |
| `analytics` | Métricas con población y método | Interpretar |
| `topics` | Clasificar o abstenerse | Ocultar lo desconocido |
| `insights` | Hallazgos, abstenciones y frases canónicas | Redactar chistes |
| `roast` | Plantillas, intensidad y Guard | Leer el historial |
| `privacy` | Proyección mínima para la IA | Acceder a la red |
| `ui` | Presentación y consentimiento | Contener lógica de análisis |
| `server` | Credenciales y llamadas al modelo | Recibir el historial. Para reconocer temas, solo títulos y canales, sin fechas (ADR 0011) |

```text
YT roast/
├─ src/
│  ├─ core/{model,sources,analytics,topics,insights,roast}
│  ├─ worker/
│  └─ ui/
├─ fixtures/     # sintéticos y ZIP hostiles
├─ datasets/     # solo títulos públicos
├─ tests/
├─ scripts/      # inspector y evaluación
└─ docs/         # adr/, takeout-format.md, guía de etiquetado
   (server/, privacy/ y bench/ se crean cuando toque)
```

**Tecnologías:** se mantienen React, TypeScript, Vite, Tailwind, Recharts, Zod y zip.js. Hono espera a la fase 8. La única candidata nueva es `@streamparser/json`, justificada en la sección 14.

**Futuras fuentes:** basta una interfaz `SourceAdapter` con YouTube como única implementación.

---

## 5. Flujo completo de datos

```mermaid
stateDiagram-v2
  [*] --> Inspeccion: archivo elegido
  Inspeccion --> Rechazado: límite o formato
  Inspeccion --> Provisional: lectura incremental
  Provisional --> Rechazado: error, CRC o cancelación
  Provisional --> Confirmado: fin correcto
  Confirmado --> Metricas
  Metricas --> Hallazgos
  Hallazgos --> EvidencePack
  EvidencePack --> Roast
  Rechazado --> [*]: se descarta todo
```

1. El Worker lee el archivo y acumula registros **provisionales**.
2. Solo se confirman si la lectura termina y el CRC es correcto.
3. Se eliminan duplicados y se separan anuncios y música.
4. Se calculan las métricas. Los temas, aplazados, irían después.
5. Cada detector devuelve un hallazgo o una abstención.
6. El `EvidencePack` alimenta las plantillas y la vista de evidencia.

La interfaz nunca recibe resultados parciales. Al cerrar la pestaña, todo desaparece.

---

## 6. Modelo de datos y contrato del EvidencePack

```ts
type Basis = 'observed' | 'derived' | 'estimated';

interface Population {
  id: string;
  rule: string;                         // p. ej. 'plays_with_known_creator'
  included: number;
  excluded: { reason: 'invalid_record' | 'ad' | 'no_video' | 'music' | 'duplicate'
                    | 'no_creator' | 'sensitive'; count: number }[];
  period: { from: string; to: string } | null;   // null sin reproducciones
}

interface MetricDefinition {
  id: string;
  version: number;
  meaning: string;
  formula: string;
  doesNotMean: string[];                // p. ej. 'vídeos vistos completos'
}

type MetricValue =
  | { type: 'count'; value: number }
  | { type: 'ratio'; numerator: number; denominator: number }
  | { type: 'index'; value: number; min: number; max: number };

interface Metric {
  id: string;
  definitionId: string;
  populationId: string;
  value: MetricValue;
  unit: 'plays' | 'days' | 'ratio' | 'index';
  basis: Basis;
  unknown: number;                      // registros sin el dato necesario
  period?: { from: string; to: string };   // si no abarca toda la población
  interval?: { low: number; high: number; method: string };
  entityIds: string[];
}

interface Distribution {                // recuento por hora, día de la semana o mes
  id: string;
  definitionId: string;
  populationId: string;
  basis: Basis;
  buckets: { key: string; count: number }[];
}

interface AtomicClaim {
  id: string;
  predicate: 'share_of' | 'count_of' | 'ranks_first' | 'coexists'
           | 'occurs_during' | 'recurs_over' | 'ends_at';
  metricIds: [string, ...string[]];
  entityIds: string[];
  modality: 'fact' | 'inference';
  canonicalText: string;                // generado por código
  realizations: { id: string; text: string }[];  // variantes aprobadas
}

type Measure = 'value' | 'interval_low' | 'numerator' | 'denominator' | 'unknown_share';

interface FindingBase {
  id: string;
  detector: { id: string; version: number };
  premises: { metricId: string; measure: Measure; op: '>=' | '<='; threshold: number }[];
  atoms: [AtomicClaim, ...AtomicClaim[]];
  limitations: string[];
  alternatives: string[];               // otras explicaciones posibles
}

type Finding = FindingBase & (
  | { kind: 'observed_pattern' | 'contrast' | 'ironic_context' }
  | { kind: 'inference'; alternatives: [string, ...string[]];   // al menos una
      confidence: 'medium' | 'high' }
  | { kind: 'contradiction'; statedIntentId: string }  // sin emisor en el MVP
);

interface Abstention {
  detector: { id: string; version: number };
  reason: 'small_sample' | 'low_coverage' | 'weak_effect'
        | 'unstable' | 'class_not_eligible';
  required: string;
  observed: string;
}

interface EvidencePack {
  schemaVersion: { major: 3; minor: number };
  engineVersion: string;
  source: 'youtube';
  timeZone: string;
  definitions: MetricDefinition[];
  populations: Population[];
  metrics: Metric[];
  distributions: Distribution[];
  entities: { id: string; kind: 'creator' | 'video' | 'topic'; label: string | null;
              creatorName?: string }[];          // solo en vídeos
  findings: Finding[];
  abstentions: Abstention[];
}

type Segment =
  | { type: 'fact' | 'inference'; atomId: string; realizationId: string }
  | { type: 'connector'; connectorId: string }          // lista cerrada
  | { type: 'hyperbole'; text: string; anchorAtomIds: [string, ...string[]] };

interface RoastLine {
  id: string;
  intensity: 1 | 2 | 3 | 4;
  segments: Segment[];
  origin: 'template' | 'model' | 'canonical';
  guard: { layer: string; verdict: 'pass' | 'fail'; code?: string }[];
}
```

El código solo contiene lo que ya se usa: `observed_pattern`, cinco predicados (`share_of`, `count_of`, `recurs_over`, `occurs_during`, `ends_at`) y ningún conector. El resto llega con los detectores que lo emitan (ADR 0009 y 0012).

### Por qué cambia cada pieza

| Cambio | Utilidad |
|---|---|
| Numerador y denominador, sin porcentaje guardado | Impide que ambos discrepen; el porcentaje se calcula al mostrarlo |
| `Population` separada | Varias métricas comparten población sin repetirla |
| `excluded` con motivos | Permite cuadrar incluidos y excluidos con el total |
| `doesNotMean` | Se muestra al usuario y alimenta el Guard |
| `unknown` | Distingue «no» de «no se sabe» |
| `AtomicClaim` | Une cada afirmación con su evidencia exacta |
| `measure` en las premisas | Una premisa puede referirse al valor, al límite inferior, al denominador o a la parte desconocida |
| `creatorName` en los vídeos | Permite reconocer la música por el canal |
| Unión por tipo de hallazgo | Una inferencia sin alternativas, o una contradicción sin intención declarada, no valida |
| Se elimina `forbiddenReadings` | Lo cubren `doesNotMean` y las reglas del Guard |

### Compatibilidad entre versiones

- **Cambio menor:** solo añade campos opcionales.
- **Cambio mayor:** altera significado o estructura. Se rechaza y se pide reimportar.
- **Navegador y servicio** se publican juntos y exigen la misma versión exacta.
- **Métricas y detectores** tienen versión propia, porque un cálculo puede cambiar sin que cambie el esquema.
- **Sin migraciones en el MVP**, ya que el paquete no se guarda. Habrá un ejemplo congelado por versión para detectar roturas.

---

## 7. Métricas y metodología

| Métrica | Fórmula | Población | Naturaleza |
|---|---|---|---|
| Reproducciones registradas | Registros con vídeo identificado | Sin anuncios, música ni duplicados | Derivada |
| Días activos | Fechas locales distintas | Reproducciones con hora válida | Derivada |
| Cuota de canal | Reproducciones del canal / total | Canal conocido | Derivada |
| Cuota nocturna | Entre 00:00 y 05:59 / total | Hora válida | Derivada |
| Recurrencia de vídeo | Días distintos con el mismo vídeo | Identificador conocido | Derivada |
| Distribución por hora, día y mes | Recuento por intervalo | Hora válida | Derivada |
| Día récord | Mayor recuento de una fecha local | Hora válida | Derivada |
| Cuota de un canal en un día | Reproducciones del canal / las de ese día | Canal conocido | Derivada |
| Racha | Fechas locales consecutivas con alguna reproducción | Hora válida | Derivada |
| Días sin un canal | Días con actividad tras su última reproducción | Canal conocido | Derivada |
| Cuota temática | Asignadas al tema / total | **Incluye las no clasificadas** | Estimada |
| Diversidad temática | Entropía normalizada | Clasificadas | Estimada, solo informativa |

**Reglas**
- Un resultado hereda la naturaleza más débil de sus datos.
- Las no clasificadas permanecen en el denominador, para no inflar los temas.
- La zona horaria es la del navegador, editable. Los viajes no se detectan.
- Un duplicado es el mismo vídeo en el mismo instante. Una repetición posterior cuenta.
- Los intervalos se calculan remuestreando **días completos**, porque las reproducciones de un mismo día no son independientes.

«Reproducción registrada» será el término visible. Nunca «vídeo visto» ni «horas consumidas».

---

## 8. Taxonomía temática y clasificación

> **Aplazada** (ADR 0012). El clasificador y el piloto existen, pero ningún hallazgo los usa.

Un título responde a dos preguntas distintas, así que se separan:

- **Tema, uno por vídeo:** programación y software, ciencia y educación, actualidad, videojuegos, comedia y entretenimiento, desarrollo personal, deporte, `otro`.
- **Atributos independientes:** `introductorio` y `prescriptivo_sueño`.
- **Estados:** `ambiguo` y `sin_datos`.

Es un borrador. «Actualidad» puede revelar ideología, por lo que se mostrará agregada y no alimentará hallazgos.

**Construcción**
1. Partir solo de las clases que necesita algún detector.
2. Definir cada una con inclusión, exclusión, ejemplos y casos límite.
3. Etiquetar un piloto de 150 a 200 títulos.
4. Fusionar las clases que se confundan y congelar la guía.

**Etiquetado**
- **Ambiguos:** si la guía no decide, la etiqueta es `ambiguo`; no se fuerza.
- **Desacuerdos:** cada persona etiqueta por separado, después se adjudica con la guía y se registra el motivo. Se publica el acuerdo por clase.
- **Un solo etiquetador:** repetirá una muestra al menos 7 días después. Eso mide constancia, pero no detecta un sesgo propio.

**Clasificador inicial:** léxico ponderado en español e inglés sobre título y canal. Si el margen entre temas es pequeño, no clasifica.

**Con IA local, cuando se retomen los temas:** un modelo del propio equipo intentará clasificar lo que el léxico deje sin tema. Responde con una lista cerrada, puede decir «no se sabe» y nunca usa un proveedor externo (ADR 0011).

---

## 9. Detectores, hallazgos y abstenciones

### Tipos de hallazgo

| Tipo | Afirma | No afirma |
|---|---|---|
| `observed_pattern` | Una medida | Su causa |
| `contrast` | Dos cosas coexisten | Que sean incompatibles |
| `ironic_context` | Un contenido aparece en un contexto llamativo | Qué pretendía la persona |
| `inference` | Una lectura posible, con alternativas | Certeza |
| `contradiction` | Una intención explícita choca con un comportamiento | — |

**No hay detector de contradicciones** porque Takeout no aporta intenciones. Solo sería posible si más adelante el usuario declarase un objetivo en la app.

### Catálogo inicial

**Grupo A: sin clasificación temática**

**D1. Canal dominante** (`observed_pattern`)
- **Entrada y métrica:** canal; cuota de canal.
- **Condición provisional:** al menos 200 reproducciones y cuota ≥ 15 %.
- **Limitación:** no indica preferencia ni tiempo.
- **Alternativas:** reproducción automática o cuenta compartida.
- **Se abstiene si:** falta el canal en más del 20 % o el resultado depende de un solo mes.

**D2. Vídeo recurrente** (`observed_pattern`)
- **Entrada y métrica:** identificador de vídeo; días distintos con el mismo vídeo.
- **Condición provisional:** al menos 5 días distintos.
- **Limitación:** no indica que se viera completo.
- **Alternativas:** listas, uso infantil o música mal separada.
- **Se abstiene si:** no hay identificador o parece contenido musical.

**D3. Actividad nocturna** (`observed_pattern`)
- **Entrada y métrica:** hora local; cuota nocturna.
- **Condición provisional:** 30 días activos y límite inferior superior al 25 %, lo que ocupan 6 de 24 horas.
- **Limitación:** no mide sueño.
- **Alternativas:** turnos, viajes o reproducción automática.
- **Se abstiene si:** el resultado cambia entre las dos mitades del periodo.

**D7. Día récord** (`observed_pattern`)
- **Entrada y métrica:** fecha local; reproducciones del día que más tiene y mediana por día activo.
- **Condición provisional:** 30 días activos, al menos 100 reproducciones y una mediana que no pase de un tercio.
- **Limitación:** no indica cuánto duró cada una ni que fueran seguidas. En historiales muy intensos se activa casi siempre: es un récord, no una costumbre.
- **Alternativas:** vídeos muy cortos, reproducción automática, varias personas o dispositivos.
- **Se abstiene si:** el día récord no destaca sobre uno corriente.

**D8. Atracón de un canal** (`observed_pattern`)
- **Entrada y métrica:** canal y fecha local; cuota del canal ese día.
- **Condición provisional:** al menos 20 reproducciones y la mitad de las de ese día.
- **Limitación:** no indica duración ni que fueran vídeos distintos.
- **Alternativas:** una lista, reproducción automática o vídeos muy cortos.
- **Se abstiene si:** falta el canal en más del 20 % del día o el canal parece de música.

**D9. Racha de días** (`observed_pattern`)
- **Entrada y métrica:** fecha local; días seguidos con alguna reproducción.
- **Condición provisional:** al menos 180.
- **Limitación:** basta una reproducción para que un día cuente.
- **Alternativas:** cuenta compartida o reproducción automática.
- **Se abstiene si:** la racha es más corta.

**D10. Canal abandonado** (`observed_pattern`)
- **Entrada y métrica:** canal; sus reproducciones y los días con actividad posteriores a la última.
- **Condición provisional:** al menos 50 reproducciones y 365 días.
- **Limitación:** no indica el motivo.
- **Alternativas:** el canal dejó de publicar, otra persona usaba la cuenta o los vídeos se retiraron.
- **Se abstiene si:** falta el canal en más del 20 %, el canal no tiene enlace o parece de música.

**Grupo B, aplazado: solo si sus clases superan la evaluación**

**D4. Contraste temático** (`contrast`)
- **Entrada y métrica:** temas; dos cuotas temáticas.
- **Condición provisional:** ambos con al menos 30 reproducciones y 10 %, par incluido en una lista revisada y precisión alta en los dos temas, con el mínimo que se fije tras el piloto.
- **Redacción:** el hecho dice «al menos el N %», porque lo que no se clasifica sigue en el denominador (ADR 0010).
- **Limitación:** la cuota es estimada.
- **Alternativas:** varias personas o etapas distintas.
- **Se abstiene si:** algún tema no es apto o el error simulado invalida el resultado. No exige una cobertura mínima.

**D5. Consejos para dormir de madrugada** (`ironic_context`)
- **Entrada y métrica:** atributo `prescriptivo_sueño` y hora; número de coincidencias.
- **Condición provisional:** al menos 3, en días distintos.
- **Limitación:** no demuestra intención ni incumplimiento.
- **Alternativas:** puede usarse precisamente para dormirse.
- **Se abstiene si:** el atributo no es apto o el título es ambiguo.

**D6. Retorno a lo introductorio** (`inference`)
- **Entrada y métrica:** atributo `introductorio` y tema; meses distintos con ese contenido.
- **Condición provisional:** al menos 3 meses y 10 reproducciones del mismo tema.
- **Limitación:** no mide aprendizaje ni proyectos terminados.
- **Alternativas:** docencia, consulta o asignaturas distintas.
- **Se abstiene si:** son materias diferentes o el atributo no es apto.

Todos se callan si la conclusión cambia al mover el umbral un 10 %, valor provisional: con ese margen, un historial uniforme activa D3 entre el 0 % y el 0,5 % de las veces, frente al 2,5 % sin él (ADR 0009). La música y los temas sensibles se descartan con listas de palabras; como fallarán a veces, cada hallazgo puede ocultarse a mano. Las abstenciones se muestran con su motivo.

---

## 10. Roast Engine y niveles de intensidad

Cada frase combina piezas:

> **[Hecho, escrito por código]** El 38 % de tus reproducciones registradas ocurren entre las 00:00 y las 05:59.
> **[Hipérbole]** A esa hora solo quedan despiertos los búhos y tu botón de reproducir. Los búhos, al menos, cazan algo.

Que los hechos sean cerrados no limita el humor, porque el remate es libre.

| Nivel | Técnica | Remate de ejemplo |
|---|---|---|
| 1. Sarcástico | Ironía breve | «Buen horario, si fueras un búho». |
| 2. Ácido | Comparación mordaz | «El algoritmo ya te tiene en el turno de noche». |
| 3. Despiadado | Exageración encadenada | «Hasta el servidor que te atiende ha pedido el relevo». |
| 4. Sin piedad | Acumulación, retomes y golpe final | El remate de los búhos |

El contexto irónico también puede morder sin acusar. Para un vídeo de higiene del sueño a las 03:40: «Es leer el manual de evacuación mientras arde el edificio».

**Plantillas:** una o dos por detector y nivel. Desde el ADR 0014 solo entran las que el usuario elige: hoy son 44. El piloto tuvo 24. El grupo B añadiría como máximo otras 24. Si Gemini supera la prueba, el banco crecerá con remates suyos que el usuario elija (ADR 0013). Un detector que no haga gracia se elimina antes de ampliar variantes.

**Blanco de los chistes:** por decisión del usuario, no hay límite temático. El remate puede burlarse de la vida social, el carácter o las noches de quien lee, mientras no dé por cierto un dato personal (ADR 0009).

**Estilo (ADR 0014):** el remate repite la cifra real y habla de tú. El nivel cambia a qué ataca: el dato, el gusto, la forma de ser o la vida entera. Sustituye a la tabla anterior.

**Nivel 4:** no admite cumplidos, disculpas ni moralejas. Si no supera claramente al nivel 3 en comparación ciega, se reescribe.

---

## 11. Roast Guard y fallback

| Capa | Comprobación | Tipo |
|---|---|---|
| 1. Estructural | Esquema, identificadores y segmentos | Determinista |
| 2. Numérica | Recalcula valores, unidades y premisas desde numerador y denominador | Determinista |
| 3. Correspondencia | Cada pieza pertenece al hallazgo y mantiene población y periodo | Determinista |
| 4. Significado | La hipérbole no introduce afirmaciones | Reglas, más veto opcional por LLM |
| 5. Exageración | La hipérbole no suena a dato real sobre un canal o un vídeo | Reglas |

| Problema | Detección |
|---|---|
| Afirmación nueva | Verbo comprobable en segunda persona, nombre ajeno o acción sin marca figurada |
| Cambio de sentido | Imposible en los hechos, que son texto cerrado; en la hipérbole se busca negación o inversión |
| Generalización | «Siempre», «nunca», «todos», «la mayoría» |
| Causalidad | «Porque», «por eso», «provoca»; los conectores son una lista cerrada |
| Duración | Unidades de tiempo unidas a ver o consumir |
| Intención o dato personal inventado | Verbos de intención, léxico médico y posesivo con persona o dato concreto: «tu jefe», «tu insomnio». Una comparación absurda sí pasa |
| Combinación engañosa | Dos hechos solo se unen si comparten población y periodo, o usan un conector neutro |
| Fecha cambiada | La fecha de un hecho no coincide con la de su métrica |
| Falsa estadística | Cifras, numerales o fracciones dentro de la hipérbole, salvo la del propio hallazgo, que se recalcula |

En las plantillas que el usuario ha leído y elegido no se aplican las reglas de segunda persona, generalización, causalidad, inversión e intención (ADR 0014).

**El verificador LLM solo puede vetar.** Nunca aprueba lo que las reglas rechazan, y el sistema funciona sin él.

```mermaid
flowchart TD
  C[Frase candidata] --> G{¿Supera el Guard?}
  G -- Sí --> P[Publicar]
  G -- No --> O{¿Viene del modelo y queda un reintento?}
  O -- Sí --> R[Regenerar con el código de error] --> G
  O -- No --> T{¿Hay plantilla válida?}
  T -- Sí --> P
  T -- No --> K{¿El hecho tiene soporte?}
  K -- Sí --> F[Mostrar solo la frase canónica]
  K -- No --> X[Omitir]
```

**La dureza no es motivo de rechazo.** La lista de códigos de error es cerrada y ninguno se refiere al tono. Las reglas pueden rechazar chistes válidos, así que también se mide ese error: con 40 frases no usadas para ajustarlas, 0 de 20 válidas rechazadas y 2 de 20 engañosas aceptadas. La medida es optimista, porque reglas y frases tienen el mismo autor. Antes de admitir textos de un modelo hay que ampliar el corpus con frases ajenas.

---

## 12. Servicio local y seguridad

Se construye en la fase 8 y es opcional. No es apto para exponerse a internet.

### Vista previa y consentimiento

```mermaid
sequenceDiagram
  participant U as Usuario
  participant B as Navegador
  participant S as Servicio local
  participant P as Proveedor
  B->>S: Proyección mínima y opciones
  S->>S: Valida, construye y congela la petición
  S-->>B: Texto exacto, destino, modelo, caducidad y token
  B->>U: Muestra todo lo que saldrá
  U->>B: Pulsa Enviar a este proveedor
  B->>S: Id de vista previa y token
  S->>S: Consume el token
  S->>P: Envía los bytes congelados
```

- El navegador **no reenvía el contenido** al aceptar, de modo que no puede cambiar entre la vista previa y el envío.
- La vista caduca a los 5 minutos, valor provisional.
- El token autoriza una generación y, como máximo, un reintento. La vista previa avisa de ese reintento, que solo añade códigos de error y la respuesta anterior del modelo.
- Si el verificador también es externo, se declara en la misma vista.

**Límite:** el servidor puede garantizar qué se envía, pero no que haya pulsado una persona. Eso depende de la interfaz y se comprueba con pruebas E2E.

### Controles

| Riesgo | Control |
|---|---|
| Acceso desde la red | Escucha solo en `127.0.0.1` |
| Otras webs y DNS rebinding | `Host` y `Origin` exactos, sin CORS |
| CSRF | Token de sesión en cabecera y solo `application/json` |
| Otros procesos locales | El token de sesión se muestra en la terminal al arrancar |
| Abuso | 64 KB por petición, límite de frecuencia y pocas vistas pendientes |
| Datos inesperados | Esquema estricto que rechaza campos desconocidos |
| Desvío de peticiones | Proveedores fijados en el servidor y redirecciones prohibidas |
| Logs y errores | Solo códigos e identificadores; nunca contenido, cabeceras ni error original |

El [middleware CSRF de Hono](https://hono.dev/docs/middleware/builtin/csrf) solo valida tipos de contenido de formularios, no JSON. Por eso la comprobación de origen será propia.

### Custodia de la clave

| Opción | Ventaja | Inconveniente |
|---|---|---|
| **Pedirla en la terminal al arrancar (recomendada)** | No se guarda en disco | Hay que introducirla cada vez |
| `.env` fuera del repositorio | Cómodo | Texto plano, legible por tus programas |
| Almacén cifrado de Windows | Protege ante copias del disco | Añade código específico; tus propios procesos aún podrían acceder |

Ninguna opción protege de un programa malicioso con tu misma cuenta. Conviene una clave exclusiva, con límite de gasto y revocable. Nunca debes pegarla en este chat.

---

## 13. Privacidad y tratamiento de datos

- **MVP:** ningún dato importado sale del navegador ni se guarda. La página y el Worker tienen bloqueada la red, y una prueba comprueba que no hay peticiones (ADR 0016).
- **Al escribir remates con Gemini:** solo salen hechos inventados, desde el equipo de desarrollo. La web no interviene.
- **Con modelo local:** los datos llegan al servicio de tu equipo y no salen de él.
- **Temas con modelo local, aplazado:** requiere activarlo de forma expresa. El servicio recibe títulos y canales, sin fechas, y no los guarda ni los registra.
- **Con proveedor externo:** sale solo lo mostrado y aprobado. Nunca se envían títulos para reconocer temas.

**Envío mínimo:** como los hechos los inserta el código, el modelo no necesita nombres. Recibirá «CANAL_1, tema programación», y la app pondrá el nombre después. Incluir canales o títulos será una opción aparte, desactivada al inicio.

**Otras medidas**
- Los títulos se tratan como texto no confiable, sin HTML ni herramientas.
- Se excluyen por defecto los temas sensibles. El filtro fallará a veces, así que existe exclusión manual.
- `.gitignore` y un control automático bloquean exportaciones y claves.
- Repositorio y demostración usan solo datos sintéticos o públicos.

---

## 14. Manejo seguro de Google Takeout

### Punto de control obligatorio

El [esquema de Google](https://developers.google.com/data-portability/schema-reference/my_activity) menciona `header`, `title`, `titleUrl`, `subtitles`, `time`, `products`, `details` y `activityControls`. Describe su API de portabilidad, así que **no garantiza** que tu archivo sea idéntico. Tampoco menciona duración.

1. Guardas la exportación fuera del repositorio.
2. Un inspector local muestra solo estructura, tipos y frecuencias, con valores ocultos.
3. Revisas la salida y decides si la compartes.
4. Se documentan los campos reales con ejemplos inventados.
5. Lo no observado, como otros idiomas o Shorts, queda marcado como no verificado.

### Lectura incremental

Es viable en teoría:
- **zip.js** permite recorrer entradas, leer por flujo y cancelar.
- **`@streamparser/json`** entrega cada registro sin cargar el archivo entero. No tiene dependencias, pero sigue en versión 0.0.x.

Se comparará con `JSON.parse` en la fase 1. Si resulta inestable o demasiado lento, se usará `JSON.parse` con un límite menor.

**Detalles de zip.js que condicionan el diseño**
- La comprobación CRC viene desactivada y hay que activarla.
- Al listar el índice no atiende cancelaciones, por lo que la interrupción definitiva será terminar el Worker.

### Historial en HTML

Se lee celda a celda y se traduce al mismo registro que el JSON, con las mismas validaciones y límites. Se admiten fechas en español e inglés con zona inequívoca; en otro caso se rechaza el archivo y se explica cómo exportar en JSON (ADR 0007).

### Límites provisionales

| Límite | Valor |
|---|---|
| Tamaño comprimido | 4 GB, sin cargarlo entero en memoria |
| Número de entradas | 100.000 |
| Tamaño real por entrada leída | 300 MB |
| Total real descomprimido | 400 MB |
| Relación de expansión | 100:1 |
| Registros | 2 millones |
| Texto por campo | 64 KB |

**Se cuentan los bytes realmente producidos**, no los declarados.

| Caso | Respuesta |
|---|---|
| Cifrado, malformado, solapado o con CRC erróneo | Rechazo completo |
| Rutas duplicadas del historial | Rechazo por ambigüedad |
| ZIP dentro de ZIP | No se abre |
| Rutas `../` | Rechazo; además, nunca se escribe en disco |
| Límite superado | Se detiene, se descarta y se explica cuál fue |
| Registro inválido aislado | Se descarta y se cuenta |
| Más del 5 % inválido, provisional | Rechazo por formato no reconocido |

No habrá botón de «continuar igualmente».

**Límite:** un Worker evita bloquear la interfaz, pero comparte la memoria del equipo. Un archivo extremo aún podría cerrar la pestaña.

---

## 15. Interfaz y experiencia de usuario

| Sección | Contenido en el MVP |
|---|---|
| Landing | Propuesta, privacidad y «Probar con un perfil inventado» |
| Importación | Guía para exportar, con JSON como formato recomendado, y selección de archivo |
| Procesamiento | Progreso real, cancelar y errores claros |
| Wrap (ADR 0015) | Una pantalla por dato, a pantalla completa: total, canal principal, hora punta y cada hallazgo con su remate |
| Intensidad | Se elige al entrar y se cambia en cualquier pantalla |
| Final | Todo el roast, abstenciones y registros no contados |
| Exportación | Copiar texto; las tarjetas llegan después |

El «informe de personalidad digital» pasa a llamarse **perfil de consumo**, porque los datos describen reproducciones, no personalidad.

```text
┌──────────────────────────────────────────┐
│ ROAST       ○ Sarcástico ○ Ácido         │
│             ○ Despiadado ● Sin piedad    │
│                                          │
│  «El 38 % de tus reproducciones          │
│   registradas ocurren entre…»            │
│   A esa hora solo quedan los búhos…      │
│                                          │
│  [Ver evidencia]            [Siguiente]  │
│   380 de 1.000 · hora válida             │
│   No significa: horas vistas ni insomnio │
└──────────────────────────────────────────┘
```

Un color plano por pantalla, tipografía grande, animación discreta y uso completo con teclado. Hechos, inferencias e hipérboles se distinguirán visualmente.

---

## 16. Plan de pruebas y criterios de aceptación

| Área | Pruebas |
|---|---|
| Importación | ZIP hostiles, cancelación en cada etapa y ausencia de datos parciales |
| Normalización | Registros incompletos, eliminados, duplicados y otros idiomas |
| Tiempo | Cambios de hora, medianoche y zonas horarias |
| Métricas | Resultados conocidos; incluidos más excluidos igual al total |
| Detectores | Patrones plantados, perfiles de control y valores límite |
| Guard | Frases adversarias por cada problema de la sección 11 |
| Interfaz | Flujos principales, teclado y ausencia de red |

**Perfiles sintéticos:** devoto de un canal, noctámbulo, repetidor, estudiante de lo introductorio, disperso, historial mínimo y dos controles sin patrones.

**Herramientas:** Vitest, fast-check, Testing Library y Playwright.

**Cobertura:** objetivo provisional del 90 % de ramas solo en la lógica determinista, donde cada rama puede generar un dato falso. No demuestra corrección. En la interfaz se exigen flujos, no porcentajes.

**Rendimiento:** se medirán 10.000, 50.000, 100.000 y 250.000 registros, con tiempo, memoria y respuesta de la interfaz. Presupuesto: 250.000 registros en menos de 10 s y ninguna pausa de más de 100 ms (ADR 0016).

| Obligatorio | Provisional |
|---|---|
| Ningún resultado parcial | Límites de tamaño |
| Ninguna afirmación sin evidencia | Umbrales de detectores |
| Cero hallazgos en los controles | Precisión y recall |
| Cero peticiones con datos importados | 90 % de ramas |
| Las cuatro intensidades funcionan | Presupuestos de rendimiento |

---

## 17. Benchmark de clasificación y calidad del roast

### Clasificación

Aplazada con los temas (ADR 0012). El método sigue siendo válido cuando se retomen.

**Los valores del v2 no eran resultados.** El 85 % y el 95 % quedan como objetivos iniciales: el segundo es mayor porque un solo título mal leído crea un hallazgo falso. Los 1.000 títulos no tenían un cálculo detrás.

**Tamaño necesario:** depende de cuántas veces el clasificador *predice* una clase, no del total de títulos.

| Precisión supuesta | Margen | Predicciones por clase |
|---|---|---:|
| 85 % | ±10 puntos | unas 49 |
| 85 % | ±5 puntos | unas 196 |
| 95 % | ±5 puntos | unas 73 |

Son mínimos, porque los títulos de un mismo canal se parecen. El piloto permitirá calcular el tamaño final.

**Separación entre desarrollo y prueba**
- Los canales se asignan enteros a un solo conjunto.
- Los títulos casi idénticos se agrupan antes de dividir.
- Se limita cuántos títulos aporta cada canal.
- La prueba se abre una vez por versión candidata y queda registrado.

**Cálculo por clase**
- **Precisión:** aciertos / predicciones de la clase.
- **Recall:** aciertos / casos reales de la clase.
- **F1:** media armónica de ambos, por clase y macro.
- **Intervalos:** remuestreo por canal.

Se publicarán siempre juntos, con cobertura y matriz de confusión. **Una clase necesita superar precisión y recall para ser apta.** Los mínimos se fijarán tras el piloto y antes de abrir la prueba. Sin ejemplos suficientes, queda «no evaluada» y no alimenta hallazgos.

**Efecto sobre los porcentajes:** con un 40 % medido, 85 % de precisión y 70 % de recall, la proporción real rondaría el 49 %. Un recall bajo, por tanto, también deforma los resultados. Además, la precisión cambia según lo frecuente que sea el tema en cada historial. Se simularán miles de historiales aplicando la matriz de confusión, y un detector solo se activará si su conclusión se mantiene.

**Con IA local:** se evalúa aparte, con el mismo conjunto de prueba y los mismos mínimos por clase. Se publica junto al léxico y solo se incluye si lo mejora.

### Calidad del roast

- **En la fase 7:** comparación ciega entre plantillas y remates del modelo. Objetivo provisional: ganar o empatar en la mitad.
- **En el MVP:** comparación ciega de niveles y valoración humana de gracia, claridad y dureza.
- **Benchmark avanzado:** agresividad, especificidad, creatividad, precisión factual y consistencia entre modelos. El juez será distinto del modelo evaluado y se calibrará con votos humanos.

---

## 18. Roadmap por fases y dependencias

```mermaid
flowchart LR
  F0[0 Base] --> F1[1 Importación] --> F2[2 Métricas]
  F2 --> F3[3 Roast piloto] --> F4[4 Detectores sin temas] --> F7[7 Banco de remates]
  F7 --> F5[5 Interfaz] --> F6[6 Cierre MVP] --> F8[8 IA en directo]
  F8 --> F9[9 Benchmark]
```

Adelanto el roast a la fase 3. Así comprobamos si hace gracia **antes** de dedicar horas a etiquetar títulos.

La fase 7 va antes que la 5 desde el ADR 0012. Los números no cambian, para no romper las referencias.

Las estimaciones siguen el orden ingeniería / Claude Code / humano.

### Fase 0. Base
- **Objetivo:** un proyecto verificable y seguro para datos privados.
- **Tareas:** Git local, configuración, límites entre módulos y bloqueo de archivos privados.
- **Dependencias:** tu autorización expresa.
- **Entregables:** proyecto mínimo, comprobaciones automáticas y primeras decisiones documentadas.
- **Pruebas:** importación prohibida entre módulos y archivo privado simulado.
- **Obligatorio:** compila, pasa las pruebas y bloquea ambos casos.
- **Provisional:** ninguno.
- **Riesgos:** exceso de configuración.
- **Estimación:** 8–12 h / 0,2–0,4 h / 1–1,5 h.

### Fase 1. Importación segura
- **Objetivo:** leer Takeout sin aceptar datos dudosos.
- **Tareas:** inspector, ZIP, lectura incremental, límites y confirmación final.
- **Dependencias:** fase 0 y tu exportación.
- **Entregables:** importador, `takeout-format.md` y ZIP hostiles de prueba.
- **Pruebas:** todos los casos de la sección 14 y mediciones de memoria.
- **Obligatorio:** formato real documentado, ningún resultado parcial e interfaz cancelable.
- **Provisional:** límites y porcentaje de registros inválidos.
- **Riesgos:** formato inesperado y rendimiento del lector incremental.
- **Estimación:** 28–42 h / 0,5–0,9 h / 3–5 h.

### Fase 2. Normalización y métricas
- **Objetivo:** cifras trazables.
- **Tareas:** duplicados, exclusiones, zonas horarias, poblaciones y métricas.
- **Dependencias:** formato validado en la fase 1.
- **Entregables:** motor analítico y perfiles sintéticos.
- **Pruebas:** resultados conocidos, propiedades y cambios de hora.
- **Obligatorio:** resultados exactos y totales que cuadran.
- **Provisional:** presupuestos de rendimiento.
- **Riesgos:** música o anuncios mal separados.
- **Estimación:** 18–26 h / 0,3–0,5 h / 2–3 h.

### Fase 3. Roast piloto
- **Objetivo:** probar si el producto tiene gracia.
- **Tareas:** contrato, D1 a D3, Guard, 24 plantillas y vista mínima.
- **Dependencias:** fase 2.
- **Entregables:** primer roast completo con evidencia.
- **Pruebas:** controles, frases adversarias y comparación ciega de niveles.
- **Obligatorio:** cero hallazgos falsos en controles, evidencia en cada hecho y tu aprobación del humor.
- **Provisional:** nivel 4 más duro que el 3 en el 75 % de las comparaciones.
- **Riesgos:** humor plano. Si ocurre, se reescribe antes de avanzar.
- **Estimación:** 34–50 h / 0,6–1,1 h / 5–8 h.

### Fase 4. Detectores sin temas
- **Objetivo:** que un historial corriente dé para más de un chiste, sin clasificar títulos.
- **Tareas:** métricas por día y por canal, D7 a D10, 32 plantillas y comprobación de fechas en el Guard.
- **Dependencias:** fase 3 aprobada.
- **Entregables:** siete detectores con evidencia y plantillas en los cuatro niveles.
- **Pruebas:** patrones plantados, valores límite, controles e historiales al azar.
- **Obligatorio:** cero hallazgos en los controles, evidencia en cada hecho y tu aprobación del humor.
- **Provisional:** umbrales de D7 a D10.
- **Riesgos:** detectores que se activan con casi cualquiera.
- **Estimación:** 10–16 h / 0,2–0,4 h / 1–2 h.

**Aplazado: temas y D4 a D6** (ADR 0010 a 0012)
- **Hecho:** guía, clasificador por palabras clave, piloto de 200 títulos y página de etiquetado.
- **Falta:** etiquetas humanas, conjunto de prueba nuevo, simulación de errores, los tres detectores y, si compensa, la IA local.
- **Obligatorio al retomarlo:** métricas publicadas y clases no aptas desactivadas.
- **Estimación original:** 38–58 h / 0,6–1,1 h / 7–14 h, IA local incluida.

### Fase 5. Interfaz completa
- **Objetivo:** una experiencia con personalidad y evidencia accesible.
- **Tareas:** secciones, gráficos, intensidad, demostración y accesibilidad.
- **Dependencias:** fases 4 y 7.
- **Entregables:** aplicación completa en móvil y escritorio.
- **Pruebas:** flujos E2E, teclado, contraste y errores.
- **Obligatorio:** flujo completo y evidencia visible para cada hecho.
- **Provisional:** fluidez con historiales grandes.
- **Riesgos:** que parezca un panel genérico.
- **Estimación:** 32–46 h / 0,6–1,1 h / 4–6 h.

### Fase 6. Cierre del MVP
- **Objetivo:** una versión defendible en un portafolio.
- **Tareas:** correcciones, mediciones, revisión de privacidad y documentación.
- **Dependencias:** fases 1 a 5 y 7.
- **Entregables:** versión estable, límites calibrados y README.
- **Pruebas:** conjunto completo y prueba con personas.
- **Obligatorio:** criterios anteriores superados y cero peticiones con datos importados.
- **Provisional:** 90 % de ramas.
- **Riesgos:** ampliar el alcance al final.
- **Estimación:** 18–28 h / 0,3–0,7 h / 3–5 h.

### Fase 7. Banco de remates
- **Objetivo:** más remates y mejores, sin IA en la web.
- **Tareas:** prueba con Gemini, comparación a ciegas y, si convence, generar más, elegirlos y ampliar las plantillas.
- **Dependencias:** fase 4 y una clave de Gemini, que el usuario escribe en su terminal.
- **Entregables:** informe de la prueba y banco de remates revisado.
- **Pruebas:** ausencia de nombres y de clave en lo enviado, errores de Google, y Guard sobre cada remate.
- **Obligatorio:** el usuario lee y elige cada remate que se publica, y nada de su historial sale del equipo.
- **Provisional:** ganar o empatar en la mitad de las parejas, y unos 20 remates por detector y nivel.
- **Riesgos:** que no supere a las plantillas. Ocurrió, y las plantillas tampoco gustaron: se reescriben con otro estilo (ADR 0014).
- **Estimación:** 8–14 h / 0,2–0,4 h / 2–4 h.

### Fase 8. IA en directo
- **Objetivo:** remates escritos al momento, con modelo local o proveedor externo, a quien lo active.
- **Tareas:** servicio, proyección mínima, vista previa, tokens, entrada de clave, adaptadores y aviso de destino.
- **Dependencias:** MVP cerrado, y tu elección de modelo y proveedor.
- **Entregables:** modo opcional, con las plantillas como alternativa si falla.
- **Pruebas:** orígenes falsos, caducidad, reutilización de tokens, fuga en logs, nombres con instrucciones ocultas y coincidencia exacta entre vista previa y envío.
- **Obligatorio:** todos los controles de la sección 12, nada sale sin aprobación, un Guard probado con textos de modelos y la web entera sin IA.
- **Provisional:** calidad, latencia y coste por roast.
- **Riesgos:** aportar poco frente al banco de remates. Puede no llegar a hacerse.
- **Estimación:** 38–60 h / 0,7–1,4 h / 4–7 h.

### Fase 9. Benchmark avanzado
- **Objetivo:** comparar modelos y prompts.
- **Tareas:** matriz de pruebas, juez, votos humanos e informe.
- **Dependencias:** fase 8.
- **Entregables:** informe reproducible.
- **Pruebas:** repetición, orden aleatorio y acuerdo entre juez y personas.
- **Obligatorio:** mismos datos sintéticos y versiones registradas.
- **Provisional:** número de ejecuciones y umbrales de acuerdo.
- **Riesgos:** sesgo del juez y coste.
- **Estimación:** 26–40 h / 0,6–1,2 h / 5–8 h.

---

## 19. Estimaciones

| Bloque | Ingeniería humana | Ejecución de Claude Code | Intervención humana |
|---|---:|---:|---:|
| MVP, fases 0 a 7 | 156–234 h | 2,9–5,5 h | 21–34,5 h |
| Fases 8 y 9 | 64–100 h | 1,3–2,6 h | 9–15 h |
| **Total, sin los temas aplazados** | **220–334 h** | **4,2–8,1 h** | **30–49,5 h** |

- **Ingeniería humana:** lo que costaría si lo programara una persona. Es un juicio, no un dato histórico.
- **Claude Code:** solo mi ejecución. **No es la duración del proyecto.**
- **Intervención humana:** revisar, decidir, etiquetar y validar aunque programe yo.

**Calendario del MVP si implemento yo**

| Dedicación semanal | Duración orientativa |
|---|---|
| 3 h | 7–12 semanas |
| 5 h | 4–7 semanas |
| 10 h | 2–4 semanas |

No incluye la espera de Takeout, otras personas ni el etiquetado de temas. No son compromisos.

**Mayor incertidumbre y cuándo se recalcula**

| Tarea | Resultado que permite recalibrar |
|---|---|
| Parser | Formato real y mediciones de la fase 1 |
| Humor | Plantillas aceptadas y reescritas en la fase 3 |
| Etiquetado | Tiempo por título y acuerdo en el piloto |
| IA local | Porcentaje de frases aceptadas por el Guard |

---

## 20. Riesgos, limitaciones y decisiones pendientes

| Riesgo principal | Respuesta |
|---|---|
| El humor no funciona | Punto de control en la fase 3 |
| Takeout difiere del esperado | Punto de control en la fase 1 |
| La clasificación no es apta | Los temas están aplazados; el MVP usa D1 a D3 y D7 a D10 |
| El Guard rechaza buenos chistes | Se mide y se ajusta con casos revisados |
| Los hechos cerrados suenan repetitivos | Variantes aprobadas y revisión en la fase 3 |

**Pendientes que no bloquean ahora**
- **Modelo o proveedor de IA en directo:** se decide en la fase 8.
- **Objetivos declarados por el usuario:** permitirían contradicciones reales, a cambio de pedir más datos personales.
- **Publicación y nombre:** antes de publicar habrá que revisar las normas de marca de YouTube.

---

## A. Cambios respecto al v2

| Decisión anterior | Decisión nueva | Motivo |
|---|---|---|
| Tres detectores de contradicción | Ninguno en el MVP | Takeout no contiene intenciones |
| Cuatro tipos de hallazgo | Cinco, con `ironic_context` | Permite humor sin acusar |
| El LLM redacta hechos | El código los inserta | Evita alterar su sentido |
| Verificador LLM decisivo | Solo puede vetar | No debe ser la única garantía |
| Proporción como número | Numerador, denominador y población | Trazabilidad |
| Hash como consentimiento | Petición congelada y token de un uso | El hash solo prueba integridad |
| Clave en `.env` | Introducción al arrancar; `.env` opcional | Evita guardarla en disco |
| 85 %, 95 % y 1.000 títulos | Hipótesis tras un piloto | No tenían base empírica |
| Dos límites de ZIP | Siete límites y lectura incremental | Controlar memoria |
| 120 plantillas | 24 iniciales; 56 desde el ADR 0012 | Validar antes de ampliar |
| IA dentro del MVP | Fase 8; en la 7, un modelo solo ayuda a escribir plantillas (ADR 0013) | Validar primero lo determinista |
| Temas antes del roast | Roast piloto antes de temas | Probar antes el mayor riesgo |
| Sesiones, rabbit holes y PNG | Aplazados | No validan el núcleo |

---

## B. Decisiones que requieren tu aprobación

1. **Fase 0:** autorizar Git local e instalación de dependencias en `YT roast`. No incluye GitHub ni publicación.
2. **Hechos cerrados:** aceptar que la IA solo redacte la exageración. Ganas fiabilidad y pierdes algo de variedad. **Lo recomiendo.**
3. **Recortes del MVP:** aceptar que IA, sesiones, rabbit holes y tarjetas PNG lleguen después. **Lo recomiendo.**
4. **Idioma:** interfaz y roast en español, con títulos en español e inglés. **Lo recomiendo.** Añadir otro idioma obligaría a escribir más plantillas.

**Más adelante**
- **Antes de cerrar la fase 1:** generar tu exportación en JSON y ejecutar el inspector.
- **Al retomar los temas:** decidir si habrá una segunda persona etiquetando. Sin ella, el posible sesgo quedará sin medir.

---

## C. Riesgos residuales

- Una reproducción registrada puede deberse a la reproducción automática o a otra persona.
- Las reglas del Guard no comprenden todo el lenguaje, así que una hipérbole engañosa podría pasar.
- Una sola exportación no representa todos los idiomas ni formatos.
- Un archivo extremo podría agotar la memoria de la pestaña.
- El filtro de temas sensibles tendrá omisiones.
- Un programa malicioso con tu cuenta podría acceder a la clave.
- El servidor no puede demostrar que el consentimiento lo dio una persona.
- El humor es subjetivo y ninguna métrica lo garantiza.

---

## D. Recomendación final

**El diseño está listo para empezar las fases 0 a 2.** No recomiendo otra revisión general antes: las dudas restantes necesitan datos reales, no más planificación.

**No doy por validadas las fases 3 en adelante.** La fase 3 depende de que el formato y las métricas se confirmen. La 4 depende de tu aprobación del humor, y las fases de IA requieren una revisión propia al cerrar el MVP.

Propongo que autorices solo la fase 0 y revises su resultado antes de continuar. No implementaré nada hasta tu aprobación explícita.
