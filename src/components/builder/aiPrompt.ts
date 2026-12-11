import { ANCHOR_PRESETS } from "@/lib/scales";
import { CATEGORIES } from "@/types/survey";

/**
 * "Trae tu propia IA": armamos un prompt que cualquier asistente (ChatGPT,
 * Claude, Gemini, Copilot…) entiende, y le pedimos un JSON que luego
 * `parseAiResponse` convierte en preguntas. Sin servidor ni API keys.
 */

export type AiQuestionType = "si_no" | "acuerdo" | "opciones" | "escala" | "texto";

export const AI_TYPES: Array<{ id: AiQuestionType; label: string }> = [
  { id: "si_no", label: "Sí / No" },
  { id: "acuerdo", label: "Acuerdo / Desacuerdo" },
  { id: "opciones", label: "Opción múltiple" },
  { id: "escala", label: "Escala Likert" },
  { id: "texto", label: "Texto corto" },
];

export interface AiBrief {
  objective: string;
  audience: string;
  count: number;
  types: AiQuestionType[];
  /** id de ANCHOR_PRESETS o "auto" para que la IA elija. */
  scale: string;
  reverseItems: boolean;
  tone: "cercano" | "formal";
}

const examples = (anchors: string): Record<AiQuestionType, string> => ({
  si_no: `    { "tipo": "si_no", "texto": "¿Pregunta que se responde con sí o no?", "emoji": "🤔" }`,
  acuerdo: `    { "tipo": "acuerdo", "texto": "Afirmación para estar de acuerdo o en desacuerdo.", "emoji": "💬" }`,
  opciones: `    { "tipo": "opciones", "texto": "¿Pregunta con una sola respuesta?", "opciones": ["Opción A", "Opción B", "Opción C"], "emoji": "📊" }`,
  escala: `    {
      "tipo": "escala",
      "nombre": "Nombre de la dimensión que mide",
      "anclas": ${anchors},
      "items": [
        { "texto": "Afirmación en sentido directo." },
        { "texto": "Afirmación redactada en sentido inverso.", "inverso": true }
      ]
    }`,
  texto: `    { "tipo": "texto", "texto": "Pregunta abierta corta (una palabra o frase).", "emoji": "✍️" }`,
});

export function buildAiPrompt(brief: AiBrief): string {
  const types = AI_TYPES.filter((t) => brief.types.includes(t.id));
  const preset = ANCHOR_PRESETS.find((p) => p.id === brief.scale);
  const hasScale = brief.types.includes("escala");
  const anchorsExample = preset
    ? JSON.stringify(preset.anchors)
    : '["ancla del 1", "ancla del 2", "ancla del 3", "ancla del 4", "ancla del 5"]';

  const scaleRule = !hasScale
    ? null
    : preset
      ? `- En las escalas usa EXACTAMENTE estas anclas: ${JSON.stringify(preset.anchors)}.`
      : "- En las escalas elige anclas de 5 puntos adecuadas al contenido (acuerdo, frecuencia o intensidad) y escríbelas completas.";

  return `Actúa como especialista en metodología de la investigación y diseño de cuestionarios.

Diseña una encuesta breve para responder desde el celular, en formato de tarjetas (una pregunta por tarjeta).

## Contexto del estudio
- Objetivo: ${brief.objective.trim()}
- Población: ${brief.audience.trim() || "estudiantes universitarios"}
- Extensión: alrededor de ${brief.count} tarjetas en total (cada ítem de una escala cuenta como una tarjeta).
- Tipos de pregunta permitidos: ${types.map((t) => t.label).join(", ")}.
- Tono: ${
    brief.tone === "cercano"
      ? "cercano y claro, tuteando, sin jerga técnica (público joven)"
      : "formal y neutro, apto para un informe académico"
  }.

## Reglas de calidad
- Preguntas cortas (máximo unas 20 palabras), con una sola idea cada una. Nada de preguntas dobles, tendenciosas ni con doble negación.
- Opciones de respuesta mutuamente excluyentes y exhaustivas, entre 2 y 6 (agrega "Otro" o "Prefiero no responder" si corresponde).
- Lenguaje inclusivo y neutro en género: reformula en vez de usar "o/a" o "@".
${
  hasScale
    ? `- En las escalas escribe afirmaciones (no preguntas), de 3 a 6 ítems por escala.${
        brief.reverseItems ? ' Incluye 1 o 2 ítems redactados en sentido inverso y márcalos con "inverso": true.' : ""
      }\n${scaleRule}\n`
    : ""
}- No incluyas preguntas de control de atención (la app las agrega), ni datos que identifiquen a la persona, ni preguntas sensibles innecesarias.
- No afirmes que los ítems vienen de un instrumento validado.

## Formato de respuesta (obligatorio)
Responde SOLO con un bloque de código JSON válido, sin texto antes ni después, con esta estructura:

\`\`\`json
{
  "titulo": "Título corto y atractivo",
  "objetivo": "1 o 2 frases para quien responde: para qué es y cómo se usarán sus datos",
  "categoria": "una de: ${CATEGORIES.join(", ")}",
  "preguntas": [
${types.map((t) => examples(anchorsExample)[t.id]).join(",\n")}
  ]
}
\`\`\`

Valores válidos de "tipo": ${types.map((t) => `"${t.id}"`).join(", ")}. El campo "emoji" es opcional (uno solo por pregunta).`;
}

