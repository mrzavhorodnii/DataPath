"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-bg hover:opacity-90"
    >
      <Printer className="size-4" aria-hidden="true" />
      Друк / зберегти в PDF
    </button>
  );
}
