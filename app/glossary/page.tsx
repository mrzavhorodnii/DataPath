import type { Metadata } from "next";
import { GlossaryList } from "@/components/glossary/GlossaryList";
import { GLOSSARY } from "@/lib/glossary";
import { plural } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Глосарій",
  description: "Терміни аналітики даних простою мовою: SQL, метрики, статистика, BI.",
};

export default function GlossaryPage() {
  return (
    <div className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Глосарій</h1>
      <p className="mt-3 text-lg text-muted">
        {GLOSSARY.length} {plural(GLOSSARY.length, ["термін", "терміни", "термінів"])} простою мовою, з посиланнями на споріднені поняття. Той самий термін спливає підказкою в уроках.
      </p>
      <GlossaryList entries={GLOSSARY} />
    </div>
  );
}
