import type { AnswerRecord, AnswerValue, LikertQuestion, QualityFlag, Question } from "@/types/survey";

/**
 * Controles de calidad contra respuestas apuradas ("swipe rápido").
 * Se basan en prácticas comunes en investigación por encuesta:
 * tiempo mínimo de lectura, preguntas de control (instructed-response items),
 * respuestas en línea recta en escalas con ítems inversos y exceso de omisiones.
 */

export const QUALITY_LABELS: Record<QualityFlag, { short: string; long: string }> = {
  attention: {
    short: "Falló el control de atención",
    long: "Una pregunta de control pedía una respuesta concreta y se respondió otra.",
  },
  straightlining: {
    short: "Mismo valor en toda una escala",
    long: "Se marcó la misma opción en todos los ítems de una escala, incluidos los que puntúan al revés.",
  },
  speeding: {
    short: "Respondida demasiado rápido",
    long: "Varias tarjetas se respondieron en menos tiempo del que toma leerlas.",
  },
  skipping: {
    short: "Demasiadas preguntas saltadas",
    long: "Se saltó más de la mitad de las preguntas.",
  },
};

const SPEEDING_SHARE = 0.4; // ≥ 40% de tarjetas más rápidas que su lectura mínima
const SKIPPING_SHARE = 0.5;
const STRAIGHTLINE_MIN_ITEMS = 4;

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Tiempo mínimo plausible para leer una tarjeta antes de responder.
 * ~90 ms por palabra (bastante más rápido que una lectura normal), entre 0,8 y 2,6 s.
 * Las de texto no lo necesitan: escribir ya toma tiempo.
 */
export function minReadMs(question: Question): number {
  if (question.type === "text") return 0;
  let words = countWords(question.prompt);
  if (question.type === "multiple") words += question.options.reduce((sum, o) => sum + countWords(o.label), 0) / 2;
  if (question.type === "likert") words += 2; // un vistazo a las anclas
  return Math.round(Math.min(2600, Math.max(800, 450 + words * 90)));
}

/** Clave comparable de una respuesta (la misma que usa `check.expected`). */
export function answerKey(answer: AnswerValue): string {
  switch (answer.kind) {
    case "swipe":
      return answer.value ? "yes" : "no";
    case "choice":
      return answer.optionId;
    case "scale":
      return String(answer.value);
    case "text":
      return answer.value.trim().toLowerCase();
    case "skipped":
      return "-";
  }
}

/** Puntaje de un ítem Likert aplicando la inversión si corresponde. */
export function scoreLikert(question: LikertQuestion, value: number): number {
  return question.reverse ? question.scale.anchors.length + 1 - value : value;
}

/** Evalúa una respuesta completa y devuelve sus motivos de alerta (vacío = válida). */
export function assessResponse(questions: Question[], answers: AnswerRecord[]): QualityFlag[] {
  const flags = new Set<QualityFlag>();
  const byId = new Map(answers.map((record) => [record.questionId, record]));

  // 1 · Controles de atención (saltarlos también cuenta como fallo).
  for (const question of questions) {
    if (!question.check) continue;
    const answer = byId.get(question.id)?.answer;
    if (!answer || answerKey(answer) !== question.check.expected) flags.add("attention");
  }

  // 2 · Línea recta en escalas que tienen ítems inversos (ahí es una contradicción).
  const blocks = new Map<string, LikertQuestion[]>();
  for (const question of questions) {
    if (question.type !== "likert" || question.check) continue;
    blocks.set(question.scale.id, [...(blocks.get(question.scale.id) ?? []), question]);
  }
  for (const items of blocks.values()) {
    if (!items.some((item) => item.reverse)) continue;
    const values = items
      .map((item) => byId.get(item.id)?.answer)
      .filter((answer): answer is Extract<AnswerValue, { kind: "scale" }> => answer?.kind === "scale")
      .map((answer) => answer.value);
    if (values.length >= STRAIGHTLINE_MIN_ITEMS && new Set(values).size === 1) flags.add("straightlining");
  }

  // 3 · Velocidad: tarjetas respondidas antes de poder leerlas.
  const timed = answers.filter((record) => {
    const question = questions.find((q) => q.id === record.questionId);
    return question && question.type !== "text" && record.answer.kind !== "skipped" && record.timeMs !== undefined;
  });
  const tooFast = timed.filter((record) => {
    const question = questions.find((q) => q.id === record.questionId)!;
    return (record.timeMs ?? 0) < minReadMs(question) * 0.9;
  });
  if (timed.length >= 3 && tooFast.length / timed.length >= SPEEDING_SHARE) flags.add("speeding");

  // 4 · Demasiadas omisiones.
  const skipped = answers.filter((record) => record.answer.kind === "skipped").length;
  if (questions.length >= 4 && skipped / questions.length > SKIPPING_SHARE) flags.add("skipping");

  return [...flags];
}

export function isValidResponse(response: { flags?: QualityFlag[] }): boolean {
  return !response.flags || response.flags.length === 0;
}
