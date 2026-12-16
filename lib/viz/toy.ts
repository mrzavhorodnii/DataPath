/**
 * Дані для візуалізаторів. Збігаються з toy-базою (data/seed/toy-data.sql), тому все, що
 * показано на анімації, можна повторити запитом у пісочниці на «ShopFlow, toy-база».
 */

export type Cell = string | number | boolean | null;
export type Row = Record<string, Cell>;

export interface Table {
  name: string;
  columns: string[];
  rows: Row[];
}

export const TOY_USERS: Table = {
  name: "users",
  columns: ["id", "country", "device"],
  rows: [
    { id: 1, country: "Україна", device: "ios" },
    { id: 2, country: "Україна", device: "android" },
    { id: 3, country: "Польща", device: "android" },
    { id: 4, country: "Німеччина", device: "web" },
    { id: 5, country: "Україна", device: "ios" },
    { id: 6, country: "Україна", device: "web" },
  ],
};

export const TOY_ORDERS: Table = {
  name: "orders",
  columns: ["id", "user_id", "status", "platform", "promo_code"],
  rows: [
    { id: 1, user_id: 1, status: "completed", platform: "ios", promo_code: "WELCOME10" },
    { id: 2, user_id: 1, status: "completed", platform: "ios", promo_code: null },
    { id: 3, user_id: 2, status: "completed", platform: "web", promo_code: null },
    { id: 4, user_id: 2, status: "returned", platform: "web", promo_code: "SUMMER20" },
    { id: 5, user_id: 3, status: "completed", platform: "web", promo_code: "WELCOME10" },
    { id: 6, user_id: 4, status: "cancelled", platform: "web", promo_code: null },
    { id: 7, user_id: 5, status: "cancelled", platform: "ios", promo_code: null },
    { id: 8, user_id: 1, status: "completed", platform: "ios", promo_code: "FREESHIP" },
  ],
};

/** Сума замовлення = сума по позиціях (quantity × unit_price − discount) з toy-бази. */
export const TOY_ORDER_TOTALS: Record<number, number> = { 1: 5391, 2: 690, 3: 45990, 4: 6392, 5: 7254, 6: 2490, 7: 1490, 8: 11980 };

export const TOY_ORDERS_WITH_TOTAL: Table = {
  name: "orders",
  columns: ["id", "user_id", "status", "platform", "promo_code", "total"],
  rows: TOY_ORDERS.rows.map((r) => ({ ...r, total: TOY_ORDER_TOTALS[r.id as number] })),
};

/** Користувачі й замовлення з «дублями ключів» — для демонстрації вибуху рядків. */
export const DUP_LEFT: Table = {
  name: "orders",
  columns: ["id", "user_id"],
  rows: [
    { id: 1, user_id: 1 },
    { id: 2, user_id: 1 },
    { id: 3, user_id: 2 },
  ],
};

export const DUP_RIGHT: Table = {
  name: "subscriptions",
  columns: ["id", "user_id", "plan"],
  rows: [
    { id: 1, user_id: 1, plan: "plus_monthly" },
    { id: 2, user_id: 1, plan: "premium_monthly" },
    { id: 3, user_id: 2, plan: "plus_annual" },
  ],
};

export const isNull = (v: Cell | undefined) => v === null || v === undefined;

export function formatCell(v: Cell | undefined): string {
  if (v === null || v === undefined) return "NULL";
  return String(v);
}
