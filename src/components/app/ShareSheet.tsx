"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import QRCode from "qrcode";
import { Check, Copy, MessageCircle, Plus, Share2, Users, X } from "lucide-react";

import { buttonClass } from "@/components/ui/primitives";
import { copyText } from "@/components/app/QrImage";
import { swapMessage } from "@/lib/circles";
import { cn } from "@/lib/cn";
import { haptic } from "@/lib/haptics";
import { actions, useCircles, useSession } from "@/lib/store";
import type { SurveyRecord } from "@/types/survey";

export function surveyUrl(surveyId: string): string {
  return `${window.location.origin}/e/${surveyId}`;
}

interface ShareSheetProps {
  survey: SurveyRecord | null;
  open: boolean;
  onClose: () => void;
  /** "owner": quien la creó (link + QR para su clase). "respondent": invitar a amigos. */
  audience?: "owner" | "respondent";
}

/** Hoja inferior para compartir: link, QR, WhatsApp y menú nativo. */
export function ShareSheet({ survey, open, onClose, audience = "owner" }: ShareSheetProps) {
  return (
    <AnimatePresence>
      {open && survey && <SheetContent survey={survey} onClose={onClose} audience={audience} />}
    </AnimatePresence>
  );
}

function SheetContent({
  survey,
  onClose,
  audience,
}: {
  survey: SurveyRecord;
  onClose: () => void;
  audience: "owner" | "respondent";
}) {
  const [url] = useState(() => surveyUrl(survey.id));
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState<"idle" | "ok" | "error">("idle");
  const closeRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const message =
    audience === "owner"
      ? `¿Me ayudas con mi investigación? Son ${survey.questions.length} preguntas y se responde deslizando 👉 ${url}`
      : `Respondí «${survey.title}» en menos de un minuto. ¡Ayúdale tú también! 👉 ${url}`;

  useEffect(() => {
    closeRef.current?.focus();
    return () => window.clearTimeout(timer.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: "#17171C", light: "#FFFFFF" } })
      .then((dataUrl) => !cancelled && setQr(dataUrl))
      .catch(() => !cancelled && setQr(null));
    return () => {
      cancelled = true;
    };
  }, [url]);

  const copy = async () => {
    haptic();
    try {
      await navigator.clipboard.writeText(url);
      setCopied("ok");
    } catch {
      setCopied("error");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setCopied("idle"), 2000);
  };

  const nativeShare = async () => {
    try {
      await navigator.share({ title: survey.title, text: message, url });
    } catch {
      // cancelado o no permitido: el link y el QR siguen disponibles
    }
  };

  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  return (
    <motion.div
      className="absolute inset-0 z-50 flex flex-col justify-end"
      initial="hidden"
      animate="shown"
      exit="hidden"
    >
      <motion.button
        type="button"
        aria-label="Cerrar"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-black/40"
        variants={{ hidden: { opacity: 0 }, shown: { opacity: 1 } }}
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        className="relative flex max-h-[92%] flex-col gap-4 overflow-y-auto rounded-t-[32px] bg-surface px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-3"
        variants={{ hidden: { y: "100%" }, shown: { y: 0 } }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
      >
        <span aria-hidden className="mx-auto h-1.5 w-10 rounded-full bg-ink/15" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="share-title" className="font-display text-xl font-bold">
              {audience === "owner" ? "Comparte tu encuesta" : "Comparte esta encuesta"}
            </h2>
            <p className="text-sm text-ink-muted">
              {audience === "owner"
                ? "Cualquiera puede responder sin crear cuenta."
                : "Más respuestas = mejores resultados para la investigación."}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className={buttonClass("ghost", "icon")}
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="flex items-center gap-4 rounded-3xl bg-canvas p-3">
          <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URI generado en el cliente
              <img src={qr} alt={`Código QR para responder ${survey.title}`} className="size-full" />
            ) : (
              <span className="size-6 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
            )}
          </div>
          <p className="text-sm text-ink-muted">
            {audience === "owner"
              ? "Proyéctalo al final de tu clase o pégalo en un afiche: se escanea con la cámara."
              : "Muéstraselo a quien tengas al lado: se escanea con la cámara."}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border-2 border-line p-1.5 pl-4">
          <p className="min-w-0 flex-1 truncate text-sm font-medium" title={url}>
            {url.replace(/^https?:\/\//, "")}
          </p>
          <button type="button" onClick={copy} className={buttonClass("primary", "sm", "shrink-0")}>
            {copied === "ok" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied === "ok" ? "Copiado" : copied === "error" ? "No se pudo" : "Copiar"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClass("secondary", "md")}
          >
            <MessageCircle className="size-4 text-yes" aria-hidden />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={nativeShare}
            disabled={!canNativeShare}
            className={buttonClass("secondary", "md")}
          >
            <Share2 className="size-4" aria-hidden />
            Más opciones
          </button>
        </div>
        {audience === "owner" && <SwapTools survey={survey} url={url} />}
        <span className="sr-only" aria-live="polite">
          {copied === "ok" ? "Enlace copiado" : ""}
        </span>
      </motion.div>
    </motion.div>
  );
}

/** Para quien creó la encuesta: mensaje de intercambio para grupos y círculos. */
function SwapTools({ survey, url }: { survey: SurveyRecord; url: string }) {
  const { user } = useSession();
  const circles = useCircles().filter((c) => user && c.members.some((m) => m.userId === user.id));
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  const message = swapMessage(survey.title, url);

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex flex-col gap-2 rounded-3xl bg-canvas p-3">
        <p className="text-xs font-bold text-ink-muted">Para grupos de intercambio (WhatsApp, Telegram…)</p>
        <p className="whitespace-pre-line text-sm">{message}</p>
        <button
          type="button"
          onClick={async () => setCopied((await copyText(message)) ? "ok" : "error")}
          className={buttonClass("secondary", "sm", "self-start")}
        >
          {copied === "ok" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
          {copied === "ok" ? "Copiado" : copied === "error" ? "No se pudo copiar" : "Copiar mensaje"}
        </button>
      </div>

      {survey.status === "active" && (
        <div className="flex flex-col gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold">
            <Users className="size-4 text-brand" aria-hidden /> Sumar a un círculo
          </p>
          {circles.length === 0 ? (
            <Link href="/circulos" className="text-sm text-brand underline-offset-2 hover:underline">
              Crea o únete a un círculo de intercambio →
            </Link>
          ) : (
            <div className="flex flex-wrap gap-2">
              {circles.map((circle) => {
                const added = circle.surveys.some((e) => e.surveyId === survey.id);
                return (
                  <button
                    key={circle.id}
                    type="button"
                    aria-pressed={added}
                    onClick={() =>
                      added
                        ? actions.removeSurveyFromCircle(circle.code, survey.id)
                        : actions.addSurveyToCircle(circle.code, survey.id)
                    }
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition",
                      added ? "bg-brand text-white" : "bg-surface text-ink-muted ring-1 ring-line hover:text-ink",
                    )}
                  >
                    {added ? <Check className="size-4" aria-hidden /> : <Plus className="size-4" aria-hidden />}
                    {circle.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
