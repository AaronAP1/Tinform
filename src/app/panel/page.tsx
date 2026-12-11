import type { Metadata } from "next";
import { Suspense } from "react";

import { DashboardScreen } from "@/components/screens/DashboardScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Mi panel" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <DashboardScreen />
    </Suspense>
  );
}
