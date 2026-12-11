"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

/**
 * Contenedor de toda la app: pantalla completa en móvil y "teléfono"
 * centrado en escritorio. Cada pantalla gestiona su propio scroll.
 */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <main className="relative mx-auto flex h-dvh w-full max-w-md flex-col overflow-clip bg-canvas sm:h-[min(calc(100dvh-3rem),880px)] sm:rounded-[40px] sm:shadow-2xl sm:ring-1 sm:ring-line">
        {children}
      </main>
    </MotionConfig>
  );
}
