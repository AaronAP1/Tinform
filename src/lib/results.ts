import { SEED_BASELINES } from "@/data/seedSurveys";
import { QUALITY_LABELS, isValidResponse, scoreLikert } from "@/lib/quality";
import {
  DEFAULT_SWIPE_LABELS,
  type AnswerRecord,
  type ChoiceOption,
  type LikertQuestion,
  type LikertScale,
  type QualityFlag,
  type Question,
  type ResponseRecord,
  type SurveyRecord,
} from "@/types/survey";

/* ───────────────────────── Estadísticas por pregunta ───────────────────────── */

export type LikertStats = {
  type: "likert";
  question: LikertQuestion;
  /** Respuestas por punto: counts[0] = punto 1. */
  counts: number[];
  /** Media del ítem en bruto (sin invertir). */
  mean: number | null;
  skipped: number;
  /** Solo ítems de control: % que marcó lo pedido. */
  checkPassRate: number | null;
};

export type QuestionStats =
  | { type: "swipe"; question: Question; labels: { yes: string; no: string }; yes: number; no: number; skipped: number }
  | { type: "multiple"; question: Question; options: Array<ChoiceOption & { count: number }>; skipped: number }
  | { type: "text"; question: Question; words: Array<{ word: string; count: number }>; skipped: number }
  | LikertStats;

export interface QualitySummary {
  /** Todas las respuestas recogidas (ejemplo + reales). */
  collected: number;
  valid: number;
  byFlag: Record<QualityFlag, number>;
  /** Cuántas de las recogidas son reales de este navegador. */
  real: number;
}

export interface SurveyStats {
  /** Respuestas incluidas en el análisis (sin las marcadas, si se excluyen). */
  responses: number;
  /** Respuestas reales guardadas en este navegador (exportables). */
  realResponses: number;
  avgSeconds: number;
  questions: QuestionStats[];
  quality: QualitySummary;
}

const FLAGS: QualityFlag[] = ["attention", "straightlining", "speeding", "skipping"];

/**
 * Combina la línea base simulada (encuestas de ejemplo) con las respuestas
 * reales de este navegador. La base es determinista: mismos números en
 * servidor y cliente.
 */
