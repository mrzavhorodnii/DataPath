import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  return {
    // Платформа повністю статична: контент з MDX, прогрес у браузері, без бекенду.
    // Експорт вмикаємо лише для збирання: у dev з `output: "export"` Next падає з помилкою
    // generateStaticParams на будь-якій невідомій адресі замість звичайного 404.
    ...(phase === PHASE_PRODUCTION_BUILD ? { output: "export" as const } : {}),
    // На GitHub Pages сайт відкривається з підпапки https://логін.github.io/назва-репозиторію/.
    // Workflow передає її в NEXT_PUBLIC_BASE_PATH; локально змінна порожня, і сайт працює з кореня.
    // trailingSlash кладе кожну сторінку в теку (sql/joins/index.html): інакше Next під префіксом шукає дані головної за /назва.txt.
    ...(process.env.NEXT_PUBLIC_BASE_PATH ? { basePath: process.env.NEXT_PUBLIC_BASE_PATH, trailingSlash: true } : {}),
    images: { unoptimized: true },
    reactStrictMode: true,
    // Дає змогу запустити другий dev-сервер (перевірки, прев’ю) поруч з основним, не ділячи каталог .next.
    // Лише якщо задано явно: під час статичного експорту Next кладе результат у distDir, а за замовчуванням він має потрапити в out/.
    ...(process.env.NEXT_DIST_DIR ? { distDir: process.env.NEXT_DIST_DIR } : {}),
  };
}
