import { ExcelExerciseView, PandasExerciseView, SqlExerciseView } from "@/components/mdx/lazy";
import { getExercise } from "@/lib/exercises/load";

/**
 * Завдання з автоперевіркою. В MDX достатньо вказати id: умова, підказки та еталон беруться з data/exercises/*.json.
 *
 *   <SqlExercise id="sql-select-where-01" />
 */
export function SqlExercise({ id }: { id: string }) {
  return <SqlExerciseView exercise={getExercise(id, "sql")} />;
}

export function PandasExercise({ id }: { id: string }) {
  return <PandasExerciseView exercise={getExercise(id, "python")} />;
}

export function ExcelExercise({ id }: { id: string }) {
  return <ExcelExerciseView exercise={getExercise(id, "excel")} />;
}
