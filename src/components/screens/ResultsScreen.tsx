"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Eye, Share2, ShieldCheck, SlidersHorizontal } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { Switch } from "@/components/builder/controls";
import { ShareSheet } from "@/components/app/ShareSheet";
import { Card, Chip, Meter, ScreenFallback, StatusChip, buttonClass } from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { cn } from "@/lib/cn";
import { formatSeconds } from "@/lib/insights";
import { QUALITY_LABELS } from "@/lib/quality";
import {
  computeStats,
  responsesToCsv,
  segmentStats,
  type LikertStats,
  type QuestionStats,
  type StatsSegment,
} from "@/lib/results";
import { formatScore } from "@/lib/scales";
import { useAppState, useSurveyRecord } from "@/lib/store";
import { CATEGORY_EMOJI, type QualityFlag } from "@/types/survey";

/** Resultados en vivo de una encuesta (solo para quien la creó). */
export function ResultsScreen() {
  const { ready, user } = useRequireUser();
  const { id } = useParams<{ id: string }>();
  const justPublished = useSearchParams().get("publicada") === "1";
  const survey = useSurveyRecord(id);
  const { responses } = useAppState();
  const [shareOpen, setShareOpen] = useState(justPublished);
  const [excludeFlagged, setExcludeFlagged] = useState(true);
  const stats = useMemo(
    () => (survey ? computeStats(survey, responses, { excludeFlagged }) : null),
    [survey, responses, excludeFlagged],
  );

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
  const { quality } = stats;
  const validRate = quality.collected ? Math.round((quality.valid / quality.collected) * 100) : 100;
  const flagged = (Object.entries(quality.byFlag) as Array<[QualityFlag, number]>).filter(([, count]) => count > 0);
  const segments = segmentStats(stats.questions);
  // Número de la primera tarjeta de cada segmento (una escala ocupa varias).
  const firstNumbers: number[] = [];
  segments.forEach((segment, i) => {
    const previous = segments[i - 1];
    firstNumbers.push(i === 0 ? 1 : firstNumbers[i - 1] + (previous.kind === "scale" ? previous.items.length : 1));
  });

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

        {quality.collected > 0 && (
          <Card padding="lg" className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="size-5 text-yes" aria-hidden /> Calidad de datos
              </p>
              <span className="rounded-full bg-yes/15 px-2.5 py-0.5 text-sm font-bold text-yes">
                {validRate}% válidas
              </span>
            </div>
            <p className="text-sm text-ink-muted">
              {quality.valid} válidas de {quality.collected} recogidas
              {flagged.length > 0 ? ". Marcadas por:" : "."}
            </p>
            {flagged.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {flagged.map(([flag, count]) => (
                  <li key={flag} className="flex items-center justify-between gap-3 text-sm">
                    <span>{QUALITY_LABELS[flag].short}</span>
                    <span className="font-semibold tabular-nums">{count}</span>
                  </li>
                ))}
              </ul>
            )}
            <Switch
              checked={excludeFlagged}
              onChange={setExcludeFlagged}
              title="Excluir respuestas marcadas"
              description="Los gráficos, promedios y la meta usan solo respuestas válidas."
            />
            {!survey.questions.some((q) => q.check) && (
              <p className="text-xs text-ink-muted">
                Tip: en tu próxima encuesta agrega una pregunta de control para detectar a quien responde sin leer.
              </p>
            )}
          </Card>
        )}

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
            {segments.map((segment, i) =>
              segment.kind === "scale" ? (
                <ScaleResult key={segment.scale.id} segment={segment} firstNumber={firstNumbers[i]} />
              ) : (
                <QuestionResult key={segment.stats.question.id} stats={segment.stats} number={firstNumbers[i]} />
              ),
            )}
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

