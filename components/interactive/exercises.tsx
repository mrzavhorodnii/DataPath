import { DualExerciseView, ExcelExerciseView, PandasExerciseView, SqlExerciseView } from "@/components/mdx/lazy";
import { getExercise } from "@/lib/exercises/load";
import { hasDualMode } from "@/lib/exercises/types";

/**
 * Завдання з автоперевіркою. В MDX достатньо вказати id: умова, підказки та еталон беруться з data/exercises/*.json.
 * Якщо завдання має обидва варіанти (SQL і Pandas), автоматично рендериться перемикач мови.
 *
 *   <SqlExercise id="sql-select-where-01" />
 */
export function SqlExercise({ id }: { id: string }) {
  const ex = getExercise(id, "sql");
  return hasDualMode(ex) ? <DualExerciseView exercise={ex} /> : <SqlExerciseView exercise={ex} />;
}

export function PandasExercise({ id }: { id: string }) {
  const ex = getExercise(id, "python");
  return hasDualMode(ex) ? <DualExerciseView exercise={ex} /> : <PandasExerciseView exercise={ex} />;
}

export function ExcelExercise({ id }: { id: string }) {
  return <ExcelExerciseView exercise={getExercise(id, "excel")} />;
}
