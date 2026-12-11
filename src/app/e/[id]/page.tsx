import type { Metadata } from "next";
import { Suspense } from "react";

import { RespondScreen } from "@/components/screens/RespondScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Responder encuesta" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <RespondScreen />
    </Suspense>
  );
}
