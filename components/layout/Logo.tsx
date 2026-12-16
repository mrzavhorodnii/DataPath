import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight" aria-label="DataPath — на головну">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--brand)" />
        <path
          d="M7 22 L13 15 L18 19 L25 10"
          fill="none"
          stroke="var(--bg)"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="10" r="2.4" fill="var(--bg)" />
      </svg>
      <span className="text-[1.0625rem]">DataPath</span>
    </Link>
  );
}
