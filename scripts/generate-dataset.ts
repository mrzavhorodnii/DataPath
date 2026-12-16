/**
 * Генератор навчальної бази ShopFlow. Повністю детермінований (фіксований seed):
 * повторний запуск дає побайтово ті самі файли.
 *
 *   bun run dataset
 *
 * Результат: public/datasets/shopflow/*.csv, stats.json і копія schema.sql.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import {
  DAY, DAYS, END, EVENTS_START, MAX_SEASON, START, Rng,
  addMonths, choice, csvLine, cumulativeSampler, expo, floorDay, fmtDate, fmtTs, int, lognormal,
  normal, pick, poisson, round2, seasonMult, shuffle, streamRng, timeOfDay, uniform,
} from "./dataset/rng";
import { Product, PRODUCT_CATEGORIES, createProductSampler, generateProducts, productRows } from "./dataset/products";
import { employeeRows, generateEmployees } from "./dataset/employees";

const OUT_DIR = path.join(process.cwd(), "public", "datasets", "shopflow");
const TARGET_USERS = 5000;
const TARGET_ORDERS = 30_000;
const TARGET_EVENTS = 200_000;

/* ======================================================================== */
/* Користувачі                                                               */
/* ======================================================================== */

type Device = "ios" | "android" | "web";
type Channel = "organic" | "paid_search" | "social_ads" | "referral" | "email" | "affiliate";

interface User {
  id: number;
  regMs: number;
  country: string;
  city: string | null;
  channel: Channel;
  device: Device;
  gender: string | null;
  age: number | null;
  favoriteCategory: string | null;
}

const CHANNELS: Channel[] = ["organic", "paid_search", "social_ads", "referral", "email", "affiliate"];
const CHANNEL_PARAMS: Record<Channel, { buyer: number; churn: number; cac: number }> = {
  organic: { buyer: 0.86, churn: 0.1, cac: 0 },
  referral: { buyer: 0.88, churn: 0.08, cac: 1500 },
  email: { buyer: 0.82, churn: 0.11, cac: 300 },
  affiliate: { buyer: 0.72, churn: 0.17, cac: 3500 },
  paid_search: { buyer: 0.78, churn: 0.15, cac: 2600 },
  social_ads: { buyer: 0.7, churn: 0.18, cac: 2150 },
};

const COUNTRIES: { name: string; weight: number; cities: [string, number][] }[] = [
  { name: "Україна", weight: 64, cities: [["Київ", 30], ["Львів", 14], ["Одеса", 5], ["Дніпро", 5], ["Харків", 5], ["Запоріжжя", 4], ["Вінниця", 4], ["Полтава", 3], ["Івано-Франківськ", 3], ["Чернігів", 3], ["Житомир", 3], ["Черкаси", 2], ["Суми", 2], ["Тернопіль", 2], ["Ужгород", 2], ["Рівне", 2]] },
  { name: "Польща", weight: 11, cities: [["Варшава", 40], ["Краків", 35], ["Вроцлав", 15], ["Гданськ", 10]] },
  { name: "Німеччина", weight: 8, cities: [["Берлін", 55], ["Мюнхен", 15], ["Гамбург", 12], ["Франкфурт-на-Майні", 10], ["Лейпциг", 8]] },
  { name: "Чехія", weight: 5, cities: [["Прага", 60], ["Брно", 20], ["Острава", 10], ["Пльзень", 10]] },
  { name: "Молдова", weight: 4, cities: [["Кишинів", 75], ["Бєльці", 15], ["Кагул", 10]] },
  { name: "Румунія", weight: 3, cities: [["Бухарест", 70], ["Клуж-Напока", 20], ["Ясси", 10]] },
  { name: "Литва", weight: 3, cities: [["Вільнюс", 75], ["Каунас", 25]] },
  { name: "Словаччина", weight: 2, cities: [["Братислава", 75], ["Кошиці", 15], ["Жиліна", 10]] },
];

