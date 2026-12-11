"use client";

import { useState } from "react";
import { Eye, Info, Plus, SlidersHorizontal, X } from "lucide-react";

import { Card, buttonClass, inputClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { ANCHOR_PRESETS, controlItemPrompt } from "@/lib/scales";

import { ItemToolbar, Toggle } from "./controls";
import { MAX_SCALE_ITEMS, type ScaleDraft, type ScaleItemDraft } from "./draft";

/**
 * Editor de un bloque Likert: nombre, anclas (de un preset o copiadas del
 * instrumento validado), ítems con marca de inverso e ítems de control.
 */
export function ScaleEditor({
  scale,
  firstNumber,
  index,
  total,
  onChange,
  onAddItem,
  onMove,
  onRemove,
}: {
  scale: ScaleDraft;
  /** Número de tarjeta del primer ítem (P5…). */
  firstNumber: number;
  index: number;
  total: number;
  onChange: (scale: ScaleDraft) => void;
  /** Agrega un ítem (con id único en toda la encuesta); `check` = ítem de control. */
  onAddItem: (check: boolean) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
}) {
  const [editingAnchors, setEditingAnchors] = useState(false);
  const preset = ANCHOR_PRESETS.find(
    (p) => p.anchors.length === scale.anchors.length && p.anchors.every((a, i) => a === scale.anchors[i]),
  );
  const regularCount = scale.items.filter((item) => !item.check).length;
  const last = firstNumber + scale.items.length - 1;

  const updateItem = (id: string, patch: Partial<ScaleItemDraft>) =>
    onChange({ ...scale, items: scale.items.map((item) => (item.id === id ? { ...item, ...patch } : item)) });

  const applyPreset = (anchors: readonly string[]) =>
    onChange({
      ...scale,
      anchors: [...anchors],
      // Un control no puede pedir un punto que ya no existe.
      items: scale.items.map((item) => (item.check ? { ...item, check: Math.min(item.check, anchors.length) } : item)),
    });

  return (
    <Card tone="highlight" className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-brand px-2.5 text-xs font-bold text-white">
          <SlidersHorizontal className="size-3.5" aria-hidden /> Escala
        </span>
        <span className="text-xs font-semibold text-ink-muted">
          P{firstNumber}–P{last} · una tarjeta por ítem
        </span>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold">Nombre de la escala o dimensión</span>
        <input
          value={scale.name}
          onChange={(e) => onChange({ ...scale, name: e.target.value })}
          maxLength={60}
          placeholder="Ej: Estrés académico"
          className={inputClass}
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Opciones de respuesta</legend>
        <div className="flex flex-wrap gap-2">
          {ANCHOR_PRESETS.map((p) => (
            <Toggle key={p.id} selected={preset?.id === p.id} onClick={() => applyPreset(p.anchors)}>
              {p.label}
            </Toggle>
          ))}
          <Toggle selected={editingAnchors} onClick={() => setEditingAnchors((v) => !v)}>
            {preset ? "Editar etiquetas" : "Personalizada ✎"}
          </Toggle>
        </div>
        {editingAnchors ? (
          <ol className="mt-1 flex flex-col gap-1.5">
            {scale.anchors.map((anchor, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-5 text-center text-xs font-bold tabular-nums text-ink-muted">{i + 1}</span>
                <input
                  value={anchor}
                  onChange={(e) =>
                    onChange({ ...scale, anchors: scale.anchors.map((a, j) => (j === i ? e.target.value : a)) })
                  }
                  maxLength={40}
                  aria-label={`Etiqueta del punto ${i + 1}`}
                  className={cn(inputClass, "py-2")}
                />
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-xs leading-relaxed text-ink-muted">
            {scale.anchors.map((anchor, i) => `${i + 1} = ${anchor}`).join(" · ")}
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold">Ítems</p>
        {scale.items.map((item, i) =>
          item.check ? (
            <div key={item.id} className="flex flex-col gap-2 rounded-2xl bg-skip/10 p-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold tabular-nums text-ink-muted">P{firstNumber + i}</span>
                <span className="flex flex-1 items-center gap-1 text-xs font-bold">
                  <Eye className="size-3.5 text-skip" aria-hidden /> Ítem de control
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ ...scale, items: scale.items.filter((it) => it.id !== item.id) })}
                  aria-label="Quitar ítem de control"
                  className={buttonClass("ghost", "icon")}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <p className="text-sm font-medium">{controlItemPrompt(scale.anchors, item.check)}</p>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Punto que debe marcarse">
                <span className="mr-1 text-xs text-ink-muted">Debe marcar</span>
                {scale.anchors.map((anchor, p) => (
                  <Toggle
                    key={p}
                    label={anchor}
                    selected={item.check === p + 1}
                    onClick={() => updateItem(item.id, { check: p + 1 })}
                  >
                    {p + 1}
                  </Toggle>
                ))}
              </div>
            </div>
          ) : (
            <div key={item.id} className="flex flex-col gap-1.5">
              <div className="flex items-start gap-2">
                <span className="mt-3 w-7 shrink-0 text-xs font-bold tabular-nums text-ink-muted">
                  P{firstNumber + i}
                </span>
                <textarea
                  value={item.prompt}
                  onChange={(e) => updateItem(item.id, { prompt: e.target.value })}
                  rows={2}
                  maxLength={160}
                  placeholder="Ej: Me siento con energía para estudiar."
                  aria-label={`Ítem ${i + 1} de la escala`}
                  className={cn(inputClass, "resize-none py-2.5 text-[15px]")}
                />
                <button
                  type="button"
                  disabled={regularCount <= 2}
                  onClick={() => onChange({ ...scale, items: scale.items.filter((it) => it.id !== item.id) })}
                  aria-label={`Quitar ítem ${i + 1}`}
                  className={buttonClass("ghost", "icon")}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              <button
                type="button"
                aria-pressed={item.reverse}
                onClick={() => updateItem(item.id, { reverse: !item.reverse })}
                title="Ítem que puntúa al revés: se recodifica al calcular el puntaje"
                className={cn(
                  "ml-9 w-fit rounded-full px-3 py-1 text-xs font-bold transition",
                  item.reverse ? "bg-ink text-canvas" : "bg-ink/5 text-ink-muted hover:text-ink",
                )}
              >
                ↺ Inverso {item.reverse ? "· sí" : ""}
              </button>
            </div>
          ),
        )}
        {scale.items.length < MAX_SCALE_ITEMS && (
          <div className="flex flex-wrap gap-1">
            <button type="button" onClick={() => onAddItem(false)} className={buttonClass("link", "sm")}>
              <Plus className="size-4" aria-hidden /> Ítem
            </button>
            {!scale.items.some((item) => item.check) && (
              <button type="button" onClick={() => onAddItem(true)} className={buttonClass("link", "sm")}>
                <Eye className="size-4" aria-hidden /> Ítem de control
              </button>
            )}
          </div>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-2xl bg-canvas p-3 text-xs leading-relaxed text-ink-muted">
        <Info className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
        <span>
          ¿Instrumento validado? Copia los ítems y las etiquetas <strong>tal cual</strong> aparecen en la versión
          validada (y en su idioma), y marca como <strong>Inverso</strong> los ítems que puntúan al revés. El puntaje de
          la escala los recodifica automáticamente.
        </span>
      </p>

      <ItemToolbar index={index} total={total} onMove={onMove} onRemove={onRemove} removeLabel="Eliminar escala" />
    </Card>
  );
}
