import type { Metadata } from "next";
import { Suspense } from "react";

import { CirclesScreen } from "@/components/screens/CirclesScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Círculos de intercambio" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <CirclesScreen />
    </Suspense>
  );
}
