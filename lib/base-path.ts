/**
 * Префікс адреси сайту. На GitHub Pages проєкт живе в підпапці (`/назва-репозиторію`), локально — в корені.
 * Next сам додає його до <Link> і router.push, а до fetch, воркерів і посилань на файли — лише через withBase().
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const withBase = (path: string) => `${BASE_PATH}${path}`;