function generateUsers(categoryWeights: number[]): User[] {
  const r = streamRng(1, 0);

  // Вага кожного дня: зростання аудиторії, сезонність і «чорна п’ятниця».
  const dayWeights = Array.from({ length: DAYS }, (_, d) => {
    const ms = START + d * DAY;
    const dow = new Date(ms).getUTCDay();
    return (1 + (0.9 * d) / DAYS) * seasonMult(ms) * (dow === 0 || dow === 6 ? 1.1 : 1);
  });
  const sampleDay = cumulativeSampler(dayWeights);
  const regs = Array.from({ length: TARGET_USERS }, () => START + sampleDay(r) * DAY + timeOfDay(r)).sort((a, b) => a - b);

  return regs.map((regMs, i) => {
    const id = i + 1;
    const u = streamRng(2, id);
    const progress = (regMs - START) / (DAYS * DAY);

    const country = pick(u, COUNTRIES, COUNTRIES.map((c) => c.weight));
    const channel = pick(
      u,
      CHANNELS,
      [0.32 - 0.08 * progress, 0.2 + 0.04 * progress, 0.14 + 0.08 * progress, 0.12, 0.08 - 0.01 * progress, 0.14 - 0.03 * progress],
    );
    const device = pick<Device>(u, ["ios", "android", "web"], [34, 36, 30]);

    let city: string | null = pick(u, country.cities.map((c) => c[0]), country.cities.map((c) => c[1]));
    const cityNoise = u();
    if (cityNoise < 0.03) city = null;
    else if (cityNoise < 0.0375) city = city + " "; // кінцевий пробіл
    else if (cityNoise < 0.045) city = city.toLowerCase();
    else if (cityNoise < 0.05) city = city.toUpperCase();

    let gender: string | null = pick(u, ["F", "M", null, "female", "male"], [51, 43.5, 4, 0.75, 0.75]);
    let age: number | null = Math.round(Math.min(70, Math.max(16, 32 + 9 * normal(u))));
    const ageNoise = u();
    if (ageNoise < 0.05) age = null;
    else if (ageNoise < 0.052) age = 0;
    else if (ageNoise < 0.053) age = pick(u, [120, 125, 150], [1, 1, 1]);
    else if (ageNoise < 0.0536) age = 999;
    if (gender === null && u() < 0.5) gender = null;

    const favoriteCategory = u() < 0.7 ? pick(u, PRODUCT_CATEGORIES, categoryWeights) : null;
    return { id, regMs, country: country.name, city, channel, device, gender, age, favoriteCategory };
  });
}

/* ======================================================================== */
/* Версії застосунку (потрібні для історії про збійний реліз)                */
/* ======================================================================== */

const RELEASE_420 = Date.UTC(2025, 8, 15);
const RELEASE_421 = Date.UTC(2025, 9, 6);

interface VersionLag { adopt: number; fix: number; neverUpdates: boolean }
const lagCache = new Map<number, VersionLag>();
function versionLag(userId: number): VersionLag {
  let lag = lagCache.get(userId);
  if (!lag) {
    const r = streamRng(3, userId);
    lag = { adopt: expo(r, 5) * DAY, fix: expo(r, 4) * DAY, neverUpdates: r() < 0.08 };
    lagCache.set(userId, lag);
  }
  return lag;
}

function appVersion(userId: number, ms: number): string {
  if (ms < RELEASE_420) return "4.1.0";
  const lag = versionLag(userId);
  if (lag.neverUpdates) return "4.1.0";
  if (ms < RELEASE_420 + lag.adopt) return "4.1.0";
  if (ms < RELEASE_421 + lag.fix) return "4.2.0";
  return "4.2.1";
}

/** Збій: у версії 4.2.0 на Android оформлення замовлення часто «падає». */
const isBugged = (device: Device, version: string) => device === "android" && version === "4.2.0";

/* ======================================================================== */
/* Замовлення                                                                */
/* ======================================================================== */

interface OrderItem { product: Product; qty: number; unitPrice: number; discount: number }
interface Order {
  id: number;
  user: User;
  ms: number;
  status: "completed" | "cancelled" | "returned";
  promo: string | null;
  payment: string;
  platform: Device;
  items: OrderItem[];
  total: number;
}
interface DroppedPurchase { user: User; ms: number; products: Product[] }

