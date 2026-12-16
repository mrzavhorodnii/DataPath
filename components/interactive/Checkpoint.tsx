/** Короткий усний розбір перед практикою. Працює до завантаження JavaScript. */
export function Checkpoint({ title, question, answer }: { title: string; question: string; answer: string }) {
  return (
    <aside className="not-prose my-7 rounded-xl border border-accent-border bg-accent-soft p-5">
      <p className="text-xs font-bold uppercase tracking-wider text-accent">Розв’яжіть без коду</p>
      <p className="mt-2 text-lg font-semibold">{title}</p>
      <p className="mt-1 leading-relaxed">{question}</p>
      <details className="mt-3">
        <summary className="w-fit cursor-pointer text-sm font-semibold text-accent hover:underline">Звірити міркування</summary>
        <p className="mt-3 border-t border-accent-border pt-3 leading-relaxed">{answer}</p>
      </details>
    </aside>
  );
}
