"use client";

import { useCallback, useEffect } from "react";
import { AnimatePresence, animate, preloadFeatures, useMotionValue } from "motion/react";

import { haptic } from "@/lib/haptics";
import type { AnswerValue, DeckAction, Question, SwipeDirection } from "@/types/survey";

import { DeckControls } from "./DeckControls";
import { SurveyCard } from "./SurveyCard";

const INTENT_RESET = { type: "spring", stiffness: 500, damping: 40 } as const;

interface SwipeDeckProps {
  questions: Question[];
  /** Índice de la tarjeta activa (= número de respuestas registradas). */
  index: number;
  lastAction: DeckAction | null;
  onAnswer: (index: number, answer: AnswerValue, direction: SwipeDirection) => void;
  /** Se llama cuando la última tarjeta terminó de salir volando. */
  onComplete: () => void;
}

/**
 * Mazo de tarjetas + controles inferiores.
 * Ocupa el 90% inferior de la pantalla: 70% para el mazo y 20% para los botones.
 */
export function SwipeDeck({ questions, index, lastAction, onAnswer, onComplete }: SwipeDeckProps) {
  // Posición en vivo de la tarjeta activa, compartida con los botones.
  const intentX = useMotionValue(0);
  const intentY = useMotionValue(0);

  const current = questions[index] ?? null;
  const next = questions[index + 1] ?? null;
  const isComplete = index >= questions.length;
  // Tras un "Deshacer", la tarjeta recuperada entra desde donde salió.
  const enterFrom = lastAction?.type === "undo" ? lastAction.direction : null;

  // `motion/react` carga el código de drag bajo demanda: lo pedimos ya
  // para que el primer gesto nunca se pierda.
  useEffect(() => {
    void preloadFeatures();
  }, []);

  const commit = useCallback(
    (answer: AnswerValue, direction: SwipeDirection) => {
      animate(intentX, 0, INTENT_RESET);
      animate(intentY, 0, INTENT_RESET);
      onAnswer(index, answer, direction);
    },
    [index, intentX, intentY, onAnswer],
  );

  /** Botones y teclado: disparan la misma salida que el gesto. */
  const trigger = useCallback(
    (direction: SwipeDirection) => {
      if (!current) return;
      if (direction === "up") {
        haptic();
        commit({ kind: "skipped" }, "up");
        return;
      }
      if (current.type !== "swipe") return;
      haptic();
      commit({ kind: "swipe", value: direction === "right" }, direction);
    },
    [current, commit],
  );

  // Atajos de escritorio: ← No · → Sí · ↑ Saltar.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.target as HTMLElement | null)?.closest("input, textarea, [contenteditable='true']")) return;
      const direction: SwipeDirection | null =
        event.key === "ArrowLeft"
          ? "left"
          : event.key === "ArrowRight"
            ? "right"
            : event.key === "ArrowUp"
              ? "up"
              : null;
      if (!direction) return;
      event.preventDefault();
      trigger(direction);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [trigger]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <section aria-label="Preguntas" className="relative min-h-0 flex-7 px-5 pb-7 pt-2">
        <div className="relative h-full">
          <AnimatePresence custom={lastAction} onExitComplete={isComplete ? onComplete : undefined}>
            {/* Orden en el DOM: la de atrás primero, la activa encima. */}
            {next && (
              <SurveyCard
                key={next.id}
                question={next}
                isTop={false}
                enterFrom={null}
                intentX={intentX}
                intentY={intentY}
                onCommit={commit}
              />
            )}
            {current && (
              <SurveyCard
                key={current.id}
                question={current}
                isTop
                enterFrom={enterFrom}
                intentX={intentX}
                intentY={intentY}
                onCommit={commit}
              />
            )}
          </AnimatePresence>
        </div>

        <p className="sr-only" aria-live="polite">
          {current ? `Pregunta ${index + 1} de ${questions.length}: ${current.prompt}` : "Encuesta completada"}
        </p>
      </section>

      <DeckControls question={current} intentX={intentX} intentY={intentY} onAction={trigger} className="flex-2" />
    </div>
  );
}
