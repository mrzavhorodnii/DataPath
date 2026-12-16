"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ListTree, PanelLeft } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";

interface LessonMobileBarProps {
  moduleTitle: string;
  /** Вміст лівої панелі (дерево модуля). */
  sidebar: ReactNode;
  /** Вміст правої панелі (зміст уроку). */
  toc: ReactNode;
}

/** Смуга під шапкою на вузьких екранах: відкриває сайдбари як висувні панелі. */
export function LessonMobileBar({ moduleTitle, sidebar, toc }: LessonMobileBarProps) {
  const [panel, setPanel] = useState<"module" | "toc" | null>(null);
  const pathname = usePathname();

  useEffect(() => setPanel(null), [pathname]);

  const button =
    "inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted hover:bg-surface-2 hover:text-fg";

  return (
    <div className="sticky top-14 z-30 flex items-center justify-between border-b border-border bg-bg/90 px-2 backdrop-blur lg:hidden">
      <button type="button" className={button} onClick={() => setPanel("module")}>
        <PanelLeft className="size-4" aria-hidden="true" />
        Уроки модуля
      </button>
      <button type="button" className={button} onClick={() => setPanel("toc")}>
        <ListTree className="size-4" aria-hidden="true" />
        Зміст
      </button>

      <Drawer open={panel === "module"} onClose={() => setPanel(null)} title={moduleTitle}>
        {sidebar}
      </Drawer>
      <Drawer open={panel === "toc"} onClose={() => setPanel(null)} title="Зміст уроку" side="right">
        <div onClick={(e) => (e.target as HTMLElement).closest("a") && setPanel(null)}>{toc}</div>
      </Drawer>
    </div>
  );
}
