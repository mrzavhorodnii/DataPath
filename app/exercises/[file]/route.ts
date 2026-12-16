import { buildExerciseGates } from "@/lib/exercises/gates";
import { getAllExercises } from "@/lib/exercises/load";
import { isSheetsExercise, type TrainerExercise } from "@/lib/exercises/types";

export const dynamic = "force-static";
export const dynamicParams = false;

const TYPES = { "sql.json": "sql", "python.json": "python", "excel.json": "excel", "sheets.json": "excel" } as const;

export function generateStaticParams() {
  return Object.keys(TYPES).map((file) => ({ file }));
}

/** Банк завдань одного типу для тренажера в пісочницях: JSON-файл, який завантажується один раз під час відкриття. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const type = TYPES[file as keyof typeof TYPES];
  const gates = buildExerciseGates();
  const sheets = file === "sheets.json";
  const list: TrainerExercise[] = [...getAllExercises().values()]
    .filter((exercise) => exercise.type === type && isSheetsExercise(exercise) === sheets)
    .map((exercise) => ({ ...exercise, gate: gates.get(exercise.id) ?? null }));
  return Response.json(list);
}
