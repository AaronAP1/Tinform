"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Undo2 } from "lucide-react";

import { WrappedSummary } from "@/components/summary/WrappedSummary";
import { ProgressBar, toneForAnswer } from "@/components/survey/ProgressBar";
import { SwipeDeck } from "@/components/survey/SwipeDeck";
import { mockSurvey } from "@/data/mockSurvey";
import { useSurvey } from "@/hooks/useSurvey";
import { haptic } from "@/lib/haptics";

export default function SurveyPage() {
  const survey = mockSurvey;
  const { questions, total, index, history, lastAction, durationMs, canUndo, answer, undo, reset } = useSurvey(survey);
  // El resumen aparece cuando la última tarjeta terminó de salir volando.
  const [showSummary, setShowSummary] = useState(false);

  const handleUndo = useCallback(() => {
    if (!canUndo) return;
    haptic(10);
    undo();
  }, [canUndo, undo]);

  const handleRestart = () => {
    reset();
    setShowSummary(false);
  };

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
    <MotionConfig reducedMotion="user">
      <main className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-clip bg-canvas sm:h-[min(calc(100dvh-3rem),880px)] sm:rounded-[40px] sm:shadow-2xl sm:ring-1 sm:ring-line">
        <AnimatePresence mode="wait" initial={false}>
          {showSummary ? (
            <motion.div
              key="summary"
              className="h-full"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3 }}
            >
              <WrappedSummary
                survey={survey}
                history={history}
                durationMs={durationMs ?? 0}
                onRestart={handleRestart}
              />
            </motion.div>
          ) : (
            <motion.div
              key="survey"
              className="flex h-full flex-col"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              {/* 1 · Header (≈10%) */}
              <header className="flex min-h-[10%] shrink-0 flex-col justify-center gap-3 px-5 pb-1 pt-[max(env(safe-area-inset-top),14px)]">
                <ProgressBar total={total} tones={history.map((record) => toneForAnswer(record.answer))} />
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={!canUndo}
                    aria-keyshortcuts="Control+Z Meta+Z"
                    className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-ink-muted transition hover:bg-ink/5 hover:text-ink active:scale-95 disabled:pointer-events-none disabled:opacity-35"
                  >
                    <Undo2 className="size-4" aria-hidden />
                    Deshacer
                  </button>
                  <p className="truncate font-display text-sm font-bold">{survey.title}</p>
                  <p className="min-w-12 text-right text-sm font-semibold tabular-nums text-ink-muted">
                    <span className="text-ink">{Math.min(index + 1, total)}</span> / {total}
                  </p>
                </div>
              </header>

              {/* 2 · Mazo (≈70%) + 3 · Controles (≈20%) */}
              <SwipeDeck
                questions={questions}
                index={index}
                lastAction={lastAction}
                onAnswer={answer}
                onComplete={() => setShowSummary(true)}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
