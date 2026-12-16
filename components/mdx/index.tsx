import { Checkpoint } from "@/components/interactive/Checkpoint";
import Link from "next/link";
import type { ComponentProps } from "react";
import { CodeFigure } from "./CodeFigure";
import { Callout, Intuition, Interview, Mistake, RealWork, Tip } from "@/components/interactive/Callout";
import { Bad, CodeCompare, Good } from "@/components/interactive/CodeCompare";
import { Flashcards } from "@/components/interactive/Flashcards";
import { Glossary } from "@/components/interactive/Glossary";
import { Quiz } from "@/components/interactive/Quiz";
import { ExcelExercise, PandasExercise, SqlExercise } from "@/components/interactive/exercises";
import { CrosswalkTable } from "./CrosswalkTable";
import { AbsoluteRefVisualizer, ChartTypeDemo, ChartChooser, InterviewTrainer, LiveCoding, MockTest, SkillChecklist, ConditionalFormatDemo, ExcelDashboardDemo, FormulaExplainer, GoalSeekDemo, PivotTableBuilder, PowerQueryDemo, ShortcutTrainer, ABTestCalculator, CISimulator, CohortRetentionHeatmap, DropCase, FunnelBuilder, MetricCalculator, MetricTree, MetricsSandbox, UnitEconomicsSimulator, CLTSimulator, DistributionPlayground, PValueIntuition, SqlPandasTable, DataFrameVisualizer, MemoryModel, ExcelSimulator, ExplainVisualizer, GroupByAnimator, JoinVisualizer, NullLogicTable, PythonSandbox, QueryExecutionOrder, SqlSandbox, StatAggregatesVisualizer, WindowFunctionVisualizer } from "./lazy";

function heading(Tag: "h2" | "h3") {
  return function Heading({ id, children, ...rest }: ComponentProps<"h2">) {
    return (
      <Tag id={id} {...rest} className="group relative scroll-mt-24">
        {children}
        {id && (
          <a
            href={`#${id}`}
            aria-label="Посилання на цей розділ"
            className="ml-2 text-muted no-underline opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
          >
            #
          </a>
        )}
      </Tag>
    );
  };
}

function Anchor({ href = "", children, ...rest }: ComponentProps<"a">) {
  if (href.startsWith("/") || href.startsWith("#")) {
    return href.startsWith("#") ? (
      <a href={href} {...rest}>
        {children}
      </a>
    ) : (
      <Link href={href}>{children}</Link>
    );
  }
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" {...rest}>
      {children}
    </a>
  );
}

function Th({ children, ...rest }: ComponentProps<"th">) {
  const empty = children === undefined || children === null || children === "";
  return <th {...rest}>{empty ? <span className="sr-only">Назва</span> : children}</th>;
}

function Figure(props: ComponentProps<"figure">) {
  return "data-rehype-pretty-code-figure" in props ? <CodeFigure {...props} /> : <figure {...props} />;
}

export const mdxComponents = {
  Checkpoint,
  h2: heading("h2"),
  h3: heading("h3"),
  a: Anchor,
  figure: Figure,
  th: Th,
  // Виноски
  Callout,
  Tip,
  Mistake,
  Interview,
  RealWork,
  Intuition,
  // Інтерактив
  Quiz,
  Flashcards,
  Glossary,
  CodeCompare,
  Bad,
  Good,
  // Пісочниці та завдання
  SqlSandbox,
  PythonSandbox,
  ExcelSimulator,
  SqlExercise,
  PandasExercise,
  ExcelExercise,
  // Візуалізатори
  JoinVisualizer,
  NullLogicTable,
  QueryExecutionOrder,
  GroupByAnimator,
  WindowFunctionVisualizer,
  StatAggregatesVisualizer,
  ExplainVisualizer,
  DataFrameVisualizer,
  MemoryModel,
  SqlPandasTable,
  CrosswalkTable,
  DistributionPlayground,
  CLTSimulator,
  PValueIntuition,
  CISimulator,
  ABTestCalculator,
  MetricCalculator,
  FunnelBuilder,
  UnitEconomicsSimulator,
  MetricTree,
  CohortRetentionHeatmap,
  MetricsSandbox,
  DropCase,
  AbsoluteRefVisualizer,
  FormulaExplainer,
  PivotTableBuilder,
  ShortcutTrainer,
  PowerQueryDemo,
  ConditionalFormatDemo,
  GoalSeekDemo,
  InterviewTrainer,
  LiveCoding,
  MockTest,
  SkillChecklist,
  ChartChooser,
 
 
 
 
 
 
  ExcelDashboardDemo,
  ChartTypeDemo,
 
};
