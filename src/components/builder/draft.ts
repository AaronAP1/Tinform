import { ANCHOR_PRESETS, SWIPE_CONTROL_PROMPT, controlItemPrompt } from "@/lib/scales";
import { newId } from "@/lib/store";
import type { LikertQuestion, Question, SurveyCategory } from "@/types/survey";

/**
 * Modelo del borrador en el creador. Las escalas se editan como un bloque
 * (nombre + anclas + ítems) y al guardar se "aplanan" en una tarjeta Likert por ítem.
 */

export type BasicQuestion = Exclude<Question, LikertQuestion>;
export type BasicType = BasicQuestion["type"];

export interface ScaleItemDraft {
  id: string;
  prompt: string;
  reverse: boolean;
  /** Punto que debe marcarse si es un ítem de control (null = ítem normal). */
  check: number | null;
}

export interface ScaleDraft {
  kind: "scale";
  id: string;
  name: string;
  anchors: string[];
  items: ScaleItemDraft[];
}

export type DraftItem = { kind: "question"; question: BasicQuestion } | ScaleDraft;

export interface Draft {
  title: string;
  description: string;
  category: SurveyCategory;
  anonymous: boolean;
  targetResponses: number;
  minReadTime: boolean;
  items: DraftItem[];
}

export const EMOJIS = ["🤔", "💬", "📚", "🧠", "☕", "😴", "💻", "🤖", "🚌", "🥗", "💚", "🎓"];
export const MAX_OPTIONS = 6;
export const MAX_SCALE_ITEMS = 30;

export const itemKey = (item: DraftItem) => (item.kind === "question" ? item.question.id : item.id);
export const cardCount = (item: DraftItem) => (item.kind === "question" ? 1 : item.items.length);
export const hasAttentionCheck = (items: DraftItem[]) =>
  items.some((item) => (item.kind === "question" ? !!item.question.check : item.items.some((i) => i.check)));

/* ───────────────────────── Ids cortos y deterministas ───────────────────────── */

function maxNumber(ids: string[]): number {
  return ids.reduce((max, id) => Math.max(max, Number(id.replace(/\D/g, "")) || 0), 0);
}

function questionIds(items: DraftItem[]): string[] {
  return items.flatMap((item) => (item.kind === "question" ? [item.question.id] : item.items.map((i) => i.id)));
}

export function nextId(prefix: string, ids: string[]): string {
  return `${prefix}${maxNumber(ids) + 1}`;
}

/**
 * Agrega bloques que vienen de afuera (importación o plantilla) renumerando sus
 * ids para que no choquen con los del borrador.
 */
export function appendItems(base: DraftItem[], incoming: DraftItem[]): DraftItem[] {
  let q = maxNumber(questionIds(base));
  let s = maxNumber(base.filter((item) => item.kind === "scale").map((item) => item.id));
  const renumbered = incoming.map((item): DraftItem => {
    if (item.kind === "question") return { kind: "question", question: { ...item.question, id: `q${++q}` } };
    return { ...item, id: `s${++s}`, items: item.items.map((it) => ({ ...it, id: `q${++q}` })) };
  });
  return [...base, ...renumbered];
}

/** Borrador recién abierto, sin nada escrito todavía. */
export function isPristine(draft: Draft): boolean {
  const [first] = draft.items;
  return (
    !draft.title.trim() &&
    !draft.description.trim() &&
    draft.items.length === 1 &&
    first.kind === "question" &&
    !first.question.prompt.trim()
  );
}

/* ───────────────────────── Fábricas ───────────────────────── */

export function createQuestion(type: BasicType, items: DraftItem[]): DraftItem {
  const id = nextId("q", questionIds(items));
  const base = { id, prompt: "", category: "", emoji: EMOJIS[items.length % EMOJIS.length] };
  if (type === "multiple") {
    return {
      kind: "question",
      question: {
        ...base,
        type,
        options: [
          { id: "o1", label: "" },
          { id: "o2", label: "" },
        ],
      },
    };
  }
  if (type === "text") return { kind: "question", question: { ...base, type, placeholder: "", maxLength: 40 } };
  return { kind: "question", question: { ...base, type } };
}

/** Tarjeta Sí/No de control: hay que deslizar a la izquierda. */
export function createControlQuestion(items: DraftItem[]): DraftItem {
  return {
    kind: "question",
    question: {
      id: nextId("q", questionIds(items)),
      type: "swipe",
      prompt: SWIPE_CONTROL_PROMPT,
      category: "",
      emoji: "👀",
      check: { expected: "no" },
    },
  };
}

export function createScale(items: DraftItem[]): ScaleDraft {
  const start = maxNumber(questionIds(items));
  const scaleIds = items.filter((item) => item.kind === "scale").map((item) => item.id);
  return {
    kind: "scale",
    id: nextId("s", scaleIds),
    name: "",
    anchors: [...ANCHOR_PRESETS[0].anchors],
    items: [1, 2, 3].map((n) => ({ id: `q${start + n}`, prompt: "", reverse: false, check: null })),
  };
}

