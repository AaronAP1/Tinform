"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Search } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { Avatar, Chip, Meter, PointsPill, Sticker, buttonClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { countResponses, estimateLabel } from "@/lib/results";
import { useAppState, useSession, useSurveys } from "@/lib/store";
import { CATEGORIES, CATEGORY_EMOJI, type SurveyCategory } from "@/types/survey";

/** Catálogo de encuestas de otras personas que necesitan respuestas. */
export function ExploreScreen() {
  const { ready, user } = useSession();
  const { responses } = useAppState();
  const surveys = useSurveys();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<SurveyCategory | "Todas">("Todas");

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (
      surveys
        .filter((s) => s.status === "active")
        .filter((s) => category === "Todas" || s.category === category)
        .filter(
          (s) => !q || `${s.title} ${s.author.name} ${s.author.affiliation} ${s.category}`.toLowerCase().includes(q),
        )
        .map((s) => ({
          survey: s,
          responses: countResponses(s, responses),
          answered: responses.some((r) => r.surveyId === s.id),
          mine: s.ownerId === user?.id,
        }))
        // Primero las que más ayuda necesitan (menor % de su meta) y que aún no respondiste.
        .sort(
          (a, b) =>
            Number(a.answered) - Number(b.answered) ||
            a.responses / a.survey.targetResponses - b.responses / b.survey.targetResponses,
        )
    );
  }, [surveys, responses, user?.id, query, category]);

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 flex-col gap-3 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold tracking-tight">Explorar</h1>
            <p className="text-sm text-ink-muted">Responde y ayuda a otras investigaciones</p>
          </div>
          {user ? (
            <PointsPill points={user.points} />
          ) : (
            ready && (
              <Link href="/entrar?next=%2Fexplorar" className={buttonClass("secondary", "sm")}>
                Entrar
              </Link>
            )
          )}
        </div>
        <label className="relative">
          <span className="sr-only">Buscar encuestas</span>
          <Search
            className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-muted"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por tema, carrera o autor"
            className="h-12 w-full rounded-2xl border-2 border-line bg-surface pl-11 pr-4 text-base outline-none transition-colors placeholder:text-ink-muted/70 focus:border-brand"
          />
        </label>
        <div
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]"
          role="group"
          aria-label="Categorías"
        >
          {(["Todas", ...CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition",
                category === c ? "bg-ink text-canvas" : "bg-surface text-ink-muted ring-1 ring-line hover:text-ink",
              )}
            >
              {c === "Todas" ? c : `${CATEGORY_EMOJI[c]} ${c}`}
            </button>
          ))}
        </div>
      </header>

      <ul className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-6 pt-1">
        {list.length === 0 && (
          <li className="py-16 text-center text-ink-muted">
            <p className="text-4xl" aria-hidden>
              🤷
            </p>
            <p className="mt-2 font-semibold">No hay encuestas con ese filtro</p>
          </li>
        )}
        {list.map(({ survey, responses: count, answered, mine }) => (
          <li key={survey.id}>
            <Link
              href={`/e/${survey.id}`}
              className={cn(
                "flex flex-col gap-3 rounded-3xl bg-surface p-4 shadow-xl shadow-black/5 ring-1 ring-line transition hover:ring-brand/40",
                answered && "opacity-70",
              )}
            >
              <div className="flex items-start gap-3">
                <Sticker emoji={CATEGORY_EMOJI[survey.category]} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-1.5">
                    <Chip tone="brand" dense>
                      {survey.category}
                    </Chip>
                    {mine && <Chip dense>Tuya</Chip>}
                    {answered && (
                      <Chip tone="yes" dense>
                        <Check className="size-3" aria-hidden /> Respondida
                      </Chip>
                    )}
                  </div>
                  <h2 className="font-display text-lg font-bold leading-snug">{survey.title}</h2>
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-ink-muted">
                    <Avatar name={survey.author.name} size="xs" />
                    <span className="truncate">
                      {survey.author.name} · {survey.author.affiliation.split(" · ")[0]}
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-xs font-semibold text-ink-muted">
                {survey.questions.length} preguntas · {estimateLabel(survey.questions)}
                {survey.anonymous ? " · Anónima" : ""}
              </p>
              <Meter value={count} max={survey.targetResponses} label={`Avance de ${survey.title}`} />
            </Link>
          </li>
        ))}
        <li className="pb-2 pt-1 text-center text-xs text-ink-muted">Encuestas de ejemplo para el prototipo.</li>
      </ul>

      {user ? (
        <BottomNav />
      ) : (
        ready && (
          <div className="flex shrink-0 items-center gap-3 border-t border-line bg-surface px-5 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
            <p className="min-w-0 flex-1 text-sm font-medium leading-snug">¿Tienes tu propia investigación?</p>
            <Link href="/entrar?modo=registro" className={buttonClass("primary", "md", "shrink-0")}>
              Crear cuenta
            </Link>
          </div>
        )
      )}
    </div>
  );
}
