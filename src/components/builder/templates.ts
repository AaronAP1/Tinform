import { ANCHOR_PRESETS, SWIPE_CONTROL_PROMPT } from "@/lib/scales";
import type { SurveyCategory } from "@/types/survey";

import type { DraftItem } from "./draft";

/**
 * Plantillas para empezar rápido. Los ítems son ejemplos editables,
 * NO instrumentos validados. Los ids se renumeran al insertarlas.
 */
export interface SurveyTemplate {
  id: string;
  emoji: string;
  name: string;
  useCase: string;
  category: SurveyCategory;
  title: string;
  description: string;
  items: DraftItem[];
}

const [ACUERDO_5, , FRECUENCIA_5, INTENSIDAD_5] = ANCHOR_PRESETS.map((preset) => [...preset.anchors]);
const AGREE = { yes: "ACUERDO", no: "DESACUERDO" };

let counter = 0;
const id = () => `t${++counter}`;

const swipe = (prompt: string, emoji: string, agree = false): DraftItem => ({
  kind: "question",
  question: { id: id(), type: "swipe", prompt, category: "", emoji, ...(agree ? { labels: AGREE } : {}) },
});
const choice = (prompt: string, emoji: string, options: string[]): DraftItem => ({
  kind: "question",
  question: {
    id: id(),
    type: "multiple",
    prompt,
    category: "",
    emoji,
    options: options.map((label, i) => ({ id: `o${i + 1}`, label })),
  },
});
const text = (prompt: string, emoji: string, placeholder = ""): DraftItem => ({
  kind: "question",
  question: { id: id(), type: "text", prompt, category: "", emoji, placeholder, maxLength: 60 },
});
const scale = (
  name: string,
  anchors: string[],
  items: Array<string | { prompt: string; reverse?: boolean } | { check: number }>,
): DraftItem => ({
  kind: "scale",
  id: id(),
  name,
  anchors,
  items: items.map((item) =>
    typeof item === "string"
      ? { id: id(), prompt: item, reverse: false, check: null }
      : "check" in item
        ? { id: id(), prompt: "", reverse: false, check: item.check }
        : { id: id(), prompt: item.prompt, reverse: !!item.reverse, check: null },
  ),
});

export const TEMPLATES: SurveyTemplate[] = [
  {
    id: "evaluacion-curso",
    emoji: "🎓",
    name: "Evaluación de un curso o taller",
    useCase: "Feedback al final de una clase, taller o capacitación.",
    category: "Educación",
    title: "Evaluación del curso",
    description:
      "Queremos saber cómo te fue en el curso para mejorar la próxima edición. Es anónima y toma menos de un minuto.",
    items: [
      swipe("¿Recomendarías este curso a otra persona?", "👍"),
      scale("Satisfacción con el curso", ACUERDO_5, [
        "Los contenidos fueron claros.",
        "El ritmo de las clases fue adecuado.",
        "Lo aprendido me sirve para mi carrera.",
        "Las evaluaciones fueron justas.",
      ]),
      choice("¿Qué formato prefieres para la próxima edición?", "🖥️", ["Presencial", "Virtual", "Híbrido"]),
      text("¿Qué mejorarías?", "💬", "Una idea concreta…"),
    ],
  },
  {
    id: "habitos-estudio",
    emoji: "📚",
    name: "Hábitos de estudio",
    useCase: "Trabajos de metodología, tutorías o bienestar académico.",
    category: "Educación",
    title: "Hábitos de estudio",
    description: "Trabajo de investigación sobre cómo estudian los estudiantes universitarios.",
    items: [
      choice("¿Cuántas horas estudias al día fuera de clase?", "⏱️", ["Menos de 1", "1 a 2", "3 a 4", "Más de 4"]),
      swipe("¿Estudias con el celular cerca?", "📱"),
      scale("Hábitos de estudio", FRECUENCIA_5, [
        "Planifico mis horas de estudio.",
        "Repaso los temas antes de un examen.",
        { prompt: "Dejo las tareas para el último momento.", reverse: true },
        "Estudio en un lugar sin distracciones.",
      ]),
      text("Tu mejor truco para concentrarte, en una palabra.", "🎯", "pomodoro, música…"),
    ],
  },
  {
    id: "bienestar",
    emoji: "💚",
    name: "Bienestar estudiantil",
    useCase: "Proyectos de psicología, salud o servicios estudiantiles.",
    category: "Salud",
    title: "Bienestar estudiantil",
    description:
      "Proyecto sobre bienestar en la vida universitaria. Tus respuestas son anónimas y se analizan en conjunto.",
    items: [
      swipe("¿Dormiste al menos 7 horas anoche?", "😴"),
      scale("Bienestar en la última semana", INTENSIDAD_5, [
        "Sentí estrés por la universidad.",
        { prompt: "Tuve energía para mis actividades.", reverse: true },
        { check: 2 },
        { prompt: "Sentí que tenía apoyo de mi entorno.", reverse: true },
      ]),
      swipe("¿Sabes dónde pedir apoyo psicológico en tu universidad?", "🏥"),
    ],
  },
  {
    id: "opinion-rapida",
    emoji: "⚡",
    name: "Opinión rápida",
    useCase: "Sondeos cortos de Sí/No para un curso o una propuesta.",
    category: "Sociedad",
    title: "Opinión rápida",
    description: "Sondeo corto para conocer la opinión de la comunidad universitaria.",
    items: [
      swipe("¿Usas transporte público para llegar a la universidad?", "🚌"),
      swipe("La universidad debería ofrecer más actividades extracurriculares.", "🎭", true),
      swipe("¿Trabajas mientras estudias?", "💼"),
      swipe("Las clases virtuales son tan efectivas como las presenciales.", "💻", true),
      {
        kind: "question",
        question: {
          id: id(),
          type: "swipe",
          prompt: SWIPE_CONTROL_PROMPT,
          category: "",
          emoji: "👀",
          check: { expected: "no" },
        },
      },
      text("¿Algo que quieras agregar?", "💬"),
    ],
  },
];
