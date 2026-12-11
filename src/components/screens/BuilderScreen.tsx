"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ClipboardPaste,
  Sparkles,
  Eye,
  LayoutTemplate,
  Lightbulb,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";

import { Switch, Toggle } from "@/components/builder/controls";
import {
  appendItems,
  cardCount,
  createControlQuestion,
  createQuestion,
  createScale,
  createScaleItem,
  flattenItems,
  hasAttentionCheck,
  isPristine,
  itemKey,
  makeSurveyId,
  toDraftItems,
  validate,
  type Draft,
  type DraftItem,
} from "@/components/builder/draft";
import { AiSheet } from "@/components/builder/AiSheet";
import { ImportSheet } from "@/components/builder/ImportSheet";
import type { ImportResult } from "@/components/builder/importers";
import { BASIC_TYPES, QuestionEditor } from "@/components/builder/QuestionEditor";
import { ScaleEditor } from "@/components/builder/ScaleEditor";
import { TemplateSheet } from "@/components/builder/TemplateSheet";
import type { SurveyTemplate } from "@/components/builder/templates";
import { SurveyRunner } from "@/components/survey/SurveyRunner";
import { Card, ScreenFallback, buttonClass, inputClass } from "@/components/ui/primitives";
import { useRequireUser } from "@/hooks/useRequireUser";
import { cn } from "@/lib/cn";
import { estimateLabel } from "@/lib/results";
import { actions, useSurveyRecord } from "@/lib/store";
import { CATEGORIES, CATEGORY_EMOJI, type SurveyRecord, type SurveyStatus, type User } from "@/types/survey";

const TARGETS = [50, 100, 200, 300, 500];

type Sheet = "ai" | "import" | "template";

/** Crear (o seguir editando un borrador de) una encuesta. Requiere cuenta. */
export function BuilderScreen() {
  const { ready, user } = useRequireUser();
  const params = useSearchParams();
  const editId = params.get("editar") ?? undefined;
  // /panel/nueva?importar=1 o ?plantilla=1 abren directamente esa hoja.
  const initialSheet: Sheet | null = params.has("ia")
    ? "ai"
    : params.has("importar")
      ? "import"
      : params.has("plantilla")
        ? "template"
        : null;
  const existing = useSurveyRecord(editId);

  if (!ready || !user || (editId && existing === undefined)) return <ScreenFallback />;

  if (editId && (!existing || existing.ownerId !== user.id || existing.status !== "draft")) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
        <p className="text-5xl" aria-hidden>
          🔒
        </p>
        <h1 className="font-display text-2xl font-bold">No se puede editar</h1>
        <p className="text-ink-muted">
          Solo se editan tus borradores. Una encuesta publicada no cambia sus preguntas para no alterar los datos ya
          recogidos.
        </p>
        <Link href="/panel" className={buttonClass("primary", "lg")}>
          Volver a mi panel
        </Link>
      </div>
    );
  }

  return (
    <BuilderForm key={existing?.id ?? "nueva"} user={user} existing={existing ?? null} initialSheet={initialSheet} />
  );
}

