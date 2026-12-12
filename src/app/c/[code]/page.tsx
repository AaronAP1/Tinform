import type { Metadata } from "next";
import { Suspense } from "react";

import { CircleScreen } from "@/components/screens/CircleScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Círculo de intercambio" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <CircleScreen />
    </Suspense>
  );
}
