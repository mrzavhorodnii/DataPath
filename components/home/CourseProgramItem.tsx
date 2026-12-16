import type { ReactNode } from "react";

export function CourseProgramItem({ slug, className, children }: { slug: string; className?: string; children: ReactNode }) {
  return <li data-module={slug} className={className}>{children}</li>;
}
