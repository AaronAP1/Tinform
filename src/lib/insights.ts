import type { AnswerRecord } from "@/types/survey";

export interface AnswerSummary {
  answered: number;
  skipped: number;
}

export function summarizeAnswers(history: AnswerRecord[]): AnswerSummary {
  const skipped = history.filter(({ answer }) => answer.kind === "skipped").length;
  return { answered: history.length - skipped, skipped };
}

/** 28 400 ms → "28 segundos" · 72 000 ms → "1 min 12 s". */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} ${totalSeconds === 1 ? "segundo" : "segundos"}`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return seconds === 0 ? `${minutes} min` : `${minutes} min ${seconds} s`;
}

/** 38 → "38 s" · 75 → "1:15 min" */
export function formatSeconds(totalSeconds: number): string {
  if (totalSeconds < 60) return `${totalSeconds} s`;
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")} min`;
}
