"use client";

import { useId, useRef, useState } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, Sparkles, Wand2 } from "lucide-react";

import { BottomSheet } from "@/components/app/BottomSheet";
import { buttonClass, inputClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { ANCHOR_PRESETS } from "@/lib/scales";

import { AI_TYPES, SAMPLE_AI_RESPONSE, buildAiPrompt, type AiBrief, type AiQuestionType } from "./aiPrompt";
import { Switch, Toggle } from "./controls";
import { ImportPreview } from "./ImportSheet";
import { parseAiResponse, type ImportResult } from "./importers";

const COUNTS = [5, 8, 12, 15];
const ASSISTANTS = [
  { name: "ChatGPT", href: "https://chatgpt.com/" },
  { name: "Claude", href: "https://claude.ai/new" },
  { name: "Gemini", href: "https://gemini.google.com/app" },
  { name: "Copilot", href: "https://copilot.microsoft.com/" },
];

/**
 * "Trae tu propia IA": 1) describes el estudio, 2) copias el prompt a la IA que
 * prefieras, 3) pegas su respuesta y revisas las preguntas antes de agregarlas.
 */
export function AiSheet({
  open,
  onClose,
  onImport,
  defaultObjective,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (result: ImportResult) => void;
  defaultObjective: string;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Generar con IA"
      subtitle="Con la IA que prefieras: ChatGPT, Claude, Gemini, Copilot…"
    >
      <AiFlow onImport={onImport} defaultObjective={defaultObjective} />
    </BottomSheet>
  );
}

function AiFlow({
  onImport,
  defaultObjective,
}: {
  onImport: (result: ImportResult) => void;
  defaultObjective: string;
}) {
  const [step, setStep] = useState<"brief" | "answer">("brief");
  const [brief, setBrief] = useState<AiBrief>({
    objective: defaultObjective,
    audience: "",
    count: 8,
    types: ["si_no", "opciones", "escala"],
    scale: "auto",
    reverseItems: true,
    tone: "cercano",
  });
  const [result, setResult] = useState<ImportResult | null>(null);

  if (result)
    return <ImportPreview result={result} onBack={() => setResult(null)} onConfirm={() => onImport(result)} />;

  return (
    <>
      <ol className="flex items-center gap-2 text-xs font-bold" aria-label="Pasos">
        {["Describe tu estudio", "Copia y pega"].map((label, i) => {
          const active = (step === "brief" ? 0 : 1) === i;
          return (
            <li key={label} className={cn("flex items-center gap-1.5", active ? "text-brand" : "text-ink-muted")}>
              <span
                className={cn(
                  "grid size-5 place-items-center rounded-full text-[11px]",
                  active ? "bg-brand text-white" : "bg-ink/10",
                )}
              >
                {i + 1}
              </span>
              {label}
              {i === 0 && <span className="ml-1 h-px w-6 bg-line" aria-hidden />}
            </li>
          );
        })}
      </ol>
      {step === "brief" ? (
        <BriefForm brief={brief} onChange={setBrief} onNext={() => setStep("answer")} />
      ) : (
        <AnswerStep brief={brief} onBack={() => setStep("brief")} onParsed={setResult} />
      )}
    </>
  );
}

/* ───────────────────────── Paso 1 · Describe tu estudio ───────────────────────── */

function BriefForm({
  brief,
  onChange,
  onNext,
}: {
  brief: AiBrief;
  onChange: (b: AiBrief) => void;
  onNext: () => void;
}) {
  const objectiveId = useId();
  const audienceId = useId();
  const set = (patch: Partial<AiBrief>) => onChange({ ...brief, ...patch });
  const toggleType = (type: AiQuestionType) =>
    set({ types: brief.types.includes(type) ? brief.types.filter((t) => t !== type) : [...brief.types, type] });
  const ready = brief.objective.trim().length >= 15 && brief.types.length > 0;

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={objectiveId} className="text-sm font-semibold">
          ¿Qué quieres investigar?
        </label>
        <textarea
          id={objectiveId}
          value={brief.objective}
          onChange={(e) => set({ objective: e.target.value })}
          rows={3}
          maxLength={400}
          placeholder="Ej: Conocer cómo el uso de redes sociales antes de dormir afecta el descanso de estudiantes de primer año."
          className={cn(inputClass, "resize-none")}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={audienceId} className="text-sm font-semibold">
          ¿Quiénes van a responder? <span className="font-normal text-ink-muted">(opcional)</span>
        </label>
        <input
          id={audienceId}
          value={brief.audience}
          onChange={(e) => set({ audience: e.target.value })}
          maxLength={120}
          placeholder="Ej: estudiantes de universidades públicas de Lima"
          className={inputClass}
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Cantidad de preguntas</legend>
        <div className="flex flex-wrap gap-2">
          {COUNTS.map((count) => (
            <Toggle key={count} selected={brief.count === count} onClick={() => set({ count })}>
              ~{count}
            </Toggle>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Tipos de pregunta</legend>
        <div className="flex flex-wrap gap-2">
          {AI_TYPES.map((type) => (
            <Toggle key={type.id} selected={brief.types.includes(type.id)} onClick={() => toggleType(type.id)}>
              {type.label}
            </Toggle>
          ))}
        </div>
      </fieldset>

      {brief.types.includes("escala") && (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">Opciones de la escala</legend>
            <div className="flex flex-wrap gap-2">
              <Toggle selected={brief.scale === "auto"} onClick={() => set({ scale: "auto" })}>
                Que la IA elija
              </Toggle>
              {ANCHOR_PRESETS.map((preset) => (
                <Toggle key={preset.id} selected={brief.scale === preset.id} onClick={() => set({ scale: preset.id })}>
                  {preset.label}
                </Toggle>
              ))}
            </div>
          </fieldset>
          <Switch
            checked={brief.reverseItems}
            onChange={(reverseItems) => set({ reverseItems })}
            title="Incluir ítems inversos"
            description="Ayudan a detectar a quien marca lo mismo en todo."
          />
        </>
      )}

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Tono</legend>
        <div className="flex flex-wrap gap-2">
          <Toggle selected={brief.tone === "cercano"} onClick={() => set({ tone: "cercano" })}>
            Cercano (público joven)
          </Toggle>
          <Toggle selected={brief.tone === "formal"} onClick={() => set({ tone: "formal" })}>
            Formal (académico)
          </Toggle>
        </div>
      </fieldset>

      <button type="button" disabled={!ready} onClick={onNext} className={buttonClass("primary", "lg", "w-full")}>
        <Wand2 className="size-5" aria-hidden /> Crear mi prompt
      </button>
      {!ready && (
        <p className="-mt-2 text-center text-xs text-ink-muted">
          Cuenta tu objetivo en al menos una frase y elige un tipo.
        </p>
      )}
    </>
  );
}

/* ───────────────────────── Paso 2 · Copia el prompt, pega la respuesta ───────────────────────── */

function AnswerStep({
  brief,
  onBack,
  onParsed,
}: {
  brief: AiBrief;
  onBack: () => void;
  onParsed: (result: ImportResult) => void;
}) {
  const answerId = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const prompt = buildAiPrompt(brief);
  const [copied, setCopied] = useState<"idle" | "ok" | "manual">("idle");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);

  const copy = async () => {
    haptic();
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied("ok");
    } catch {
      // Sin permiso de portapapeles: dejamos el texto seleccionado para copiarlo a mano.
      promptRef.current?.focus();
      promptRef.current?.select();
      setCopied("manual");
    }
  };

  const review = () => {
    const result = parseAiResponse(answer);
    if (result.items.length === 0) {
      setError(
        "No encontramos preguntas en la respuesta. Copia la respuesta completa de la IA, incluido el bloque JSON.",
      );
      return;
    }
    setError(null);
    onParsed(result);
  };

  return (
    <>
      <section className="flex flex-col gap-2" aria-labelledby="paso-copiar">
        <h3 id="paso-copiar" className="text-sm font-bold">
          1 · Copia este prompt
        </h3>
        <textarea
          ref={promptRef}
          readOnly
          value={prompt}
          rows={6}
          aria-label="Prompt para la IA"
          className={cn(inputClass, "resize-none bg-canvas font-mono text-xs leading-relaxed text-ink-muted")}
        />
        <button type="button" onClick={copy} className={buttonClass(copied === "ok" ? "secondary" : "primary", "md")}>
          {copied === "ok" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied === "ok" ? "¡Copiado!" : "Copiar prompt"}
        </button>
        {copied === "manual" && (
          <p role="status" className="text-xs font-semibold text-skip">
            Tu navegador no dejó copiar automáticamente: el texto quedó seleccionado, cópialo con Ctrl/⌘ + C.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="paso-ia">
        <h3 id="paso-ia" className="text-sm font-bold">
          2 · Pégalo en tu IA
        </h3>
        <div className="flex flex-wrap gap-2">
          {ASSISTANTS.map((assistant) => (
            <a
              key={assistant.name}
              href={assistant.href}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClass("secondary", "sm")}
            >
              {assistant.name} <ExternalLink className="size-3.5" aria-hidden />
            </a>
          ))}
        </div>
        <p className="text-xs text-ink-muted">
          O cualquier otra. No incluyas datos personales de participantes en el chat.
        </p>
      </section>

      <section className="flex flex-col gap-2" aria-labelledby="paso-pegar">
        <h3 id="paso-pegar" className="text-sm font-bold">
          3 · Pega aquí su respuesta completa
        </h3>
        <label htmlFor={answerId} className="sr-only">
          Respuesta de la IA
        </label>
        <textarea
          id={answerId}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          rows={6}
          placeholder={'```json\n{ "titulo": "…", "preguntas": [ … ] }\n```'}
          className={cn(inputClass, "resize-none font-mono text-sm leading-relaxed")}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setAnswer(SAMPLE_AI_RESPONSE)}
            className={buttonClass("link", "sm", "-ml-3")}
          >
            <Sparkles className="size-4" aria-hidden /> Usar una respuesta de ejemplo
          </button>
          <button type="button" disabled={!answer.trim()} onClick={review} className={buttonClass("primary", "md")}>
            Revisar preguntas
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm font-semibold text-no">
            {error}
          </p>
        )}
      </section>

      <button type="button" onClick={onBack} className={buttonClass("ghost", "sm", "self-start -ml-3")}>
        <ArrowLeft className="size-4" aria-hidden /> Cambiar lo que pedí
      </button>
    </>
  );
}
