"use client";

import { motion } from "motion/react";

import { cn } from "@/lib/cn";
import type { AnswerValue } from "@/types/survey";

export type SegmentTone = "yes" | "no" | "skip" | "brand";

const TONE_CLASS: Record<SegmentTone, string> = {
  yes: "bg-yes",
  no: "bg-no",
  skip: "bg-skip",
  brand: "bg-brand",
};

/** Color del segmento según la respuesta: el progreso cuenta la historia. */
export function toneForAnswer(answer: AnswerValue): SegmentTone {
  if (answer.kind === "skipped") return "skip";
  if (answer.kind === "swipe") return answer.value ? "yes" : "no";
  return "brand";
}

interface ProgressBarProps {
  total: number;
  /** Un tono por pregunta ya respondida, en orden. */
  tones: SegmentTone[];
  className?: string;
}

/**
 * Barra segmentada estilo "historias": un segmento por pregunta.
 * Los segmentos respondidos se llenan con el color de la respuesta,
 * el activo se marca con un tinte de marca.
 */
export function ProgressBar({ total, tones, className }: ProgressBarProps) {
  const current = tones.length;

  return (
    <div
      role="progressbar"
      aria-label="Progreso de la encuesta"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={current}
      aria-valuetext={`${current} de ${total} respondidas`}
      className={cn("flex w-full gap-1.5", className)}
    >
      {Array.from({ length: total }, (_, i) => {
        const tone = tones[i];
        const isActive = i === current;
        return (
          <div
            key={i}
            className={cn(
              "relative h-1.5 flex-1 overflow-hidden rounded-full transition-colors duration-300",
              isActive ? "bg-brand/25" : "bg-ink/10",
            )}
          >
            <motion.div
              className={cn("absolute inset-0 origin-left rounded-full", tone ? TONE_CLASS[tone] : "bg-brand")}
              initial={false}
              animate={{ scaleX: tone ? 1 : 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 30 }}
            />
          </div>
        );
      })}
    </div>
  );
}
