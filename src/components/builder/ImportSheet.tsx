"use client";

import { useId, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  ClipboardPaste,
  FileUp,
  Hand,
  ListChecks,
  PenLine,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";

import { BottomSheet } from "@/components/app/BottomSheet";
import { buttonClass, inputClass } from "@/components/ui/primitives";
import { cn } from "@/lib/cn";

import { cardCount, type DraftItem } from "./draft";
import { SAMPLE_PASTE, parseQualtrics, parseQuestionsText, type ImportResult } from "./importers";

type Source = "texto" | "qualtrics";

/** Importar preguntas de un formulario existente, con vista previa antes de agregarlas. */
export function ImportSheet({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (result: ImportResult) => void;
}) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="Importar preguntas"
      subtitle="Trae las preguntas de un formulario que ya tienes."
    >
      <ImportFlow onImport={onImport} />
    </BottomSheet>
  );
}

function ImportFlow({ onImport }: { onImport: (result: ImportResult) => void }) {
  const textId = useId();
  const [source, setSource] = useState<Source>("texto");
  const [text, setText] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const accept = (next: ImportResult) => {
    if (next.items.length === 0) {
      setError("No encontramos preguntas. Revisa que el texto incluya las preguntas con sus opciones.");
      return;
    }
    setError(null);
    setResult(next);
  };

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      accept(parseQualtrics(await file.text()));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No pudimos leer el archivo.");
    }
  };

  if (result)
    return <ImportPreview result={result} onBack={() => setResult(null)} onConfirm={() => onImport(result)} />;

  return (
    <>
      <div className="grid grid-cols-2 rounded-2xl bg-ink/5 p-1" role="tablist" aria-label="Origen">
        {(
          [
            ["texto", "Pegar texto"],
            ["qualtrics", "Archivo Qualtrics"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={source === value}
            onClick={() => {
              setSource(value);
              setError(null);
            }}
            className={cn(
              "h-10 rounded-xl text-sm font-bold transition",
              source === value ? "bg-surface text-ink shadow-sm" : "text-ink-muted hover:text-ink",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {source === "texto" ? (
        <>
          <ul className="flex flex-col gap-2 text-sm text-ink-muted">
            <li className="flex gap-2">
              <span aria-hidden>📝</span>
              <span>
                <strong className="text-ink">Google Forms o Microsoft Forms:</strong> abre la vista previa del
                formulario, selecciona todo (Ctrl/⌘ + A), copia y pega aquí.
              </span>
            </li>
            <li className="flex gap-2">
              <span aria-hidden>📄</span>
              <span>
                <strong className="text-ink">Word o PDF:</strong> copia las preguntas con sus opciones. Si hay una
                escala, incluye su leyenda («1 = Nunca, 2 = Casi nunca…»).
              </span>
            </li>
          </ul>
          <label htmlFor={textId} className="sr-only">
            Texto del formulario
          </label>
          <textarea
            id={textId}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={8}
            placeholder={
              "¿Cuántas horas estudias al día?\nMenos de 1\n1 a 2\nMás de 2\n¿Trabajas mientras estudias?\nSí\nNo"
            }
            className={cn(inputClass, "resize-none font-mono text-sm leading-relaxed")}
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" onClick={() => setText(SAMPLE_PASTE)} className={buttonClass("link", "sm", "-ml-3")}>
              <Sparkles className="size-4" aria-hidden /> Probar con un ejemplo
            </button>
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => accept(parseQuestionsText(text))}
              className={buttonClass("primary", "md")}
            >
              <ClipboardPaste className="size-4" aria-hidden /> Detectar preguntas
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="text-sm text-ink-muted">
            En Qualtrics: <strong className="text-ink">Herramientas → Importar/Exportar → Exportar encuesta</strong>. Se
            descarga un archivo <code>.qsf</code>: súbelo aquí. Las matrices tipo Likert se convierten en escalas.
          </p>
          <label className={cn(buttonClass("secondary", "lg"), "cursor-pointer")}>
            <FileUp className="size-5" aria-hidden /> Elegir archivo .qsf
            <input type="file" accept=".qsf,.json,application/json" onChange={readFile} className="sr-only" />
          </label>
        </>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-no">
          {error}
        </p>
      )}
    </>
  );
}

const ICON = { swipe: Hand, multiple: ListChecks, text: PenLine } as const;

function describe(item: DraftItem): { icon: typeof Hand; prompt: string; detail: string } {
  if (item.kind === "scale") {
    return {
      icon: SlidersHorizontal,
      prompt: item.name,
      detail: `Escala de ${item.anchors.length} puntos · ${item.items.length} ${item.items.length === 1 ? "ítem" : "ítems"}`,
    };
  }
  const q = item.question;
  const detail =
    q.type === "swipe"
      ? q.labels
        ? `${q.labels.yes} / ${q.labels.no} (deslizar)`
        : "Sí / No (deslizar)"
      : q.type === "multiple"
        ? `${q.options.length} opciones`
        : "Respuesta corta";
  return { icon: ICON[q.type], prompt: q.prompt, detail };
}

export function ImportPreview({
  result,
  onBack,
  onConfirm,
}: {
  result: ImportResult;
  onBack: () => void;
  onConfirm: () => void;
}) {
  const total = result.items.reduce((sum, item) => sum + cardCount(item), 0);
  return (
    <>
      <div>
        <p className="font-display text-lg font-bold">
          Encontramos {total} {total === 1 ? "pregunta" : "preguntas"}
        </p>
        {result.title && <p className="text-sm text-ink-muted">Título detectado: «{result.title}»</p>}
      </div>

      <ul className="flex flex-col gap-2">
        {result.items.map((item, i) => {
          const { icon: Icon, prompt, detail } = describe(item);
          return (
            <li key={i} className="flex items-start gap-3 rounded-2xl bg-canvas p-3">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-snug">{prompt}</p>
                <p className="text-xs text-ink-muted">{detail}</p>
                {item.kind === "scale" && (
                  <p className="mt-1 line-clamp-2 text-xs text-ink-muted">
                    {item.items.map((it) => it.prompt || "Ítem de control").join(" · ")}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {result.warnings.length > 0 && (
        <div className="flex flex-col gap-1.5 rounded-2xl bg-skip/10 p-3 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-4 text-skip" aria-hidden /> Revisa esto
          </p>
          <ul className="flex flex-col gap-1 text-ink-muted">
            {result.warnings.map((warning) => (
              <li key={warning}>• {warning}</li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-xs text-ink-muted">
        Después puedes editar todo: tipos, textos, opciones, ítems inversos o agregar preguntas de control.
      </p>
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" onClick={onBack} className={buttonClass("secondary", "lg")}>
          Volver
        </button>
        <button type="button" onClick={onConfirm} className={buttonClass("primary", "lg")}>
          Agregar a mi encuesta
        </button>
      </div>
    </>
  );
}
