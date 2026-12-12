"use client";

import { useEffect } from "react";
import Link from "next/link";
import confetti from "canvas-confetti";
import { animate, motion, useMotionValue, useTransform, type Variants } from "motion/react";
import { ArrowRight, BarChart3, Compass, Download, Share2, Sparkles, Star, Timer, Users } from "lucide-react";

import { Avatar, Card, Meter, Sticker, buttonClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { formatDuration, summarizeAnswers } from "@/lib/insights";
import { QUALITY_LABELS } from "@/lib/quality";
import { POINTS_PER_RESPONSE } from "@/lib/store";
import { estimateLabel, type CommunityInsight } from "@/lib/results";
import { CATEGORY_EMOJI, type AnswerRecord, type QualityFlag, type SurveyRecord, type User } from "@/types/survey";

const CONFETTI_COLORS = ["#6C5CE7", "#A29BFE", "#10B981", "#F59E0B", "#EF4444"];

const container: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } },
};

const item: Variants = {
  hidden: { opacity: 0, y: 24, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 24 } },
};

interface CompletionScreenProps {
  survey: SurveyRecord;
  history: AnswerRecord[];
  durationMs: number;
  pointsEarned: number;
  /** Motivos de calidad: si hay alguno, la respuesta no suma puntos. */
  flags: QualityFlag[];
  user: User | null;
  isOwner: boolean;
  insight: CommunityInsight | null;
  nextSurvey: { survey: SurveyRecord; responses: number; href: string } | null;
  /** Si se llegó desde un círculo de intercambio. */
  circle?: { code: string; name: string; pending: number } | null;
  onShare: () => void;
}

/**
 * Cierre para quien responde: agradecimiento, cómo respondió la comunidad y
 * la invitación a crear cuenta, compartir o seguir respondiendo.
 */
export function CompletionScreen({
  survey,
  history,
  durationMs,
  pointsEarned,
  flags,
  user,
  isOwner,
  insight,
  nextSurvey,
  circle = null,
  onShare,
}: CompletionScreenProps) {
  const summary = summarizeAnswers(history);

  // 🎉 Confeti al llegar (se omite si el usuario prefiere menos movimiento).
  useEffect(() => {
    const base = { colors: CONFETTI_COLORS, disableForReducedMotion: true, zIndex: 60 };
    void confetti({ ...base, particleCount: 100, spread: 80, startVelocity: 46, origin: { y: 0.55 } });
    const sideCannons = window.setTimeout(() => {
      void confetti({ ...base, particleCount: 50, angle: 60, spread: 65, origin: { x: 0, y: 0.7 } });
      void confetti({ ...base, particleCount: 50, angle: 120, spread: 65, origin: { x: 1, y: 0.7 } });
    }, 280);
    return () => {
      window.clearTimeout(sideCannons);
      confetti.reset();
    };
  }, []);

  return (
    <motion.div variants={container} initial="hidden" animate="show" className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4 pt-[max(env(safe-area-inset-top),20px)] *:shrink-0">
        {/* 1 · Agradecimiento */}
        <motion.section
          variants={item}
          className="relative overflow-hidden rounded-card bg-brand p-5 text-white shadow-xl shadow-brand/30"
        >
          <span aria-hidden className="absolute -right-10 -top-12 size-44 rounded-full bg-brand-soft/40 blur-2xl" />
          <span aria-hidden className="absolute -bottom-16 -left-10 size-48 rounded-full bg-yes/30 blur-3xl" />
          <div className="relative">
            <h1 className="font-display text-2xl font-extrabold leading-tight">¡Gracias por participar! 🎉</h1>
            <p className="mt-1 text-sm text-white/80">Tus respuestas ya son parte de «{survey.title}».</p>
            <div className="mt-4 flex items-end gap-2">
              <Timer className="mb-1.5 size-6 opacity-80" aria-hidden />
              <CountUpDuration ms={durationMs} />
            </div>
            <p className="mt-1 text-sm font-medium text-white/80">
              Completado en {formatDuration(durationMs)} · {summary.answered} de {survey.questions.length} respondidas
            </p>
            {pointsEarned > 0 && (
              <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-bold">
                <Star className="size-4 fill-skip text-skip" aria-hidden />+{pointsEarned} puntos · ahora tienes{" "}
                {user?.points}
              </p>
            )}
          </div>
        </motion.section>

        {/* 2 · Así respondió la comunidad */}
        {insight && (
          <motion.section variants={item}>
            <Card padding="lg">
              <p className="text-xs font-bold text-ink-muted">Así respondió la comunidad</p>
              <p className="mt-2 font-display text-lg font-bold leading-snug">
                El <span className="text-brand">{insight.percent}%</span> también eligió «{insight.answerLabel}»
              </p>
              <p className="mt-1 line-clamp-2 text-sm text-ink-muted">en «{insight.prompt}»</p>
              <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-ink/10">
                <motion.div
                  className="h-full origin-left rounded-full bg-linear-to-r from-brand to-brand-soft"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: insight.percent / 100 }}
                  transition={{ delay: 0.5, type: "spring", stiffness: 80, damping: 18 }}
                />
              </div>
              <p className="mt-2 text-xs text-ink-muted">Basado en {insight.basedOn} respuestas.</p>
            </Card>
          </motion.section>
        )}

        {/* Respuesta marcada por los controles de calidad */}
        {flags.length > 0 && !isOwner && (
          <motion.section variants={item}>
            <Card padding="lg" tone="warm">
              <p className="flex items-center gap-2 font-display text-lg font-bold">
                <span aria-hidden>🐢</span> Esta vez no sumaste puntos
              </p>
              <p className="mt-1 text-sm text-ink-muted">
                Tu respuesta se guardó, pero quedó marcada para revisión porque:
              </p>
              <ul className="mt-2 flex flex-col gap-1 text-sm font-medium">
                {flags.map((flag) => (
                  <li key={flag}>• {QUALITY_LABELS[flag].long}</li>
                ))}
              </ul>
              <p className="mt-3 text-sm text-ink-muted">
                Los puntos premian respuestas útiles para la investigación. ¡En la próxima, sin apuro! 🙂
              </p>
            </Card>
          </motion.section>
        )}

        {/* 3 · Invitación */}
        <motion.section variants={item}>
          {user ? (
            <MemberCard user={user} isOwner={isOwner} />
          ) : (
            <GuestInvite surveyId={survey.id} pointsSaved={flags.length === 0} />
          )}
        </motion.section>

        {/* Círculo de intercambio */}
        {circle && (
          <motion.section variants={item}>
            <Card className="flex items-center gap-3">
              <span className="text-3xl" aria-hidden>
                🔁
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{circle.name}</p>
                <p className="text-sm text-ink-muted">
                  {circle.pending > 0
                    ? `Te ${circle.pending === 1 ? "falta 1 encuesta" : `faltan ${circle.pending} encuestas`} del círculo.`
                    : "¡Estás al día con el círculo! 🙌"}
                </p>
              </div>
              <Link href={`/c/${circle.code}`} className={buttonClass("secondary", "sm", "shrink-0")}>
                Volver
              </Link>
            </Card>
          </motion.section>
        )}

        {/* 4 · Seguir respondiendo */}
        {nextSurvey && (
          <motion.section variants={item}>
            <p className="mb-2 px-1 text-sm font-bold">
              {circle ? "Siguiente del círculo" : "Sigue ayudando · necesita respuestas"}
            </p>
            <Link
              href={nextSurvey.href}
              className="flex items-center gap-3 rounded-3xl bg-surface p-4 shadow-xl shadow-black/5 ring-1 ring-line transition hover:ring-brand/40"
            >
              <Sticker emoji={CATEGORY_EMOJI[nextSurvey.survey.category]} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display font-bold">{nextSurvey.survey.title}</p>
                <p className="mb-2 truncate text-xs text-ink-muted">
                  {nextSurvey.survey.questions.length} preguntas · {estimateLabel(nextSurvey.survey.questions)}
                </p>
                <Meter value={nextSurvey.responses} max={nextSurvey.survey.targetResponses} label="Avance" />
              </div>
              <ArrowRight className="size-5 shrink-0 text-brand" aria-hidden />
            </Link>
          </motion.section>
        )}
      </div>

      <motion.div
        variants={item}
        className="grid shrink-0 grid-cols-2 gap-2 border-t border-line bg-surface px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-3"
      >
        <button type="button" onClick={onShare} className={buttonClass("secondary", "lg")}>
          <Share2 className="size-5" aria-hidden />
          Compartir
        </button>
        <Link href="/explorar" className={buttonClass("primary", "lg")}>
          <Compass className="size-5" aria-hidden />
          Explorar
        </Link>
      </motion.div>
    </motion.div>
  );
}

