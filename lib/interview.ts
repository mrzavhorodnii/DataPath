import questionsData from "@/data/interview/questions.json";

export type InterviewTopic = "sql" | "python" | "stats" | "metrics" | "excel" | "bi" | "product" | "behavioral";

export interface InterviewQuestion {
  id: string;
  topic: InterviewTopic;
  /** 1 — junior, 2 — junior+/middle-, 3 — middle і вище. */
  level: 1 | 2 | 3;
  q: string;
  /** Еталонна відповідь: коротка, на рівні, якого чекає інтерв’юер. Абзаци через порожній рядок. */
  a: string;
}

export const TOPIC_LABEL: Record<InterviewTopic, string> = {
  sql: "SQL",
  python: "Python і Pandas",
  stats: "Статистика та A/B",
  metrics: "Метрики",
  excel: "Google Таблиці",
  bi: "BI і візуалізація",
  product: "Продуктові кейси",
  behavioral: "Поведінкові",
};

export const QUESTIONS = questionsData as InterviewQuestion[];
