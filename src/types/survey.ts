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
  /**
   * Pregunta de control de atención: la respuesta que debe dar alguien que lee.
   * Clave según el tipo: "yes" / "no" (swipe), id de opción (multiple) o el punto "1".."7" (likert).
   */
  check?: { expected: string };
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

/** Escala tipo Likert compartida por varios ítems (un bloque del instrumento). */
export interface LikertScale {
  id: string;
  /** Nombre del instrumento o dimensión, p. ej. "Estrés académico". */
  name: string;
  /** Etiqueta de cada punto, del 1 al N (5 o 7). */
  anchors: string[];
}

/** Un ítem de una escala Likert: una tarjeta, una respuesta del 1 al N. */
export interface LikertQuestion extends QuestionBase {
  type: "likert";
  scale: LikertScale;
  /** Ítem de puntuación inversa: se recodifica (N + 1 − valor) al calcular el puntaje. */
  reverse?: boolean;
}

export type Question = SwipeQuestion | MultipleChoiceQuestion | ShortTextQuestion | LikertQuestion;

export interface Survey {
  id: string;
  title: string;
  /** Objetivo del estudio: se muestra en la portada y en el consentimiento. */
  description?: string;
  questions: Question[];
  /** Controles contra respuestas apuradas (activos si no se indica lo contrario). */
  quality?: { minReadTime: boolean };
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

/** Motivos por los que una respuesta queda marcada como de baja calidad. */
export type QualityFlag = "attention" | "straightlining" | "speeding" | "skipping";

/** Una respuesta completa enviada desde este navegador. */
export interface ResponseRecord {
  id: string;
  surveyId: string;
  /** null = respondió sin cuenta (se puede reclamar al registrarse). */
  respondentId: string | null;
  answers: AnswerRecord[];
  durationMs: number;
  submittedAt: number;
  /** Vacío = respuesta válida. */
  flags?: QualityFlag[];
}

export type AnswerValue =
  | { kind: "swipe"; value: boolean }
  | { kind: "choice"; optionId: string }
  | { kind: "text"; value: string }
  | { kind: "scale"; value: number }
  | { kind: "skipped" };

export interface AnswerRecord {
  questionId: string;
  answer: AnswerValue;
  /** Dirección en la que salió la tarjeta: se reutiliza para animar el "Deshacer". */
  direction: SwipeDirection;
  /** Milisegundos que la tarjeta estuvo al frente antes de responderse. */
  timeMs?: number;
}

/** Última acción sobre el mazo: le dice a las tarjetas cómo entrar o salir. */
export interface DeckAction {
  type: "answer" | "undo";
  direction: SwipeDirection;
}

export const DEFAULT_SWIPE_LABELS = { yes: "SÍ", no: "NO" } as const;

/** Círculo de intercambio: un grupo que se responde las encuestas entre sí. */
export interface CircleMember {
  userId: string;
  name: string;
  joinedAt: number;
}

export interface Circle {
  id: string;
  /** Código del link de invitación: /c/{code} */
  code: string;
  name: string;
  ownerId: string;
  createdAt: number;
  members: CircleMember[];
  /** Encuestas que cada miembro sumó (solo las propias). */
  surveys: Array<{ surveyId: string; addedBy: string }>;
}
