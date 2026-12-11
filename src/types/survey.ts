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
  /** Objetivo del estudio: se muestra en la portada y en el consentimiento. */
  description?: string;
  questions: Question[];
}

export const CATEGORIES = ["Vida U", "Salud", "Tecnología", "Educación", "Sociedad"] as const;
export type SurveyCategory = (typeof CATEGORIES)[number];

export const CATEGORY_EMOJI: Record<SurveyCategory, string> = {
  "Vida U": "🎓",
  Salud: "💚",
  Tecnología: "💻",
  Educación: "📚",
  Sociedad: "🏙️",
};

export type SurveyStatus = "draft" | "active" | "closed";

/** Encuesta publicada en la plataforma: preguntas + metadatos de investigación. */
export interface SurveyRecord extends Survey {
  ownerId: string;
  author: { name: string; affiliation: string };
  category: SurveyCategory;
  anonymous: boolean;
  targetResponses: number;
  status: SurveyStatus;
  createdAt: number;
}

export type UserRole = "Estudiante" | "Docente" | "Investigador/a";

export interface User {
  id: string;
  name: string;
  email: string;
  university: string;
  career: string;
  role: UserRole;
  interests: SurveyCategory[];
  points: number;
  createdAt: number;
}

/** Una respuesta completa enviada desde este navegador. */
export interface ResponseRecord {
  id: string;
  surveyId: string;
  /** null = respondió sin cuenta (se puede reclamar al registrarse). */
  respondentId: string | null;
  answers: AnswerRecord[];
  durationMs: number;
  submittedAt: number;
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
