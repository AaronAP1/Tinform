"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Check, Copy, ExternalLink, Sparkles } from "lucide-react";

import { buttonClass, inputClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";

import { aiCouldNotOpen, parseAiResponse, type ImportResult } from "./importers";

const ASSISTANTS = [
  { name: "ChatGPT", href: "https://chatgpt.com/" },
  { name: "Claude", href: "https://claude.ai/new" },
  { name: "Gemini", href: "https://gemini.google.com/app" },
  { name: "Copilot", href: "https://copilot.microsoft.com/" },
];

/**
 * Ida y vuelta con la IA de la persona: 1) copiar el prompt, 2) pegarlo en su IA,
 * 3) pegar aquí la respuesta. Se usa para generar preguntas y para traer formularios.
 */
export function AiRoundTrip({
  prompt,
  sample,
  hint,
  backLabel,
  onBack,
  onParsed,
}: {
  prompt: string;
  /** Respuesta de ejemplo para probar sin salir de la app. */
  sample: string;
  /** Nota extra bajo el paso 2. */
  hint?: ReactNode;
  backLabel: string;
  onBack: () => void;
  onParsed: (result: ImportResult) => void;
}) {
  const answerId = useId();
  const promptRef = useRef<HTMLTextAreaElement>(null);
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
    if (aiCouldNotOpen(answer)) {
      setError(
        "Tu IA no pudo abrir el formulario. Mándale capturas de pantalla del formulario (o su texto) en ese mismo chat y pega aquí su nueva respuesta. También puedes usar «Pegar texto».",
      );
      return;
    }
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
        {hint ?? (
          <p className="text-xs text-ink-muted">
            O cualquier otra. No incluyas datos personales de participantes en el chat.
          </p>
        )}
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
          <button type="button" onClick={() => setAnswer(sample)} className={buttonClass("link", "sm", "-ml-3")}>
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

      <button type="button" onClick={onBack} className={buttonClass("ghost", "sm", "-ml-3 self-start")}>
        <ArrowLeft className="size-4" aria-hidden /> {backLabel}
      </button>
    </>
  );
}
