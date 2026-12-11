"use client";

import { BottomSheet } from "@/components/app/BottomSheet";
import { Sticker, buttonClass } from "@/components/ui/primitives";
import { estimateLabel } from "@/lib/results";

import { cardCount, flattenItems } from "./draft";
import { TEMPLATES, type SurveyTemplate } from "./templates";

/** Galería de plantillas para no empezar desde cero. */
export function TemplateSheet({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (template: SurveyTemplate) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Plantillas"
      subtitle="Empieza con una base y ajústala a tu estudio."
    >
      <ul className="flex flex-col gap-3">
        {TEMPLATES.map((template) => {
          const count = template.items.reduce((sum, item) => sum + cardCount(item), 0);
          return (
            <li key={template.id} className="flex items-center gap-3 rounded-3xl bg-canvas p-4">
              <Sticker emoji={template.emoji} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold leading-snug">{template.name}</p>
                <p className="text-xs text-ink-muted">{template.useCase}</p>
                <p className="mt-1 text-xs font-semibold text-ink-muted">
                  {count} preguntas · {estimateLabel(flattenItems(template.items, template.category))}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onPick(template)}
                className={buttonClass("primary", "sm", "shrink-0")}
              >
                Usar
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-ink-muted">
        Los ítems son ejemplos para editar, no instrumentos validados. Si usarás una escala validada, impórtala o
        cópiala tal cual.
      </p>
    </BottomSheet>
  );
}
