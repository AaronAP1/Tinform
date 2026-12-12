"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Copy, Lock, MessageCircle, Plus, UserPlus, X } from "lucide-react";

import { BottomNav } from "@/components/app/BottomNav";
import { BottomSheet } from "@/components/app/BottomSheet";
import { QrImage, copyText } from "@/components/app/QrImage";
import { Avatar, Card, Chip, ScreenFallback, Sticker, buttonClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import {
  circleInviteMessage,
  circleSizeLabel,
  pendingLabel,
  respondedLabel,
  summarizeCircle,
  type CircleSurveyProgress,
} from "@/lib/circles";
import { estimateLabel } from "@/lib/results";
import { actions, useAppState, useCircle, useSession, useSurveys } from "@/lib/store";
import { CATEGORY_EMOJI, type Circle, type SurveyRecord, type User } from "@/types/survey";

export function circleUrl(code: string): string {
  return `${window.location.origin}/c/${code}`;
}

/** Un círculo de intercambio: también es la página a la que lleva el link de invitación. */
export function CircleScreen() {
  const { code } = useParams<{ code: string }>();
  return <CircleView key={code} code={code} />;
}

function CircleView({ code }: { code: string }) {
  const circle = useCircle(code);
  const { ready, user } = useSession();
  const surveys = useSurveys();
  const { responses } = useAppState();
  const [inviteOpen, setInviteOpen] = useState(false);

  if (circle === undefined || !ready) return <ScreenFallback />;
  if (circle === null) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-5xl" aria-hidden>
          🔍
        </p>
        <h1 className="font-display text-2xl font-bold">No encontramos ese círculo</h1>
        <p className="text-ink-muted">Revisa el código o pide un link nuevo a quien te invitó.</p>
        <Link href="/circulos" className={buttonClass("primary", "lg")}>
          Ir a Círculos
        </Link>
      </div>
    );
  }

  const isMember = !!user && circle.members.some((m) => m.userId === user.id);
  const summary = summarizeCircle(circle, user?.id ?? null, surveys, responses);
  if (!isMember) return <JoinPreview circle={circle} user={user} surveysCount={summary.surveys.length} />;

  const me = summary.me!;
  const isOwner = circle.ownerId === user!.id;
  const myActive = surveys.filter(
    (s) => s.ownerId === user!.id && s.status === "active" && !circle.surveys.some((e) => e.surveyId === s.id),
  );

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/circulos" className={buttonClass("ghost", "sm")}>
          <ArrowLeft className="size-4" aria-hidden /> Círculos
        </Link>
        <span className="flex-1" />
        <button type="button" onClick={() => setInviteOpen(true)} className={buttonClass("primary", "sm")}>
          <UserPlus className="size-4" aria-hidden /> Invitar
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-1">
        <div>
          <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight">{circle.name}</h1>
          <p className="text-sm text-ink-muted">{circleSizeLabel(circle.members.length, summary.surveys.length)}</p>
        </div>

        {/* Tu parte */}
        <Card
          padding="lg"
          tone={me.upToDate && me.available > 0 ? "default" : "highlight"}
          className="flex flex-col gap-3"
        >
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-ink-muted">Tu parte</p>
              <p className="font-display text-3xl font-extrabold tabular-nums">
                {me.answered}
                <span className="text-lg text-ink-muted"> / {me.available}</span>
              </p>
            </div>
            <p className={cn("text-right text-sm font-semibold", me.upToDate ? "text-yes" : "text-brand")}>
              {me.available === 0
                ? "Aún no hay encuestas de otros"
                : me.upToDate
                  ? "¡Estás al día! 🙌"
                  : pendingLabel(summary.pending.length)}
            </p>
          </div>
          <Bar value={me.answered} max={me.available} tone={me.upToDate ? "yes" : "brand"} />
          <p className="text-xs text-ink-muted">
            Encuestas de otros miembros que respondiste. Cada respuesta válida también suma 10 puntos.
          </p>
        </Card>

        {summary.pending.length > 0 && (
          <section className="flex flex-col gap-2" aria-labelledby="te-faltan">
            <h2 id="te-faltan" className="font-display text-lg font-bold">
              Te faltan
            </h2>
            {summary.pending.map((survey) => (
              <SurveyLink key={survey.id} survey={survey} href={`/e/${survey.id}?circulo=${circle.code}`} />
            ))}
          </section>
        )}

        {/* Tus encuestas en el círculo */}
        <section className="flex flex-col gap-2" aria-labelledby="tu-encuesta">
          <h2 id="tu-encuesta" className="font-display text-lg font-bold">
            Tu encuesta en el círculo
          </h2>
          {summary.mine.map((progress) => (
            <MineRow
              key={progress.survey.id}
              progress={progress}
              onRemove={() => actions.removeSurveyFromCircle(circle.code, progress.survey.id)}
            />
          ))}
          {myActive.map((survey) => (
            <button
              key={survey.id}
              type="button"
              onClick={() => actions.addSurveyToCircle(circle.code, survey.id)}
              className="flex items-center gap-3 rounded-3xl border-2 border-dashed border-line p-3 text-left transition hover:border-brand/40"
            >
              <Plus className="size-5 shrink-0 text-brand" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Sumar «{survey.title}»</span>
                <span className="block text-xs text-ink-muted">Los miembros la verán en «Te faltan».</span>
              </span>
            </button>
          ))}
          {summary.mine.length === 0 && myActive.length === 0 && (
            <Card className="flex items-center gap-3">
              <p className="flex-1 text-sm text-ink-muted">Publica una encuesta para sumarla al círculo.</p>
              <Link href="/panel/nueva" className={buttonClass("secondary", "sm", "shrink-0")}>
                Crear
              </Link>
            </Card>
          )}
        </section>

        {/* Miembros */}
        <section className="flex flex-col gap-2" aria-labelledby="miembros">
          <h2 id="miembros" className="font-display text-lg font-bold">
            Miembros
          </h2>
          <ul className="flex flex-col divide-y divide-line rounded-3xl bg-surface px-4 ring-1 ring-line">
            {summary.members.map(({ member, answered, available, upToDate }) => (
              <li key={member.userId} className="flex items-center gap-3 py-3">
                <Avatar name={member.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {member.name}
                    {member.userId === user!.id && <span className="text-ink-muted"> (tú)</span>}
                  </p>
                  {member.userId === circle.ownerId && <p className="text-xs text-ink-muted">Creó el círculo</p>}
                </div>
                {available === 0 ? (
                  <Chip dense>Sin pendientes</Chip>
                ) : upToDate ? (
                  <Chip tone="yes" dense>
                    <Check className="size-3" aria-hidden /> Al día
                  </Chip>
                ) : (
                  <Chip dense>
                    {answered} de {available}
                  </Chip>
                )}
              </li>
            ))}
          </ul>
          <p className="flex items-start gap-2 px-1 text-xs text-ink-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            El círculo ve cuántas encuestas respondió cada quien, nunca cuáles ni qué respondió.
          </p>
        </section>

        {summary.done.length > 0 && (
          <details className="rounded-3xl bg-surface px-4 py-3 ring-1 ring-line">
            <summary className="cursor-pointer text-sm font-semibold">Ya respondiste ({summary.done.length})</summary>
            <ul className="mt-2 flex flex-col gap-1 text-sm text-ink-muted">
              {summary.done.map((survey) => (
                <li key={survey.id}>✓ {survey.title}</li>
              ))}
            </ul>
          </details>
        )}

        {!isOwner && (
          <button
            type="button"
            onClick={() => actions.leaveCircle(circle.code)}
            className={buttonClass("danger", "sm", "self-center")}
          >
            Salir del círculo
          </button>
        )}
      </div>

      <BottomNav />
      <InviteSheet circle={circle} open={inviteOpen} onClose={() => setInviteOpen(false)} />
    </div>
  );
}