const PROMOS: Record<string, number> = { WELCOME10: 10, SPRING15: 15, SUMMER20: 20, BLACKFRIDAY25: 25, NEWYEAR15: 15, VIP5: 5, FREESHIP: 0 };

function choosePromo(r: Rng, ms: number, orderIndex: number): string | null {
  if (orderIndex === 0 && r() < 0.45) return "WELCOME10";
  const d = new Date(ms);
  const m = d.getUTCMonth();
  const day = d.getUTCDate();
  if (m === 10 && day >= 24 && r() < 0.6) return "BLACKFRIDAY25";
  if ((m === 11 && day >= 15 || m === 0 && day <= 10) && r() < 0.3) return "NEWYEAR15";
  if (m >= 5 && m <= 7 && r() < 0.15) return "SUMMER20";
  if (m >= 2 && m <= 4 && r() < 0.12) return "SPRING15";
  if (orderIndex >= 5 && r() < 0.2) return "VIP5";
  if (r() < 0.06) return "FREESHIP";
  return null;
}

function generateOrders(users: User[], sampler: ReturnType<typeof createProductSampler>, gapMultiplier: number) {
  const orders: Omit<Order, "id">[] = [];
  const dropped: DroppedPurchase[] = [];

  for (const user of users) {
    const r = streamRng(4, user.id);
    const params = CHANNEL_PARAMS[user.channel];
    if (r() > params.buyer) continue;

    const medianGapDays = lognormal(r, 24, 0.5) * gapMultiplier;
    let t = user.regMs + (r() < 0.3 ? uniform(r, 5 * 60_000, 6 * 3_600_000) : expo(r, 3) * DAY + timeOfDay(r));
    let placed = 0;

    while (t <= END) {
      const accept = seasonMult(t) / MAX_SEASON;
      if (r() < accept) {
        const platform: Device = user.device === "web" ? "web" : r() < 0.88 ? user.device : "web";
        const version = platform === "web" ? "" : appVersion(user.id, t);
        const items = buildItems(r, sampler, user, t);
        if (platform !== "web" && isBugged(platform, version) && r() < 0.7) {
          dropped.push({ user, ms: t, products: items.map((i) => i.product) });
        } else {
          const promo = choosePromo(r, t, placed);
          const pct = promo ? PROMOS[promo] : 0;
          for (const it of items) {
            const line = it.qty * it.unitPrice;
            if (pct > 0) it.discount = round2((line * pct) / 100);
            else if (r() < 0.04) it.discount = round2((line * int(r, 10, 20)) / 100);
          }
          const sr = r();
          orders.push({
            user,
            ms: t,
            status: sr < 0.08 ? "cancelled" : sr < 0.14 ? "returned" : "completed",
            promo,
            payment: pick(r, ["card", "wallet", "cash", "installment"], [60, 22, 9, 9]),
            platform,
            items,
            total: round2(items.reduce((n, it) => n + it.qty * it.unitPrice - it.discount, 0)),
          });
          placed++;
          if (r() < params.churn) break;
        }
      }
      const gapDays = Math.max(1, lognormal(r, medianGapDays, 0.6));
      t = floorDay(t + gapDays * DAY) + timeOfDay(r);
    }
  }
  return { orders, dropped };
}

function buildItems(r: Rng, sampler: ReturnType<typeof createProductSampler>, user: User, ms: number): OrderItem[] {
  const count = pick(r, [1, 2, 3, 4, 5], [52, 26, 13, 6, 3]);
  const chosen = new Map<number, OrderItem>();
  const priceFactor = 0.93 + 0.07 * ((ms - START) / (DAYS * DAY));
  for (let i = 0; i < count; i++) {
    const product = sampler.sample(r, ms, user.favoriteCategory);
    if (chosen.has(product.id)) continue;
    chosen.set(product.id, {
      product,
      qty: pick(r, [1, 2, 3], [85, 11, 4]),
      unitPrice: round2(Math.round(product.price * priceFactor)),
      discount: 0,
    });
  }
  return [...chosen.values()];
}