/** Invitación a registrarse para quien respondió sin cuenta. */
function GuestInvite({ surveyId, pointsSaved }: { surveyId: string; pointsSaved: boolean }) {
  const perks = [
    { icon: Sparkles, text: "Crea encuestas en 2 minutos" },
    { icon: Users, text: "Consigue respuestas respondiendo a otros" },
    { icon: Download, text: "Ve resultados en vivo y descarga tus datos" },
  ];
  return (
    <Card padding="lg" tone="highlight">
      <p className="font-display text-lg font-bold leading-snug">¿Tienes una tesis, curso o proyecto?</p>
      <p className="mt-1 text-sm text-ink-muted">Crea tu cuenta gratis y publica tus propias encuestas.</p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {perks.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-3 text-sm font-medium">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
              <Icon className="size-4" aria-hidden />
            </span>
            {text}
          </li>
        ))}
      </ul>
      {pointsSaved && (
        <p className="mt-4 flex items-center gap-2 rounded-2xl bg-skip/15 px-3 py-2 text-sm font-semibold">
          <Star className="size-4 shrink-0 fill-skip text-skip" aria-hidden />
          Te guardamos {POINTS_PER_RESPONSE} puntos por esta respuesta.
        </p>
      )}
      <Link
        href={`/entrar?modo=registro&desde=${encodeURIComponent(surveyId)}`}
        className={cn(buttonClass("primary", "lg"), "mt-4 w-full")}
      >
        Crear mi cuenta
      </Link>
      <Link
        href={`/entrar?modo=entrar&desde=${encodeURIComponent(surveyId)}`}
        className={cn(buttonClass("ghost", "md"), "mt-1 w-full")}
      >
        Ya tengo cuenta
      </Link>
    </Card>
  );
}

function MemberCard({ user, isOwner }: { user: User; isOwner: boolean }) {
  return (
    <Card className="flex items-center gap-3">
      <Avatar name={user.name} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">{user.name.split(" ")[0]}, ¿y tu encuesta?</p>
        <p className="text-sm text-ink-muted">
          {isOwner ? "Mira cómo van tus resultados." : "Cada respuesta que das te ayuda a conseguir las tuyas."}
        </p>
      </div>
      <Link href="/panel" className={buttonClass("secondary", "sm", "shrink-0")}>
        <BarChart3 className="size-4" aria-hidden />
        Mi panel
      </Link>
    </Card>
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
    <p className="font-display text-[clamp(48px,14vw,64px)] font-extrabold leading-none tracking-tight tabular-nums">
      <motion.span>{display}</motion.span>
      <span className="ml-1 text-2xl font-bold">{showMinutes ? "min" : "s"}</span>
    </p>
  );
}
