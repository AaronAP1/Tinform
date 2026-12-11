import type { Metadata } from "next";
import { Suspense } from "react";

import { ResultsScreen } from "@/components/screens/ResultsScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Resultados" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <ResultsScreen />
    </Suspense>
  );
}