/** Підбирає множник інтервалів між замовленнями, щоб отримати ≈ TARGET_ORDERS замовлень. */
function calibrateOrders(users: User[], sampler: ReturnType<typeof createProductSampler>) {
  let lo = 0.05;
  let hi = 4;
  let best = generateOrders(users, sampler, 1);
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    const candidate = generateOrders(users, sampler, mid);
    if (Math.abs(candidate.orders.length - TARGET_ORDERS) < Math.abs(best.orders.length - TARGET_ORDERS)) best = candidate;
    if (candidate.orders.length > TARGET_ORDERS) lo = mid;
    else hi = mid;
    if (Math.abs(best.orders.length - TARGET_ORDERS) < 100) break;
  }
  return best;
}

/* ======================================================================== */
/* Події застосунку                                                          */
/* ======================================================================== */

interface RawEvent { ms: number; type: string; productId: number | null; props: object | null }
interface RawSession { user: User; start: number; events: RawEvent[] }

const jsonCell = (o: object | null) => (o ? JSON.stringify(o) : null);

function viewEvent(r: Rng, ms: number, productId: number): RawEvent {
  return { ms, type: "view_item", productId, props: { list: pick(r, ["search", "category", "recommendations"], [35, 40, 25]) } };
}

function openEvent(r: Rng, user: User, ms: number): RawEvent {
  return {
    ms,
    type: "app_open",
    productId: null,
    props: { app_version: appVersion(user.id, ms), source: pick(r, ["direct", "push", "deeplink"], [70, 22, 8]) },
  };
}

/** Сесія навколо замовлення: перегляди, кошик, оформлення і (якщо замовлення відбулося) покупка. */
function purchaseSession(r: Rng, user: User, ms: number, products: Product[], sampler: ReturnType<typeof createProductSampler>, order: Order | null): RawSession {
  // Сесія не може початися раніше реєстрації (перше замовлення буває за лічені хвилини після неї).
  const span = Math.min(4 * 60_000 + expo(r, 6 * 60_000), ms - user.regMs - 5000);
  const start = ms - span;
  const extraViews = r() < 0.3 ? [sampler.sample(r, ms, user.favoriteCategory)] : [];
  const list = [...products, ...extraViews];
  const kinds: { type: string; productId: number | null }[] = [{ type: "app_open", productId: null }];
  list.forEach((p) => kinds.push({ type: "view_item", productId: p.id }));
  products.forEach((p) => kinds.push({ type: "add_to_cart", productId: p.id }));
  kinds.push({ type: "checkout", productId: null });
  if (order) kinds.push({ type: "purchase", productId: null });

  const inner = Array.from({ length: kinds.length - 2 }, () => start + 10_000 + r() * (span - 40_000)).sort((a, b) => a - b);
  const times = [start, ...inner, ms - 20_000];
  if (order) times.push(ms);
  const events = kinds.map((k, i): RawEvent => {
    const t = Math.round(times[i] / 1000) * 1000;
    if (k.type === "app_open") return openEvent(r, user, t);
    if (k.type === "view_item") return viewEvent(r, t, k.productId!);
    if (k.type === "purchase") return { ms: t, type: "purchase", productId: null, props: { order_value: order!.total, items: order!.items.length } };
    return { ms: t, type: k.type, productId: k.productId, props: null };
  });
  return { user, start, events };
}

function browsingSession(r: Rng, user: User, start: number, sampler: ReturnType<typeof createProductSampler>): RawSession {
  const events: RawEvent[] = [openEvent(r, user, start)];
  let t = start;
  const step = () => (t += Math.round((3 + expo(r, 25)) * 1000));
  if (r() < 0.66) {
    const views: Product[] = [];
    const n = 1 + poisson(r, 1.2);
    for (let i = 0; i < n; i++) {
      const p = sampler.sample(r, t, user.favoriteCategory);
      views.push(p);
      events.push(viewEvent(r, step(), p.id));
    }
    if (r() < 0.36) {
      const carts = r() < 0.3 ? 2 : 1;
      for (let i = 0; i < carts; i++) events.push({ ms: step(), type: "add_to_cart", productId: choice(r, views).id, props: null });
      const bugged = isBugged(user.device, appVersion(user.id, t));
      if (r() < (bugged ? 0.12 : 0.4)) events.push({ ms: step(), type: "checkout", productId: null, props: null });
    }
  }
  return { user, start, events };
}

