"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Star } from "lucide-react";

import { buttonClass, inputClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { POINTS_PER_RESPONSE, actions, useAppState, useSession, useSurveyRecord } from "@/lib/store";
import { CATEGORIES, CATEGORY_EMOJI, type SurveyCategory, type UserRole } from "@/types/survey";

const ROLES: UserRole[] = ["Estudiante", "Docente", "Investigador/a"];

/** Solo rutas internas: evita redirecciones abiertas con ?next=. */
function safeNext(value: string | null): string {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : "/panel";
}

/** Registro (con más datos de perfil) e inicio de sesión. Crear encuestas exige cuenta. */
export function AuthScreen() {
  const params = useSearchParams();
  const router = useRouter();
  const next = safeNext(params.get("next"));
  const fromSurvey = useSurveyRecord(params.get("desde") ?? undefined);
  const { ready, user } = useSession();
  const { responses } = useAppState();
  const guestResponses = responses.filter((r) => r.respondentId === null).length;

  const [mode, setMode] = useState<"registro" | "entrar">(params.get("modo") === "entrar" ? "entrar" : "registro");
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");

  // Con sesión iniciada no hay nada que hacer aquí.
  useEffect(() => {
    if (ready && user) router.replace(next);
  }, [ready, user, next, router]);

  const switchMode = (value: "registro" | "entrar") => {
    setMode(value);
    setNotice(null);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center px-3 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href={fromSurvey ? `/e/${fromSurvey.id}` : "/"} className={buttonClass("ghost", "sm")}>
          <ArrowLeft className="size-4" aria-hidden />
          Volver
        </Link>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-8 pt-2">
        <div>
          <h1 className="font-display text-[clamp(28px,8vw,32px)] font-extrabold leading-tight tracking-tight">
            {mode === "registro" ? "Crea tu cuenta" : "Hola de nuevo"}
          </h1>
          <p className="mt-1 text-ink-muted">
            {mode === "registro"
              ? "La necesitas para publicar encuestas y ver tus resultados. Responder siempre es sin cuenta."
              : "Entra para ver tu panel y tus encuestas."}
          </p>
        </div>

        {fromSurvey && (
          <p className="flex items-start gap-2 rounded-2xl bg-skip/15 p-3 text-sm font-medium leading-snug">
            <Star className="mt-0.5 size-4 shrink-0 fill-skip text-skip" aria-hidden />
            <span>
              ¡Gracias por responder «{fromSurvey.title}»!{" "}
              {guestResponses > 0 && `Al entrar sumas ${guestResponses * POINTS_PER_RESPONSE} puntos a tu perfil.`}
            </span>
          </p>
        )}

        <div className="grid grid-cols-2 rounded-2xl bg-ink/5 p-1" role="tablist" aria-label="Tipo de acceso">
          {(["registro", "entrar"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={mode === value}
              onClick={() => switchMode(value)}
              className={cn(
                "h-10 rounded-xl text-sm font-bold transition",
                mode === value ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink",
              )}
            >
              {value === "registro" ? "Crear cuenta" : "Iniciar sesión"}
            </button>
          ))}
        </div>

        {notice && (
          <p role="status" className="rounded-2xl bg-brand/10 p-3 text-sm font-medium text-brand">
            {notice}
          </p>
        )}

        {mode === "registro" ? (
          <SignUpForm
            key={email}
            initialEmail={email}
            onDone={() => router.replace(next)}
            onExists={(value) => {
              setEmail(value);
              setMode("entrar");
              setNotice("Ya existe una cuenta con ese correo. Inicia sesión.");
            }}
          />
        ) : (
          <SignInForm
            email={email}
            onEmailChange={setEmail}
            onDone={() => router.replace(next)}
            onUnknown={() => {
              setMode("registro");
              setNotice("No encontramos una cuenta con ese correo. Créala en un minuto.");
            }}
          />
        )}

        <div className="flex items-center gap-3 text-xs font-semibold text-ink-muted">
          <span className="h-px flex-1 bg-line" /> o <span className="h-px flex-1 bg-line" />
        </div>
        <button
          type="button"
          onClick={() => {
            actions.signInDemo();
            router.replace(next);
          }}
          className={buttonClass("secondary", "md", "w-full")}
        >
          Entrar con la cuenta demo (Valeria · Psicología)
        </button>
        <p className="text-center text-xs text-ink-muted">
          Prototipo: no se envían correos ni se piden contraseñas. Todo se guarda solo en este navegador.
        </p>
      </div>
    </div>
  );
}

function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children(id)}
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );
}

