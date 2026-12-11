import type { LikertQuestion, LikertScale, SurveyRecord, User } from "@/types/survey";

import { mockSurvey } from "./mockSurvey";

/**
 * Datos de ejemplo de la plataforma (no hay backend todavía).
 * - DEMO_USER es la cuenta demo de quien crea encuestas.
 * - Cada encuesta trae una "línea base" de respuestas simuladas para que
 *   los resultados y "Así respondió la comunidad" tengan volumen.
 */

export const DEMO_USER: User = {
  id: "demo-valeria",
  name: "Valeria Ríos",
  email: "valeria@demo.tinform.app",
  university: "Universidad Central",
  career: "Psicología",
  role: "Estudiante",
  interests: ["Tecnología", "Educación"],
  points: 40,
  createdAt: Date.UTC(2026, 8, 1),
};

export interface SeedBaseline {
  /** Respuestas simuladas ya recibidas. */
  responses: number;
  avgSeconds: number;
  /** Palabras frecuentes por pregunta de texto. */
  words?: Record<string, string[]>;
}

/** Escala de ejemplo (no es un instrumento validado): muestra ítems inversos y un ítem de control. */
const IA_ATTITUDE: LikertScale = {
  id: "s-ia-actitud",
  name: "Actitud hacia la IA en el estudio (ejemplo)",
  anchors: [
    "Totalmente en desacuerdo",
    "En desacuerdo",
    "Ni de acuerdo ni en desacuerdo",
    "De acuerdo",
    "Totalmente de acuerdo",
  ],
};

const likert = (id: string, prompt: string, extra: Partial<LikertQuestion> = {}): LikertQuestion => ({
  id,
  type: "likert",
  category: IA_ATTITUDE.name,
  emoji: "📏",
  scale: IA_ATTITUDE,
  prompt,
  ...extra,
});

const UNI = "Universidad Central";
const day = (d: number) => Date.UTC(2026, 10, d);

