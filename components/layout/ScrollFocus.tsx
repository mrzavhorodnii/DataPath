"use client";

import { useEffect } from "react";

const CANDIDATES = ".overflow-auto, .overflow-x-auto, .overflow-y-auto, pre";
const FOCUSABLE = "a[href], button, input, select, textarea, [tabindex], [contenteditable='true']";

/**
 * Прокручувані області (таблиці результатів, блоки коду) мають керуватися з клавіатури:
 * даємо фокус тим, кому прокрутка справді потрібна і всередині немає власних елементів керування.
 */
export function ScrollFocus() {
  useEffect(() => {
    const main = document.getElementById("main");
    if (!main) return;
    let timer = 0;

    const apply = () => {
      for (const el of main.querySelectorAll<HTMLElement>(CANDIDATES)) {
        if (el.hasAttribute("tabindex") || el.closest(".cm-editor")) continue;
        const overflow = getComputedStyle(el);
        const scrolls =
          (/(auto|scroll)/.test(overflow.overflowX) && el.scrollWidth > el.clientWidth + 1) ||
          (/(auto|scroll)/.test(overflow.overflowY) && el.scrollHeight > el.clientHeight + 1);
        if (scrolls && !el.querySelector(FOCUSABLE)) el.setAttribute("tabindex", "0");
      }
    };
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(apply, 400);
    };

    schedule();
    const observer = new MutationObserver(schedule);
    observer.observe(main, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return null;
}