function generateEvents(users: User[], orders: Order[], dropped: DroppedPurchase[], sampler: ReturnType<typeof createProductSampler>, rateFactor: number) {
  const sessions: RawSession[] = [];
  const lastOrder = new Map<number, number>();
  for (const o of orders) lastOrder.set(o.user.id, Math.max(lastOrder.get(o.user.id) ?? 0, o.ms));

  for (const user of users) {
    if (user.device === "web") continue;
    const r = streamRng(5, user.id);
    const base = Math.min(1.4, lognormal(r, 0.16, 0.7));
    const last = lastOrder.get(user.id);
    const activeUntil = Math.min(END, last !== undefined ? last + expo(r, 50) * DAY : user.regMs + expo(r, 25) * DAY);

    // Перша сесія — сама реєстрація.
    if (user.regMs >= EVENTS_START) sessions.push(browsingSession(r, user, user.regMs, sampler));

    const from = floorDay(Math.max(user.regMs, EVENTS_START));
    for (let day = from; day <= activeUntil; day += DAY) {
      const age = (day - user.regMs) / DAY;
      const lambda = base * (0.25 + 0.75 * Math.exp(-age / 45)) * rateFactor * (new Date(day).getUTCDay() % 6 === 0 ? 1.1 : 1);
      const n = poisson(r, lambda);
      for (let i = 0; i < n; i++) {
        const start = day + timeOfDay(r);
        if (start < user.regMs + 60_000 || start > END) continue;
        sessions.push(browsingSession(r, user, start, sampler));
      }
    }
  }

  for (const o of orders) {
    if (o.platform === "web" || o.ms < EVENTS_START) continue;
    const r = streamRng(6, o.id);
    sessions.push(purchaseSession(r, o.user, o.ms, o.items.map((i) => i.product), sampler, o));
  }
  dropped.forEach((d, i) => {
    if (d.ms < EVENTS_START) return;
    sessions.push(purchaseSession(streamRng(7, i), d.user, d.ms, d.products, sampler, null));
  });
  return sessions;
}

function calibrateEvents(users: User[], orders: Order[], dropped: DroppedPurchase[], sampler: ReturnType<typeof createProductSampler>) {
  const count = (s: RawSession[]) => s.reduce((n, x) => n + x.events.length, 0);
  let lo = 0.3;
  let hi = 12;
  let best = generateEvents(users, orders, dropped, sampler, 1);
  let bestCount = count(best);
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    const candidate = generateEvents(users, orders, dropped, sampler, mid);
    const n = count(candidate);
    if (Math.abs(n - TARGET_EVENTS) < Math.abs(bestCount - TARGET_EVENTS)) {
      best = candidate;
      bestCount = n;
    }
    if (n > TARGET_EVENTS) hi = mid;
    else lo = mid;
    if (Math.abs(bestCount - TARGET_EVENTS) < 1500) break;
  }
  return best;
}

/* ======================================================================== */
/* Підписки, маркетинг, A/B                                                  */
/* ======================================================================== */

const PLANS = { plus_monthly: 299, plus_annual: 2490 / 12, premium_monthly: 599 } as const;

