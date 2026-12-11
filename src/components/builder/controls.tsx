import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";

import { buttonClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

export function Toggle({
  selected,
  onClick,
  children,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  label?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      title={label}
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

/** Interruptor accesible (role="switch") con título y descripción. */
export function Switch({
  checked,
  onChange,
  title,
  description,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  title: string;
  description: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between gap-4 rounded-2xl bg-canvas p-3 text-left"
    >
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs text-ink-muted">{description}</span>
      </span>
      <span
        aria-hidden
        className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors", checked ? "bg-yes" : "bg-ink/20")}
      >
        <span
          className={cn(
            "absolute top-1 size-5 rounded-full bg-white shadow transition-[left]",
            checked ? "left-6" : "left-1",
          )}
        />
      </span>
    </button>
  );
}

/** Subir · bajar · eliminar (pie de cada pregunta o escala). */
export function ItemToolbar({
  index,
  total,
  onMove,
  onRemove,
  removeLabel = "Eliminar",
}: {
  index: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  removeLabel?: string;
}) {
  return (
    <div className="flex items-center justify-end gap-1 border-t border-line pt-2">
      <button
        type="button"
        disabled={index === 0}
        onClick={() => onMove(-1)}
        aria-label="Subir"
        className={buttonClass("ghost", "icon")}
      >
        <ArrowUp className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        disabled={index === total - 1}
        onClick={() => onMove(1)}
        aria-label="Bajar"
        className={buttonClass("ghost", "icon")}
      >
        <ArrowDown className="size-4" aria-hidden />
      </button>
      <button type="button" disabled={total <= 1} onClick={onRemove} className={buttonClass("danger", "sm")}>
        <Trash2 className="size-4" aria-hidden /> {removeLabel}
      </button>
    </div>
  );
}
