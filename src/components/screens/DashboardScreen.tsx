"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, Compass, LogOut, PencilLine, Plus, Share2 } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { ShareSheet } from "@/components/app/ShareSheet";
import {
  Avatar,
  Card,
  Meter,
  PointsPill,
  ScreenFallback,
  StatusChip,
  Sticker,
  buttonClass,
} from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { countResponses, estimateLabel } from "@/lib/results";
import { POINTS_PER_RESPONSE, actions, useAppState, useSurveys } from "@/lib/store";
import { CATEGORY_EMOJI, type SurveyRecord } from "@/types/survey";

/** Vista principal de quien crea encuestas. */
export function DashboardScreen() {
  const { ready, user } = useRequireUser();
  const router = useRouter();
  const surveys = useSurveys();
  const { responses } = useAppState();
  const [sharing, setSharing] = useState<SurveyRecord | null>(null);

  const mine = useMemo(
    () =>
      surveys
        .filter((s) => s.ownerId === user?.id)
        .map((s) => ({ survey: s, responses: countResponses(s, responses) }))
        // Activas primero, luego borradores y cerradas.
        .sort((a, b) => order(a.survey) - order(b.survey) || b.survey.createdAt - a.survey.createdAt),
    [surveys, responses, user?.id],
  );

  if (!ready || !user) return <ScreenFallback />;

  const totalResponses = mine.reduce((sum, item) => sum + item.responses, 0);
  const active = mine.filter((item) => item.survey.status === "active").length;
  const firstName = user.name.split(" ")[0];

  return (
    <div className="flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-3 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <Avatar name={user.name} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-xl font-extrabold leading-tight">Hola, {firstName} 👋</h1>
          <p className="truncate text-sm text-ink-muted">
            {user.career} · {user.university}
          </p>
        </div>
        <PointsPill points={user.points} />
        <button
          type="button"
          onClick={() => {
            actions.signOut();
            router.replace("/");
          }}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className={buttonClass("ghost", "icon")}
        >
          <LogOut className="size-5" aria-hidden />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6">
        <dl className="grid grid-cols-3 gap-2">
          <Kpi label="Respuestas" value={totalResponses} />
          <Kpi label="Activas" value={active} />
          <Kpi label="Encuestas" value={mine.length} />
        </dl>

        <section className="flex flex-col gap-3" aria-labelledby="mis-encuestas">
          <div className="flex items-center justify-between">
            <h2 id="mis-encuestas" className="font-display text-lg font-bold">
              Mis encuestas
            </h2>
            {mine.length > 0 && (
              <Link href="/panel/nueva" className={buttonClass("link", "sm")}>
                <Plus className="size-4" aria-hidden /> Nueva
              </Link>
            )}
          </div>

          {mine.length === 0 ? (
            <Card padding="xl" className="flex flex-col items-center gap-3 text-center">
              <Sticker emoji="🧪" size="lg" />
              <p className="font-display text-lg font-bold">Aún no tienes encuestas</p>
              <p className="text-sm text-ink-muted">
                Crea una en 2 minutos: escribe tus preguntas, elige si son Sí/No, opciones o texto, y comparte el link.
              </p>
              <Link href="/panel/nueva" className={buttonClass("primary", "lg", "mt-1 w-full")}>
                <Plus className="size-5" aria-hidden /> Crear mi primera encuesta
              </Link>
              <div className="flex flex-wrap justify-center gap-1">
                <Link href="/panel/nueva?ia=1" className={buttonClass("link", "sm")}>
                  Generar con IA
                </Link>
                <Link href="/panel/nueva?importar=1" className={buttonClass("link", "sm")}>
                  Importar de Google Forms u otro
                </Link>
                <Link href="/panel/nueva?plantilla=1" className={buttonClass("link", "sm")}>
                  Usar una plantilla
                </Link>
              </div>
            </Card>
          ) : (
            mine.map(({ survey, responses: count }) => (
              <Card key={survey.id} className="flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <Sticker emoji={CATEGORY_EMOJI[survey.category]} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <StatusChip status={survey.status} />
                      <span className="text-xs text-ink-muted">
                        {survey.questions.length} preguntas · {estimateLabel(survey.questions)}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold leading-snug">{survey.title}</h3>
                  </div>
                </div>
                {survey.status === "draft" ? (
                  <Link href={`/panel/nueva?editar=${survey.id}`} className={buttonClass("secondary", "md", "w-full")}>
                    <PencilLine className="size-4" aria-hidden /> Continuar editando
                  </Link>
                ) : (
                  <>
                    <Meter value={count} max={survey.targetResponses} label={`Avance de ${survey.title}`} />
                    <div className="grid grid-cols-2 gap-2">
                      <Link href={`/panel/${survey.id}`} className={buttonClass("secondary", "md")}>
                        <BarChart3 className="size-4" aria-hidden /> Resultados
                      </Link>
                      <button type="button" onClick={() => setSharing(survey)} className={buttonClass("primary", "md")}>
                        <Share2 className="size-4" aria-hidden /> Compartir
                      </button>
                    </div>
                  </>
                )}
              </Card>
            ))
          )}
        </section>

        <Card tone="warm" className="flex items-center gap-3">
          <span className="text-3xl" aria-hidden>
            🤝
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">¿Quieres más respuestas?</p>
            <p className="text-sm text-ink-muted">
              Responde encuestas de otras personas: cada una suma {POINTS_PER_RESPONSE} puntos y hace comunidad.
            </p>
          </div>
          <Link href="/explorar" aria-label="Explorar encuestas" className={buttonClass("secondary", "icon")}>
            <Compass className="size-5" aria-hidden />
          </Link>
        </Card>
      </div>

      <BottomNav />
      <ShareSheet survey={sharing} open={sharing !== null} onClose={() => setSharing(null)} />
    </div>
  );
}

function order(survey: SurveyRecord): number {
  return { active: 0, draft: 1, closed: 2 }[survey.status];
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col rounded-2xl bg-surface p-3 ring-1 ring-line">
      <dt className="order-2 text-xs font-medium text-ink-muted">{label}</dt>
      <dd className="order-1 font-display text-2xl font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}
