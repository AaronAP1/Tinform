"use client";

import { Eye, Hand, ListChecks, PenLine, Plus, X } from "lucide-react";

import { Card, buttonClass, inputClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

import { ItemToolbar, Toggle } from "./controls";
import { EMOJIS, MAX_OPTIONS, changeType, nextId, type BasicQuestion, type BasicType } from "./draft";

const AGREE_LABELS = { yes: "ACUERDO", no: "DESACUERDO" };

export const BASIC_TYPES = [
  { type: "swipe", label: "Sí / No", icon: Hand },
  { type: "multiple", label: "Opciones", icon: ListChecks },
  { type: "text", label: "Texto", icon: PenLine },
] as const satisfies ReadonlyArray<{ type: BasicType; label: string; icon: typeof Hand }>;

const PLACEHOLDER: Record<BasicType, string> = {
  swipe: "Ej: ¿Trabajas mientras estudias?",
  multiple: "Ej: ¿Qué red social usas más?",
  text: "Ej: Describe tu carrera en una palabra",
};

/** Editor de una pregunta suelta (Sí/No, opciones o texto). */
export function QuestionEditor({
  question,
  number,
  index,
  total,
  onChange,
  onMove,
  onRemove,
}: {
  question: BasicQuestion;
  /** Número de tarjeta (P1, P2…) contando los ítems de las escalas. */
  number: number;
  index: number;
  total: number;
  onChange: (question: BasicQuestion) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  const isControl = !!question.check;

  return (
    <Card tone={isControl ? "warm" : "default"} className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand text-xs font-bold text-white">
          P{number}
        </span>
        {isControl ? (
          <p className="flex flex-1 items-center gap-1.5 text-sm font-bold">
            <Eye className="size-4 text-skip" aria-hidden /> Control de atención
          </p>
        ) : (
          <div
            className="flex flex-1 gap-1 rounded-xl bg-ink/5 p-1"
            role="group"
            aria-label={`Tipo de la pregunta ${number}`}
          >
            {BASIC_TYPES.map(({ type, label, icon: Icon }) => (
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
        )}
      </div>

      {isControl && (
        <p className="text-xs text-ink-muted">
          Quien lee con atención la responde bien. Si no, su respuesta queda marcada y no suma puntos.
        </p>
      )}

      {!isControl && (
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
      )}

      <label className="flex flex-col gap-1.5">
        <span className="sr-only">Texto de la pregunta {number}</span>
        <textarea
          value={question.prompt}
          onChange={(e) => onChange({ ...question, prompt: e.target.value })}
          rows={2}
          maxLength={140}
          placeholder={PLACEHOLDER[question.type]}
          className={cn(inputClass, "resize-none font-display font-semibold")}
        />
      </label>

      {question.type === "swipe" && isControl && (
        <div className="flex items-center gap-2" role="group" aria-label="Respuesta correcta">
          <span className="text-xs font-semibold text-ink-muted">Respuesta correcta</span>
          <Toggle
            selected={question.check?.expected === "yes"}
            onClick={() => onChange({ ...question, check: { expected: "yes" } })}
          >
            Sí →
          </Toggle>
          <Toggle
            selected={question.check?.expected === "no"}
            onClick={() => onChange({ ...question, check: { expected: "no" } })}
          >
            ← No
          </Toggle>
        </div>
      )}

      {question.type === "swipe" && !isControl && (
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
                  options: [
                    ...question.options,
                    {
                      id: nextId(
                        "o",
                        question.options.map((o) => o.id),
                      ),
                      label: "",
                    },
                  ],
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

      <ItemToolbar index={index} total={total} onMove={onMove} onRemove={onRemove} />
    </Card>
  );
}
