"use client";

import dynamic from "next/dynamic";

export const InteractiveSchema = dynamic(() => import("./InteractiveSchema"), {
  ssr: false,
  loading: () => <div className="h-[34rem] animate-pulse rounded-xl border border-border bg-surface sm:h-[40rem]" role="status" aria-label="Завантажую схему" />,
});