function generateSubscriptions(users: User[], orders: Order[]) {
  const firstOrder = new Map<number, number>();
  const orderCount = new Map<number, number>();
  for (const o of orders) {
    if (!firstOrder.has(o.user.id)) firstOrder.set(o.user.id, o.ms);
    orderCount.set(o.user.id, (orderCount.get(o.user.id) ?? 0) + 1);
  }
  const rows: { userId: number; plan: keyof typeof PLANS; start: number; end: number | null; status: string }[] = [];
  const lastDay = floorDay(END);

  for (const user of users) {
    const first = firstOrder.get(user.id);
    if (first === undefined) continue;
    const r = streamRng(8, user.id);
    const p = Math.min(0.32, 0.08 + 0.025 * (orderCount.get(user.id) ?? 0));
    if (r() > p) continue;

    let start = floorDay(first) + int(r, 0, 120) * DAY;
    const plan = pick(r, Object.keys(PLANS) as (keyof typeof PLANS)[], [62, 20, 18]);
    let current: keyof typeof PLANS = plan;
    for (let spell = 0; spell < 3 && start < lastDay; spell++) {
      const hazard = current === "premium_monthly" ? 0.08 : 0.11;
      let months = 1;
      if (current === "plus_annual") {
        months = 12;
        while (r() < 0.55) months += 12;
      } else {
        while (r() > hazard) months++;
      }
      const end = addMonths(start, months);
      if (end > lastDay) {
        rows.push({ userId: user.id, plan: current, start, end: null, status: "active" });
        break;
      }
      rows.push({ userId: user.id, plan: current, start, end, status: r() < 0.75 ? "canceled" : "expired" });
      if (r() > 0.07) break;
      start = end + int(r, 20, 200) * DAY;
      current = r() < 0.2 ? pick(r, Object.keys(PLANS) as (keyof typeof PLANS)[], [1, 1, 1]) : current;
    }
  }
  rows.sort((a, b) => a.start - b.start || a.userId - b.userId);
  return rows;
}

const SPEND_CHANNELS = ["paid_search", "social_ads", "email", "affiliate", "referral"] as const;
const SPEND_PARAMS = {
  paid_search: { cpm: 1100, ctr: 0.045 },
  social_ads: { cpm: 650, ctr: 0.011 },
  email: { cpm: 120, ctr: 0.028 },
  affiliate: { cpm: 500, ctr: 0.018 },
  referral: { cpm: 0, ctr: 0 },
} as const;

function generateSpend(users: User[]) {
  const r = streamRng(9, 0);
  const newUsers = new Map<string, number>();
  for (const u of users) {
    const key = `${Math.floor((u.regMs - START) / DAY)}|${u.channel}`;
    newUsers.set(key, (newUsers.get(key) ?? 0) + 1);
  }
  const avgDaily = (c: Channel) => users.filter((u) => u.channel === c).length / DAYS;
  const rows: (string | number | null)[][] = [];
  for (let d = 0; d < DAYS; d++) {
    const ms = START + d * DAY;
    const season = 1 + (seasonMult(ms) - 1) * 0.5;
    for (const channel of SPEND_CHANNELS) {
      const cac = CHANNEL_PARAMS[channel].cac * season;
      const n = newUsers.get(`${d}|${channel}`) ?? 0;
      const noise = lognormal(r, 1, 0.3);
      const spend = round2(Math.max(0, n * cac * noise + 0.35 * cac * avgDaily(channel) * lognormal(r, 1, 0.25)));
      const { cpm, ctr } = SPEND_PARAMS[channel];
      if (channel === "referral") {
        rows.push([fmtDate(ms), channel, spend.toFixed(2), null, null]);
        continue;
      }
      const impressions = Math.max(1, Math.round((spend / cpm) * 1000 * lognormal(r, 1, 0.08)));
      const clicks = Math.max(0, Math.round(impressions * ctr * lognormal(r, 1, 0.12)));
      rows.push([fmtDate(ms), channel, spend.toFixed(2), impressions, clicks]);
    }
  }
  return rows;
}

/** Z-статистика для різниці двох часток. */
function zScore(a: { n: number; x: number }, b: { n: number; x: number }) {
  const pa = a.x / a.n;
  const pb = b.x / b.n;
  const pooled = (a.x + b.x) / (a.n + b.n);
  return (pb - pa) / Math.sqrt(pooled * (1 - pooled) * (1 / a.n + 1 / b.n));
}

