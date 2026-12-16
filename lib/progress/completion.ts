/** До розрахунку входять лише уроки поточної програми, навіть при імпорті старого прогресу. */
export function lessonProgress(ids: string[], completed: Record<string, number>) {
  const total = ids.length;
  const done = ids.filter((id) => Boolean(completed[id])).length;
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