/** Respuesta de ejemplo (con texto alrededor, como suelen responder los asistentes) para probar el flujo. */
export const SAMPLE_AI_RESPONSE = `¡Claro! Aquí tienes una propuesta de encuesta:

\`\`\`json
{
  "titulo": "Redes sociales y sueño",
  "objetivo": "Queremos entender cómo el uso del celular por la noche se relaciona con el descanso de estudiantes de primer año. Tus respuestas son anónimas y se analizan en conjunto.",
  "categoria": "Salud",
  "preguntas": [
    { "tipo": "si_no", "texto": "¿Usas el celular en la cama antes de dormir?", "emoji": "📱" },
    { "tipo": "opciones", "texto": "¿Cuántas horas duermes en una noche típica de semana?", "opciones": ["Menos de 5", "Entre 5 y 6", "Entre 7 y 8", "Más de 8"], "emoji": "😴" },
    { "tipo": "opciones", "texto": "¿Qué app usas más antes de dormir?", "opciones": ["TikTok", "Instagram", "WhatsApp", "YouTube", "Otra"], "emoji": "🌙" },
    {
      "tipo": "escala",
      "nombre": "Calidad del descanso",
      "anclas": ["Nunca", "Casi nunca", "A veces", "Casi siempre", "Siempre"],
      "items": [
        { "texto": "Me cuesta conciliar el sueño después de usar el celular." },
        { "texto": "Me despierto con energía para mis clases.", "inverso": true },
        { "texto": "Sigo viendo videos aunque ya quiero dormir." },
        { "texto": "Duermo las horas que necesito.", "inverso": true }
      ]
    },
    { "tipo": "acuerdo", "texto": "Dormiría mejor si dejara el celular fuera de la habitación.", "emoji": "💡" },
    { "tipo": "texto", "texto": "En una palabra, ¿cómo describirías tus noches?", "emoji": "✍️" }
  ]
}
\`\`\`

Si quieres, puedo ajustar el tono o agregar más preguntas.`;

/* ───────────────────────── Traer un formulario existente con la IA ───────────────────────── */

export type FormProvider = "google" | "microsoft" | null;

/** Reconoce links de Google Forms y Microsoft Forms (incluidos los cortos). */
export function detectFormProvider(url: string): FormProvider {
  let host: string;
  let path: string;
  try {
    const parsed = new URL(url.trim());
    if (!/^https?:$/.test(parsed.protocol)) return null;
    host = parsed.hostname.toLowerCase();
    path = parsed.pathname;
  } catch {
    return null;
  }
  if (host === "forms.gle" || (host === "docs.google.com" && path.startsWith("/forms/"))) return "google";
  if (
    host === "forms.office.com" ||
    host === "forms.microsoft.com" ||
    host === "forms.cloud.microsoft" ||
    host.endsWith(".forms.office.com")
  ) {
    return "microsoft";
  }
  return null;
}

/**
 * Prompt para que la IA de la persona abra su formulario y transcriba las
 * preguntas TAL CUAL en el mismo JSON que lee `parseAiResponse`.
 */
