import type { ReactNode } from "react";
import { Star } from "lucide-react";

import { cn } from "@/lib/cn";
import type { SurveyStatus } from "@/types/survey";

/* ───────────────────────── Botones ───────────────────────── */

type ButtonVariant = "primary" | "secondary" | "ghost" | "link" | "danger";
type ButtonSize = "lg" | "md" | "sm" | "icon" | "tile";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-brand text-white shadow-lip shadow-brand-hover hover:bg-brand-hover active:shadow-lip-sm",
  secondary: "border-2 border-line bg-surface text-ink shadow-lip hover:border-brand/40 active:shadow-lip-sm",
  ghost: "text-ink-muted hover:bg-ink/5 hover:text-ink",
  link: "text-brand hover:bg-brand/10",
  danger: "text-no hover:bg-no/10",
};

/** Cada tamaño define alto y padding completos: `extra` solo añade (márgenes, ancho…), nunca pisa. */
const SIZE: Record<ButtonSize, string> = {
  lg: "h-13 px-5 font-display text-base font-bold",
  md: "h-11 px-4 text-sm",
  sm: "h-10 px-3 text-sm",
  icon: "size-11 shrink-0",
  tile: "flex-col gap-1 px-2 py-2.5 text-xs",
};

/** Clases de botón reutilizables en <button> y <Link>. */
export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md", extra?: string): string {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition select-none",
    "active:translate-y-0.5 disabled:pointer-events-none disabled:opacity-40",
    VARIANT[variant],
    SIZE[size],
    extra,
  );
}

export const inputClass =
  "w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-base outline-none transition-colors placeholder:text-ink-muted/70 focus:border-brand";

/* ───────────────────────── Piezas pequeñas ───────────────────────── */

export function Sticker({
  emoji,
  size = "md",
  className,
}: {
  emoji: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 -rotate-6 place-items-center rounded-[28%] bg-brand/10 shadow-[4px_4px_0_0] shadow-brand/25 ring-2 ring-brand/15",
        size === "sm" && "size-10 text-xl",
        size === "md" && "size-12 text-2xl",
        size === "lg" && "size-20 text-5xl",
        className,
      )}
    >
      {emoji}
    </span>
  );
}

const AVATAR_SIZE = {
  xs: "size-5 text-[9px]",
  sm: "size-9 text-xs",
  md: "size-10 text-sm",
  lg: "size-11 text-sm",
} as const;

export function Avatar({ name, size = "md" }: { name: string; size?: keyof typeof AVATAR_SIZE }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-brand font-display font-bold text-white",
        AVATAR_SIZE[size],
      )}
    >
      {initials || "?"}
    </span>
  );
}

export function PointsPill({ points }: { points: number }) {
  return (
    <span
      className="inline-flex h-8 items-center gap-1 rounded-full bg-skip/15 px-3 text-sm font-bold text-ink"
      title="Puntos por responder encuestas de otras personas"
    >
      <Star className="size-4 fill-skip text-skip" aria-hidden />
      <span className="tabular-nums">{points}</span>
      <span className="sr-only">puntos</span>
    </span>
  );
}

const STATUS: Record<SurveyStatus, { label: string; className: string }> = {
  active: { label: "Activa", className: "bg-yes/15 text-yes" },
  draft: { label: "Borrador", className: "bg-ink/10 text-ink-muted" },
  closed: { label: "Cerrada", className: "bg-no/10 text-no" },
};

export function StatusChip({ status }: { status: SurveyStatus }) {
  const { label, className } = STATUS[status];
  return <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", className)}>{label}</span>;
}

const CHIP_TONE = {
  neutral: "bg-ink/5 text-ink-muted",
  brand: "bg-brand/10 text-brand",
  yes: "bg-yes/15 text-yes",
} as const;

export function Chip({
  children,
  tone = "neutral",
  dense = false,
}: {
  children: ReactNode;
  tone?: keyof typeof CHIP_TONE;
  dense?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 text-xs font-semibold",
        dense ? "py-0.5" : "py-1",
        CHIP_TONE[tone],
      )}
    >
      {children}
    </span>
  );
}

/** Barra de avance hacia la meta de respuestas. */
export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const percent = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-xs font-semibold text-ink-muted">
        <span>
          <span className="tabular-nums text-ink">{value}</span> de {max} respuestas
        </span>
        <span className="tabular-nums">{percent}%</span>
      </div>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
        className="h-2 overflow-hidden rounded-full bg-ink/10"
      >
        <div
          className={cn("h-full rounded-full", percent >= 100 ? "bg-yes" : "bg-brand")}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

const CARD_TONE = {
  default: "bg-surface ring-1 ring-line",
  highlight: "bg-surface ring-2 ring-brand/30",
  warm: "bg-skip/10 ring-1 ring-skip/20",
} as const;

const CARD_PADDING = { md: "p-4", lg: "p-5", xl: "p-6" } as const;

/** `className` es solo para layout (flex, gap, alineación): color y padding van por props. */
export function Card({
  children,
  className,
  tone = "default",
  padding = "md",
}: {
  children: ReactNode;
  className?: string;
  tone?: keyof typeof CARD_TONE;
  padding?: keyof typeof CARD_PADDING;
}) {
  return (
    <div className={cn("rounded-3xl shadow-xl shadow-black/5", CARD_TONE[tone], CARD_PADDING[padding], className)}>
      {children}
    </div>
  );
}

/** Fallback estático para las pantallas que leen la URL (Suspense). */
export function ScreenFallback() {
  return (
    <div className="grid h-full place-items-center" aria-busy="true" aria-label="Cargando">
      <span className="size-8 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
    </div>
  );
}