/* ───────────────────────── Vista previa para unirse ───────────────────────── */

function JoinPreview({ circle, user, surveysCount }: { circle: Circle; user: User | null; surveysCount: number }) {
  const router = useRouter();
  const next = encodeURIComponent(`/c/${circle.code}`);
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center px-3 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href={user ? "/circulos" : "/"} className={buttonClass("ghost", "sm")}>
          <ArrowLeft className="size-4" aria-hidden /> Volver
        </Link>
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-8 pt-2">
        <div className="flex flex-col items-center gap-3 text-center">
          <Sticker emoji="🔁" size="lg" />
          <p className="text-sm font-semibold text-brand">Te invitaron a un círculo de intercambio</p>
          <h1 className="font-display text-[clamp(26px,7.5vw,32px)] font-extrabold leading-tight tracking-tight">
            {circle.name}
          </h1>
          <p className="text-ink-muted">{circleSizeLabel(circle.members.length, surveysCount)}</p>
          <div className="flex -space-x-2" aria-hidden>
            {circle.members.slice(0, 6).map((m) => (
              <span key={m.userId} className="rounded-full ring-2 ring-canvas">
                <Avatar name={m.name} size="sm" />
              </span>
            ))}
          </div>
        </div>

        <Card padding="lg">
          <p className="font-display font-bold">Cómo funciona</p>
          <ol className="mt-3 flex flex-col gap-2 text-sm">
            {[
              "Suma tu encuesta al círculo.",
              "Responde las encuestas de los demás (≈1 min cada una).",
              "El grupo responde la tuya, y cada quien ve quién está al día.",
            ].map((text, i) => (
              <li key={text} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
                  {i + 1}
                </span>
                {text}
              </li>
            ))}
          </ol>
          <p className="mt-3 flex items-start gap-2 text-xs text-ink-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            Nadie ve qué respondiste: solo cuántas encuestas respondiste.
          </p>
        </Card>

        {user ? (
          <button
            type="button"
            onClick={() => actions.joinCircle(circle.code)}
            className={buttonClass("primary", "lg", "w-full")}
          >
            Unirme al círculo
          </button>
        ) : (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => router.push(`/entrar?modo=registro&next=${next}`)}
              className={buttonClass("primary", "lg", "w-full")}
            >
              Crear cuenta para unirme
            </button>
            <Link href={`/entrar?modo=entrar&next=${next}`} className={buttonClass("ghost", "md", "w-full")}>
              Ya tengo cuenta
            </Link>
            <p className="text-center text-xs text-ink-muted">
              Hace falta cuenta para que el círculo sepa quién está al día.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────────────────── Piezas ───────────────────────── */

function Bar({ value, max, tone }: { value: number; max: number; tone: "brand" | "yes" }) {
  const percent = max ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-ink/10">
      <div
        className={cn("h-full rounded-full", tone === "yes" ? "bg-yes" : "bg-brand")}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

function SurveyLink({ survey, href }: { survey: SurveyRecord; href: string }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 rounded-3xl bg-surface p-4 shadow-xl shadow-black/5 ring-1 ring-line transition hover:ring-brand/40"
    >
      <Sticker emoji={CATEGORY_EMOJI[survey.category]} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-display font-bold">{survey.title}</p>
        <p className="truncate text-xs text-ink-muted">
          {survey.author.name} · {survey.questions.length} preguntas · {estimateLabel(survey.questions)}
        </p>
      </div>
      <ArrowRight className="size-5 shrink-0 text-brand" aria-hidden />
    </Link>
  );
}

function MineRow({ progress, onRemove }: { progress: CircleSurveyProgress; onRemove: () => void }) {
  return (
    <Card className="flex flex-col gap-2">
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 font-display font-bold leading-snug">{progress.survey.title}</p>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar «${progress.survey.title}» del círculo`}
          className={buttonClass("ghost", "icon", "-mr-2 -mt-2")}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <Bar value={progress.responded} max={progress.others} tone="brand" />
      <p className="text-xs font-semibold text-ink-muted">{respondedLabel(progress.responded, progress.others)}</p>
    </Card>
  );
}

function InviteSheet({ circle, open, onClose }: { circle: Circle; open: boolean; onClose: () => void }) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Invitar al círculo"
      subtitle="Comparte el link en tu grupo de tesis o de clase."
    >
      <InviteContent circle={circle} />
    </BottomSheet>
  );
}

