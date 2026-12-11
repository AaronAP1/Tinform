"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Eye, Share2 } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { ShareSheet } from "@/components/app/ShareSheet";
import { Card, Chip, Meter, ScreenFallback, StatusChip, buttonClass } from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { cn } from "@/lib/cn";
import { formatSeconds } from "@/lib/insights";
import { computeStats, responsesToCsv, type QuestionStats } from "@/lib/results";
import { useAppState, useSurveyRecord } from "@/lib/store";
import { CATEGORY_EMOJI } from "@/types/survey";

/** Resultados en vivo de una encuesta (solo para quien la creó). */
export function ResultsScreen() {
  const { ready, user } = useRequireUser();
  const { id } = useParams<{ id: string }>();
  const justPublished = useSearchParams().get("publicada") === "1";
  const survey = useSurveyRecord(id);
  const { responses } = useAppState();
  const [shareOpen, setShareOpen] = useState(justPublished);
  const stats = useMemo(() => (survey ? computeStats(survey, responses) : null), [survey, responses]);

  if (!ready || !user || survey === undefined) return <ScreenFallback />;
  if (!survey || survey.ownerId !== user.id || !stats) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-5xl" aria-hidden>
          🔒
        </p>
        <h1 className="font-display text-2xl font-bold">Resultados privados</h1>
        <p className="text-ink-muted">Solo quien creó la encuesta puede ver sus resultados.</p>
        <Link href="/panel" className={buttonClass("primary", "lg")}>
          Ir a mi panel
        </Link>
      </div>
    );
  }

  const totalAnswers = stats.questions.length * stats.responses;
  const totalSkipped = stats.questions.reduce((sum, q) => sum + q.skipped, 0);
  const skipRate = totalAnswers ? Math.round((totalSkipped / totalAnswers) * 100) : 0;

  const exportCsv = () => {
    const csv = responsesToCsv(survey, responses);
    const url = URL.createObjectURL(new Blob(["﻿", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${survey.id}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/panel" className={buttonClass("ghost", "sm")}>
          <ArrowLeft className="size-4" aria-hidden /> Mi panel
        </Link>
        <span className="flex-1" />
        <Link href={`/e/${survey.id}`} aria-label="Ver como quien responde" className={buttonClass("ghost", "icon")}>
          <Eye className="size-5" aria-hidden />
        </Link>
        <button type="button" onClick={() => setShareOpen(true)} className={buttonClass("primary", "sm")}>
          <Share2 className="size-4" aria-hidden /> Compartir
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-6 pt-1">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <StatusChip status={survey.status} />
            <Chip dense>
              {CATEGORY_EMOJI[survey.category]} {survey.category}
            </Chip>
          </div>
          <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight">{survey.title}</h1>
        </div>

        {justPublished && (
          <p className="rounded-2xl bg-yes/10 p-3 text-sm font-semibold text-yes">
            🚀 ¡Publicada! Comparte el link o el QR para empezar a recibir respuestas.
          </p>
        )}

        <Card padding="lg" className="flex flex-col gap-4">
          <Meter value={stats.responses} max={survey.targetResponses} label="Avance hacia la meta" />
          <dl className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-canvas p-3">
              <dt className="text-xs font-medium text-ink-muted">Tiempo medio</dt>
              <dd className="font-display text-xl font-extrabold">
                {stats.responses ? formatSeconds(stats.avgSeconds) : "—"}
              </dd>
            </div>
            <div className="rounded-2xl bg-canvas p-3">
              <dt className="text-xs font-medium text-ink-muted">Preguntas saltadas</dt>
              <dd className="font-display text-xl font-extrabold">{stats.responses ? `${skipRate}%` : "—"}</dd>
            </div>
          </dl>
        </Card>

        {stats.responses === 0 ? (
          <Card padding="xl" className="flex flex-col items-center gap-2 text-center">
            <p className="text-4xl" aria-hidden>
              📭
            </p>
            <p className="font-display text-lg font-bold">Aún no hay respuestas</p>
            <p className="text-sm text-ink-muted">Los resultados aparecen aquí en vivo, pregunta por pregunta.</p>
          </Card>
        ) : (
          <section className="flex flex-col gap-3" aria-label="Resultados por pregunta">
            {stats.questions.map((q, i) => (
              <QuestionResult key={q.question.id} stats={q} index={i} />
            ))}
          </section>
        )}

        <Card padding="lg" className="flex flex-col gap-3">
          <div>
            <p className="font-semibold">Exportar datos</p>
            <p className="text-sm text-ink-muted">
              CSV con una fila por respuesta, listo para Excel, SPSS o R. Incluye {stats.realResponses}{" "}
              {stats.realResponses === 1 ? "respuesta real" : "respuestas reales"}; las de ejemplo del prototipo no se
              exportan.
            </p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={stats.realResponses === 0}
            className={buttonClass("secondary", "md")}
          >
            <Download className="size-4" aria-hidden /> Descargar CSV
          </button>
        </Card>
      </div>

      <BottomNav />
      <ShareSheet survey={survey} open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}

function QuestionResult({ stats, index }: { stats: QuestionStats; index: number }) {
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand/10 text-xs font-bold text-brand">
          P{index + 1}
        </span>
        <h2 className="font-display font-bold leading-snug">{stats.question.prompt}</h2>
      </div>

      {stats.type === "swipe" && <SwipeResult stats={stats} />}
      {stats.type === "multiple" && <ChoiceResult stats={stats} />}
      {stats.type === "text" && <TextResult stats={stats} />}

      {stats.skipped > 0 && <p className="text-xs text-ink-muted">{stats.skipped} personas la saltaron.</p>}
    </Card>
  );
}

function SwipeResult({ stats }: { stats: Extract<QuestionStats, { type: "swipe" }> }) {
  const total = stats.yes + stats.no;
  const yes = total ? Math.round((stats.yes / total) * 100) : 0;
  return (
    <div className="flex flex-col gap-2">
      <div
        className="flex h-9 overflow-hidden rounded-xl text-sm font-bold text-white"
        role="img"
        aria-label={`${stats.labels.yes} ${yes}%, ${stats.labels.no} ${100 - yes}%`}
      >
        <div className="flex items-center bg-yes px-3" style={{ width: `${Math.max(yes, 12)}%` }}>
          {yes}%
        </div>
        <div className="flex flex-1 items-center justify-end bg-no px-3">{100 - yes}%</div>
      </div>
      <div className="flex justify-between text-xs font-bold">
        <span className="text-yes">
          {stats.labels.yes} · {stats.yes}
        </span>
        <span className="text-no">
          {stats.labels.no} · {stats.no}
        </span>
      </div>
    </div>
  );
}

function ChoiceResult({ stats }: { stats: Extract<QuestionStats, { type: "multiple" }> }) {
  const total = stats.options.reduce((sum, o) => sum + o.count, 0);
  const max = Math.max(...stats.options.map((o) => o.count));
  return (
    <ul className="flex flex-col gap-2.5">
      {stats.options.map((option) => {
        const percent = total ? Math.round((option.count / total) * 100) : 0;
        const isTop = option.count === max && max > 0;
        return (
          <li key={option.id} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">
                {option.emoji && <span aria-hidden>{option.emoji} </span>}
                {option.label}
              </span>
              <span className="shrink-0 tabular-nums text-ink-muted">
                <span className="font-bold text-ink">{percent}%</span> · {option.count}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-ink/10">
              <div
                className={cn("h-full rounded-full", isTop ? "bg-brand" : "bg-brand/35")}
                style={{ width: `${percent}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function TextResult({ stats }: { stats: Extract<QuestionStats, { type: "text" }> }) {
  if (stats.words.length === 0) return <p className="text-sm text-ink-muted">Sin respuestas de texto todavía.</p>;
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-ink-muted">Palabras más repetidas</p>
      <ul className="flex flex-wrap gap-2">
        {stats.words.slice(0, 10).map(({ word, count }, i) => (
          <li
            key={word}
            className={cn(
              "rounded-full px-3 py-1.5 text-sm font-semibold",
              i < 3 ? "bg-brand text-white" : "bg-ink/5 text-ink",
            )}
          >
            {word} <span className={cn("tabular-nums", i < 3 ? "text-white/75" : "text-ink-muted")}>{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