export function createScaleItem(items: DraftItem[], check: number | null = null): ScaleItemDraft {
  return { id: nextId("q", questionIds(items)), prompt: "", reverse: false, check };
}

export function changeType(question: BasicQuestion, type: BasicType): BasicQuestion {
  if (question.type === type) return question;
  // Al cambiar de tipo se pierde el control de atención: su respuesta esperada ya no aplica.
  const { id, prompt, category, emoji } = question;
  if (type === "multiple") {
    return {
      id,
      prompt,
      category,
      emoji,
      type,
      options: [
        { id: "o1", label: "" },
        { id: "o2", label: "" },
      ],
    };
  }
  if (type === "text") return { id, prompt, category, emoji, type, placeholder: "", maxLength: 40 };
  return { id, prompt, category, emoji, type };
}

/* ───────────────────────── Conversión ───────────────────────── */

/** Encuesta guardada → bloques editables (ítems Likert consecutivos de la misma escala). */
export function toDraftItems(questions: Question[]): DraftItem[] {
  const items: DraftItem[] = [];
  for (const question of questions) {
    if (question.type !== "likert") {
      items.push({ kind: "question", question });
      continue;
    }
    const item: ScaleItemDraft = {
      id: question.id,
      prompt: question.check ? "" : question.prompt,
      reverse: !!question.reverse,
      check: question.check ? Number(question.check.expected) : null,
    };
    const last = items.at(-1);
    if (last?.kind === "scale" && last.id === question.scale.id) last.items.push(item);
    else {
      items.push({
        kind: "scale",
        id: question.scale.id,
        name: question.scale.name,
        anchors: [...question.scale.anchors],
        items: [item],
      });
    }
  }
  return items;
}

/** Bloques editables → tarjetas que verá quien responde. */
export function flattenItems(items: DraftItem[], category: SurveyCategory): Question[] {
  return items.flatMap((item): Question[] => {
    if (item.kind === "question") return [normalizeQuestion(item.question, category)];
    const anchors = item.anchors.map((anchor) => anchor.trim());
    const scale = { id: item.id, name: item.name.trim() || "Escala", anchors };
    return item.items.map(
      (it): LikertQuestion => ({
        id: it.id,
        type: "likert",
        category: scale.name,
        emoji: "📏",
        scale,
        prompt: it.check ? controlItemPrompt(anchors, it.check) : it.prompt.trim(),
        ...(it.reverse && !it.check ? { reverse: true } : {}),
        ...(it.check ? { check: { expected: String(it.check) } } : {}),
      }),
    );
  });
}

function normalizeQuestion(question: BasicQuestion, category: SurveyCategory): BasicQuestion {
  const base = { ...question, prompt: question.prompt.trim(), category };
  if (base.type === "multiple") {
    return { ...base, options: base.options.map((o) => ({ ...o, label: o.label.trim() })).filter((o) => o.label) };
  }
  if (base.type === "text") return { ...base, placeholder: base.placeholder?.trim() || undefined };
  return base;
}

/* ───────────────────────── Validación ───────────────────────── */

export function validate(draft: Draft): string | null {
  if (!draft.title.trim()) return "Falta el título.";
  if (!draft.description.trim()) return "Cuenta el objetivo del estudio: da confianza a quien responde.";
  if (draft.items.length === 0) return "Agrega al menos una pregunta.";
  let number = 0;
  for (const item of draft.items) {
    if (item.kind === "question") {
      number += 1;
      const q = item.question;
      if (!q.prompt.trim()) return `Escribe el texto de la pregunta ${number}.`;
      if (q.type === "multiple" && q.options.filter((o) => o.label.trim()).length < 2) {
        return `La pregunta ${number} necesita al menos 2 opciones.`;
      }
      continue;
    }
    const label = item.name.trim() ? `la escala «${item.name.trim()}»` : `la escala de la pregunta ${number + 1}`;
    if (!item.name.trim()) return `Ponle nombre a la escala de la pregunta ${number + 1}.`;
    if (item.anchors.some((anchor) => !anchor.trim())) return `Completa todas las etiquetas de ${label}.`;
    const regular = item.items.filter((i) => !i.check);
    if (regular.length < 1) return `${capitalize(label)} necesita al menos 1 ítem.`;
    const empty = item.items.findIndex((i) => !i.check && !i.prompt.trim());
    if (empty >= 0) return `Escribe el ítem ${empty + 1} de ${label}.`;
    number += item.items.length;
  }
  return null;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function makeSurveyId(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28);
  return `${slug || "encuesta"}-${newId().slice(0, 4)}`;
}
