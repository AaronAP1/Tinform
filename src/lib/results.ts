import { SEED_BASELINES } from "@/data/seedSurveys";
import {
  DEFAULT_SWIPE_LABELS,
  type AnswerRecord,
  type ChoiceOption,
  type Question,
  type ResponseRecord,
  type SurveyRecord,
} from "@/types/survey";

/* ───────────────────────── Estadísticas por pregunta ───────────────────────── */

export type QuestionStats =
  | { type: "swipe"; question: Question; labels: { yes: string; no: string }; yes: number; no: number; skipped: number }
  | { type: "multiple"; question: Question; options: Array<ChoiceOption & { count: number }>; skipped: number }
  | { type: "text"; question: Question; words: Array<{ word: string; count: number }>; skipped: number };

export interface SurveyStats {
  responses: number;
  /** Respuestas reales guardadas en este navegador (exportables). */
  realResponses: number;
  avgSeconds: number;
  questions: QuestionStats[];
}

/**
 * Combina la línea base simulada (encuestas de ejemplo) con las respuestas
 * reales de este navegador. La base es determinista: mismos números en
 * servidor y cliente.
 */
export function computeStats(survey: SurveyRecord, allResponses: ResponseRecord[]): SurveyStats {
  const baseline = SEED_BASELINES[survey.id];
  const real = allResponses.filter((response) => response.surveyId === survey.id);
  const base = baseline?.responses ?? 0;

  const questions = survey.questions.map((question): QuestionStats => {
    const answers = real.map((response) => response.answers.find((a) => a.questionId === question.id)?.answer);
    const realSkipped = answers.filter((a) => !a || a.kind === "skipped").length;

    if (question.type === "swipe") {
      const [yes, no, skipped] = distribute(`${survey.id}:${question.id}`, [1, 1, 0.08], base, true);
      return {
        type: "swipe",
        question,
        labels: question.labels ?? DEFAULT_SWIPE_LABELS,
        yes: yes + answers.filter((a) => a?.kind === "swipe" && a.value).length,
        no: no + answers.filter((a) => a?.kind === "swipe" && !a.value).length,
        skipped: skipped + realSkipped,
      };
    }

    if (question.type === "multiple") {
      const weights = [...question.options.map(() => 1), 0.06];
      const counts = distribute(`${survey.id}:${question.id}`, weights, base);
      return {
        type: "multiple",
        question,
        options: question.options.map((option, i) => ({
          ...option,
          count: counts[i] + answers.filter((a) => a?.kind === "choice" && a.optionId === option.id).length,
        })),
        skipped: counts[question.options.length] + realSkipped,
      };
    }

    const seedWords = baseline?.words?.[question.id] ?? [];
    const wordCounts = new Map<string, number>();
    const answered = Math.round(base * 0.82);
    distribute(
      `${survey.id}:${question.id}`,
      seedWords.map(() => 1),
      answered,
    ).forEach((count, i) => wordCounts.set(seedWords[i], count));
    for (const a of answers) {
      if (a?.kind !== "text") continue;
      const word = a.value.trim().toLowerCase();
      wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1);
    }
    return {
      type: "text",
      question,
      words: [...wordCounts.entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count),
      skipped: base - answered + realSkipped,
    };
  });

  const realSeconds = real.reduce((sum, response) => sum + response.durationMs / 1000, 0);
  const responses = base + real.length;
  const avgSeconds = responses === 0 ? 0 : Math.round(((baseline?.avgSeconds ?? 0) * base + realSeconds) / responses);

  return { responses, realResponses: real.length, avgSeconds, questions };
}

/** Responses de la línea base + reales: lo que ve Explorar y el panel. */
export function countResponses(survey: SurveyRecord, allResponses: ResponseRecord[]): number {
  return (SEED_BASELINES[survey.id]?.responses ?? 0) + allResponses.filter((r) => r.surveyId === survey.id).length;
}

/* ───────────────────────── "Así respondió la comunidad" ───────────────────────── */

export interface CommunityInsight {
  prompt: string;
  answerLabel: string;
  percent: number;
  basedOn: number;
}

/** % de personas que respondió lo mismo que tú en la primera pregunta cerrada que contestaste. */
export function communityInsight(stats: SurveyStats, answers: AnswerRecord[]): CommunityInsight | null {
  for (const q of stats.questions) {
    const mine = answers.find((a) => a.questionId === q.question.id)?.answer;
    if (!mine) continue;
    if (q.type === "swipe" && mine.kind === "swipe") {
      const total = q.yes + q.no;
      if (total === 0) continue;
      return {
        prompt: q.question.prompt,
        answerLabel: mine.value ? q.labels.yes : q.labels.no,
        percent: Math.round(((mine.value ? q.yes : q.no) / total) * 100),
        basedOn: total,
      };
    }
    if (q.type === "multiple" && mine.kind === "choice") {
      const total = q.options.reduce((sum, option) => sum + option.count, 0);
      const option = q.options.find((o) => o.id === mine.optionId);
      if (!option || total === 0) continue;
      return {
        prompt: q.question.prompt,
        answerLabel: option.label,
        percent: Math.round((option.count / total) * 100),
        basedOn: total,
      };
    }
  }
  return null;
}

/* ───────────────────────── Exportar ───────────────────────── */

export function responsesToCsv(survey: SurveyRecord, allResponses: ResponseRecord[]): string {
  const rows = allResponses.filter((r) => r.surveyId === survey.id);
  const header = ["respuesta_id", "fecha", "duracion_s", ...survey.questions.map((q) => q.prompt)];
  const body = rows.map((response) => [
    response.id,
    new Date(response.submittedAt).toISOString(),
    String(Math.round(response.durationMs / 1000)),
    ...survey.questions.map((question) => {
      const answer = response.answers.find((a) => a.questionId === question.id)?.answer;
      if (!answer || answer.kind === "skipped") return "";
      if (answer.kind === "swipe") return answer.value ? "Sí" : "No";
      if (answer.kind === "text") return answer.value;
      const option = question.type === "multiple" ? question.options.find((o) => o.id === answer.optionId) : undefined;
      return option?.label ?? answer.optionId;
    }),
  ]);
  return [header, ...body].map((row) => row.map(csvCell).join(",")).join("\n");
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/* ───────────────────────── Tiempo estimado ───────────────────────── */

const SECONDS_PER_TYPE: Record<Question["type"], number> = { swipe: 5, multiple: 8, text: 15 };

export function estimateLabel(questions: Question[]): string {
  const seconds = questions.reduce((sum, q) => sum + SECONDS_PER_TYPE[q.type], 0);
  return seconds < 60 ? "< 1 min" : `~${Math.round(seconds / 60)} min`;
}

/* ───────────────────────── Utilidades ───────────────────────── */

/** Reparte `total` según pesos con ruido determinista (mismo resultado en servidor y cliente). */
function distribute(seed: string, weights: number[], total: number, biasFirst = false): number[] {
  if (weights.length === 0 || total <= 0) return weights.map(() => 0);
  const random = mulberry32(hash(seed));
  const noisy = weights.map((w, i) => w * (0.35 + random() * (biasFirst && i === 0 ? 1.4 : 1)));
  const sum = noisy.reduce((a, b) => a + b, 0);
  const counts = noisy.map((w) => Math.floor((w / sum) * total));
  counts[0] += total - counts.reduce((a, b) => a + b, 0);
  return counts;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
