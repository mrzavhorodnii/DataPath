"use client";

const COLORS = ["--brand", "--m-sql", "--m-python", "--m-statistics", "--m-metrics", "--m-sheets"];

/**
 * Невеликий салют із конфетті навколо елемента: при правильному розв’язанні завдання і пройденому уроці.
 * Кольори — з токенів теми, тому в «М’якому контрасті» вони теж приглушені. За «Зменшити рух» нічого не робить.
 */
export function celebrate(anchor: Element | null, count = 22) {
  if (!anchor || typeof window === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = anchor.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const style = getComputedStyle(document.documentElement);
  const palette = COLORS.map((c) => style.getPropertyValue(c).trim()).filter(Boolean);

  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    const size = 5 + Math.random() * 4;
    Object.assign(piece.style, {
      position: "fixed",
      left: `${x}px`,
      top: `${y}px`,
      width: `${size}px`,
      height: `${size * (Math.random() < 0.5 ? 1 : 0.5)}px`,
      borderRadius: Math.random() < 0.4 ? "50%" : "2px",
      background: palette[i % palette.length] || "currentColor",
      pointerEvents: "none",
      zIndex: "70",
    });
    document.body.appendChild(piece);
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const distance = 50 + Math.random() * 70;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance - 30;
    const spin = (Math.random() - 0.5) * 540;
    piece
      .animate(
        [
          { transform: "translate(-50%, -50%) rotate(0deg)", opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.55 },
          { transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 60}px)) rotate(${spin}deg)`, opacity: 0 },
        ],
        { duration: 900 + Math.random() * 400, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
      )
      .finished.finally(() => piece.remove());
  }
}
