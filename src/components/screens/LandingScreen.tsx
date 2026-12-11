"use client";

import Link from "next/link";
import { ArrowRight, BarChart3, Compass, PenLine, QrCode } from "lucide-react";

import { Card, buttonClass } from "@/components/ui/primitives";
import { POINTS_PER_RESPONSE, useSession } from "@/lib/store";

const STEPS = [
  { icon: PenLine, title: "Crea en 2 minutos", text: "Preguntas Sí/No, de opciones o de texto corto, en tarjetas." },
  { icon: QrCode, title: "Comparte un link o QR", text: "Quien responde no necesita cuenta: abre y desliza." },
  { icon: BarChart3, title: "Analiza en vivo", text: "Resultados por pregunta y descarga en CSV para tu informe." },
];

/** Inicio público: dos caminos, crear (con cuenta) o responder (sin cuenta). */
export function LandingScreen() {
  const { user } = useSession();
  const createHref = user ? "/panel/nueva" : "/entrar?modo=registro&next=%2Fpanel%2Fnueva";

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="flex shrink-0 items-center justify-between px-5 pb-2 pt-[max(env(safe-area-inset-top),14px)]">
        <span className="flex items-center gap-2 font-display text-xl font-extrabold tracking-tight">
          <span
            aria-hidden
            className="grid size-8 -rotate-6 place-items-center rounded-xl bg-brand text-base text-white"
          >
            ✓
          </span>
          tinform
        </span>
        <Link href={user ? "/panel" : "/entrar?modo=entrar"} className={buttonClass("ghost", "sm")}>
          {user ? "Mi panel" : "Entrar"}
        </Link>
      </header>

      <section className="flex flex-col gap-5 px-5 pb-8 pt-3">
        <div className="flex flex-col gap-3">
          <span className="w-fit rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
            Para tesis, cursos y proyectos
          </span>
          <h1 className="font-display text-[clamp(34px,10vw,44px)] font-extrabold leading-[1.04] tracking-tight text-balance">
            Encuestas que la gente sí termina.
          </h1>
          <p className="text-[17px] leading-relaxed text-ink-muted">
            Tus preguntas en tarjetas que se responden deslizando. Menos formularios eternos, más respuestas para tu
            investigación.
          </p>
        </div>

        <DeckIllustration />

        <div className="flex flex-col gap-2">
          <Link href={createHref} className={buttonClass("primary", "lg", "w-full")}>
            Crear mi encuesta <ArrowRight className="size-5" aria-hidden />
          </Link>
          <Link href="/explorar" className={buttonClass("secondary", "lg", "w-full")}>
            <Compass className="size-5" aria-hidden /> Responder encuestas
          </Link>
        </div>
      </section>

      <section className="flex flex-col gap-3 bg-surface px-5 py-8" aria-labelledby="como-funciona">
        <h2 id="como-funciona" className="font-display text-2xl font-extrabold tracking-tight">
          Cómo funciona
        </h2>
        <ol className="flex flex-col gap-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="flex items-start gap-4 rounded-3xl bg-canvas p-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand text-white">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <p className="font-display font-bold">
                  {i + 1}. {title}
                </p>
                <p className="text-sm text-ink-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="flex flex-col gap-4 px-5 py-8">
        <Card padding="lg">
          <p className="font-display text-lg font-bold">¿Solo quieres responder?</p>
          <p className="mt-1 text-sm text-ink-muted">
            No necesitas cuenta. Si te registras, cada encuesta que respondes suma {POINTS_PER_RESPONSE} puntos y ves
            cómo respondió el resto.
          </p>
          <Link href="/e/vida-u-2026" className={buttonClass("link", "sm", "mt-2 -ml-3")}>
            Probar una encuesta de ejemplo <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Card>
        <p className="pb-[env(safe-area-inset-bottom)] text-center text-xs text-ink-muted">
          Prototipo · encuestas y resultados de ejemplo
        </p>
      </section>
    </div>
  );
}

/** El "producto" como imagen: un mazo con una tarjeta a medio deslizar. */
function DeckIllustration() {
  return (
    <div aria-hidden className="relative mx-auto h-[clamp(220px,34dvh,300px)] w-full max-w-[320px]">
      <div className="absolute inset-x-6 bottom-0 top-6 translate-y-3 scale-[0.92] rounded-card bg-surface opacity-70 shadow-xl ring-1 ring-line" />
      <div className="absolute inset-x-4 bottom-2 top-2 rotate-[7deg] rounded-card bg-surface p-5 shadow-xl shadow-black/10 ring-1 ring-line">
        <span className="rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-bold text-brand">Tecnología</span>
        <p className="mt-6 text-center text-4xl">🤖</p>
        <p className="mt-4 text-center font-display text-lg font-bold leading-snug">
          ¿Usaste IA para alguna tarea esta semana?
        </p>
        <span className="absolute left-5 top-14 -rotate-12 rounded-xl border-4 border-yes bg-surface/80 px-3 py-0.5 font-display text-2xl font-extrabold text-yes">
          SÍ
        </span>
      </div>
      <span className="absolute -left-1 bottom-6 grid size-12 place-items-center rounded-full border-2 border-no/35 bg-surface text-xl text-no shadow-lip shadow-no/35">
        ✕
      </span>
      <span className="absolute -right-1 bottom-6 grid size-12 place-items-center rounded-full bg-yes text-xl text-white shadow-lip shadow-yes/40">
        ✓
      </span>
    </div>
  );
}
