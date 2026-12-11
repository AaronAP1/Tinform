"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { animate, motion, useMotionValue, useTransform, type Variants } from "motion/react";
import { Check, RotateCcw, Share2, Timer } from "lucide-react";

import { haptic } from "@/lib/haptics";
import { formatDuration, summarizeAnswers } from "@/lib/insights";
import type { AnswerRecord, Survey } from "@/types/survey";

const CONFETTI_COLORS = ["#6C5CE7", "#A29BFE", "#10B981", "#F59E0B", "#EF4444"];

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 24 } },
};

interface WrappedSummaryProps {
  survey: Survey;
  history: AnswerRecord[];
  durationMs: number;
  onRestart: () => void;
}

/** Pantalla final tipo "Wrapped": confeti, tiempo total, dato curioso y compartir. */
export function WrappedSummary({ survey, history, durationMs, onRestart }: WrappedSummaryProps) {
  const insights = useMemo(() => summarizeAnswers(survey, history), [survey, history]);
  const [shareState, setShareState] = useState<"idle" | "copied" | "error">("idle");
  const shareTimer = useRef<number | undefined>(undefined);

  // 🎉 Confeti al llegar (se omite si el usuario prefiere menos movimiento).
  useEffect(() => {
    const base = { colors: CONFETTI_COLORS, disableForReducedMotion: true, zIndex: 60 };
    void confetti({ ...base, particleCount: 110, spread: 80, startVelocity: 48, origin: { y: 0.6 } });
    const sideCannons = window.setTimeout(() => {
      void confetti({ ...base, particleCount: 60, angle: 60, spread: 65, origin: { x: 0, y: 0.75 } });
      void confetti({ ...base, particleCount: 60, angle: 120, spread: 65, origin: { x: 1, y: 0.75 } });
    }, 280);
    return () => {
      window.clearTimeout(sideCannons);
      window.clearTimeout(shareTimer.current);
      confetti.reset();
    };
  }, []);

  const handleShare = async () => {
    haptic();
    const url = window.location.href;
    const text = `Acabo de responder «${survey.title}» en ${formatDuration(durationMs)} 👀 ¿Te animas?`;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: survey.title, text, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return; // el usuario cerró la hoja
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setShareState("copied");
    } catch {
      setShareState("error");
    }
    window.clearTimeout(shareTimer.current);
    shareTimer.current = window.setTimeout(() => setShareState("idle"), 2200);
  };

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="flex h-full flex-col">
      {/* Contenido desplazable; los botones quedan fijos abajo */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4 pt-[max(env(safe-area-inset-top),20px)] *:shrink-0">
        <motion.p variants={item} className="text-center text-sm font-semibold text-ink-muted">
          Tu resumen · {survey.title}
        </motion.p>

        {/* Tarjeta principal */}
        <motion.section
          variants={item}
          className="relative overflow-hidden rounded-card bg-brand p-5 text-white shadow-xl shadow-brand/30"
        >
          <span aria-hidden className="absolute -right-10 -top-12 size-44 rounded-full bg-brand-soft/40 blur-2xl" />
          <span aria-hidden className="absolute -bottom-16 -left-10 size-48 rounded-full bg-yes/30 blur-3xl" />

          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              🎉 ¡Encuesta completada!
            </span>

            <div className="mt-5 flex items-end gap-2">
              <Timer className="mb-2 size-7 opacity-80" aria-hidden />
              <CountUpDuration ms={durationMs} />
            </div>
            <p className="mt-2 font-display text-lg font-semibold">Completado en {formatDuration(durationMs)}</p>
            <p className="text-sm text-white/75">
              {insights.answered} de {insights.total} respondidas
            </p>

            <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
              <Stat label="Sí" value={insights.yes} emoji="👍" />
              <Stat label="No" value={insights.no} emoji="👎" />
              <Stat label={insights.skipped === 1 ? "Saltada" : "Saltadas"} value={insights.skipped} emoji="⏭️" />
            </dl>
          </div>
        </motion.section>

        {/* Dato curioso (simulado) */}
        <motion.section
          variants={item}
          className="rounded-card bg-surface p-5 shadow-xl shadow-black/5 ring-1 ring-line"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">Dato curioso</p>
          <p className="mt-2 font-display text-lg font-bold leading-snug">
            Coincidiste con el <span className="text-brand">{insights.matchPercent}%</span> de los universitarios 🔥
          </p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink/10">
            <motion.div
              className="h-full origin-left rounded-full bg-linear-to-r from-brand to-brand-soft"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: insights.matchPercent / 100 }}
              transition={{ delay: 0.5, type: "spring", stiffness: 80, damping: 18 }}
            />
          </div>
        </motion.section>

        <motion.section variants={item} className="grid grid-cols-2 gap-3">
          <MiniCard title="Tu vibe" emoji={insights.vibe.emoji} value={insights.vibe.label} />
          <MiniCard
            title="Tu semestre en una palabra"
            emoji="✍️"
            value={insights.word ? `«${insights.word}»` : "Top secret 🤐"}
          />
        </motion.section>
      </div>

      <motion.div
        variants={item}
        className="flex shrink-0 flex-col gap-1 px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-2"
      >
        <button
          type="button"
          onClick={handleShare}
          className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand font-display text-base font-bold text-white shadow-lip shadow-brand-hover transition hover:bg-brand-hover active:translate-y-0.5 active:shadow-lip-sm"
        >
          {shareState === "copied" ? (
            <Check className="size-5" aria-hidden />
          ) : (
            <Share2 className="size-5" aria-hidden />
          )}
          {shareState === "copied"
            ? "¡Enlace copiado!"
            : shareState === "error"
              ? "No se pudo copiar 😕"
              : "Compartir encuesta"}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="flex h-11 items-center justify-center gap-2 rounded-2xl text-sm font-semibold text-ink-muted transition hover:bg-ink/5 hover:text-ink active:scale-[0.98]"
        >
          <RotateCcw className="size-4" aria-hidden />
          Responder de nuevo
        </button>
        <span className="sr-only" aria-live="polite">
          {shareState === "copied" ? "Enlace copiado al portapapeles" : ""}
        </span>
      </motion.div>
    </motion.div>
  );
}