function BuilderForm({
  user,
  existing,
  initialSheet,
}: {
  user: User;
  existing: SurveyRecord | null;
  initialSheet: Sheet | null;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() =>
    existing
      ? {
          title: existing.title,
          description: existing.description ?? "",
          category: existing.category,
          anonymous: existing.anonymous,
          targetResponses: existing.targetResponses,
          minReadTime: existing.quality?.minReadTime ?? true,
          items: toDraftItems(existing.questions),
        }
      : {
          title: "",
          description: "",
          category: user.interests[0] ?? "Vida U",
          anonymous: true,
          targetResponses: 100,
          minReadTime: true,
          items: [createQuestion("swipe", [])],
        },
  );
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet | null>(initialSheet);
  const [notice, setNotice] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ survey: SurveyRecord; phase: "running" | "done"; attempt: number } | null>(
    null,
  );

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setItems = (items: DraftItem[]) => update({ items });
  const replaceItem = (index: number, item: DraftItem) =>
    setItems(draft.items.map((it, i) => (i === index ? item : it)));
  const moveItem = (index: number, delta: -1 | 1) => {
    const items = [...draft.items];
    const [moved] = items.splice(index, 1);
    items.splice(index + delta, 0, moved);
    setItems(items);
  };
  const addItem = (item: DraftItem) => setItems([...draft.items, item]);

  /** Preguntas que llegan de afuera: si el borrador está vacío lo reemplazan, si no se agregan al final. */
  const bringIn = (incoming: DraftItem[], meta: Partial<Pick<Draft, "title" | "description" | "category">>) => {
    const pristine = isPristine(draft);
    setDraft((d) => ({
      ...d,
      items: appendItems(pristine ? [] : d.items, incoming),
      title: d.title.trim() || meta.title || "",
      description: d.description.trim() || meta.description || "",
      category: pristine && meta.category ? meta.category : d.category,
    }));
    const count = incoming.reduce((sum, item) => sum + cardCount(item), 0);
    setNotice(`${pristine ? "Listo" : "Agregamos"}: ${count} preguntas. Revísalas antes de publicar.`);
    setError(null);
    setSheet(null);
  };
  const applyImport = (result: ImportResult) =>
    bringIn(result.items, {
      title: result.title ?? undefined,
      description: result.description ?? undefined,
      category: result.category,
    });
  const applyTemplate = (template: SurveyTemplate) =>
    bringIn(template.items, { title: template.title, description: template.description, category: template.category });

  const questions = flattenItems(draft.items, draft.category);
  // Número de la primera tarjeta de cada bloque (las escalas ocupan varias).
  const firstNumbers = draft.items.reduce<number[]>(
    (acc, item, i) => [...acc, i === 0 ? 1 : acc[i - 1] + cardCount(draft.items[i - 1])],
    [],
  );

  const toRecord = (status: SurveyStatus): SurveyRecord => ({
    id: existing?.id ?? makeSurveyId(draft.title),
    title: draft.title.trim(),
    description: draft.description.trim(),
    category: draft.category,
    anonymous: draft.anonymous,
    targetResponses: draft.targetResponses,
    quality: { minReadTime: draft.minReadTime },
    status,
    ownerId: user.id,
    author: { name: user.name, affiliation: `${user.career} · ${user.university}` },
    createdAt: existing?.createdAt ?? Date.now(),
    questions,
  });

  const save = (status: SurveyStatus) => {
    const problem = status === "active" ? validate(draft) : draft.title.trim() ? null : "Ponle al menos un título.";
    setError(problem);
    if (problem) return;
    const record = toRecord(status);
    actions.saveSurvey(record);
    router.push(status === "active" ? `/panel/${record.id}?publicada=1` : "/panel");
  };

  const openPreview = () => {
    const problem = validate(draft);
    setError(problem);
    if (!problem) setPreview({ survey: toRecord("draft"), phase: "running", attempt: 1 });
  };

  return (
    <div className="relative flex h-full flex-col">
      <header className="flex shrink-0 items-center gap-2 px-3 pb-2 pt-[max(env(safe-area-inset-top),10px)]">
        <Link href="/panel" aria-label="Cerrar" className={buttonClass("ghost", "icon")}>
          <X className="size-5" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">
          {existing ? "Editar borrador" : "Nueva encuesta"}
        </h1>
        <button type="button" onClick={openPreview} className={buttonClass("secondary", "sm")}>
          <Eye className="size-4" aria-hidden /> Vista previa
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 pb-6 pt-2">
        {notice && (
          <p
            role="status"
            className="flex items-start justify-between gap-3 rounded-2xl bg-yes/10 p-3 text-sm font-semibold text-yes"
          >
            ✓ {notice}
            <button type="button" onClick={() => setNotice(null)} aria-label="Cerrar aviso" className="shrink-0">
              <X className="size-4" aria-hidden />
            </button>
          </p>
        )}

        {/* Atajos: no empezar desde cero */}
        {!existing && isPristine(draft) && (
          <Card tone="highlight" padding="lg" className="flex flex-col gap-3">
            <div>
              <p className="font-display text-base font-bold">No empieces desde cero</p>
              <p className="text-sm text-ink-muted">
                Genera un borrador con tu IA favorita, trae preguntas de Google Forms, Word o Qualtrics, o usa una
                plantilla.
              </p>
            </div>
            <button type="button" onClick={() => setSheet("ai")} className={buttonClass("primary", "md", "w-full")}>
              <Sparkles className="size-4" aria-hidden /> Generar con IA
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setSheet("import")} className={buttonClass("secondary", "md")}>
                <ClipboardPaste className="size-4" aria-hidden /> Importar
              </button>
              <button type="button" onClick={() => setSheet("template")} className={buttonClass("secondary", "md")}>
                <LayoutTemplate className="size-4" aria-hidden /> Plantillas
              </button>
            </div>
          </Card>
        )}

        {/* 1 · Lo básico */}
        <Card padding="lg" className="flex flex-col gap-4">
          <h2 className="font-display text-base font-bold">1 · Lo básico</h2>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Título</span>
            <input
              value={draft.title}
              onChange={(e) => update({ title: e.target.value })}
              maxLength={70}
              placeholder="Ej: Hábitos de sueño en estudiantes"
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold">Objetivo del estudio</span>
            <textarea
              value={draft.description}
              onChange={(e) => update({ description: e.target.value })}
              rows={3}
              maxLength={280}
              placeholder="Para qué es: tesis, curso, proyecto… y cómo usarás los datos."
              className={cn(inputClass, "resize-none")}
            />
            <span className="text-xs text-ink-muted">Se muestra en la portada, junto al consentimiento.</span>
          </label>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">Categoría</legend>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => (
                <Toggle key={c} selected={draft.category === c} onClick={() => update({ category: c })}>
                  {CATEGORY_EMOJI[c]} {c}
                </Toggle>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-semibold">Meta de respuestas</legend>
            <div className="flex flex-wrap gap-2">
              {TARGETS.map((t) => (
                <Toggle key={t} selected={draft.targetResponses === t} onClick={() => update({ targetResponses: t })}>
                  {t}
                </Toggle>
              ))}
            </div>
          </fieldset>

          <Switch
            checked={draft.anonymous}
            onChange={(anonymous) => update({ anonymous })}
            title="Respuestas anónimas"
            description="No se pide nombre ni correo a quien responde."
          />
        </Card>

        {/* 2 · Preguntas */}
        <section className="flex flex-col gap-3" aria-labelledby="preguntas">
          <div className="flex items-baseline justify-between px-1">
            <h2 id="preguntas" className="font-display text-base font-bold">
              2 · Preguntas ({questions.length})
            </h2>
            <span className="text-xs font-semibold text-ink-muted">Se responde en {estimateLabel(questions)}</span>
          </div>

          <AnimatePresence initial={false}>
            {draft.items.map((item, index) => (
              <motion.div
                key={itemKey(item)}
                layout="position"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
              >
                {item.kind === "question" ? (
                  <QuestionEditor
                    question={item.question}
                    number={firstNumbers[index]}
                    index={index}
                    total={draft.items.length}
                    onChange={(question) => replaceItem(index, { kind: "question", question })}
                    onMove={(delta) => moveItem(index, delta)}
                    onRemove={() => setItems(draft.items.filter((_, i) => i !== index))}
                  />
                ) : (
                  <ScaleEditor
                    scale={item}
                    firstNumber={firstNumbers[index]}
                    index={index}
                    total={draft.items.length}
                    onChange={(scale) => replaceItem(index, scale)}
                    onAddItem={(control) =>
                      replaceItem(index, {
                        ...item,
                        items: [
                          ...item.items,
                          createScaleItem(draft.items, control ? Math.min(2, item.anchors.length) : null),
                        ],
                      })
                    }
                    onMove={(delta) => moveItem(index, delta)}
                    onRemove={() => setItems(draft.items.filter((_, i) => i !== index))}
                  />
                )}
              </motion.div>
            ))}
          </AnimatePresence>

          <div className="rounded-3xl border-2 border-dashed border-line p-3">
            <p className="mb-2 text-center text-sm font-semibold text-ink-muted">Agregar</p>
            <div className="grid grid-cols-4 gap-2">
              {BASIC_TYPES.map(({ type, label, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => addItem(createQuestion(type, draft.items))}
                  className={buttonClass("secondary", "tile")}
                >
                  <Plus className="size-4 text-brand" aria-hidden />
                  <span className="flex flex-col items-center gap-0.5 leading-tight">
                    <Icon className="size-3.5" aria-hidden /> {label}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => addItem(createScale(draft.items))}
                className={buttonClass("secondary", "tile")}
              >
                <Plus className="size-4 text-brand" aria-hidden />
                <span className="flex flex-col items-center gap-0.5 leading-tight">
                  <SlidersHorizontal className="size-3.5" aria-hidden /> Escala
                </span>
              </button>
            </div>
            <div className="mt-2 flex flex-wrap justify-center gap-1">
              <button type="button" onClick={() => setSheet("ai")} className={buttonClass("link", "sm")}>
                <Sparkles className="size-4" aria-hidden /> Generar con IA
              </button>
              <button type="button" onClick={() => setSheet("import")} className={buttonClass("link", "sm")}>
                <ClipboardPaste className="size-4" aria-hidden /> Importar de otro formulario
              </button>
              <button type="button" onClick={() => setSheet("template")} className={buttonClass("link", "sm")}>
                <LayoutTemplate className="size-4" aria-hidden /> Plantillas
              </button>
            </div>
          </div>

          <p className="flex items-start gap-2 px-1 text-xs text-ink-muted">
            <Lightbulb className="mt-0.5 size-4 shrink-0 text-skip" aria-hidden />
            Usa «Escala» para instrumentos tipo Likert (5 o 7 puntos): cada ítem va en su propia tarjeta, con todas las
            etiquetas visibles, como en el cuestionario original.
          </p>
        </section>

        {/* 3 · Calidad de datos */}
        <Card padding="lg" className="flex flex-col gap-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold">
              <ShieldCheck className="size-5 text-yes" aria-hidden /> 3 · Calidad de datos
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Para que deslizar rápido no se convierta en responder sin leer.
            </p>
          </div>

          <Switch
            checked={draft.minReadTime}
            onChange={(minReadTime) => update({ minReadTime })}
            title="Tiempo mínimo de lectura"
            description="Cada tarjeta acepta respuesta cuando dio tiempo a leerla (0,8–2,6 s según el texto)."
          />

          <ul className="flex flex-col gap-2 text-sm">
            {[
              "Se marcan las respuestas que fallan un control, repiten el mismo valor en una escala con ítems inversos o saltan más de la mitad.",
              "Puedes excluirlas del análisis con un interruptor; en el CSV vienen identificadas con su motivo.",
              "Quien responde solo gana puntos si su respuesta es válida: apurarse no tiene premio.",
            ].map((text) => (
              <li key={text} className="flex items-start gap-2">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-yes" aria-hidden />
                <span className="text-ink-muted">{text}</span>
              </li>
            ))}
          </ul>

          {hasAttentionCheck(draft.items) ? (
            <p className="rounded-2xl bg-yes/10 p-3 text-sm font-semibold text-yes">
              ✓ Tu encuesta tiene al menos una pregunta de control.
            </p>
          ) : (
            <button
              type="button"
              onClick={() => addItem(createControlQuestion(draft.items))}
              className={buttonClass("secondary", "md")}
            >
              <Eye className="size-4" aria-hidden /> Agregar pregunta de control
            </button>
          )}
        </Card>
      </div>

      <div className="flex shrink-0 flex-col gap-2 border-t border-line bg-surface px-5 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">
        {error && (
          <p role="alert" className="text-center text-sm font-semibold text-no">
            {error}
          </p>
        )}
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <button type="button" onClick={() => save("draft")} className={buttonClass("secondary", "lg")}>
            Guardar borrador
          </button>
          <button type="button" onClick={() => save("active")} className={buttonClass("primary", "lg")}>
            Publicar
          </button>
        </div>
      </div>

      <AiSheet
        open={sheet === "ai"}
        onClose={() => setSheet(null)}
        onImport={applyImport}
        defaultObjective={draft.description}
      />
      <ImportSheet open={sheet === "import"} onClose={() => setSheet(null)} onImport={applyImport} />
      <TemplateSheet open={sheet === "template"} onClose={() => setSheet(null)} onPick={applyTemplate} />

      {/* Vista previa: exactamente lo que verá quien responde (con los mismos controles). */}
      <AnimatePresence>
        {preview && (
          <motion.div
            className="absolute inset-0 z-40 bg-canvas"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 40 }}
          >
            {preview.phase === "running" ? (
              <SurveyRunner
                key={preview.attempt}
                survey={preview.survey}
                onFinish={() => setPreview({ ...preview, phase: "done" })}
                onExit={() => setPreview(null)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
                <p className="text-5xl" aria-hidden>
                  👀
                </p>
                <h2 className="font-display text-2xl font-bold">Fin de la vista previa</h2>
                <p className="text-ink-muted">Así lo vivirá quien responda. Esta prueba no se guarda como respuesta.</p>
                <div className="grid w-full grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreview({ ...preview, phase: "running", attempt: preview.attempt + 1 })}
                    className={buttonClass("secondary", "lg")}
                  >
                    <RotateCcw className="size-4" aria-hidden /> Repetir
                  </button>
                  <button type="button" onClick={() => setPreview(null)} className={buttonClass("primary", "lg")}>
                    Seguir editando
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
