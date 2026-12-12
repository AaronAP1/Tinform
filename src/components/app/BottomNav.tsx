"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, LayoutGrid, Plus, UserRound, Users, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/cn";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  isActive: (pathname: string) => boolean;
}

const ITEMS: NavItem[] = [
  {
    href: "/panel",
    label: "Mi panel",
    icon: LayoutGrid,
    isActive: (p) => p === "/panel" || (p.startsWith("/panel/") && p !== "/panel/nueva"),
  },
  { href: "/circulos", label: "Círculos", icon: Users, isActive: (p) => p === "/circulos" || p.startsWith("/c/") },
  { href: "/panel/nueva", label: "Crear", icon: Plus, isActive: (p) => p === "/panel/nueva" },
  { href: "/explorar", label: "Explorar", icon: Compass, isActive: (p) => p === "/explorar" },
  { href: "/perfil", label: "Perfil", icon: UserRound, isActive: (p) => p === "/perfil" },
];

/** Navegación inferior para personas con cuenta. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="grid shrink-0 grid-cols-5 items-end border-t border-line bg-surface/90 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur"
    >
      {ITEMS.map(({ href, label, icon: Icon, isActive }) => {
        const active = isActive(pathname);
        if (href === "/panel/nueva") {
          return (
            <Link
              key={href}
              href={href}
              aria-label="Crear encuesta"
              className="-mt-6 grid size-14 place-items-center justify-self-center rounded-2xl bg-brand text-white shadow-lip shadow-brand-hover transition hover:bg-brand-hover active:translate-y-0.5"
            >
              <Icon className="size-7" strokeWidth={2.5} aria-hidden />
            </Link>
          );
        }
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-col items-center gap-0.5 rounded-xl py-1 text-[11px] font-semibold transition",
              active ? "text-brand" : "text-ink-muted hover:text-ink",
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
