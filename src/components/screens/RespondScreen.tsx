"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";

import { ShareSheet } from "@/components/app/ShareSheet";
import { CompletionScreen } from "@/components/summary/CompletionScreen";
import { SurveyIntro } from "@/components/survey/SurveyIntro";
import { SurveyRunner } from "@/components/survey/SurveyRunner";
import { ScreenFallback, buttonClass } from "@/components/ui/primitives";
import { summarizeCircle } from "@/lib/circles";
import { assessResponse } from "@/lib/quality";
import { communityInsight, computeStats, countResponses, type CommunityInsight } from "@/lib/results";
import { actions, useAppState, useCircle, useSession, useSurveyRecord, useSurveys } from "@/lib/store";
import type { AnswerRecord, QualityFlag } from "@/types/survey";

type Phase =
  | { name: "intro" }
  | { name: "running"; attempt: number }
  | {
      name: "done";
      history: AnswerRecord[];
      durationMs: number;
      pointsEarned: number;
      flags: QualityFlag[];
      insight: CommunityInsight | null;
    };

/** Flujo de quien responde (sin cuenta): portada → tarjetas → cierre. */
export function RespondScreen() {
  const { id } = useParams<{ id: string }>();
  // ?circulo=codigo cuando se llega desde un círculo de intercambio.
  const circleCode = useSearchParams().get("circulo");
  // Al saltar de una encuesta a otra, el flujo arranca de cero.
  return <RespondFlow key={id} id={id} circleCode={circleCode} />;
}

function RespondFlow({ id, circleCode }: { id: string; circleCode: string | null }) {
  const survey = useSurveyRecord(id);
  const circle = useCircle(circleCode ?? undefined);
  const { user } = useSession();
  const { responses } = useAppState();
  const surveys = useSurveys();
  const [phase, setPhase] = useState<Phase>({ name: "intro" });
  const [shareOpen, setShareOpen] = useState(false);

  if (survey === undefined) return <ScreenFallback />;
  if (survey === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-5xl" aria-hidden>
          🔍
        </p>
        <h1 className="font-display text-2xl font-bold">No encontramos esta encuesta</h1>
        <p className="text-ink-muted">Puede que el enlace esté incompleto o que la hayan eliminado.</p>
        <Link href="/explorar" className={buttonClass("primary", "lg")}>
          Ver otras encuestas
        </Link>
      </div>
    );
  }

  const isOwner = user?.id === survey.ownerId;
  const alreadyAnswered = responses.some((r) => r.surveyId === survey.id);
  // Dentro de un círculo: lo que falta y la siguiente pendiente del mismo círculo.
  const inCircle = circle && user && circle.members.some((m) => m.userId === user.id) ? circle : null;
  const circlePending = inCircle
    ? summarizeCircle(inCircle, user!.id, surveys, responses).pending.filter((s) => s.id !== survey.id)
    : [];
  const nextFromCircle = circlePending[0]
    ? {
        survey: circlePending[0],
        responses: countResponses(circlePending[0], responses),
        href: `/e/${circlePending[0].id}?circulo=${inCircle!.code}`,
      }
    : null;
  const nextFromExplore =
    surveys
      .filter(
        (s) =>
          s.status === "active" &&
          s.id !== survey.id &&
          s.ownerId !== user?.id &&
          !responses.some((r) => r.surveyId === s.id),
      )
      .map((s) => ({ survey: s, responses: countResponses(s, responses) }))
      .sort((a, b) => a.responses / a.survey.targetResponses - b.responses / b.survey.targetResponses)
      .map((next) => ({ ...next, href: `/e/${next.survey.id}` }))[0] ?? null;
  const nextSurvey = inCircle ? nextFromCircle : nextFromExplore;

  const handleFinish = ({ history, durationMs }: { history: AnswerRecord[]; durationMs: number }) => {
    // La vista previa del dueño de un borrador no guarda respuestas.
    const isPreview = isOwner && survey.status !== "active";
    const { pointsEarned, flags } = isPreview
      ? { pointsEarned: 0, flags: assessResponse(survey.questions, history) }
      : actions.submitResponse({ survey, answers: history, durationMs });
    // Incluye la respuesta recién enviada en "Así respondió la comunidad".
    const mine = { id: "mine", surveyId: survey.id, respondentId: null, answers: history, durationMs, submittedAt: 0 };
    const stats = computeStats(survey, isPreview ? responses : [...responses, mine]);
    setPhase({ name: "done", history, durationMs, pointsEarned, flags, insight: communityInsight(stats, history) });
  };

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {phase.name === "intro" && (
          <motion.div key="intro" className="h-full" exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }}>
            <SurveyIntro
              survey={survey}
              responses={countResponses(survey, responses)}
              alreadyAnswered={alreadyAnswered}
              isOwner={isOwner}
              onStart={() => setPhase({ name: "running", attempt: Date.now() })}
              onShare={() => setShareOpen(true)}
              back={inCircle ? { href: `/c/${inCircle.code}`, label: "Círculo" } : undefined}
            />
          </motion.div>
        )}
        {phase.name === "running" && (
          <motion.div
            key={`run-${phase.attempt}`}
            className="h-full"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            <SurveyRunner survey={survey} onFinish={handleFinish} onExit={() => setPhase({ name: "intro" })} />
          </motion.div>
        )}
        {phase.name === "done" && (
          <motion.div
            key="done"
            className="h-full"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3 }}
          >
            <CompletionScreen
              survey={survey}
              history={phase.history}
              durationMs={phase.durationMs}
              pointsEarned={phase.pointsEarned}
              flags={phase.flags}
              user={user}
              isOwner={isOwner}
              insight={phase.insight}
              nextSurvey={nextSurvey}
              circle={inCircle ? { code: inCircle.code, name: inCircle.name, pending: circlePending.length } : null}
              onShare={() => setShareOpen(true)}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <ShareSheet
        survey={survey}
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        audience={isOwner ? "owner" : "respondent"}
      />
    </>
  );
}
