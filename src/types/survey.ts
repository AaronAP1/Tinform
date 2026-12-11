/**
 * Modelo de datos de una encuesta "swipeable".
 * Todas las preguntas comparten una base y se discriminan por `type`.
 */

/** Dirección en la que una tarjeta abandona el mazo. */
export type SwipeDirection = "left" | "right" | "up";

interface QuestionBase {
  id: string;
  /** Texto principal de la tarjeta. */
  prompt: string;
  /** Chip corto que da contexto (ej. "Supervivencia"). */
  category: string;
  /** Emoji "sticker" que acompaña la pregunta. */
  emoji: string;
}

/** Sí / No (o Acuerdo / Desacuerdo): se responde deslizando. */
export interface SwipeQuestion extends QuestionBase {
  type: "swipe";
  /** Texto del sello. Por defecto "SÍ" / "NO". */
  labels?: { yes: string; no: string };
}

export interface ChoiceOption {
  id: string;
  label: string;
  emoji?: string;
}

/** Opción múltiple: se responde con un tap. */
export interface MultipleChoiceQuestion extends QuestionBase {
  type: "multiple";
  options: ChoiceOption[];
}

/** Texto corto: input + botón de enviar. */
export interface ShortTextQuestion extends QuestionBase {
  type: "text";
  placeholder?: string;
  maxLength?: number;
}

export type Question = SwipeQuestion | MultipleChoiceQuestion | ShortTextQuestion;

export interface Survey {
  id: string;
  title: string;
  description?: string;
  questions: Question[];
}

export type AnswerValue =
  | { kind: "swipe"; value: boolean }
  | { kind: "choice"; optionId: string }
  | { kind: "text"; value: string }
  | { kind: "skipped" };

export interface AnswerRecord {
  questionId: string;
  answer: AnswerValue;
  /** Dirección en la que salió la tarjeta: se reutiliza para animar el "Deshacer". */
  direction: SwipeDirection;
}

/** Última acción sobre el mazo: le dice a las tarjetas cómo entrar o salir. */
export interface DeckAction {
  type: "answer" | "undo";
  direction: SwipeDirection;
}

export const DEFAULT_SWIPE_LABELS = { yes: "SÍ", no: "NO" } as const;