function InviteContent({ circle }: { circle: Circle }) {
  const [url] = useState(() => circleUrl(circle.code));
  const [copied, setCopied] = useState<"link" | "message" | "error" | null>(null);
  const message = circleInviteMessage(circle, url);

  const copy = async (text: string, kind: "link" | "message") => setCopied((await copyText(text)) ? kind : "error");

  return (
    <>
      <div className="flex items-center gap-4 rounded-3xl bg-canvas p-3">
        <QrImage url={url} label={`Código QR para unirse a ${circle.name}`} />
        <div className="text-sm text-ink-muted">
          <p>
            Código: <strong className="font-mono text-ink">{circle.code}</strong>
          </p>
          <p className="mt-1">Se escanea con la cámara o se ingresa en Círculos → «Unirme con código».</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => copy(url, "link")} className={buttonClass("secondary", "md")}>
          {copied === "link" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied === "link" ? "Copiado" : "Copiar link"}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={buttonClass("secondary", "md")}
        >
          <MessageCircle className="size-4 text-yes" aria-hidden /> WhatsApp
        </a>
      </div>
      <div className="flex flex-col gap-2 rounded-3xl bg-canvas p-3">
        <p className="text-xs font-bold text-ink-muted">Mensaje listo para tu grupo</p>
        <p className="text-sm">{message}</p>
        <button
          type="button"
          onClick={() => copy(message, "message")}
          className={buttonClass("primary", "sm", "self-start")}
        >
          {copied === "message" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied === "message" ? "Copiado" : "Copiar mensaje"}
        </button>
      </div>
      {copied === "error" && (
        <p role="status" className="text-xs font-semibold text-skip">
          Tu navegador no dejó copiar: mantén presionado el texto para copiarlo.
        </p>
      )}
    </>
  );
}
