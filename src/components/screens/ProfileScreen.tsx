"use client";

import { useRouter } from "next/navigation";
import { LogOut, Star } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { Avatar, Card, Chip, ScreenFallback, buttonClass } from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { isValidResponse } from "@/lib/quality";
import { POINTS_PER_RESPONSE, actions, useAppState, useSurveys } from "@/lib/store";

const dateFormat = new Intl.DateTimeFormat("es", { day: "numeric", month: "short" });

/** Perfil: datos de la cuenta, puntos y su historial. */
export function ProfileScreen() {
  const { ready, user } = useRequireUser();
  const router = useRouter();
  const surveys = useSurveys();
  const { responses } = useAppState();

  if (!ready || !user) return <ScreenFallback />;

  const history = responses
    .filter((r) => r.respondentId === user.id && isValidResponse(r))
    .map((r) => ({ response: r, survey: surveys.find((s) => s.id === r.surveyId) }))
    .filter(({ survey }) => survey && survey.ownerId !== user.id)
    .sort((a, b) => b.response.submittedAt - a.response.submittedAt);
  const earned = history.length * POINTS_PER_RESPONSE;
  const initial = user.points - earned;

  return (
    <div className="flex h-full flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-[max(env(safe-area-inset-top),20px)]">
        <div className="flex flex-col items-center gap-2 text-center">
          <Avatar name={user.name} size="lg" />
          <h1 className="font-display text-2xl font-extrabold">{user.name}</h1>
          <p className="text-sm text-ink-muted">
            {user.career} · {user.university}
          </p>
          <div className="flex flex-wrap justify-center gap-1.5">
            <Chip>{user.role}</Chip>
            <Chip>{user.email}</Chip>
          </div>
        </div>

        <Card padding="lg" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <p className="font-semibold">Tus puntos</p>
            <p className="flex items-center gap-1.5 font-display text-3xl font-extrabold tabular-nums">
              <Star className="size-6 fill-skip text-skip" aria-hidden /> {user.points}
            </p>
          </div>
          <p className="text-sm text-ink-muted">
            Cada respuesta válida a una encuesta de otra persona suma {POINTS_PER_RESPONSE}. Las marcadas por calidad no
            suman.
          </p>
          <ul className="flex flex-col divide-y divide-line">
            {history.slice(0, 20).map(({ response, survey }) => (
              <li key={response.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 truncate">{survey!.title}</span>
                <span className="shrink-0 text-ink-muted">
                  {dateFormat.format(response.submittedAt)} ·{" "}
                  <span className="font-semibold text-ink">+{POINTS_PER_RESPONSE}</span>
                </span>
              </li>
            ))}
            {initial > 0 && (
              <li className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="text-ink-muted">Saldo inicial (cuenta de ejemplo)</span>
                <span className="font-semibold">+{initial}</span>
              </li>
            )}
            {history.length === 0 && initial <= 0 && (
              <li className="py-2 text-sm text-ink-muted">Todavía no sumaste puntos.</li>
            )}
          </ul>
        </Card>

        <button
          type="button"
          onClick={() => {
            actions.signOut();
            router.replace("/");
          }}
          className={buttonClass("secondary", "md")}
        >
          <LogOut className="size-4" aria-hidden /> Cerrar sesión
        </button>
      </div>
      <BottomNav />
    </div>
  );
}
