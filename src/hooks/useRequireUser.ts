"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useSession } from "@/lib/store";

/** Pantallas de quien crea encuestas: sin sesión, manda a registrarse y vuelve aquí después. */
export function useRequireUser() {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    if (!session.ready || session.user) return;
    if (session.signedOut) return router.replace("/"); // acaba de cerrar sesión
    const query = search.toString();
    const target = `${pathname}${query ? `?${query}` : ""}`;
    router.replace(`/entrar?next=${encodeURIComponent(target)}`);
  }, [session.ready, session.user, session.signedOut, pathname, search, router]);

  return session;
}
