"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";

import { buttonClass } from "@/components/ui/primitives";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/** Hoja inferior modal dentro del "teléfono": fondo, Escape para cerrar y foco en ✕. */
export function BottomSheet({ open, onClose, title, subtitle, children }: BottomSheetProps) {
  return (
    <AnimatePresence>
      {open && (
        <SheetBody onClose={onClose} title={title} subtitle={subtitle}>
          {children}
        </SheetBody>
      )}
    </AnimatePresence>
  );
}

function SheetBody({ onClose, title, subtitle, children }: Omit<BottomSheetProps, "open">) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
        aria-labelledby="sheet-title"
        className="relative flex max-h-[92%] flex-col rounded-t-[32px] bg-surface"
        variants={{ hidden: { y: "100%" }, shown: { y: 0 } }}
        transition={{ type: "spring", stiffness: 380, damping: 36 }}
      >
        <div className="flex shrink-0 flex-col gap-2 px-5 pt-3">
          <span aria-hidden className="mx-auto h-1.5 w-10 rounded-full bg-ink/15" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="sheet-title" className="font-display text-xl font-bold">
                {title}
              </h2>
              {subtitle && <p className="text-sm text-ink-muted">{subtitle}</p>}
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
        </div>
        <div className="flex min-h-0 flex-col gap-4 overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),20px)] pt-3">
          {children}
        </div>
      </motion.div>
    </motion.div>
  );
}
