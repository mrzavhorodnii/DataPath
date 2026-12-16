"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { MODULES } from "@/lib/modules";

const LINKS = [
  { href: "/datasets", label: "Датасети" },
  { href: "/playground", label: "Пісочниці" },
  { href: "/glossary", label: "Глосарій" },
  { href: "/cheatsheets", label: "Шпаргалки" },
];

export function MobileNav() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="-ml-2 inline-flex size-10 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-fg lg:hidden"
        aria-label="Відкрити меню"
      >
        <Menu className="size-5" />
      </button>
      <Drawer open={open} onClose={() => setOpen(false)} title="Меню">
        <nav aria-label="Мобільна навігація" className="space-y-6">
          <ul className="space-y-1">
            {LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="block rounded-md px-3 py-2.5 text-sm font-medium hover:bg-surface-2">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div>
            <p className="px-3 pb-2 text-[0.8125rem] font-semibold text-fg/85">Курси</p>
            <ul className="space-y-1">
              {MODULES.map((m) => (
                <li key={m.slug} data-module={m.slug}>
                  <Link href={`/${m.slug}`} className="flex items-center gap-3 rounded-md px-3 py-2.5 hover:bg-surface-2">
                    <span
                      className="flex size-6 items-center justify-center rounded-md bg-accent-soft text-xs font-semibold text-accent"
                      aria-hidden="true"
                    >
                      {m.number}
                    </span>
                    <span className="text-sm font-medium">{m.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </Drawer>
    </>
  );
}