function generateAbTests(users: User[]) {
  const rows: (string | number | boolean)[][] = [];
  let id = 1;

  /**
   * Seed експерименту підбирається так, щоб навчальний кейс вийшов очікуваним:
   * перший тест — помітний, але не «стовідсотковий» ефект, другий — без ефекту.
   */
  const run = (name: string, n: number, shareB: number, convA: number, convB: number, from: number, to: number, firstStream: number, accept: (z: number) => boolean) => {
    for (let stream = firstStream; stream < firstStream + 400; stream++) {
      const r = streamRng(stream, 0);
      const eligible = users.filter((u) => u.regMs < from);
      const picked = shuffle(r, [...eligible]).slice(0, n);
      const assigned = picked.map((u) => ({ u, at: from + Math.floor(r() * (to - from)) })).sort((a, b) => a.at - b.at);
      const out: (string | number | boolean)[][] = [];
      const tally = { A: { n: 0, x: 0 }, B: { n: 0, x: 0 } };
      let localId = id;
      for (const { u, at } of assigned) {
        const group = r() < shareB ? "B" : "A";
        const converted = r() < (group === "A" ? convA : convB);
        const revenue = converted ? round2(Math.round(lognormal(r, 2100, 0.75))) : 0;
        tally[group].n++;
        if (converted) tally[group].x++;
        out.push([localId++, name, u.id, group, fmtTs(at), converted, revenue.toFixed(2)]);
      }
      if (accept(zScore(tally.A, tally.B))) {
        rows.push(...out);
        id = localId;
        return;
      }
    }
    throw new Error(`не вдалося підібрати seed для експерименту ${name}`);
  };

  run("checkout_redesign", 3200, 0.5, 0.12, 0.146, Date.UTC(2025, 9, 20), Date.UTC(2025, 10, 10), 100, (z) => z > 2.0 && z < 3.0);
  // Другий тест навмисно з перекосом у розподілі груп (SRM) і без реального ефекту.
  run("free_shipping_banner", 2600, 0.455, 0.1, 0.1, Date.UTC(2025, 10, 17), Date.UTC(2025, 11, 5), 600, (z) => Math.abs(z) < 0.8);
  return rows;
}

/* ======================================================================== */
/* Запис файлів                                                              */
/* ======================================================================== */

function writeCsv(name: string, header: string[], rows: Iterable<(string | number | boolean | null | undefined)[]>) {
  const lines = [csvLine(header)];
  let count = 0;
  for (const row of rows) {
    lines.push(csvLine(row));
    count++;
  }
  fs.writeFileSync(path.join(OUT_DIR, `${name}.csv`), lines.join("\n") + "\n");
  return count;
}