export function computeStats(
  survey: SurveyRecord,
  allResponses: ResponseRecord[],
  { excludeFlagged = true }: { excludeFlagged?: boolean } = {},
): SurveyStats {
  const baseline = SEED_BASELINES[survey.id];
  const realAll = allResponses.filter((response) => response.surveyId === survey.id);
  const real = excludeFlagged ? realAll.filter(isValidResponse) : realAll;

  const baseCollected = baseline?.responses ?? 0;
  const baseFlags = baselineFlags(survey, baseCollected);
  const baseFlagged = FLAGS.reduce((sum, flag) => sum + baseFlags[flag], 0);
  const base = excludeFlagged ? baseCollected - baseFlagged : baseCollected;

  const questions = survey.questions.map((question): QuestionStats => {
    const answers = real.map((response) => response.answers.find((a) => a.questionId === question.id)?.answer);
    const realSkipped = answers.filter((a) => !a || a.kind === "skipped").length;
    const seed = `${survey.id}:${question.id}`;

    if (question.type === "swipe") {
      const [yes, no, skipped] = distribute(seed, [1, 1, 0.08], base, true);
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
      const counts = distribute(seed, [...question.options.map(() => 1), 0.06], base);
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

    if (question.type === "likert") {
      const points = question.scale.anchors.length;
      const expected = question.check ? Number(question.check.expected) : null;
      const middle = (points + 1) / 2;
      const weights = Array.from({ length: points }, (_, i) =>
        expected ? (i + 1 === expected ? 14 : 0.3) : 1.2 - Math.abs(i + 1 - middle) / points,
      );
      const seeded = distribute(seed, [...weights, 0.04], base);
      const counts = Array.from(
        { length: points },
        (_, i) => seeded[i] + answers.filter((a) => a?.kind === "scale" && a.value === i + 1).length,
      );
      const answered = counts.reduce((sum, c) => sum + c, 0);
      return {
        type: "likert",
        question,
        counts,
        mean: answered ? counts.reduce((sum, c, i) => sum + c * (i + 1), 0) / answered : null,
        skipped: seeded[points] + realSkipped,
        checkPassRate: expected && answered ? counts[expected - 1] / answered : null,
      };
    }

    const seedWords = baseline?.words?.[question.id] ?? [];
    const wordCounts = new Map<string, number>();
    const answeredText = Math.round(base * 0.82);
    distribute(
      seed,
      seedWords.map(() => 1),
      answeredText,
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
      skipped: base - answeredText + realSkipped,
    };
  });

  const realSeconds = real.reduce((sum, response) => sum + response.durationMs / 1000, 0);
  const responses = base + real.length;
  const avgSeconds = responses === 0 ? 0 : Math.round(((baseline?.avgSeconds ?? 0) * base + realSeconds) / responses);

  const byFlag = { ...baseFlags };
  for (const response of realAll) for (const flag of response.flags ?? []) byFlag[flag] += 1;

  return {
    responses,
    realResponses: realAll.length,
    avgSeconds,
    questions,
    quality: {
      collected: baseCollected + realAll.length,
      valid: baseCollected - baseFlagged + realAll.filter(isValidResponse).length,
      byFlag,
      real: realAll.length,
    },
  };
}

/** Respuestas de la línea base + reales: lo que ve Explorar y el panel. */
export function countResponses(survey: SurveyRecord, allResponses: ResponseRecord[]): number {
  return (SEED_BASELINES[survey.id]?.responses ?? 0) + allResponses.filter((r) => r.surveyId === survey.id).length;
}

/** Respuestas de ejemplo marcadas (proporciones típicas, deterministas). */
function baselineFlags(survey: SurveyRecord, total: number): Record<QualityFlag, number> {
  const hasCheck = survey.questions.some((q) => q.check);
  const hasReverse = survey.questions.some((q) => q.type === "likert" && q.reverse);
  return {
    attention: hasCheck ? Math.round(total * 0.04) : 0,
    straightlining: hasReverse ? Math.round(total * 0.02) : 0,
    speeding: Math.round(total * 0.01),
    skipping: Math.round(total * 0.01),
  };
}

/* ───────────────────────── Escalas ───────────────────────── */

export type StatsSegment =
  | { kind: "single"; stats: Exclude<QuestionStats, LikertStats> }
  | { kind: "scale"; scale: LikertScale; items: LikertStats[]; score: number | null };

/**
 * Agrupa los ítems Likert consecutivos de una misma escala y calcula su puntaje:
 * media de los ítems (los inversos recodificados), sin contar los de control.
 */
export function segmentStats(questions: QuestionStats[]): StatsSegment[] {
  const segments: StatsSegment[] = [];
  for (const stats of questions) {
    if (stats.type !== "likert") {
      segments.push({ kind: "single", stats });
      continue;
    }
    const last = segments.at(-1);
    if (last?.kind === "scale" && last.scale.id === stats.question.scale.id) last.items.push(stats);
    else segments.push({ kind: "scale", scale: stats.question.scale, items: [stats], score: null });
  }
  for (const segment of segments) {
    if (segment.kind !== "scale") continue;
    const scored = segment.items.filter((item) => !item.question.check && item.mean !== null);
    segment.score = scored.length
      ? scored.reduce((sum, item) => sum + scoreLikert(item.question, item.mean!), 0) / scored.length
      : null;
  }
  return segments;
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
    if (q.question.check) continue;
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

/**
 * Una fila por respuesta. Likert en números (1…N, sin invertir) y una columna de
 * puntaje por escala ya con los ítems inversos recodificados. Se exportan también
 * las respuestas marcadas, con su motivo, para que decidas en tu análisis.
 */
export function responsesToCsv(survey: SurveyRecord, allResponses: ResponseRecord[]): string {
  const rows = allResponses.filter((r) => r.surveyId === survey.id);
  const scales = [
    ...new Map(survey.questions.flatMap((q) => (q.type === "likert" ? [[q.scale.id, q.scale] as const] : []))).values(),
  ];
  const header = [
    "respuesta_id",
    "fecha",
    "duracion_s",
    "calidad",
    "motivos",
    ...survey.questions.map(
      (q) => `${q.prompt}${q.type === "likert" && q.reverse ? " [R]" : ""}${q.check ? " [control]" : ""}`,
    ),
    ...scales.map((scale) => `${scale.name} (puntaje medio)`),
  ];
  const body = rows.map((response) => {
    const find = (id: string) => response.answers.find((a) => a.questionId === id)?.answer;
    return [
      response.id,
      new Date(response.submittedAt).toISOString(),
      String(Math.round(response.durationMs / 1000)),
      isValidResponse(response) ? "válida" : "marcada",
      (response.flags ?? []).map((flag) => QUALITY_LABELS[flag].short).join("; "),
      ...survey.questions.map((question) => {
        const answer = find(question.id);
        if (!answer || answer.kind === "skipped") return "";
        if (answer.kind === "swipe") return answer.value ? "Sí" : "No";
        if (answer.kind === "text") return answer.value;
        if (answer.kind === "scale") return String(answer.value);
        const option =
          question.type === "multiple" ? question.options.find((o) => o.id === answer.optionId) : undefined;
        return option?.label ?? answer.optionId;
      }),
      ...scales.map((scale) => {
        const scores = survey.questions.flatMap((q) => {
          const answer = q.type === "likert" && q.scale.id === scale.id && !q.check ? find(q.id) : undefined;
          return q.type === "likert" && answer?.kind === "scale" ? [scoreLikert(q, answer.value)] : [];
        });
        return scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : "";
      }),
    ];
  });
  return [header, ...body].map((row) => row.map(csvCell).join(",")).join("\n");
}

function csvCell(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/* ───────────────────────── Tiempo estimado ───────────────────────── */

const SECONDS_PER_TYPE: Record<Question["type"], number> = { swipe: 5, multiple: 8, text: 15, likert: 5 };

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