function SignUpForm({
  initialEmail,
  onDone,
  onExists,
}: {
  initialEmail: string;
  onDone: () => void;
  onExists: (email: string) => void;
}) {
  const [form, setForm] = useState({
    name: "",
    email: initialEmail,
    university: "",
    career: "",
    role: "Estudiante" as UserRole,
    interests: [] as SurveyCategory[],
    terms: false,
  });
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.name.trim() || !form.university.trim() || !form.career.trim()) {
      return setError("Completa nombre, universidad y carrera.");
    }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("Revisa tu correo.");
    if (!form.terms) return setError("Acepta los términos para continuar.");
    const result = actions.signUp({
      name: form.name.trim(),
      email: form.email,
      university: form.university.trim(),
      career: form.career.trim(),
      role: form.role,
      interests: form.interests,
    });
    if (!result.ok) return onExists(form.email);
    onDone();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Field label="Nombre y apellido">
        {(id) => (
          <input
            id={id}
            autoComplete="name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <Field label="Correo" hint="Mejor el institucional: da confianza a quien responde.">
        {(id) => (
          <input
            id={id}
            type="email"
            autoComplete="email"
            inputMode="email"
            value={form.email}
            onChange={(e) => set("email", e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Universidad">
          {(id) => (
            <input
              id={id}
              autoComplete="organization"
              value={form.university}
              onChange={(e) => set("university", e.target.value)}
              className={inputClass}
            />
          )}
        </Field>
        <Field label="Carrera">
          {(id) => (
            <input id={id} value={form.career} onChange={(e) => set("career", e.target.value)} className={inputClass} />
          )}
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Soy</legend>
        <div className="flex flex-wrap gap-2">
          {ROLES.map((role) => (
            <ChoiceChip key={role} selected={form.role === role} onClick={() => set("role", role)}>
              {role}
            </ChoiceChip>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Temas que te interesan</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <ChoiceChip
              key={c}
              selected={form.interests.includes(c)}
              onClick={() =>
                set(
                  "interests",
                  form.interests.includes(c) ? form.interests.filter((i) => i !== c) : [...form.interests, c],
                )
              }
            >
              {CATEGORY_EMOJI[c]} {c}
            </ChoiceChip>
          ))}
        </div>
        <p className="text-xs text-ink-muted">Los usamos para recomendarte encuestas para responder.</p>
      </fieldset>

      <label className="flex cursor-pointer items-start gap-3 text-sm leading-snug text-ink-muted">
        <input
          type="checkbox"
          checked={form.terms}
          onChange={(e) => set("terms", e.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-brand"
        />
        Acepto los términos de uso y me comprometo a usar los datos solo con fines académicos.
      </label>

      {error && (
        <p role="alert" className="text-sm font-semibold text-no">
          {error}
        </p>
      )}
      <button type="submit" className={buttonClass("primary", "lg", "w-full")}>
        Crear cuenta
      </button>
    </form>
  );
}

function SignInForm({
  email,
  onEmailChange,
  onDone,
  onUnknown,
}: {
  email: string;
  onEmailChange: (email: string) => void;
  onDone: () => void;
  onUnknown: () => void;
}) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (actions.signIn(email)) onDone();
    else onUnknown();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Correo">
        {(id) => (
          <input
            id={id}
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            className={inputClass}
          />
        )}
      </Field>
      <button type="submit" className={buttonClass("primary", "lg", "w-full")}>
        Continuar
      </button>
    </form>
  );
}

function ChoiceChip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "h-9 rounded-full px-3.5 text-sm font-semibold transition",
        selected ? "bg-brand text-white" : "bg-surface text-ink-muted ring-1 ring-line hover:text-ink",
      )}
    >
      {children}
    </button>
  );
}
