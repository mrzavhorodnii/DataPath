import { RoadmapTimeline } from "@/components/roadmap/RoadmapTimeline";
import { getModuleLessons, groupBySection } from "@/lib/content";
import { MODULES } from "@/lib/modules";

export default function HomePage() {
  const modules = MODULES.map((m) => ({
    slug: m.slug,
    number: m.number,
    title: m.title,
    description: m.description,
    outcomes: m.outcomes,
    requires: m.requires as string[],
    phase: m.phase,
    stage: m.stage,
    sections: groupBySection(getModuleLessons(m.slug)).map((s) => ({
      title: s.title,
      lessons: s.lessons.map((l) => ({ id: l.id, title: l.title, href: l.href, minutes: l.minutes })),
    })),
  }));

  return (
    <div className="mx-auto max-w-[90rem] px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="sr-only">Програма курсу DataPath</h1>
      <RoadmapTimeline modules={modules} />
    </div>
  );
}
