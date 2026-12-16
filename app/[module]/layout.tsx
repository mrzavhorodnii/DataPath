import { notFound } from "next/navigation";
import { MODULE_SLUGS, getModule } from "@/lib/modules";

export const dynamicParams = false;

export function generateStaticParams() {
  return MODULE_SLUGS.map((module) => ({ module }));
}

export default async function ModuleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ module: string }>;
}) {
  const { module } = await params;
  if (!getModule(module)) notFound();
  // data-module включає акцентний колір модуля для всього піддерева.
  return <div data-module={module}>{children}</div>;
}
