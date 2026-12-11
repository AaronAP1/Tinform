"use client";

import { useCallback, useEffect } from "react";
import { Undo2, X } from "lucide-react";

import { haptic } from "@/lib/haptics";
import { useSurvey } from "@/hooks/useSurvey";
import type { AnswerRecord, Survey } from "@/types/survey";

import { ProgressBar, toneForAnswer } from "./ProgressBar";
import { SwipeDeck } from "./SwipeDeck";

interface SurveyRunnerProps {
  survey: Survey;
  /** Se llama cuando la última tarjeta terminó de salir volando. */
  onFinish: (result: { history: AnswerRecord[]; durationMs: number }) => void;
  /** Muestra un botón ✕ (vista previa o abandonar). */
  onExit?: () => void;
}

/** Vista de respuesta: header (≈10%) + mazo (≈70%) + controles (≈20%). */
export function SurveyRunner({ survey, onFinish, onExit }: SurveyRunnerProps) {
  const { questions, total, index, history, lastAction, durationMs, canUndo, answer, undo } = useSurvey(survey);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    haptic(10);
    undo();
  }, [canUndo, undo]);

  // ⌘Z / Ctrl+Z → Deshacer (salvo que se esté escribiendo).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "z" || event.shiftKey) return;
      if ((event.target as HTMLElement | null)?.closest("input, textarea, [contenteditable='true']")) return;
      event.preventDefault();
      handleUndo();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo]);

  return (
    <div className="flex h-full flex-col">
      <header className="flex min-h-[10%] shrink-0 flex-col justify-center gap-3 px-5 pb-1 pt-[max(env(safe-area-inset-top),14px)]">
        <ProgressBar total={total} tones={history.map((record) => toneForAnswer(record.answer))} />
        <div className="flex items-center justify-between gap-2">
          <div className="-ml-2 flex shrink-0 items-center">
            {onExit && (
              <button
                type="button"
                onClick={onExit}
                aria-label="Salir"
                className="grid size-9 place-items-center rounded-full text-ink-muted transition hover:bg-ink/5 hover:text-ink"
              >
                <X className="size-5" aria-hidden />
              </button>
            )}
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              aria-keyshortcuts="Control+Z Meta+Z"
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-muted transition hover:bg-ink/5 hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            >
              <Undo2 className="size-4" aria-hidden />
              Deshacer
            </button>
          </div>
          <p className="min-w-0 flex-1 truncate text-center font-display text-sm font-bold">{survey.title}</p>
          <p className="min-w-12 shrink-0 text-right text-sm font-semibold tabular-nums text-ink-muted">
            <span className="text-ink">{Math.min(index + 1, total)}</span> / {total}
          </p>
        </div>
      </header>

      <SwipeDeck
        questions={questions}
        minReadTime={survey.quality?.minReadTime ?? true}
        index={index}
        lastAction={lastAction}
        onAnswer={answer}
        onComplete={() => onFinish({ history, durationMs: durationMs ?? 0 })}
      />
    </div>
  );
}
