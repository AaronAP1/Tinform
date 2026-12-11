"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
  type MotionValue,
  type PanInfo,
  type Variants,
} from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Hand,
  ListChecks,
  PenLine,
  SendHorizontal,
  SlidersHorizontal,
} from "lucide-react";

import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import {
  BACK_CARD_OFFSET_Y,
  DECK_SPRING,
  EXIT_SPRING,
  RETURN_SPRING,
  offscreenTarget,
  resolveSwipeDirection,
  swipeProgress,
} from "@/lib/swipe";
import {
  DEFAULT_SWIPE_LABELS,
  type AnswerValue,
  type DeckAction,
  type LikertQuestion,
  type MultipleChoiceQuestion,
  type Question,
  type ShortTextQuestion,
  type SwipeDirection,
  type SwipeQuestion,
} from "@/types/survey";

/** Pausa para ver la opción resaltada antes de avanzar. */
const CHOICE_ADVANCE_DELAY_MS = 300;

export interface SurveyCardProps {
  question: Question;
  /** Tarjeta activa (al frente) o la que asoma detrás. */
  isTop: boolean;
  /** Si viene de un "Deshacer", entra volando desde esa dirección. */
  enterFrom: SwipeDirection | null;
  /** false mientras corre el tiempo mínimo de lectura. */
  ready: boolean;
  /** Duración de ese tiempo mínimo (para la barra de lectura). */
  readMs: number;
  /** Cambia cada vez que se intenta responder antes de tiempo: la tarjeta tiembla. */
  nudge: number;
  /** Valores compartidos con los controles para reaccionar al arrastre. */
  intentX: MotionValue<number>;
  intentY: MotionValue<number>;
  onCommit: (answer: AnswerValue, direction: SwipeDirection) => void;
  onTooFast: () => void;
}

export function SurveyCard({
  question,
  isTop,
  enterFrom,
  ready,
  readMs,
  nudge,
  intentX,
  intentY,
  onCommit,
  onTooFast,
}: SurveyCardProps) {
  const isPresent = useIsPresent();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-14, 0, 14]);

  const isDragging = useRef(false);
  const armedDirection = useRef<SwipeDirection | null>(null);

  const isSwipe = question.type === "swipe";
  const canDrag = isTop && isPresent && isSwipe;

  // Refleja la posición en los controles y da un "tick" háptico al cruzar el umbral.
  const syncIntent = () => {
    if (!isTop || !isPresent) return;
    const position = { x: x.get(), y: y.get() };
    intentX.set(position.x);
    intentY.set(position.y);

    if (!isDragging.current) return;
    const direction = resolveSwipeDirection(position);
    if (direction !== armedDirection.current) {
      armedDirection.current = direction;
      if (direction) haptic(8);
    }
  };
  useMotionValueEvent(x, "change", syncIntent);
  useMotionValueEvent(y, "change", syncIntent);

  // "Aún no": sacudida corta cuando se intenta responder sin haber leído.
  useEffect(() => {
    if (nudge === 0) return;
    const controls = animate(x, [null, -14, 12, -8, 5, 0], { duration: 0.45, ease: "easeOut" });
    return () => controls.stop();
  }, [nudge, x]);

  const handleDragEnd = (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    isDragging.current = false;
    armedDirection.current = null;

    const direction = resolveSwipeDirection({ x: x.get(), y: y.get() }, info.velocity);
    if (direction && !ready) onTooFast();
    else if (direction) {
      haptic();
      onCommit(direction === "up" ? { kind: "skipped" } : { kind: "swipe", value: direction === "right" }, direction);
      return;
    }
    // No superó el umbral: vuelve al centro con rebote.
    animate(x, 0, RETURN_SPRING);
    animate(y, 0, RETURN_SPRING);
  };

  const variants: Variants = {
    enter: { opacity: 0, scale: 0.88, y: 48 },
    front: { x: 0, y: 0, scale: 1, opacity: 1, transition: DECK_SPRING },
    back: { x: 0, y: BACK_CARD_OFFSET_Y, scale: 0.94, opacity: 0.7, transition: DECK_SPRING },
    // `action` llega desde <AnimatePresence custom>: la dirección real de salida.
    exit: (action: DeckAction | null) =>
      isTop
        ? { ...offscreenTarget(action?.direction ?? "right"), transition: EXIT_SPRING }
        : { opacity: 0, scale: 0.88, y: 48, transition: { duration: 0.18 } },
  };

  // Al salir, la tarjeta del frente debe seguir encima de la que se promueve.
  const zIndex = isPresent ? (isTop ? 20 : 10) : isTop ? 30 : 0;

  return (
    <motion.article
      aria-roledescription="tarjeta"
      aria-label={question.prompt}
      inert={!isTop || !isPresent}
      variants={variants}
      initial={enterFrom ? offscreenTarget(enterFrom) : "enter"}
      animate={isTop ? "front" : "back"}
      exit="exit"
      drag={canDrag}
      dragMomentum={false}
      onDragStart={() => {
        isDragging.current = true;
      }}
      onDragEnd={handleDragEnd}
      style={{ x, y, rotate, zIndex, transformOrigin: "50% 100%" }}
      className={cn(
        "absolute inset-0 flex flex-col overflow-clip rounded-card bg-surface shadow-xl shadow-black/5 ring-1 ring-line",
        canDrag && "cursor-grab touch-none select-none active:cursor-grabbing",
      )}
    >
      {isSwipe && <SwipeTint x={x} y={y} />}
      <AnimatePresence>
        {isTop && !ready && readMs > 0 && <ReadingBar key="reading" durationMs={readMs} />}
      </AnimatePresence>

      <div className="relative flex min-h-0 flex-1 flex-col p-5">
        <CardHeader question={question} />
        {question.type === "swipe" && <SwipeBody question={question} />}
        {question.type === "multiple" && (
          <ChoiceBody
            question={question}
            ready={ready}
            onTooFast={onTooFast}
            onChoose={(optionId) => onCommit({ kind: "choice", optionId }, "right")}
          />
        )}
        {question.type === "likert" && (
          <LikertBody
            question={question}
            active={isTop && isPresent}
            ready={ready}
            onTooFast={onTooFast}
            onChoose={(value) => onCommit({ kind: "scale", value }, "right")}
          />
        )}
        {question.type === "text" && (
          <TextBody question={question} onSubmit={(value) => onCommit({ kind: "text", value }, "right")} />
        )}
      </div>

      {question.type === "swipe" && <SwipeStamps x={x} y={y} labels={question.labels ?? DEFAULT_SWIPE_LABELS} />}
    </motion.article>
  );
}

