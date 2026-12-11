"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";

import type { AnswerRecord, AnswerValue, DeckAction, Survey, SwipeDirection } from "@/types/survey";

interface SurveyState {
  /** Pila de respuestas en orden. Su longitud ES el índice de la tarjeta activa. */
  history: AnswerRecord[];
  lastAction: DeckAction | null;
  /** Tiempo total, solo cuando se respondió la última tarjeta. */
  durationMs: number | null;
}

type SurveyEvent =
  | { type: "answer"; index: number; total: number; record: AnswerRecord; elapsedMs: number }
  | { type: "undo" };

const initialState: SurveyState = { history: [], lastAction: null, durationMs: null };

function surveyReducer(state: SurveyState, event: SurveyEvent): SurveyState {
  switch (event.type) {
    case "answer": {
      // Ignora respuestas duplicadas u obsoletas (doble tap, timers tardíos…).
      if (event.index !== state.history.length || event.index >= event.total) return state;
      const history = [...state.history, event.record];
      return {
        history,
        lastAction: { type: "answer", direction: event.record.direction },
        durationMs: history.length === event.total ? event.elapsedMs : null,
      };
    }
    case "undo": {
      const last = state.history.at(-1);
      if (!last) return state;
      return {
        history: state.history.slice(0, -1),
        lastAction: { type: "undo", direction: last.direction },
        durationMs: null,
      };
    }
  }
}

/**
 * Estado de una sesión de respuesta: respuestas, deshacer y cronómetro.
 * Para reiniciar, vuelve a montar el componente (cambia su `key`).
 * Es independiente de la UI: el mazo solo recibe `index` y `lastAction`.
 */
export function useSurvey(survey: Survey) {
  const [state, dispatch] = useReducer(surveyReducer, initialState);
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const total = survey.questions.length;
  const index = state.history.length;

  const answer = useCallback(
    (questionIndex: number, value: AnswerValue, direction: SwipeDirection, timeMs?: number) => {
      const question = survey.questions[questionIndex];
      if (!question) return;
      dispatch({
        type: "answer",
        index: questionIndex,
        total,
        record: { questionId: question.id, answer: value, direction, timeMs },
        elapsedMs: Date.now() - (startedAt.current ?? Date.now()),
      });
    },
    [survey.questions, total],
  );

  const undo = useCallback(() => dispatch({ type: "undo" }), []);

  return {
    questions: survey.questions,
    total,
    index,
    current: survey.questions[index] ?? null,
    history: state.history,
    lastAction: state.lastAction,
    durationMs: state.durationMs,
    isComplete: index >= total,
    canUndo: index > 0,
    answer,
    undo,
  };
}
