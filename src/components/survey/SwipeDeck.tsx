"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, animate, motion, preloadFeatures, useMotionValue } from "motion/react";

import { haptic } from "@/lib/haptics";
import { minReadMs } from "@/lib/quality";
import type { AnswerValue, DeckAction, Question, SwipeDirection } from "@/types/survey";

import { DeckControls } from "./DeckControls";
import { SurveyCard } from "./SurveyCard";

const INTENT_RESET = { type: "spring", stiffness: 500, damping: 40 } as const;

interface SwipeDeckProps {
  questions: Question[];
  /** Índice de la tarjeta activa (= número de respuestas registradas). */
  index: number;
  lastAction: DeckAction | null;
  /** Exige un tiempo mínimo de lectura antes de aceptar una respuesta. */
  minReadTime: boolean;
  onAnswer: (index: number, answer: AnswerValue, direction: SwipeDirection, timeMs: number) => void;
  /** Se llama cuando la última tarjeta terminó de salir volando. */
  onComplete: () => void;
}

/**
 * Mazo de tarjetas + controles inferiores.
 * Ocupa el 90% inferior de la pantalla: 70% para el mazo y 20% para los botones.
 */
export function SwipeDeck({ questions, index, lastAction, minReadTime, onAnswer, onComplete }: SwipeDeckProps) {
  // Posición en vivo de la tarjeta activa, compartida con los botones.
  const intentX = useMotionValue(0);
  const intentY = useMotionValue(0);

  const current = questions[index] ?? null;
  const next = questions[index + 1] ?? null;
  const isComplete = index >= questions.length;
  // Tras un "Deshacer", la tarjeta recuperada entra desde donde salió.
  const enterFrom = lastAction?.type === "undo" ? lastAction.direction : null;

  /* ── Lectura mínima: la tarjeta no acepta respuesta hasta que dio tiempo a leerla ── */
  const readMs = current && minReadTime ? minReadMs(current) : 0;
  const shownAt = useRef(0);
  const answered = useRef(new Set<string>()); // al volver con "Deshacer" ya no se espera
  const [readyId, setReadyId] = useState<string | null>(null);
  const [nudge, setNudge] = useState({ id: "", count: 0 });
  const ready = current !== null && readyId === current.id;

  useEffect(() => {
    if (!current) return;
    shownAt.current = performance.now();
    const wait = answered.current.has(current.id) ? 0 : readMs;
    const timer = window.setTimeout(() => setReadyId(current.id), wait);
    return () => window.clearTimeout(timer);
  }, [current, readMs]);

  /** Intento de responder antes de tiempo: la tarjeta tiembla y aparece el aviso. */
  const tooFast = useCallback(() => {
    if (!current) return;
    haptic([12, 60, 12]);
    setNudge((n) => ({ id: current.id, count: n.id === current.id ? n.count + 1 : 1 }));
  }, [current]);

  // `motion/react` carga el código de drag bajo demanda: lo pedimos ya
  // para que el primer gesto nunca se pierda.
  useEffect(() => {
    void preloadFeatures();
  }, []);

  const commit = useCallback(
    (answer: AnswerValue, direction: SwipeDirection) => {
      if (current) answered.current.add(current.id);
      animate(intentX, 0, INTENT_RESET);
      animate(intentY, 0, INTENT_RESET);
      onAnswer(index, answer, direction, Math.round(performance.now() - shownAt.current));
    },
    [current, index, intentX, intentY, onAnswer],
  );

  /** Botones y teclado: disparan la misma salida que el gesto. */
  const trigger = useCallback(
    (direction: SwipeDirection) => {
      if (!current) return;
      if (direction !== "up" && current.type !== "swipe") return;
      if (!ready) return tooFast();
      haptic();
      commit(direction === "up" ? { kind: "skipped" } : { kind: "swipe", value: direction === "right" }, direction);
    },
    [current, ready, tooFast, commit],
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

  const showReadHint = current !== null && nudge.id === current.id && !ready;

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
                ready={false}
                readMs={0}
                nudge={0}
                intentX={intentX}
                intentY={intentY}
                onCommit={commit}
                onTooFast={tooFast}
              />
            )}
            {current && (
              <SurveyCard
                key={current.id}
                question={current}
                isTop
                enterFrom={enterFrom}
                ready={ready}
                readMs={readMs}
                nudge={nudge.id === current.id ? nudge.count : 0}
                intentX={intentX}
                intentY={intentY}
                onCommit={commit}
                onTooFast={tooFast}
              />
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {showReadHint && (
            <motion.p
              key="read-hint"
              role="status"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="pointer-events-none absolute inset-x-0 -bottom-1 z-40 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm font-semibold text-canvas shadow-lg"
            >
              👀 Tómate un segundo para leer
            </motion.p>
          )}
        </AnimatePresence>

        <p className="sr-only" aria-live="polite">
          {current ? `Pregunta ${index + 1} de ${questions.length}: ${current.prompt}` : "Encuesta completada"}
        </p>
      </section>

      <DeckControls
        question={current}
        ready={ready}
        intentX={intentX}
        intentY={intentY}
        onAction={trigger}
        className="flex-2"
      />
    </div>
  );
}
