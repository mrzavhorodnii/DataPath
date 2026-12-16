import type { Metadata, Viewport } from "next";
import { JetBrains_Mono, Nunito } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { ScrollFocus } from "@/components/layout/ScrollFocus";
import { ProgressProvider } from "@/components/progress/ProgressProvider";
import { CommandPalette } from "@/components/search/CommandPalette";

// М’який шрифт з округлими закінченнями: спокійніший для очей, ніж суворий гротеск.
const nunito = Nunito({ subsets: ["latin", "cyrillic"], variable: "--font-text", display: "swap" });
const jetbrains = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "DataPath — шлях до професії дата-аналітика",
    template: "%s · DataPath",
  },
  description:
    "Інтерактивний курс українською: SQL (PostgreSQL), Python, Pandas, статистика, метрики та Google Таблиці — від нуля до співбесіди.",
};

export const viewport: Viewport = {
  themeColor: "#201f1d",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk" className={`dark ${nunito.variable} ${jetbrains.variable}`} data-contrast="soft" suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:shadow-lg"
        >
          Перейти до вмісту
        </a>
        <ProgressProvider />
        <Header />
        <main id="main" className="flex-1">
          {children}
        </main>
        <Footer />
        <ScrollFocus />
        <CommandPalette />
      </body>
    </html>
  );
}