export function buildFormExtractionPrompt(url: string): string {
  return `Necesito que extraigas las preguntas de un formulario que ya existe, para importarlo en otra plataforma de encuestas.

Formulario: ${url.trim()}

## Qué hacer
1. Abre el enlace y revisa TODAS las secciones o páginas del formulario.
2. Si no puedes abrirlo o no ves las preguntas (es privado, pide iniciar sesión o la página no carga su contenido), NO inventes nada: responde únicamente «NO_PUDE_ABRIR» y pídeme el texto del formulario o capturas de pantalla. Si te las doy, haz la extracción con eso.

## Reglas
- Copia el texto de cada pregunta y de cada opción EXACTAMENTE como aparece: mismas palabras, tildes, mayúsculas y orden. No corrijas, no resumas, no traduzcas y no agregues preguntas.
- Omite títulos de sección, descripciones de sección, imágenes, videos y el texto de los botones.
- Convierte cada tipo de pregunta así:
  - Varias opciones / Elección (una respuesta) o Desplegable → "opciones". Si las únicas opciones son Sí y No → "si_no".
  - Casillas de verificación / Elección con varias respuestas → "opciones" con "seleccion_multiple": true.
  - Escala lineal, Calificación (estrellas o números) o Net Promoter Score → "escala" de un solo ítem: en "anclas" pon un texto por cada punto, con las etiquetas de los extremos si existen (por ejemplo "1 · Nada", "2", "3", "4", "5 · Mucho").
  - Cuadrícula de varias opciones, Cuadrícula de casillas o Likert → "escala": las filas son los "items" y las columnas son las "anclas".
  - Respuesta corta, Párrafo o Texto → "texto".
  - Fecha, Hora, Subir archivos, Clasificación (ranking) u otros tipos → no los conviertas: agrégalos a "omitidas" con su tipo entre paréntesis.
- No marques ítems como inversos a menos que el formulario lo indique de forma explícita.

## Formato de respuesta (obligatorio)
Responde SOLO con un bloque de código JSON válido, sin texto antes ni después:

\`\`\`json
{
  "titulo": "Título del formulario",
  "objetivo": "Descripción general del formulario, si tiene",
  "preguntas": [
    { "tipo": "si_no", "texto": "Pregunta tal cual" },
    { "tipo": "opciones", "texto": "Pregunta tal cual", "opciones": ["Opción 1", "Opción 2"] },
    { "tipo": "opciones", "texto": "Pregunta tal cual", "opciones": ["Opción 1", "Opción 2"], "seleccion_multiple": true },
    { "tipo": "escala", "nombre": "Pregunta o título de la cuadrícula", "anclas": ["Columna 1", "Columna 2", "Columna 3"], "items": [{ "texto": "Fila 1" }, { "texto": "Fila 2" }] },
    { "tipo": "texto", "texto": "Pregunta tal cual" }
  ],
  "omitidas": ["Texto de la pregunta (tipo)"]
}
\`\`\``;
}

/** Respuesta de ejemplo de una IA que abrió un Google Forms (para probar el flujo sin salir de la app). */
export const SAMPLE_FORM_RESPONSE = `Listo, abrí el formulario y transcribí sus preguntas:

\`\`\`json
{
  "titulo": "Encuesta de satisfacción con la biblioteca",
  "objetivo": "Queremos conocer tu experiencia con los servicios de la biblioteca central para mejorarlos.",
  "preguntas": [
    { "tipo": "opciones", "texto": "¿Con qué frecuencia visitas la biblioteca?", "opciones": ["Nunca", "Una vez al mes", "Una vez por semana", "Varias veces por semana"] },
    { "tipo": "si_no", "texto": "¿Has usado la sala de estudio grupal?" },
    { "tipo": "opciones", "texto": "¿Qué servicios usas?", "opciones": ["Préstamo de libros", "Computadoras", "Impresiones", "Salas de estudio"], "seleccion_multiple": true },
    {
      "tipo": "escala",
      "nombre": "Evalúa los siguientes aspectos",
      "anclas": ["Muy malo", "Malo", "Regular", "Bueno", "Muy bueno"],
      "items": [{ "texto": "Horario de atención" }, { "texto": "Limpieza" }, { "texto": "Conexión a internet" }]
    },
    {
      "tipo": "escala",
      "nombre": "¿Qué tan probable es que recomiendes la biblioteca?",
      "anclas": ["1 · Nada probable", "2", "3", "4", "5 · Muy probable"],
      "items": [{ "texto": "¿Qué tan probable es que recomiendes la biblioteca?" }]
    },
    { "tipo": "texto", "texto": "¿Qué mejorarías?" }
  ],
  "omitidas": ["Fecha de tu última visita (fecha)"]
}
\`\`\``;
