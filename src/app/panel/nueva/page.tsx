import type { Metadata } from "next";
import { Suspense } from "react";

import { BuilderScreen } from "@/components/screens/BuilderScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Nueva encuesta" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <BuilderScreen />
    </Suspense>
  );
}