export const SEED_SURVEYS: SurveyRecord[] = [
  {
    id: "ia-en-tareas",
    title: "¿Cómo usas la IA para estudiar?",
    description:
      "Tesis de pregrado en Psicología: queremos entender cómo los estudiantes usan herramientas de IA en sus tareas y cuánto confían en ellas.",
    ownerId: DEMO_USER.id,
    author: { name: DEMO_USER.name, affiliation: `Psicología · ${UNI}` },
    category: "Tecnología",
    anonymous: true,
    targetResponses: 200,
    status: "active",
    createdAt: day(18),
    questions: [
      {
        id: "ia-semana",
        type: "swipe",
        category: "Uso",
        emoji: "🤖",
        prompt: "¿Usaste IA para alguna tarea esta semana?",
      },
      {
        id: "ia-para-que",
        type: "multiple",
        category: "Uso",
        emoji: "🧰",
        prompt: "¿Para qué la usas más?",
        options: [
          { id: "ideas", label: "Buscar ideas", emoji: "💡" },
          { id: "redactar", label: "Redactar o corregir textos", emoji: "📝" },
          { id: "ejercicios", label: "Resolver ejercicios", emoji: "🧮" },
          { id: "traducir", label: "Traducir", emoji: "🌐" },
        ],
      },
      {
        id: "ia-etica",
        type: "swipe",
        category: "Opinión",
        emoji: "⚖️",
        prompt: "Mi universidad debería enseñar a usar la IA de forma ética.",
        labels: { yes: "ACUERDO", no: "DESACUERDO" },
      },
      {
        id: "ia-confianza",
        type: "multiple",
        category: "Confianza",
        emoji: "🧐",
        prompt: "¿Cuánto confías en lo que te responde?",
        options: [
          { id: "nada", label: "Nada", emoji: "😬" },
          { id: "poco", label: "Poco", emoji: "🤨" },
          { id: "bastante", label: "Bastante", emoji: "🙂" },
          { id: "total", label: "Totalmente", emoji: "😎" },
        ],
      },
      likert("ia-at-1", "La IA me ayuda a entender mejor los temas de clase."),
      likert("ia-at-2", "Siento que dependo demasiado de la IA para hacer mis tareas.", { reverse: true }),
      likert("ia-at-3", "Usar IA para estudiar es una forma válida de aprender."),
      likert("ia-at-control", "Para confirmar que lees con atención, marca «En desacuerdo».", {
        check: { expected: "2" },
      }),
      likert("ia-at-4", "Prefiero resolver los ejercicios sin ayuda de la IA.", { reverse: true }),
      {
        id: "ia-palabra",
        type: "text",
        category: "Cierre",
        emoji: "💭",
        prompt: "En una palabra: ¿qué sientes al estudiar con IA?",
        placeholder: "útil, culpa, curiosidad…",
        maxLength: 24,
      },
    ],
  },
  {
    id: "sueno-parciales",
    title: "Sueño en semana de parciales",
    description: "Proyecto del curso Psicología de la Salud: relación entre horas de sueño y rendimiento percibido.",
    ownerId: DEMO_USER.id,
    author: { name: DEMO_USER.name, affiliation: `Psicología · ${UNI}` },
    category: "Salud",
    anonymous: true,
    targetResponses: 150,
    status: "draft",
    createdAt: day(28),
    questions: [
      {
        id: "sp-horas",
        type: "multiple",
        category: "Hábitos",
        emoji: "😴",
        prompt: "¿Cuántas horas duermes en semana de parciales?",
        options: [
          { id: "lt4", label: "Menos de 4", emoji: "💀" },
          { id: "4a6", label: "Entre 4 y 6", emoji: "😵‍💫" },
          { id: "6a8", label: "Entre 6 y 8", emoji: "😌" },
          { id: "gt8", label: "Más de 8", emoji: "🛌" },
        ],
      },
      {
        id: "sp-cafe",
        type: "swipe",
        category: "Hábitos",
        emoji: "☕",
        prompt: "¿Tomas café o energizantes para estudiar de noche?",
      },
      {
        id: "sp-rinde",
        type: "swipe",
        category: "Percepción",
        emoji: "🧠",
        prompt: "Siento que rindo peor cuando duermo poco.",
        labels: { yes: "ACUERDO", no: "DESACUERDO" },
      },
    ],
  },
  {
    ...mockSurvey,
    ownerId: "centro-estudiantes",
    author: { name: "Centro de Estudiantes", affiliation: UNI },
    category: "Vida U",
    anonymous: true,
    targetResponses: 500,
    status: "active",
    createdAt: day(2),
  },
  {
    id: "transporte-campus",
    title: "¿Cómo llegas al campus?",
    description: "Estudio de movilidad para el curso de Transporte Urbano: tiempos de viaje y propuestas de mejora.",
    ownerId: "diego-paredes",
    author: { name: "Diego Paredes", affiliation: `Ingeniería Civil · ${UNI}` },
    category: "Sociedad",
    anonymous: true,
    targetResponses: 120,
    status: "active",
    createdAt: day(20),
    questions: [
      {
        id: "tc-modo",
        type: "multiple",
        category: "Movilidad",
        emoji: "🚌",
        prompt: "¿Cómo llegas normalmente al campus?",
        options: [
          { id: "bus", label: "Bus o transporte público", emoji: "🚌" },
          { id: "bici", label: "Bici o scooter", emoji: "🚲" },
          { id: "auto", label: "Auto", emoji: "🚗" },
          { id: "pie", label: "Caminando", emoji: "🚶" },
        ],
      },
      { id: "tc-45", type: "swipe", category: "Tiempo", emoji: "⏱️", prompt: "¿Tardas más de 45 minutos en llegar?" },
      {
        id: "tc-ciclovia",
        type: "swipe",
        category: "Propuesta",
        emoji: "🛣️",
        prompt: "Usaría una ciclovía segura hasta el campus.",
        labels: { yes: "ACUERDO", no: "DESACUERDO" },
      },
      {
        id: "tc-mejora",
        type: "text",
        category: "Cierre",
        emoji: "🛠️",
        prompt: "¿Qué mejorarías del trayecto? En una palabra.",
        placeholder: "seguridad, precio…",
        maxLength: 24,
      },
    ],
  },
  {
    id: "bienestar-examenes",
    title: "Bienestar en época de exámenes",
    description:
      "Investigación del área de Psicología Clínica sobre estrés académico. Tus respuestas son anónimas y solo se analizan en conjunto.",
    ownerId: "lucia-mendez",
    author: { name: "Lucía Méndez", affiliation: `Psicología Clínica · ${UNI}` },
    category: "Salud",
    anonymous: true,
    targetResponses: 300,
    status: "active",
    createdAt: day(10),
    questions: [
      {
        id: "be-sobrepasa",
        type: "swipe",
        category: "Estrés",
        emoji: "😮‍💨",
        prompt: "¿Sentiste que los exámenes te sobrepasaron este mes?",
      },
      {
        id: "be-ayuda",
        type: "multiple",
        category: "Afrontamiento",
        emoji: "🧘",
        prompt: "¿Qué te ayuda más a bajar el estrés?",
        options: [
          { id: "musica", label: "Escuchar música", emoji: "🎧" },
          { id: "deporte", label: "Hacer deporte", emoji: "🏃" },
          { id: "amigos", label: "Hablar con amigos", emoji: "🫂" },
          { id: "dormir", label: "Dormir", emoji: "😴" },
        ],
      },
      {
        id: "be-control",
        type: "swipe",
        category: "Control",
        emoji: "👀",
        prompt: "Para confirmar que lees con atención, desliza a la IZQUIERDA (No).",
        check: { expected: "no" },
      },
      {
        id: "be-apoyo",
        type: "swipe",
        category: "Recursos",
        emoji: "🏥",
        prompt: "¿Sabes dónde pedir apoyo psicológico en tu universidad?",
      },
      {
        id: "be-pausas",
        type: "swipe",
        category: "Propuesta",
        emoji: "⏸️",
        prompt: "Debería haber pausas activas en época de exámenes.",
        labels: { yes: "ACUERDO", no: "DESACUERDO" },
      },
    ],
  },
  {
    id: "comida-campus",
    title: "¿Qué comes en la U?",
    description:
      "Trabajo de Nutrición Pública: hábitos de almuerzo de estudiantes y disposición a pagar por opciones saludables.",
    ownerId: "andrea-soto",
    author: { name: "Andrea Soto", affiliation: `Nutrición · ${UNI}` },
    category: "Vida U",
    anonymous: true,
    targetResponses: 100,
    status: "active",
    createdAt: day(24),
    questions: [
      {
        id: "cc-almuerzo",
        type: "multiple",
        category: "Hábitos",
        emoji: "🥗",
        prompt: "¿Qué almuerzas más seguido en la U?",
        options: [
          { id: "casa", label: "Comida de casa", emoji: "🍱" },
          { id: "rapida", label: "Comida rápida", emoji: "🍔" },
          { id: "comedor", label: "Menú del comedor", emoji: "🍲" },
          { id: "snack", label: "Solo un snack", emoji: "🥪" },
        ],
      },
      {
        id: "cc-salta",
        type: "swipe",
        category: "Hábitos",
        emoji: "⏰",
        prompt: "¿Te saltas el almuerzo por falta de tiempo?",
      },
      {
        id: "cc-pagaria",
        type: "swipe",
        category: "Opinión",
        emoji: "🥦",
        prompt: "Pagaría un poco más por opciones saludables en el campus.",
        labels: { yes: "ACUERDO", no: "DESACUERDO" },
      },
    ],
  },
  {
    id: "metodos-estudio",
    title: "Tu método para estudiar",
    description: "Curso de Didáctica: técnicas de estudio más usadas antes de un examen.",
    ownerId: "mateo-rojas",
    author: { name: "Mateo Rojas", affiliation: `Educación · ${UNI}` },
    category: "Educación",
    anonymous: true,
    targetResponses: 80,
    status: "active",
    createdAt: day(14),
    questions: [
      {
        id: "me-como",
        type: "multiple",
        category: "Técnicas",
        emoji: "📖",
        prompt: "¿Cómo estudias para un examen?",
        options: [
          { id: "resumen", label: "Haciendo resúmenes", emoji: "📝" },
          { id: "flash", label: "Con flashcards", emoji: "🃏" },
          { id: "grupo", label: "En grupo", emoji: "👥" },
          { id: "videos", label: "Viendo videos", emoji: "🎥" },
        ],
      },
      {
        id: "me-anticipa",
        type: "swipe",
        category: "Planificación",
        emoji: "📅",
        prompt: "¿Empiezas a estudiar con más de 3 días de anticipación?",
      },
      {
        id: "me-truco",
        type: "text",
        category: "Cierre",
        emoji: "🎯",
        prompt: "Tu truco para concentrarte, en una palabra.",
        placeholder: "pomodoro, música…",
        maxLength: 24,
      },
    ],
  },
];

export const SEED_BASELINES: Record<string, SeedBaseline> = {
  "ia-en-tareas": {
    responses: 132,
    avgSeconds: 41,
    words: { "ia-palabra": ["útil", "rápido", "curiosidad", "culpa", "dependencia", "práctico", "miedo", "ayuda"] },
  },
  "vida-u-2026": {
    responses: 418,
    avgSeconds: 34,
    words: { "semester-word": ["caótico", "intenso", "épico", "sobreviviendo", "agotador", "bonito", "largo"] },
  },
  "transporte-campus": {
    responses: 57,
    avgSeconds: 29,
    words: { "tc-mejora": ["seguridad", "frecuencia", "precio", "tráfico", "iluminación"] },
  },
  "bienestar-examenes": { responses: 203, avgSeconds: 38 },
  "comida-campus": { responses: 34, avgSeconds: 27 },
  "metodos-estudio": {
    responses: 71,
    avgSeconds: 31,
    words: { "me-truco": ["pomodoro", "música", "silencio", "café", "biblioteca"] },
  },
};