function QuestionResult({ stats, number }: { stats: Exclude<QuestionStats, LikertStats>; number: number }) {
  return (
    <Card padding="lg" className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-brand/10 text-xs font-bold text-brand">
          P{number}
        </span>
        <h2 className="font-display font-bold leading-snug">{stats.question.prompt}</h2>
      </div>

      {stats.type === "swipe" && <SwipeResult stats={stats} />}
      {stats.type === "multiple" && <ChoiceResult stats={stats} />}
      {stats.type === "text" && <TextResult stats={stats} />}

      {stats.skipped > 0 && (
        <p className="text-xs text-ink-muted">
          {stats.skipped} {stats.skipped === 1 ? "persona la saltó" : "personas la saltaron"}.
        </p>
      )}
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

/* ───────────────────────── Escalas Likert ───────────────────────── */

/** Tono de marca creciente por punto de la escala (1 = claro, N = intenso). */
function pointColor(point: number, points: number): string {
  const strength = Math.round(15 + ((point - 1) / Math.max(1, points - 1)) * 85);
  return `color-mix(in oklab, var(--color-brand) ${strength}%, transparent)`;
}

function ScaleResult({
  segment,
  firstNumber,
}: {
  segment: Extract<StatsSegment, { kind: "scale" }>;
  firstNumber: number;
}) {
  const points = segment.scale.anchors.length;
  const score = segment.score;
  return (
    <Card padding="lg" tone="highlight" className="flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-bold text-brand">
            <SlidersHorizontal className="size-3.5" aria-hidden /> Escala · P{firstNumber}–P
            {firstNumber + segment.items.length - 1}
          </p>
          <h2 className="font-display text-lg font-bold leading-snug">{segment.scale.name}</h2>
        </div>
        <div className="shrink-0 text-right">
          <p className="font-display text-3xl font-extrabold tabular-nums">
            {score !== null ? formatScore(score) : "—"}
          </p>
          <p className="text-xs text-ink-muted">promedio (1 a {points})</p>
        </div>
      </div>
      {score !== null && (
        <div className="h-2.5 overflow-hidden rounded-full bg-ink/10">
          <div className="h-full rounded-full bg-brand" style={{ width: `${((score - 1) / (points - 1)) * 100}%` }} />
        </div>
      )}
      <p className="-mt-2 text-xs text-ink-muted">Ítems inversos ya recodificados · el ítem de control no suma.</p>

      <ul className="flex flex-col gap-4">
        {segment.items.map((item, i) => (
          <LikertItemResult key={item.question.id} stats={item} number={firstNumber + i} />
        ))}
      </ul>

      <ul
        className="flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-[11px] text-ink-muted"
        aria-label="Leyenda"
      >
        {segment.scale.anchors.map((anchor, i) => (
          <li key={i} className="flex items-center gap-1">
            <span aria-hidden className="size-2.5 rounded-sm" style={{ backgroundColor: pointColor(i + 1, points) }} />
            {i + 1} {anchor}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function LikertItemResult({ stats, number }: { stats: LikertStats; number: number }) {
  const points = stats.counts.length;
  const total = stats.counts.reduce((sum, c) => sum + c, 0);
  const { question } = stats;

  return (
    <li className="flex flex-col gap-1.5">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-xs font-bold tabular-nums text-ink-muted">P{number}</span>
        <p className="flex-1 text-sm font-semibold leading-snug">
          {question.prompt}
          {question.reverse && (
            <span className="ml-1.5 rounded-full bg-ink/10 px-2 py-0.5 text-[11px] font-bold text-ink-muted">
              inverso
            </span>
          )}
        </p>
        {stats.mean !== null && !question.check && (
          <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-muted">
            media {formatScore(stats.mean)}
          </span>
        )}
      </div>

      {question.check ? (
        <p className="ml-7 rounded-xl bg-skip/10 px-3 py-1.5 text-xs font-semibold">
          👀 Control: {Math.round((stats.checkPassRate ?? 0) * 100)}% marcó lo pedido
        </p>
      ) : (
        <div
          className="ml-7 flex h-4 overflow-hidden rounded-md bg-ink/10"
          role="img"
          aria-label={stats.counts
            .map((c, i) => `${question.scale.anchors[i]}: ${total ? Math.round((c / total) * 100) : 0}%`)
            .join(", ")}
        >
          {stats.counts.map((count, i) =>
            count > 0 ? (
              <div
                key={i}
                title={`${i + 1} · ${question.scale.anchors[i]}: ${count}`}
                style={{ width: `${(count / total) * 100}%`, backgroundColor: pointColor(i + 1, points) }}
              />
            ) : null,
          )}
        </div>
      )}
    </li>
  );
}