function main() {
  const t0 = Date.now();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const products = generateProducts(300);
  const sampler = createProductSampler(products);
  const users = generateUsers(sampler.categoryWeights);
  console.log(`користувачі: ${users.length}`);

  const { orders: rawOrders, dropped } = calibrateOrders(users, sampler);
  const orders: Order[] = rawOrders.sort((a, b) => a.ms - b.ms).map((o, i) => ({ ...o, id: i + 1 }));
  console.log(`замовлення: ${orders.length}, втрачено через збій: ${dropped.length}`);

  const sessions = calibrateEvents(users, orders, dropped, sampler).sort((a, b) => a.start - b.start);
  const flat: { ms: number; session: string; user: User; ev: RawEvent; seq: number }[] = [];
  sessions.forEach((s, i) => {
    const sid = `s${String(i + 1).padStart(6, "0")}`;
    s.events.forEach((ev) => flat.push({ ms: ev.ms, session: sid, user: s.user, ev, seq: flat.length }));
  });
  // Трохи «бруду»: точні дублікати подій і пропущений product_id у переглядів.
  const dr = streamRng(40, 0);
  const dupes = flat.filter(() => dr() < 0.0025).map((e) => ({ ...e, seq: e.seq + 0.5 }));
  const all = [...flat, ...dupes].sort((a, b) => a.ms - b.ms || a.seq - b.seq);
  all.forEach((e) => {
    if (e.ev.type === "view_item" && dr() < 0.002) e.ev = { ...e.ev, productId: null };
  });
  console.log(`події: ${all.length} у ${sessions.length} сесіях (дублікатів: ${dupes.length})`);

  const subs = generateSubscriptions(users, orders);
  const employees = generateEmployees();

  const counts: Record<string, number> = {};
  counts.users = writeCsv("users", ["id", "registered_at", "country", "city", "acquisition_channel", "device", "gender", "age"],
    users.map((u) => [u.id, fmtTs(u.regMs), u.country, u.city, u.channel, u.device, u.gender, u.age]));
  counts.products = writeCsv("products", ["id", "name", "category", "subcategory", "brand", "price", "cost", "created_at", "is_active"], productRows(products));
  counts.orders = writeCsv("orders", ["id", "user_id", "ordered_at", "status", "promo_code", "payment_method", "platform"],
    orders.map((o) => [o.id, o.user.id, fmtTs(o.ms), o.status, o.promo, o.payment, o.platform]));
  counts.order_items = writeCsv("order_items", ["order_id", "product_id", "quantity", "unit_price", "discount"],
    orders.flatMap((o) => o.items.map((it) => [o.id, it.product.id, it.qty, it.unitPrice.toFixed(2), it.discount.toFixed(2)])));
  counts.events = writeCsv("events", ["id", "user_id", "session_id", "event_ts", "event_type", "product_id", "platform", "properties"],
    all.map((e, i) => [i + 1, e.user.id, e.session, fmtTs(e.ms), e.ev.type, e.ev.productId, e.user.device, jsonCell(e.ev.props)]));
  counts.subscriptions = writeCsv("subscriptions", ["id", "user_id", "plan", "started_at", "ended_at", "status", "mrr"],
    subs.map((s, i) => [i + 1, s.userId, s.plan, fmtDate(s.start), s.end === null ? null : fmtDate(s.end), s.status, PLANS[s.plan].toFixed(2)]));
  counts.marketing_spend = writeCsv("marketing_spend", ["date", "channel", "spend", "impressions", "clicks"], generateSpend(users));
  counts.ab_test_results = writeCsv("ab_test_results", ["id", "experiment", "user_id", "group_name", "assigned_at", "converted", "revenue"], generateAbTests(users));
  counts.employees = writeCsv("employees", ["id", "full_name", "title", "department", "manager_id", "hired_at", "salary"], employeeRows(employees));

  const sizes: Record<string, number> = {};
  for (const name of Object.keys(counts)) sizes[name] = fs.statSync(path.join(OUT_DIR, `${name}.csv`)).size;
  const seedDir = path.join(process.cwd(), "data", "seed");
  const schema = fs.readFileSync(path.join(seedDir, "schema.sql"), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "schema.sql"), schema);
  // Toy-база: та сама схема + вручну написані дані.
  const toy = schema + "\n" + fs.readFileSync(path.join(seedDir, "toy-data.sql"), "utf8");
  fs.writeFileSync(path.join(OUT_DIR, "toy.sql"), toy);

  // Архів зі всіма CSV для завантаження одним файлом.
  const zipPath = path.join(OUT_DIR, "..", "shopflow-csv.zip");
  fs.rmSync(zipPath, { force: true });
  try {
    execFileSync("zip", ["-j", "-q", "-X", zipPath, ...Object.keys(counts).map((n) => path.join(OUT_DIR, `${n}.csv`)), path.join(OUT_DIR, "schema.sql")]);
    sizes.zip = fs.statSync(zipPath).size;
  } catch {
    console.warn("утиліту zip не знайдено — архів не створено");
  }

  fs.writeFileSync(
    path.join(seedDir, "stats.json"),
    JSON.stringify({ rows: counts, bytes: sizes, period: { from: fmtDate(START), to: fmtDate(END) }, eventsFrom: fmtDate(EVENTS_START) }, null, 2) + "\n",
  );

  console.log(counts);
  console.log(`готово за ${((Date.now() - t0) / 1000).toFixed(1)} с`);
}

main();
