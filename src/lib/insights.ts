import type { AnswerRecord, AnswerValue, Survey } from "@/types/survey";

export interface SurveyInsights {
  total: number;
  answered: number;
  yes: number;
  no: number;
  skipped: number;
  /** "Coincidiste con el X% de los universitarios" (simulado pero estable). */
  matchPercent: number;
  vibe: { emoji: string; label: string };
  /** Respuesta de la primera pregunta de texto, si la hubo. */
  word: string | null;
}

export function summarizeAnswers(survey: Survey, history: AnswerRecord[]): SurveyInsights {
  let yes = 0;
  let no = 0;
  let skipped = 0;
  let word: string | null = null;

  for (const { answer } of history) {
    if (answer.kind === "skipped") skipped += 1;
    else if (answer.kind === "swipe" && answer.value) yes += 1;
    else if (answer.kind === "swipe") no += 1;
    else if (answer.kind === "text" && word === null) word = answer.value;
  }

  return {
    total: survey.questions.length,
    answered: history.length - skipped,
    yes,
    no,
    skipped,
    matchPercent: simulatedMatchPercent(history),
    vibe: pickVibe({ yes, no, skipped }),
    word,
  };
}

/**
 * Hash determinista de las respuestas → porcentaje entre 58% y 94%.
 * Mismo set de respuestas = mismo dato curioso (nada de Math.random en render).
 */
function simulatedMatchPercent(history: AnswerRecord[]): number {
  const seed = history.map((record) => `${record.questionId}:${answerKey(record.answer)}`).join("|");
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return 58 + (hash % 37);
}

function answerKey(answer: AnswerValue): string {
  switch (answer.kind) {
    case "swipe":
      return answer.value ? "y" : "n";
    case "choice":
      return answer.optionId;
    case "text":
      return answer.value.toLowerCase();
    case "skipped":
      return "-";
  }
}

function pickVibe({ yes, no, skipped }: { yes: number; no: number; skipped: number }) {
  if (skipped >= 2) return { emoji: "🕵️", label: "Alma misteriosa" };
  if (yes > no) return { emoji: "🙌", label: "Energía de «sí a todo»" };
  if (no > yes) return { emoji: "🧐", label: "Mente crítica" };
  return { emoji: "🧘", label: "Equilibrio zen" };
}

/** 28 400 ms → "28 segundos" · 72 000 ms → "1 min 12 s". */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} ${totalSeconds === 1 ? "segundo" : "segundos"}`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
}
