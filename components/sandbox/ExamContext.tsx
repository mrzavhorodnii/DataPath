"use client";

import { createContext, useContext } from "react";

export interface ExamMode {
  /** Триває тест: підказки та еталонний розв’язок приховані. */
  active: boolean;
  /** Повідомляє тесту результат кожної перевірки завдання. */
  report: (exerciseId: string, ok: boolean) => void;
}

/** Режим іспиту для завдань усередині пробного тесту; поза тестом контексту немає. */
export const ExamContext = createContext<ExamMode | null>(null);

export function useExamMode() {
  return useContext(ExamContext);
}
