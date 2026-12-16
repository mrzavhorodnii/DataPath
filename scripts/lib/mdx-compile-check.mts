/** Швидка перевірка синтаксису MDX уроків модуля: node --import tsx scripts/lib/mdx-compile-check.mts sql */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

const dir = path.join(process.cwd(), "content", process.argv[2] ?? "sql");
let bad = 0;
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".mdx")).sort()) {
  const { content } = matter(fs.readFileSync(path.join(dir, f), "utf8"));
  try {
    await compile(content, { remarkPlugins: [remarkGfm, remarkMath] });
  } catch (e) {
    bad++;
    console.log(`✗ ${f}: ${(e as Error).message.split("\n")[0]}`);
  }
}
console.log(bad ? `Помилок: ${bad}` : "MDX компілюється без помилок");
process.exit(bad ? 1 : 0);
