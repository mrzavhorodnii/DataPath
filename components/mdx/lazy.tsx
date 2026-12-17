"use client";

import dynamic from "next/dynamic";

/**
 * Важкі компоненти (CodeMirror, HyperFormula і обгортки над воркерами) вантажаться окремими чанками
 * і лише на сторінках, де вони реально використовуються. На сервері їх не рендеримо.
 */
function Skeleton({ label }: { label: string }) {
  return <div className="not-prose my-6 h-56 animate-pulse rounded-xl border border-border bg-surface" role="status" aria-busy="true" aria-label={label} />;
}

const loading = (label: string) =>
  function Loading() {
    return <Skeleton label={label} />;
  };

export const SqlSandbox = dynamic(() => import("@/components/sandbox/SqlSandbox"), { ssr: false, loading: loading("Завантажую SQL-пісочницю") });
export const PythonSandbox = dynamic(() => import("@/components/sandbox/PythonSandbox"), { ssr: false, loading: loading("Завантажую Python-пісочницю") });
export const ExcelSimulator = dynamic(() => import("@/components/sandbox/ExcelSimulator"), { ssr: false, loading: loading("Завантажую симулятор Excel") });
export const SqlExerciseView = dynamic(() => import("@/components/sandbox/SqlExerciseView"), { ssr: false, loading: loading("Завантажую завдання") });
export const PandasExerciseView = dynamic(() => import("@/components/sandbox/PandasExerciseView"), { ssr: false, loading: loading("Завантажую завдання") });
export const DualExerciseView = dynamic(() => import("@/components/sandbox/DualExerciseView"), { ssr: false, loading: loading("Завантажую завдання") });
export const ExcelExerciseView = dynamic(() => import("@/components/sandbox/ExcelExerciseView"), { ssr: false, loading: loading("Завантажую завдання") });