/* ───────────────────────── Partes de la tarjeta ───────────────────────── */

const TYPE_HINT = {
  swipe: { icon: Hand, label: "Desliza" },
  multiple: { icon: ListChecks, label: "Elige una" },
  text: { icon: PenLine, label: "Respuesta corta" },
  likert: { icon: SlidersHorizontal, label: "Escala" },
} as const;

function CardHeader({ question }: { question: Question }) {
  const hint = TYPE_HINT[question.type];
  const Icon = hint.icon;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="truncate rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">
        {question.category}
      </span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-ink-muted">
        <Icon className="size-3.5" aria-hidden />
        {hint.label}
      </span>
    </div>
  );
}

function EmojiSticker({ emoji, size = "lg" }: { emoji: string; size?: "lg" | "sm" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 -rotate-6 place-items-center rounded-[28%] bg-brand/10 shadow-[5px_5px_0_0] shadow-brand/25 ring-2 ring-brand/15",
        size === "lg" ? "size-[clamp(84px,15dvh,124px)] text-[clamp(44px,8dvh,64px)]" : "size-12 text-2xl",
      )}
    >
      {emoji}
    </span>
  );
}

const promptClass = "font-display text-[clamp(22px,6.2vw,26px)] font-bold leading-[1.25] tracking-tight text-balance";

function SwipeBody({ question }: { question: SwipeQuestion }) {
  const labels = question.labels ?? DEFAULT_SWIPE_LABELS;
  return (
    <>
      <div className="flex flex-1 flex-col items-center justify-center gap-[clamp(16px,4dvh,32px)] text-center">
        <EmojiSticker emoji={question.emoji} />
        <h2 className={promptClass}>{question.prompt}</h2>
      </div>
      <div aria-hidden className="mt-4 flex items-center justify-between gap-2 text-xs font-bold tracking-wide">
        <span className="flex items-center gap-1 rounded-full bg-no/10 px-3 py-1.5 text-no">
          <ArrowLeft className="size-3.5" strokeWidth={3} />
          {labels.no}
        </span>
        <span className="flex items-center gap-1 rounded-full bg-yes/10 px-3 py-1.5 text-yes">
          {labels.yes}
          <ArrowRight className="size-3.5" strokeWidth={3} />
        </span>
      </div>
    </>
  );
}

