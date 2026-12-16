import { test } from "node:test";
import assert from "node:assert/strict";
import { extractHeadings } from "../lib/content";

test("заголовки з snake_case зберігають підкреслення в якорі", () => {
  const h = extractHeadings("## to_datetime и errors\n\n### _курсив_ в заголовке\n");
  assert.equal(h[0].id, "to_datetime-и-errors");
  assert.equal(h[1].text, "курсив в заголовке");
});
