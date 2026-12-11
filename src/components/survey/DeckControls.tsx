"use client";

import { motion, useTransform, type MotionValue } from "motion/react";
import { Check, SkipForward, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";
import { swipeProgress } from "@/lib/swipe";
import type { Question, SwipeDirection } from "@/types/survey";

type Tone = "no" | "skip" | "yes";

const TONE_HEX: Record<Tone, string> = { no: "#EF4444", skip: "#F59E0B", yes: "#10B981" };

const TONE_CLASS: Record<Tone, { ring: string; fill: string; lip: string }> = {
  no: { ring: "border-no/35", fill: "bg-no", lip: "shadow-no/35" },
  skip: { ring: "border-skip/35", fill: "bg-skip", lip: "shadow-skip/35" },
  yes: { ring: "border-yes/35", fill: "bg-yes", lip: "shadow-yes/35" },
};

const HINT: Record<Question["type"], string> = {
  swipe: "Desliza la tarjeta o usa los botones",
  multiple: "Toca una opción para continuar",
  text: "Escribe tu respuesta y envíala",
  likert: "Toca la opción que mejor te describa",
};

interface DeckControlsProps {
  question: Question | null;
  /** false mientras corre el tiempo mínimo de lectura: los botones se ven atenuados. */
  ready: boolean;
  /** Posición en vivo de la tarjeta: los botones crecen al arrastrar hacia ellos. */
  intentX: MotionValue<number>;
  intentY: MotionValue<number>;
  onAction: (direction: SwipeDirection) => void;
  className?: string;
}

/** Botones circulares para responder con una sola mano, sin deslizar. */
export function DeckControls({ question, ready, intentX, intentY, onAction, className }: DeckControlsProps) {
  const noIntent = useTransform(() => swipeProgress(intentX.get(), intentY.get(), "left"));
  const skipIntent = useTransform(() => swipeProgress(intentX.get(), intentY.get(), "up"));
  const yesIntent = useTransform(() => swipeProgress(intentX.get(), intentY.get(), "right"));

  const canSwipe = question?.type === "swipe";
  const labels = question?.type === "swipe" ? question.labels : undefined;

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 pb-[max(env(safe-area-inset-bottom),16px)]",
        className,
      )}
    >
      <div
        className={cn("flex items-center justify-center gap-5 transition-opacity duration-300", !ready && "opacity-60")}
      >
        <ControlButton
          tone="no"
          icon={X}
          label={labels ? `Responder ${labels.no.toLowerCase()}` : "Responder no"}
          size="lg"
          intent={noIntent}
          disabled={!canSwipe}
          onPress={() => onAction("left")}
        />
        <ControlButton
          tone="skip"
          icon={SkipForward}
          label="Saltar pregunta"
          size="sm"
          intent={skipIntent}
          disabled={!question}
          onPress={() => onAction("up")}
        />
        <ControlButton
          tone="yes"
          icon={Check}
          label={labels ? `Responder ${labels.yes.toLowerCase()}` : "Responder sí"}
          size="lg"
          intent={yesIntent}
          disabled={!canSwipe}
          onPress={() => onAction("right")}
        />
      </div>
      <p className="h-4 text-center text-xs font-medium text-ink-muted">{question ? HINT[question.type] : ""}</p>
    </div>
  );
}

interface ControlButtonProps {
  tone: Tone;
  icon: LucideIcon;
  label: string;
  size: "lg" | "sm";
  /** 0 → 1 según cuánto se arrastra la tarjeta hacia este botón. */
  intent: MotionValue<number>;
  disabled: boolean;
  onPress: () => void;
}

function ControlButton({ tone, icon: Icon, label, size, intent, disabled, onPress }: ControlButtonProps) {
  const scale = useTransform(intent, [0, 1], [1, 1.15]);
  const iconColor = useTransform(intent, [0, 1], [TONE_HEX[tone], "#FFFFFF"]);
  const classes = TONE_CLASS[tone];

  return (
    <motion.div style={{ scale }}>
      <button
        type="button"
        aria-label={label}
        title={label}
        disabled={disabled}
        onClick={onPress}
        className={cn(
          "relative grid place-items-center overflow-hidden rounded-full border-2 bg-surface",
          "shadow-lip transition-[translate,box-shadow,opacity,scale] duration-150",
          "active:translate-y-0.5 active:scale-95 active:shadow-lip-sm",
          "disabled:pointer-events-none disabled:opacity-35 disabled:shadow-none",
          classes.ring,
          classes.lip,
          size === "lg" ? "size-16" : "size-12",
        )}
      >
        {/* Relleno de color que aparece mientras arrastras hacia este botón */}
        <motion.span aria-hidden style={{ opacity: intent }} className={cn("absolute inset-0", classes.fill)} />
        <motion.span aria-hidden style={{ color: iconColor }} className="relative">
          <Icon className={size === "lg" ? "size-8" : "size-5"} strokeWidth={size === "lg" ? 3 : 2.5} />
        </motion.span>
      </button>
    </motion.div>
  );
}
