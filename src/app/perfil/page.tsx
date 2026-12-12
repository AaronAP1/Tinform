import type { Metadata } from "next";
import { Suspense } from "react";

import { ProfileScreen } from "@/components/screens/ProfileScreen";
import { ScreenFallback } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Perfil" };

export default function Page() {
  // La pantalla lee la URL (params / search params): Next 16 exige un Suspense.
  return (
    <Suspense fallback={<ScreenFallback />}>
      <ProfileScreen />
    </Suspense>
  );
}
