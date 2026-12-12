"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Lock, Plus, Users } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { Card, Chip, ScreenFallback, Sticker, buttonClass, inputClass } from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { circleSizeLabel, pendingLabel, summarizeCircle } from "@/lib/circles";
import { actions, useAppState, useCircles, useSurveys } from "@/lib/store";

/** Saca el código de un link (/c/codigo) o lo toma tal cual. */
function codeFrom(input: string): string {
  const text = input.trim().toLowerCase();
  const match = text.match(/\/c\/([a-z0-9-]+)/);
  return (match ? match[1] : text).replace(/[^a-z0-9-]/g, "");
}

/** Mis círculos de intercambio: crear, unirse con código y ver pendientes. */
export function CirclesScreen() {
  const { ready, user } = useRequireUser();
  const router = useRouter();
  const circles = useCircles();
  const surveys = useSurveys();
  const { responses } = useAppState();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");

  if (!ready || !user) return <ScreenFallback />;

  const mine = circles
    .filter((circle) => circle.members.some((m) => m.userId === user.id))
    .map((circle) => ({ circle, summary: summarizeCircle(circle, user.id, surveys, responses) }));

  const create = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 3) return;
    const created = actions.createCircle(name);
    if (created) router.push(`/c/${created}`);
  };

  const join = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = codeFrom(code);
    if (parsed) router.push(`/c/${parsed}`);
  };

  return (
    <div className="flex h-full flex-col">
      <header className="shrink-0 px-5 pb-3 pt-[max(env(safe-area-inset-top),16px)]">
        <h1 className="font-display text-2xl font-extrabold tracking-tight">Círculos</h1>
        <p className="text-sm text-ink-muted">
          Tú respondes sus encuestas y el grupo responde la tuya, con un balance a la vista.
        </p>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6">
        {mine.length > 0 ? (
          <section className="flex flex-col gap-3" aria-label="Mis círculos">
            {mine.map(({ circle, summary }) => (
              <Link
                key={circle.id}
                href={`/c/${circle.code}`}
                className="flex items-center gap-3 rounded-3xl bg-surface p-4 shadow-xl shadow-black/5 ring-1 ring-line transition hover:ring-brand/40"
              >
                <Sticker emoji="🔁" size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display font-bold">{circle.name}</p>
                  <p className="text-xs text-ink-muted">
                    {circleSizeLabel(circle.members.length, summary.surveys.length)}
                  </p>
                </div>
                {summary.pending.length > 0 ? (
                  <Chip tone="brand" dense>
                    {pendingLabel(summary.pending.length)}
                  </Chip>
                ) : (
                  <Chip tone="yes" dense>
                    <Check className="size-3" aria-hidden /> Al día
                  </Chip>
                )}
              </Link>
            ))}
          </section>
        ) : (
          <Card padding="xl" className="flex flex-col items-center gap-3 text-center">
            <Sticker emoji="🔁" size="lg" />
            <p className="font-display text-lg font-bold">Aún no estás en ningún círculo</p>
            <p className="text-sm text-ink-muted">
              Si en tu grupo de WhatsApp se pasan encuestas («respondo la tuya si respondes la mía»), créenlo aquí: cada
              quien ve qué le falta y quién está al día.
            </p>
            <Link href="/c/tesis-uc" className={buttonClass("link", "sm")}>
              Ver el círculo de ejemplo <ArrowRight className="size-4" aria-hidden />
            </Link>
          </Card>
        )}

        <Card padding="lg" className="flex flex-col gap-3">
          <p className="flex items-center gap-2 font-display font-bold">
            <Plus className="size-5 text-brand" aria-hidden /> Crear un círculo
          </p>
          <form onSubmit={create} className="flex gap-2">
            <label className="sr-only" htmlFor="circle-name">
              Nombre del círculo
            </label>
            <input
              id="circle-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Ej: Tesistas Psicología 2026"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={name.trim().length < 3}
              className={buttonClass("primary", "md", "shrink-0")}
            >
              Crear
            </button>
          </form>
        </Card>

        <Card padding="lg" className="flex flex-col gap-3">
          <p className="flex items-center gap-2 font-display font-bold">
            <Users className="size-5 text-brand" aria-hidden /> Unirme con código o link
          </p>
          <form onSubmit={join} className="flex gap-2">
            <label className="sr-only" htmlFor="circle-code">
              Código o link del círculo
            </label>
            <input
              id="circle-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoCapitalize="off"
              placeholder="tesis-uc o el link"
              className={inputClass}
            />
            <button type="submit" disabled={!codeFrom(code)} className={buttonClass("secondary", "md", "shrink-0")}>
              Ir
            </button>
          </form>
        </Card>

        <p className="flex items-start gap-2 px-1 text-xs text-ink-muted">
          <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          En un círculo se ve cuántas encuestas respondió cada miembro, nunca cuáles ni qué respondió. Responder sigue
          sumando 10 puntos por respuesta válida.
        </p>
      </div>

      <BottomNav />
    </div>
  );
}
