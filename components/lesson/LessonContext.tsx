"use client";

import { createContext, useContext, type ReactNode } from "react";

const LessonContext = createContext<string | undefined>(undefined);

/** Дає інтерактивним компонентам всередині MDX знати, в якому уроці вони знаходяться. */
export function LessonProvider({ lessonId, children }: { lessonId: string; children: ReactNode }) {
  return <LessonContext.Provider value={lessonId}>{children}</LessonContext.Provider>;
}

export function useLessonId() {
  return useContext(LessonContext);
}