function ChoiceBody({
  question,
  ready,
  onTooFast,
  onChoose,
}: {
  question: MultipleChoiceQuestion;
  ready: boolean;
  onTooFast: () => void;
  onChoose: (optionId: string) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const choose = (optionId: string) => {
    if (selected) return;
    if (!ready) return onTooFast();
    haptic();
    setSelected(optionId);
    timer.current = window.setTimeout(() => onChoose(optionId), CHOICE_ADVANCE_DELAY_MS);
  };

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col">
      <div className="flex items-start gap-4">
        <h2 className={cn(promptClass, "flex-1 text-[clamp(20px,5.6vw,24px)]")}>{question.prompt}</h2>
        <EmojiSticker emoji={question.emoji} size="sm" />
      </div>

      {/* mt-auto (en vez de justify-end) mantiene el scroll usable en pantallas muy bajas */}
      <div className="-mx-1 mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pb-1">
        <ul className="mt-auto flex flex-col gap-2">
          {question.options.map((option) => {
            const isSelected = selected === option.id;
            const isDimmed = selected !== null && !isSelected;
            return (
              <li key={option.id}>
                <motion.button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => choose(option.id)}
                  animate={isSelected ? { scale: [1, 1.035, 1] } : { scale: 1 }}
                  transition={{ duration: 0.28 }}
                  className={cn(
                    "flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 px-2.5 py-1.5 text-left text-[15px] font-medium leading-tight",
                    "shadow-lip transition-[background-color,border-color,color,opacity,translate,box-shadow] duration-150",
                    "active:translate-y-0.5 active:shadow-lip-sm",
                    isSelected
                      ? "border-brand bg-brand text-white shadow-brand-hover"
                      : "border-line bg-canvas/60 hover:border-brand/40",
                    isDimmed && "opacity-45",
                    selected !== null && "pointer-events-none",
                  )}
                >
                  {option.emoji && (
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-8 shrink-0 place-items-center rounded-xl text-lg",
                        isSelected ? "bg-white/20" : "bg-surface",
                      )}
                    >
                      {option.emoji}
                    </span>
                  )}
                  <span className="flex-1">{option.label}</span>
                  <Check
                    aria-hidden
                    strokeWidth={3}
                    className={cn("size-5 shrink-0 transition-opacity", isSelected ? "opacity-100" : "opacity-0")}
                  />
                </motion.button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function TextBody({ question, onSubmit }: { question: ShortTextQuestion; onSubmit: (value: string) => void }) {
  const inputId = useId();
  const [value, setValue] = useState("");
  const maxLength = question.maxLength ?? 60;
  const trimmed = value.trim();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!trimmed) return;
    haptic();
    (document.activeElement as HTMLElement | null)?.blur(); // cierra el teclado móvil
    onSubmit(trimmed);
  };

  return (
    <div className="flex flex-1 flex-col justify-center gap-6">
      <div className="flex flex-col items-center gap-[clamp(16px,4dvh,28px)] text-center">
        <EmojiSticker emoji={question.emoji} />
        <h2 className={promptClass}>{question.prompt}</h2>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="sr-only">
          {question.prompt}
        </label>
        <div className="flex items-center gap-2 rounded-2xl border-2 border-line bg-canvas/60 p-1.5 pl-4 transition-colors focus-within:border-brand">
          <input
            id={inputId}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            maxLength={maxLength}
            placeholder={question.placeholder}
            autoComplete="off"
            enterKeyHint="send"
            className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-ink-muted/70"
          />
          <button
            type="submit"
            disabled={!trimmed}
            aria-label="Enviar respuesta"
            className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-lip shadow-brand-hover transition hover:bg-brand-hover active:translate-y-0.5 active:shadow-lip-sm disabled:pointer-events-none disabled:opacity-40"
          >
            <SendHorizontal className="size-5" aria-hidden />
          </button>
        </div>
        <p className="text-right text-xs tabular-nums text-ink-muted">
          {value.length}/{maxLength}
        </p>
      </form>
    </div>
  );
}

/* ───────────────────────── Feedback de arrastre ───────────────────────── */

/** Tinte de color que crece desde el borde hacia el que se arrastra. */
function SwipeTint({ x, y }: { x: MotionValue<number>; y: MotionValue<number> }) {
  const yes = useTransform(() => swipeProgress(x.get(), y.get(), "right"));
  const no = useTransform(() => swipeProgress(x.get(), y.get(), "left"));
  const skip = useTransform(() => swipeProgress(x.get(), y.get(), "up"));
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <motion.div style={{ opacity: yes }} className="absolute inset-0 bg-linear-to-l from-yes/25 to-transparent" />
      <motion.div style={{ opacity: no }} className="absolute inset-0 bg-linear-to-r from-no/25 to-transparent" />
      <motion.div style={{ opacity: skip }} className="absolute inset-0 bg-linear-to-t from-skip/25 to-transparent" />
    </div>
  );
}

