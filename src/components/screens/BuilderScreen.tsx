"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  Hand,
  Lightbulb,
  ListChecks,
  PenLine,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";

import { SurveyRunner } from "@/components/survey/SurveyRunner";
import { Card, ScreenFallback, buttonClass, inputClass } from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { cn } from "@/lib/cn";
import { estimateLabel } from "@/lib/results";
import { actions, newId, useSurveyRecord } from "@/lib/store";
import {
  CATEGORIES,
  CATEGORY_EMOJI,
  type Question,
  type SurveyCategory,
  type SurveyRecord,
  type SurveyStatus,
  type User,
} from "@/types/survey";

const TARGETS = [50, 100, 200, 300, 500];
const EMOJIS = ["🤔", "💬", "📚", "🧠", "☕", "😴", "💻", "🤖", "🚌", "🥗", "💚", "🎓"];
const MAX_OPTIONS = 6;
const AGREE_LABELS = { yes: "ACUERDO", no: "DESACUERDO" };

const TYPES = [
  { type: "swipe", label: "Sí / No", icon: Hand },
  { type: "multiple", label: "Opciones", icon: ListChecks },
  { type: "text", label: "Texto", icon: PenLine },
] as const satisfies ReadonlyArray<{ type: Question["type"]; label: string; icon: typeof Hand }>;

const PLACEHOLDER: Record<Question["type"], string> = {
  swipe: "Ej: ¿Trabajas mientras estudias?",
  multiple: "Ej: ¿Qué red social usas más?",
  text: "Ej: Describe tu carrera en una palabra",
};

interface Draft {
  title: string;
  description: string;
  category: SurveyCategory;
  anonymous: boolean;
  targetResponses: number;
  questions: Question[];
}

/** Crear (o seguir editando un borrador de) una encuesta. Requiere cuenta. */
export function BuilderScreen() {
  const { ready, user } = useRequireUser();
  const editId = useSearchParams().get("editar") ?? undefined;
  const existing = useSurveyRecord(editId);

  if (!ready || !user || (editId && existing === undefined)) return <ScreenFallback />;

  if (editId && (!existing || existing.ownerId !== user.id || existing.status !== "draft")) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-5xl" aria-hidden>
          🔒
        </p>
        <h1 className="font-display text-2xl font-bold">No se puede editar</h1>
        <p className="text-ink-muted">
          Solo se editan tus borradores. Una encuesta publicada no cambia sus preguntas para no alterar los datos ya
          recogidos.
        </p>
        <Link href="/panel" className={buttonClass("primary", "lg")}>
          Volver a mi panel
        </Link>
      </div>
    );
  }

  return <BuilderForm key={existing?.id ?? "nueva"} user={user} existing={existing ?? null} />;
}

