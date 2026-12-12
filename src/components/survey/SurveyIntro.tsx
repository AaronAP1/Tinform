"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowUp, Clock, ListChecks, Lock, Share2, UserRound } from "lucide-react";

import { Avatar, Card, Chip, Meter, Sticker, buttonClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { estimateLabel } from "@/lib/results";
import { CATEGORY_EMOJI, type SurveyRecord } from "@/types/survey";

interface SurveyIntroProps {
  survey: SurveyRecord;
  responses: number;
  alreadyAnswered: boolean;
  isOwner: boolean;
  onStart: () => void;
  onShare: () => void;
  /** A dónde vuelve el botón de arriba (por defecto, Explorar). */
  back?: { href: string; label: string };
}

/** Portada para quien responde: de qué trata, quién la hace, cuánto toma y consentimiento. */
export function SurveyIntro({
  survey,
  responses,
  alreadyAnswered,
  isOwner,
  onStart,
  onShare,
  back = { href: "/explorar", label: "Explorar" },
}: SurveyIntroProps) {
  const consentId = useId();
  const [consent, setConsent] = useState(false);
  const isOpen = survey.status === "active" || isOwner;

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between px-3 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href={back.href} className={buttonClass("ghost", "sm")}>
          <ArrowLeft className="size-4" aria-hidden />
          {back.label}
        </Link>
        <button
          type="button"
          onClick={onShare}
          aria-label="Compartir encuesta"
          className={buttonClass("ghost", "icon")}
        >
          <Share2 className="size-5" aria-hidden />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-2">
        <div className="flex items-center gap-3">
          <Sticker emoji={survey.questions[0]?.emoji ?? CATEGORY_EMOJI[survey.category]} size="lg" />
          <Chip tone="brand">
            {CATEGORY_EMOJI[survey.category]} {survey.category}
          </Chip>
        </div>

        <div className="flex flex-col gap-3">
          <h1 className="font-display text-[clamp(28px,8vw,34px)] font-extrabold leading-[1.08] tracking-tight text-balance">
            {survey.title}
          </h1>
          <div className="flex items-center gap-3">
            <Avatar name={survey.author.name} size="sm" />
            <div className="min-w-0 text-sm leading-tight">
              <p className="truncate font-semibold">{survey.author.name}</p>
              <p className="truncate text-ink-muted">{survey.author.affiliation}</p>
            </div>
          </div>
        </div>

        <ul className="flex flex-wrap gap-2" aria-label="Detalles">
          <li>
            <Chip>
              <ListChecks className="size-3.5" aria-hidden /> {survey.questions.length} preguntas
            </Chip>
          </li>
          <li>
            <Chip>
              <Clock className="size-3.5" aria-hidden /> {estimateLabel(survey.questions)}
            </Chip>
          </li>
          <li>
            <Chip>
              {survey.anonymous ? (
                <Lock className="size-3.5" aria-hidden />
              ) : (
                <UserRound className="size-3.5" aria-hidden />
              )}
              {survey.anonymous ? "Anónima" : "Con identificación"}
            </Chip>
          </li>
        </ul>

        {survey.description && (
          <Card>
            <p className="text-xs font-bold text-ink-muted">Objetivo del estudio</p>
            <p className="mt-1 text-[15px] leading-relaxed">{survey.description}</p>
          </Card>
        )}

        <Meter value={responses} max={survey.targetResponses} label="Avance hacia la meta de respuestas" />

        <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold" aria-label="Cómo se responde">
          <span className="flex flex-col items-center gap-1 rounded-2xl bg-no/10 py-2.5 text-no">
            <ArrowLeft className="size-4" aria-hidden /> No
          </span>
          <span className="flex flex-col items-center gap-1 rounded-2xl bg-skip/10 py-2.5 text-skip">
            <ArrowUp className="size-4" aria-hidden /> Saltar
          </span>
          <span className="flex flex-col items-center gap-1 rounded-2xl bg-yes/10 py-2.5 text-yes">
            <ArrowRight className="size-4" aria-hidden /> Sí
          </span>
        </div>
        <p className="-mt-3 text-center text-xs text-ink-muted">Desliza las tarjetas o toca los botones.</p>
      </div>

      <div className="flex shrink-0 flex-col gap-3 border-t border-line bg-surface px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-3">
        {!isOpen ? (
          <p className="rounded-2xl bg-ink/5 p-3 text-center text-sm font-medium text-ink-muted">
            {survey.status === "closed"
              ? "Esta encuesta ya cerró y no recibe más respuestas."
              : "Esta encuesta todavía no está publicada."}
          </p>
        ) : (
          <>
            {alreadyAnswered && (
              <p className="rounded-2xl bg-yes/10 px-3 py-2 text-center text-sm font-semibold text-yes">
                ✓ Ya respondiste esta encuesta en este dispositivo
              </p>
            )}
            {isOwner && survey.status !== "active" && (
              <p className="text-center text-xs font-medium text-ink-muted">
                Vista previa: tu encuesta aún es un borrador.
              </p>
            )}
            <label htmlFor={consentId} className="flex cursor-pointer items-start gap-3 text-sm leading-snug">
              <input
                id={consentId}
                type="checkbox"
                checked={consent}
                onChange={(event) => setConsent(event.target.checked)}
                className="mt-0.5 size-5 shrink-0 accent-brand"
              />
              <span className="text-ink-muted">
                Participo de forma voluntaria y acepto que mis respuestas se usen con fines académicos.
                {survey.anonymous && " No se recogen datos personales."} Puedo salir cuando quiera.
              </span>
            </label>
          </>
        )}
        <button
          type="button"
          onClick={onStart}
          disabled={!isOpen || !consent}
          className={cn(buttonClass("primary", "lg"), "w-full")}
        >
          {alreadyAnswered ? "Responder otra vez" : "Empezar"}
          <ArrowRight className="size-5" aria-hidden />
        </button>
      </div>
    </div>
  );
}