/** Sellos inclinados cuya opacidad depende de la distancia de arrastre. */
function SwipeStamps({
  x,
  y,
  labels,
}: {
  x: MotionValue<number>;
  y: MotionValue<number>;
  labels: { yes: string; no: string };
}) {
  const yes = useTransform(() => swipeProgress(x.get(), y.get(), "right"));
  const no = useTransform(() => swipeProgress(x.get(), y.get(), "left"));
  const skip = useTransform(() => swipeProgress(x.get(), y.get(), "up"));
  const yesScale = useTransform(yes, [0, 1], [0.7, 1]);
  const noScale = useTransform(no, [0, 1], [0.7, 1]);
  const skipScale = useTransform(skip, [0, 1], [0.7, 1]);

  const stamp =
    "pointer-events-none absolute rounded-xl border-4 bg-surface/80 px-3 py-1 font-display text-[clamp(22px,7vw,30px)] font-extrabold uppercase leading-tight tracking-wider backdrop-blur-sm";

  return (
    <>
      <motion.div
        aria-hidden
        style={{ opacity: yes, scale: yesScale }}
        className={cn(stamp, "left-5 top-20 -rotate-12 border-yes text-yes")}
      >
        {labels.yes}
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: no, scale: noScale }}
        className={cn(stamp, "right-5 top-20 rotate-12 border-no text-no")}
      >
        {labels.no}
      </motion.div>
      <motion.div
        aria-hidden
        style={{ opacity: skip, scale: skipScale }}
        className={cn(stamp, "bottom-20 left-1/2 -translate-x-1/2 -rotate-3 border-skip text-skip")}
      >
        SALTAR
      </motion.div>
    </>
  );
}

/* ───────────────────────── Escala Likert ───────────────────────── */

/**
 * Un ítem por tarjeta y todas las anclas visibles (como en el instrumento en papel),
 * en lista vertical: las matrices de escritorio funcionan mal en el teléfono.
 */
function LikertBody({
  question,
  active,
  ready,
  onTooFast,
  onChoose,
}: {
  question: LikertQuestion;
  active: boolean;
  ready: boolean;
  onTooFast: () => void;
  onChoose: (value: number) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const anchors = question.scale.anchors;
  const compact = anchors.length > 5;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const choose = (value: number) => {
    if (selected !== null) return;
    if (!ready) return onTooFast();
    haptic();
    setSelected(value);
    timer.current = window.setTimeout(() => onChoose(value), CHOICE_ADVANCE_DELAY_MS);
  };

  // Escritorio: teclas 1…N.
  const chooseRef = useRef(choose);
  useEffect(() => {
    chooseRef.current = choose;
  });
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const value = Number(event.key);
      if (Number.isInteger(value) && value >= 1 && value <= anchors.length) chooseRef.current(value);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, anchors.length]);

  return (
    <div className="mt-4 flex min-h-0 flex-1 flex-col">
      <h2 className={cn(promptClass, "text-[clamp(19px,5.4vw,23px)]")}>{question.prompt}</h2>
      <div
        role="radiogroup"
        aria-label={question.prompt}
        className={cn("-mx-1 mt-4 flex min-h-0 flex-1 flex-col overflow-y-auto px-1 pb-1", compact ? "gap-1" : "gap-2")}
      >
        {anchors.map((label, i) => {
          const value = i + 1;
          const isSelected = selected === value;
          return (
            <motion.button
              key={value}
              type="button"
              role="radio"
              aria-checked={isSelected}
              onClick={() => choose(value)}
              animate={isSelected ? { scale: [1, 1.03, 1] } : { scale: 1 }}
              transition={{ duration: 0.28 }}
              className={cn(
                "flex w-full flex-1 items-center gap-3 rounded-2xl border-2 px-2.5 text-left font-medium leading-tight",
                "transition-[background-color,border-color,color,opacity,translate] duration-150 active:translate-y-0.5",
                compact ? "max-h-12 min-h-9 text-sm" : "max-h-14 min-h-11 text-[15px]",
                isSelected ? "border-brand bg-brand text-white" : "border-line bg-canvas/60 hover:border-brand/40",
                selected !== null && !isSelected && "opacity-45",
                selected !== null && "pointer-events-none",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg text-xs font-bold tabular-nums",
                  isSelected ? "bg-white/20" : "bg-surface",
                )}
              >
                {value}
              </span>
              <span className="flex-1">{label}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

/** Barra fina que se llena durante el tiempo mínimo de lectura. */
function ReadingBar({ durationMs }: { durationMs: number }) {
  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-10 h-1 bg-brand/15"
      exit={{ opacity: 0, transition: { duration: 0.25 } }}
    >
      <motion.div
        className="h-full origin-left bg-brand"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: durationMs / 1000, ease: "linear" }}
      />
    </motion.div>
  );
}