/** Contador animado del tiempo total (28 s · 1:12 min). */
function CountUpDuration({ ms }: { ms: number }) {
  const totalSeconds = Math.max(1, Math.round(ms / 1000));
  const showMinutes = totalSeconds >= 60;
  const count = useMotionValue(0);
  const display = useTransform(count, (value) => {
    const seconds = Math.round(value);
    return showMinutes ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : String(seconds);
  });

  useEffect(() => {
    const controls = animate(count, totalSeconds, { duration: 1.2, delay: 0.3, ease: [0.16, 1, 0.3, 1] });
    return () => controls.stop();
  }, [count, totalSeconds]);

  return (
    <p className="font-display text-[clamp(52px,16vw,72px)] font-extrabold leading-none tracking-tight tabular-nums">
      <motion.span>{display}</motion.span>
      <span className="ml-1 text-2xl font-bold">{showMinutes ? "min" : "s"}</span>
    </p>
  );
}

function Stat({ label, value, emoji }: { label: string; value: number; emoji: string }) {
  return (
    <div className="flex flex-col rounded-2xl bg-white/12 px-2 py-3">
      <dt className="order-2 text-xs font-medium text-white/80">{label}</dt>
      <dd className="order-1 font-display text-2xl font-extrabold">
        <span aria-hidden className="mr-1 text-base">
          {emoji}
        </span>
        {value}
      </dd>
    </div>
  );
}

function MiniCard({ title, emoji, value }: { title: string; emoji: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5 rounded-3xl bg-surface p-4 shadow-xl shadow-black/5 ring-1 ring-line">
      <span aria-hidden className="text-xl">
        {emoji}
      </span>
      <p className="text-[11px] font-bold uppercase leading-tight tracking-wider text-ink-muted">{title}</p>
      <p className="font-display text-base font-bold leading-snug break-words">{value}</p>
    </div>
  );
}