function BuilderForm({ user, existing }: { user: User; existing: SurveyRecord | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() =>
    existing
      ? {
          title: existing.title,
          description: existing.description ?? "",
          category: existing.category,
          anonymous: existing.anonymous,
          targetResponses: existing.targetResponses,
          questions: existing.questions,
        }
      : {
          title: "",
          description: "",
          category: user.interests[0] ?? "Vida U",
          anonymous: true,
          targetResponses: 100,
          questions: [createQuestion("swipe", [])],
        },
  );
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ survey: SurveyRecord; phase: "running" | "done"; attempt: number } | null>(
    null,
  );

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const updateQuestion = (index: number, question: Question) =>
    update({ questions: draft.questions.map((q, i) => (i === index ? question : q)) });
  const moveQuestion = (index: number, delta: -1 | 1) => {
    const questions = [...draft.questions];
    const [moved] = questions.splice(index, 1);
    questions.splice(index + delta, 0, moved);
    update({ questions });
  };

  const toRecord = (status: SurveyStatus): SurveyRecord => ({
    id: existing?.id ?? makeSurveyId(draft.title),
    title: draft.title.trim(),
    description: draft.description.trim(),
    category: draft.category,
    anonymous: draft.anonymous,
    targetResponses: draft.targetResponses,
    status,
    ownerId: user.id,
    author: { name: user.name, affiliation: `${user.career} · ${user.university}` },
    createdAt: existing?.createdAt ?? Date.now(),
    questions: draft.questions.map((q) => normalizeQuestion(q, draft.category)),
  });

  const save = (status: SurveyStatus) => {
    const problem = status === "active" ? validate(draft) : draft.title.trim() ? null : "Ponle al menos un título.";
    setError(problem);
    if (problem) return;
    const record = toRecord(status);
    actions.saveSurvey(record);
    router.push(status === "active" ? `/panel/${record.id}?publicada=1` : "/panel");
  };

  const openPreview = () => {
    const problem = validate(draft);
    setError(problem);
    if (!problem) setPreview({ survey: toRecord("draft"), phase: "running", attempt: 1 });
  };

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/panel" aria-label="Cerrar" className={buttonClass("ghost", "icon")}>
          <X className="size-5" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">
          {existing ? "Editar borrador" : "Nueva encuesta"}
        </h1>
        <button type="button" onClick={openPreview} className={buttonClass("secondary", "sm")}>
          <Eye className="size-4" aria-hidden /> Vista previa
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-2">
        <Card padding="lg" className="flex flex-col gap-4">
          <h2 className="font-display text-base font-bold">1 · Lo básico</h2>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Título</span>
            <input
              value={draft.title}
              onChange={(e) => update({ title: e.target.value })}
              maxLength={70}
              placeholder="Ej: Hábitos de sueño en estudiantes"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Objetivo del estudio</span>
            <textarea
              value={draft.description}
              onChange={(e) => update({ description: e.target.value })}
              rows={3}
              maxLength={280}
              placeholder="Para qué es: tesis, curso, proyecto… y cómo usarás los datos."
              className={cn(inputClass, "resize-none")}
            />
            <span className="text-xs text-ink-muted">Se muestra en la portada, junto al consentimiento.</span>
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">Categoría</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <Toggle key={c} selected={draft.category === c} onClick={() => update({ category: c })}>
                  {CATEGORY_EMOJI[c]} {c}
                </Toggle>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">Meta de respuestas</legend>
            <div className="flex flex-wrap gap-2">
              {TARGETS.map((t) => (
                <Toggle key={t} selected={draft.targetResponses === t} onClick={() => update({ targetResponses: t })}>
                  {t}
                </Toggle>
              ))}
            </div>
          </fieldset>

          <button
            type="button"
            role="switch"
            aria-checked={draft.anonymous}
            onClick={() => update({ anonymous: !draft.anonymous })}
            className="flex items-center justify-between gap-4 rounded-2xl bg-canvas p-3 text-left"
          >
            <span>
              <span className="block text-sm font-semibold">Respuestas anónimas</span>
              <span className="block text-xs text-ink-muted">No se pide nombre ni correo a quien responde.</span>
            </span>
            <span
              aria-hidden
              className={cn(
                "relative h-7 w-12 shrink-0 rounded-full transition-colors",
                draft.anonymous ? "bg-yes" : "bg-ink/20",
              )}
            >
              <span
                className={cn(
                  "absolute top-1 size-5 rounded-full bg-white shadow transition-[left]",
                  draft.anonymous ? "left-6" : "left-1",
                )}
              />
            </span>
          </button>
        </Card>

        <section className="flex flex-col gap-3" aria-labelledby="preguntas">
          <div className="flex items-baseline justify-between px-1">
            <h2 id="preguntas" className="font-display text-base font-bold">
              2 · Preguntas ({draft.questions.length})
            </h2>
            <span className="text-xs font-semibold text-ink-muted">
              Se responde en {estimateLabel(draft.questions)}
            </span>
          </div>

          <AnimatePresence initial={false}>
            {draft.questions.map((question, index) => (
              <motion.div
                key={question.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
              >
                <QuestionEditor
                  question={question}
                  index={index}
                  total={draft.questions.length}
                  onChange={(q) => updateQuestion(index, q)}
                  onMove={(delta) => moveQuestion(index, delta)}
                  onRemove={() => update({ questions: draft.questions.filter((_, i) => i !== index) })}
                />
              </motion.div>
            ))}
          </AnimatePresence>

          <div className="rounded-3xl border-2 border-dashed border-line p-3">
            <p className="mb-2 text-center text-sm font-semibold text-ink-muted">Agregar pregunta</p>
            <div className="grid grid-cols-3 gap-2">
              {TYPES.map(({ type, label, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => update({ questions: [...draft.questions, createQuestion(type, draft.questions)] })}
                  className={buttonClass("secondary", "tile")}
                >
                  <Plus className="size-4 text-brand" aria-hidden />
                  <span className="flex items-center gap-1 text-xs">
                    <Icon className="size-3.5" aria-hidden /> {label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="flex items-start gap-2 px-1 text-xs text-ink-muted">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-skip" aria-hidden />
            Entre 5 y 8 preguntas cortas consiguen más respuestas completas. Las de Sí/No son las más rápidas.
          </p>
        </section>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-surface px-5 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">
        {error && (
          <p role="alert" className="text-center text-sm font-semibold text-no">
            {error}
          </p>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => save("draft")} className={buttonClass("secondary", "lg")}>
            Guardar borrador
          </button>
          <button type="button" onClick={() => save("active")} className={buttonClass("primary", "lg")}>
            Publicar
          </button>
        </div>
      </div>

      {/* Vista previa: exactamente lo que verá quien responde. */}
      <AnimatePresence>
        {preview && (
          <motion.div
            className="absolute inset-0 z-40 bg-canvas"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
          >
            {preview.phase === "running" ? (
              <SurveyRunner
                key={preview.attempt}
                survey={preview.survey}
                onFinish={() => setPreview({ ...preview, phase: "done" })}
                onExit={() => setPreview(null)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
                <p className="text-5xl" aria-hidden>
                  👀
                </p>
                <h2 className="font-display text-2xl font-bold">Fin de la vista previa</h2>
                <p className="text-ink-muted">Así lo vivirá quien responda. Esta prueba no se guarda como respuesta.</p>
                <div className="grid w-full grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreview({ ...preview, phase: "running", attempt: preview.attempt + 1 })}
                    className={buttonClass("secondary", "lg")}
                  >
                    <RotateCcw className="size-4" aria-hidden /> Repetir
                  </button>
                  <button type="button" onClick={() => setPreview(null)} className={buttonClass("primary", "lg")}>
                    Seguir editando
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────────────────── Editor de una pregunta ───────────────────────── */

function QuestionEditor({
  question,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  question: Question;
  index: number;
  total: number;
  onChange: (question: Question) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand text-xs font-bold text-white">
          P{index + 1}
        </span>
        <div
          className="flex flex-1 gap-1 rounded-xl bg-ink/5 p-1"
          role="group"
          aria-label={`Tipo de la pregunta ${index + 1}`}
        >
          {TYPES.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              aria-pressed={question.type === type}
              onClick={() => onChange(changeType(question, type))}
              className={cn(
                "flex h-8 flex-1 items-center justify-center gap-1 rounded-lg text-xs font-semibold transition",
                question.type === type ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink",
              )}
            >
              <Icon className="size-3.5" aria-hidden />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 [scrollbar-width:none]" role="group" aria-label="Emoji">
        {EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            aria-pressed={question.emoji === emoji}
            aria-label={`Usar emoji ${emoji}`}
            onClick={() => onChange({ ...question, emoji })}
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-xl text-lg transition",
              question.emoji === emoji ? "bg-brand/15 ring-2 ring-brand" : "hover:bg-ink/5",
            )}
          >
            {emoji}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="sr-only">Texto de la pregunta {index + 1}</span>
        <textarea
          value={question.prompt}
          onChange={(e) => onChange({ ...question, prompt: e.target.value })}
          rows={2}
          maxLength={110}
          placeholder={PLACEHOLDER[question.type]}
          className={cn(inputClass, "resize-none font-display font-semibold")}
        />
      </label>

      {question.type === "swipe" && (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Respuestas posibles">
          <Toggle selected={!question.labels} onClick={() => onChange({ ...question, labels: undefined })}>
            Sí / No
          </Toggle>
          <Toggle selected={!!question.labels} onClick={() => onChange({ ...question, labels: AGREE_LABELS })}>
            Acuerdo / Desacuerdo
          </Toggle>
        </div>
      )}

      {question.type === "multiple" && (
        <div className="flex flex-col gap-2">
          {question.options.map((option, i) => (
            <div key={option.id} className="flex items-center gap-2">
              <span className="w-5 text-center text-xs font-bold text-ink-muted">{String.fromCharCode(65 + i)}</span>
              <input
                value={option.label}
                onChange={(e) =>
                  onChange({
                    ...question,
                    options: question.options.map((o) => (o.id === option.id ? { ...o, label: e.target.value } : o)),
                  })
                }
                maxLength={40}
                placeholder={`Opción ${i + 1}`}
                aria-label={`Opción ${i + 1}`}
                className={cn(inputClass, "py-2.5")}
              />
              <button
                type="button"
                disabled={question.options.length <= 2}
                onClick={() => onChange({ ...question, options: question.options.filter((o) => o.id !== option.id) })}
                aria-label={`Quitar opción ${i + 1}`}
                className={buttonClass("ghost", "icon")}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>
          ))}
          {question.options.length < MAX_OPTIONS && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  ...question,
                  options: [...question.options, { id: nextId("o", question.options), label: "" }],
                })
              }
              className={buttonClass("link", "sm", "self-start")}
            >
              <Plus className="size-4" aria-hidden /> Agregar opción
            </button>
          )}
        </div>
      )}

      {question.type === "text" && (
        <label className="flex flex-col gap-1.5">
          <span className="text-xs font-semibold text-ink-muted">Texto de ayuda (opcional)</span>
          <input
            value={question.placeholder ?? ""}
            onChange={(e) => onChange({ ...question, placeholder: e.target.value })}
            maxLength={40}
            placeholder="Ej: una palabra, sin tildes…"
            className={cn(inputClass, "py-2.5")}
          />
        </label>
      )}

      <div className="flex items-center justify-end gap-1 border-t border-line pt-2">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => onMove(-1)}
          aria-label="Subir pregunta"
          className={buttonClass("ghost", "icon")}
        >
          <ArrowUp className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
          aria-label="Bajar pregunta"
          className={buttonClass("ghost", "icon")}
        >
          <ArrowDown className="size-4" aria-hidden />
        </button>
        <button type="button" disabled={total <= 1} onClick={onRemove} className={buttonClass("danger", "sm")}>
          <Trash2 className="size-4" aria-hidden /> Eliminar
        </button>
      </div>
    </Card>
  );
}

function Toggle({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full px-3.5 text-sm font-semibold transition",
        selected ? "bg-brand text-white" : "bg-surface text-ink-muted ring-1 ring-line hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}

/* ───────────────────────── Utilidades del borrador ───────────────────────── */

/** Ids cortos y deterministas dentro de la encuesta (q1, q2… / o1, o2…). */
function nextId(prefix: string, items: Array<{ id: string }>): string {
  const max = items.reduce((m, item) => Math.max(m, Number(item.id.replace(/\D/g, "")) || 0), 0);
  return `${prefix}${max + 1}`;
}

function createQuestion(type: Question["type"], existing: Question[]): Question {
  const base = { id: nextId("q", existing), prompt: "", category: "", emoji: EMOJIS[existing.length % EMOJIS.length] };
  if (type === "multiple")
    return {
      ...base,
      type,
      options: [
        { id: "o1", label: "" },
        { id: "o2", label: "" },
      ],
    };
  if (type === "text") return { ...base, type, placeholder: "", maxLength: 40 };
  return { ...base, type };
}

function changeType(question: Question, type: Question["type"]): Question {
  if (question.type === type) return question;
  const { id, prompt, category, emoji } = question;
  if (type === "multiple")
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
  if (type === "text") return { id, prompt, category, emoji, type, placeholder: "", maxLength: 40 };
  return { id, prompt, category, emoji, type };
}

function normalizeQuestion(question: Question, category: SurveyCategory): Question {
  const base = { ...question, prompt: question.prompt.trim(), category };
  if (base.type === "multiple") {
    return { ...base, options: base.options.map((o) => ({ ...o, label: o.label.trim() })).filter((o) => o.label) };
  }
  if (base.type === "text") return { ...base, placeholder: base.placeholder?.trim() || undefined };
  return base;
}

function validate(draft: Draft): string | null {
  if (!draft.title.trim()) return "Falta el título.";
  if (!draft.description.trim()) return "Cuenta el objetivo del estudio: da confianza a quien responde.";
  if (draft.questions.length === 0) return "Agrega al menos una pregunta.";
  for (const [i, q] of draft.questions.entries()) {
    if (!q.prompt.trim()) return `Escribe el texto de la pregunta ${i + 1}.`;
    if (q.type === "multiple" && q.options.filter((o) => o.label.trim()).length < 2) {
      return `La pregunta ${i + 1} necesita al menos 2 opciones.`;
    }
  }
  return null;
}

function makeSurveyId(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 28);
  return `${slug || "encuesta"}-${newId().slice(0, 4)}`;
}
