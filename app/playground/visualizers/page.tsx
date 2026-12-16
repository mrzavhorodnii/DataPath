import type { Metadata } from "next";
import { ChartChooser, AbsoluteRefVisualizer, ChartTypeDemo, ConditionalFormatDemo, ExcelDashboardDemo, FormulaExplainer, PivotTableBuilder, ABTestCalculator, CISimulator, CLTSimulator, CohortRetentionHeatmap, DistributionPlayground, FunnelBuilder, MetricCalculator, MetricTree, PValueIntuition, UnitEconomicsSimulator, DataFrameVisualizer, ExplainVisualizer, GroupByAnimator, MemoryModel, JoinVisualizer, NullLogicTable, QueryExecutionOrder, WindowFunctionVisualizer } from "@/components/mdx/lazy";

export const metadata: Metadata = {
  title: "Візуалізатори",
  description: "Інтерактивні анімації: JOIN, порядок виконання запиту, GROUP BY, віконні функції, план EXPLAIN, логіка NULL, DataFrame, модель пам’яті Python і Google Таблиці (посилання, зведені таблиці, діаграми та дашборд).",
};

export default function VisualizersPage() {
  return (
    <div data-module="sql" className="mx-auto max-w-[90rem] px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Візуалізатори</h1>
      <p className="mt-3 text-lg text-muted">Усі інтерактивні схеми модулів PostgreSQL, Python, Pandas, статистики, метрик, Google Таблиць і BI на одній сторінці. </p>

      <h2 className="mt-10 text-xl font-bold tracking-tight">JOIN</h2>
      <JoinVisualizer />
      <JoinVisualizer scenario="duplicates" initialType="INNER" />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Порядок виконання запиту</h2>
      <QueryExecutionOrder />

      <h2 className="mt-10 text-xl font-bold tracking-tight">GROUP BY</h2>
      <GroupByAnimator />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Віконні функції</h2>
      <WindowFunctionVisualizer />

      <h2 className="mt-10 text-xl font-bold tracking-tight">План запиту</h2>
      <ExplainVisualizer />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Логіка NULL</h2>
      <NullLogicTable />

      <h2 className="mt-10 text-xl font-bold tracking-tight">DataFrame: merge, concat, groupby, pivot, melt</h2>
      <DataFrameVisualizer />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Модель пам’яті Python</h2>
      <MemoryModel />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Статистика: розподіли та ЦГТ</h2>
      <DistributionPlayground />
      <CLTSimulator />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Статистика: p-value, інтервали та A/B-тест</h2>
      <PValueIntuition />
      <CISimulator />
      <ABTestCalculator />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Метрики: калькулятор</h2>
      <MetricCalculator switcher />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Воронка та юніт-економіка</h2>
      <FunnelBuilder />
      <UnitEconomicsSimulator />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Дерево метрик і когорти</h2>
      <MetricTree />
      <CohortRetentionHeatmap />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Google Таблиці: посилання та розбір формул</h2>
      <AbsoluteRefVisualizer />
      <FormulaExplainer />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Google Таблиці: зведена таблиця</h2>
      <PivotTableBuilder />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Google Таблиці: форматування, діаграми та дашборд</h2>
      <ConditionalFormatDemo />
      <ChartTypeDemo />
      <ExcelDashboardDemo />

      <h2 className="mt-10 text-xl font-bold tracking-tight">Вибір графіка</h2>
      <ChartChooser />
    </div>
  );
}
