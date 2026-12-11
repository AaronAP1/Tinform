"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, LayoutGrid, Plus } from "lucide-react";

import { cn } from "@/lib/cn";

const ITEMS = [
  { href: "/panel", label: "Mi panel", icon: LayoutGrid },
  { href: "/panel/nueva", label: "Crear", icon: Plus },
  { href: "/explorar", label: "Explorar", icon: Compass },
] as const;

/** Navegación inferior para personas con cuenta. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="flex shrink-0 items-center justify-around border-t border-line bg-surface/90 px-4 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur"
    >
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const isCreate = href === "/panel/nueva";
        const isActive = pathname === href;
        if (isCreate) {
          return (
            <Link
              key={href}
              href={href}
              aria-label="Crear encuesta"
              className="-mt-6 grid size-14 place-items-center rounded-2xl bg-brand text-white shadow-lip shadow-brand-hover transition hover:bg-brand-hover active:translate-y-0.5"
            >
              <Icon className="size-7" strokeWidth={2.5} aria-hidden />
            </Link>
          );
        }
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-20 flex-col items-center gap-0.5 rounded-xl px-3 py-1 text-[11px] font-semibold transition",
              isActive ? "text-brand" : "text-ink-muted hover:text-ink",
            )}
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
