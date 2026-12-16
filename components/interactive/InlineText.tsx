import { Fragment } from "react";

/** Рендерить `код` в зворотних лапках як <code>, решту — звичайним текстом. */
export function InlineText({ text }: { text: string }) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
          <code
            key={i}
            className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[0.85em] font-medium"
          >
            {part.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