// Візуалізатори
export const JoinVisualizer = dynamic(() => import("@/components/viz/JoinVisualizer"), { ssr: false, loading: loading("Завантажую візуалізатор JOIN") });
export const NullLogicTable = dynamic(() => import("@/components/viz/NullLogicTable"), { ssr: false, loading: loading("Завантажую таблицю логіки") });
export const QueryExecutionOrder = dynamic(() => import("@/components/viz/QueryExecutionOrder"), { ssr: false, loading: loading("Завантажую візуалізатор порядку виконання") });
export const GroupByAnimator = dynamic(() => import("@/components/viz/GroupByAnimator"), { ssr: false, loading: loading("Завантажую візуалізатор GROUP BY") });
export const WindowFunctionVisualizer = dynamic(() => import("@/components/viz/WindowFunctionVisualizer"), { ssr: false, loading: loading("Завантажую візуалізатор вікон") });
export const StatAggregatesVisualizer = dynamic(() => import("@/components/viz/StatAggregatesVisualizer"), { ssr: false, loading: loading("Завантажую візуалізатор статистики") });
export const ExplainVisualizer = dynamic(() => import("@/components/viz/ExplainVisualizer"), { ssr: false, loading: loading("Завантажую візуалізатор плану") });
export const DataFrameVisualizer = dynamic(() => import("@/components/viz/DataFrameVisualizer"), { ssr: false, loading: loading("Завантажую візуалізатор DataFrame") });
export const MemoryModel = dynamic(() => import("@/components/viz/MemoryModel"), { ssr: false, loading: loading("Завантажую модель пам’яті") });
export const DistributionPlayground = dynamic(() => import("@/components/viz/DistributionPlayground"), { ssr: false, loading: loading("Завантажую розподіли") });
export const CLTSimulator = dynamic(() => import("@/components/viz/CLTSimulator"), { ssr: false, loading: loading("Завантажую симулятор ЦГТ") });
export const PValueIntuition = dynamic(() => import("@/components/viz/PValueIntuition"), { ssr: false, loading: loading("Завантажую симуляцію p-value") });
export const CISimulator = dynamic(() => import("@/components/viz/CISimulator"), { ssr: false, loading: loading("Завантажую симуляцію інтервалів") });
export const ABTestCalculator = dynamic(() => import("@/components/viz/ABTestCalculator"), { ssr: false, loading: loading("Завантажую калькулятор A/B-тесту") });
export const MetricCalculator = dynamic(() => import("@/components/viz/MetricCalculator"), { ssr: false, loading: loading("Завантажую калькулятор метрики") });
export const FunnelBuilder = dynamic(() => import("@/components/viz/FunnelBuilder"), { ssr: false, loading: loading("Завантажую конструктор воронки") });
export const UnitEconomicsSimulator = dynamic(() => import("@/components/viz/UnitEconomicsSimulator"), { ssr: false, loading: loading("Завантажую симулятор юніт-економіки") });
export const MetricTree = dynamic(() => import("@/components/viz/MetricTree"), { ssr: false, loading: loading("Завантажую дерево метрик") });
export const CohortRetentionHeatmap = dynamic(() => import("@/components/viz/CohortRetentionHeatmap"), { ssr: false, loading: loading("Завантажую теплову карту когорт") });
export const MetricsSandbox = dynamic(() => import("@/components/viz/MetricsSandbox"), { ssr: false, loading: loading("Завантажую пісочницю метрик") });
export const DropCase = dynamic(() => import("@/components/viz/DropCase"), { ssr: false, loading: loading("Завантажую кейс") });
export const AbsoluteRefVisualizer = dynamic(() => import("@/components/viz/AbsoluteRefVisualizer"), { ssr: false, loading: loading("Завантажую візуалізатор посилань") });
export const FormulaExplainer = dynamic(() => import("@/components/viz/FormulaExplainer"), { ssr: false, loading: loading("Завантажую розбір формули") });
export const PivotTableBuilder = dynamic(() => import("@/components/viz/PivotTableBuilder"), { ssr: false, loading: loading("Завантажую конструктор зведеної таблиці") });
export const ShortcutTrainer = dynamic(() => import("@/components/viz/ShortcutTrainer"), { ssr: false, loading: loading("Завантажую тренажер клавіш") });
export const PowerQueryDemo = dynamic(() => import("@/components/viz/PowerQueryDemo"), { ssr: false, loading: loading("Завантажую Power Query") });
export const ConditionalFormatDemo = dynamic(() => import("@/components/viz/ConditionalFormatDemo"), { ssr: false, loading: loading("Завантажую умовне форматування") });
export const ChartTypeDemo = dynamic(() => import("@/components/viz/ChartTypeDemo"), { ssr: false, loading: loading("Завантажую діаграми") });
export const ExcelDashboardDemo = dynamic(() => import("@/components/viz/ExcelDashboardDemo"), { ssr: false, loading: loading("Завантажую дашборд") });
export const ChartChooser = dynamic(() => import("@/components/viz/ChartChooser"), { ssr: false, loading: loading("Завантажую майстер графіків") });
export const InterviewTrainer = dynamic(() => import("@/components/interview/InterviewTrainer"), { ssr: false, loading: loading("Завантажую банк питань") });
export const LiveCoding = dynamic(() => import("@/components/interview/LiveCoding"), { ssr: false, loading: loading("Завантажую live-coding") });
export const MockTest = dynamic(() => import("@/components/interview/MockTest"), { ssr: false, loading: loading("Завантажую пробний тест") });
export const SkillChecklist = dynamic(() => import("@/components/interview/SkillChecklist"), { ssr: false, loading: loading("Завантажую чек-лист") });
export const GoalSeekDemo = dynamic(() => import("@/components/viz/GoalSeekDemo"), { ssr: false, loading: loading("Завантажую підбір параметра") });
export const SqlPandasTable = dynamic(() => import("@/components/sandbox/SqlPandasTable"), { ssr: false, loading: loading("Завантажую таблицю відповідності") });
export const ExerciseTrainer = dynamic(() => import("@/components/sandbox/ExerciseTrainer"), { ssr: false, loading: loading("Завантажую тренажер") });
