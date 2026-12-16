import { Rng, choice, cumulativeSampler, fmtDate, int, pick, round2, shuffle, streamRng, uniform, DAY, START } from "./rng";

export interface Product {
  id: number;
  name: string;
  category: string;
  subcategory: string;
  brand: string;
  price: number;
  cost: number | null;
  createdMs: number;
  isActive: boolean;
  popularity: number;
}

interface SubcategorySpec {
  category: string;
  subcategory: string;
  /** Скільки товарів із ~300 припадає на підкатегорію. */
  share: number;
  priceRange: [number, number];
  /** Маржинальність: собівартість як частка ціни. */
  costShare: [number, number];
  names: string[];
}

const SPECS: SubcategorySpec[] = [
  { category: "Електроніка", subcategory: "Смартфони", share: 9, priceRange: [14000, 95000], costShare: [0.78, 0.9], names: ["Смартфон"] },
  { category: "Електроніка", subcategory: "Навушники", share: 14, priceRange: [1500, 26000], costShare: [0.5, 0.75], names: ["Навушники", "Навушники TWS", "Гарнітура"] },
  { category: "Електроніка", subcategory: "Розумні годинники", share: 8, priceRange: [3000, 32000], costShare: [0.6, 0.8], names: ["Розумний годинник", "Фітнес-браслет"] },
  { category: "Електроніка", subcategory: "Зарядки й кабелі", share: 16, priceRange: [300, 3500], costShare: [0.35, 0.55], names: ["Зарядний пристрій", "Кабель USB-C", "Павербанк"] },
  { category: "Одяг і взуття", subcategory: "Футболки", share: 14, priceRange: [600, 3500], costShare: [0.3, 0.5], names: ["Футболка", "Лонгслів", "Поло"] },
  { category: "Одяг і взуття", subcategory: "Джинси", share: 10, priceRange: [2000, 8000], costShare: [0.35, 0.55], names: ["Джинси", "Джинси прямі", "Джинси звужені"] },
  { category: "Одяг і взуття", subcategory: "Куртки", share: 10, priceRange: [4000, 20000], costShare: [0.4, 0.6], names: ["Куртка", "Пуховик", "Вітрівка"] },
  { category: "Одяг і взуття", subcategory: "Кросівки", share: 12, priceRange: [3500, 15000], costShare: [0.4, 0.6], names: ["Кросівки", "Кеди"] },
  { category: "Дім і кухня", subcategory: "Посуд", share: 14, priceRange: [700, 9000], costShare: [0.4, 0.6], names: ["Набір сковорідок", "Каструля", "Набір тарілок", "Блендер"] },
  { category: "Дім і кухня", subcategory: "Текстиль", share: 12, priceRange: [500, 6000], costShare: [0.35, 0.55], names: ["Комплект постільної білизни", "Плед", "Рушник"] },
  { category: "Дім і кухня", subcategory: "Освітлення", share: 8, priceRange: [400, 7000], costShare: [0.4, 0.6], names: ["Настільна лампа", "Торшер", "Світильник"] },
  { category: "Дім і кухня", subcategory: "Зберігання", share: 10, priceRange: [300, 4000], costShare: [0.35, 0.55], names: ["Органайзер", "Кошик для зберігання", "Контейнер"] },
  { category: "Краса", subcategory: "Догляд за шкірою", share: 14, priceRange: [400, 5000], costShare: [0.25, 0.45], names: ["Крем для обличчя", "Сироватка", "Маска для обличчя"] },
  { category: "Краса", subcategory: "Парфумерія", share: 9, priceRange: [1500, 12000], costShare: [0.25, 0.45], names: ["Парфумована вода", "Туалетна вода"] },
  { category: "Краса", subcategory: "Макіяж", share: 10, priceRange: [300, 4000], costShare: [0.25, 0.45], names: ["Туш для вій", "Помада", "Палетка тіней"] },
  { category: "Спорт і відпочинок", subcategory: "Фітнес", share: 12, priceRange: [500, 15000], costShare: [0.4, 0.6], names: ["Гантелі", "Килимок для йоги", "Еспандер", "Скакалка"] },
  { category: "Спорт і відпочинок", subcategory: "Туризм", share: 10, priceRange: [800, 25000], costShare: [0.45, 0.65], names: ["Рюкзак", "Намет", "Спальний мішок"] },
  { category: "Спорт і відпочинок", subcategory: "Велоаксесуари", share: 7, priceRange: [400, 9000], costShare: [0.4, 0.6], names: ["Шолом велосипедний", "Велосумка", "Велозамок"] },
  { category: "Книги", subcategory: "Бізнес", share: 8, priceRange: [400, 1200], costShare: [0.45, 0.65], names: ["Книга: бізнес", "Книга: менеджмент"] },
  { category: "Книги", subcategory: "Фантастика", share: 8, priceRange: [350, 900], costShare: [0.45, 0.65], names: ["Роман-фантастика", "Збірка оповідань"] },
  { category: "Книги", subcategory: "Підручники", share: 6, priceRange: [600, 2500], costShare: [0.5, 0.7], names: ["Підручник", "Робочий зошит"] },
  { category: "Дітям", subcategory: "Іграшки", share: 12, priceRange: [400, 5000], costShare: [0.35, 0.55], names: ["М’яка іграшка", "Розвивальна гра", "Лялька"] },
  { category: "Дітям", subcategory: "Конструктори", share: 8, priceRange: [500, 9000], costShare: [0.4, 0.6], names: ["Конструктор", "Набір «Місто»", "Конструктор технічний"] },
];

const BRANDS_BY_CATEGORY: Record<string, string[]> = {
  "Електроніка": ["Nordex", "Lumio", "Kvanta", "Orbito", "Auralis"],
  "Одяг і взуття": ["Veloxa", "Brisa", "Granitto", "Mirra", "Sivera"],
  "Дім і кухня": ["Zefira", "Borealis", "Mirra", "Granitto", "Lumio"],
  "Краса": ["Auralis", "Brisa", "Zefira", "Sivera"],
  "Спорт і відпочинок": ["Veloxa", "Borealis", "Granitto", "Orbito"],
  "Книги": ["Mirra", "Borealis", "Sivera"],
  "Дітям": ["Brisa", "Zefira", "Orbito", "Kvanta"],
};

const SERIES = ["Air", "Pro", "Lite", "Max", "One", "Plus", "Neo", "Core", "Flex", "Prime"];

export function generateProducts(total = 300): Product[] {
  const r: Rng = streamRng(10, 0);
  const shareSum = SPECS.reduce((n, s) => n + s.share, 0);

  // Розподіляємо total товарів за підкатегоріями пропорційно часткам.
  const counts = SPECS.map((s) => Math.max(3, Math.round((s.share / shareSum) * total)));
  let diff = total - counts.reduce((n, c) => n + c, 0);
  for (let i = 0; diff !== 0; i = (i + 1) % counts.length) {
    counts[i] += Math.sign(diff);
    diff -= Math.sign(diff);
  }

  const products: Product[] = [];
  const usedNames = new Set<string>();
  SPECS.forEach((spec, si) => {
    const brands = BRANDS_BY_CATEGORY[spec.category];
    for (let k = 0; k < counts[si]; k++) {
      const brand = choice(r, brands);
      let name = "";
      for (let tries = 0; ; tries++) {
        const base = choice(r, spec.names);
        const code = `${choice(r, SERIES)} ${int(r, 1, 99)}`;
        name = `${base} ${brand} ${code}`;
        if (!usedNames.has(name) || tries > 20) break;
      }
      usedNames.add(name);

      const [lo, hi] = spec.priceRange;
      const raw = lo * Math.pow(hi / lo, Math.pow(r(), 1.6));
      let price = Math.max(lo, Math.round(raw / 10) * 10);
      if (price >= 1000 && r() < 0.3) price -= 10; // ціни виду 4990
      const costShare = uniform(r, spec.costShare[0], spec.costShare[1]);
      const cost = r() < 0.02 ? null : round2(price * costShare);

      const createdMs =
        r() < 0.85
          ? START - int(r, 30, 900) * DAY
          : START + int(r, 0, 640) * DAY; // частина товарів з’явилася вже в спостережуваний період
      products.push({
        id: 0,
        name,
        category: spec.category,
        subcategory: spec.subcategory,
        brand,
        price,
        cost,
        createdMs,
        isActive: r() > 0.06,
        popularity: 0,
      });
    }
  });

  // Ідентифікатори видаємо після перемішування, щоб категорії не йшли блоками.
  shuffle(r, products);
  const ranks = shuffle(r, products.map((_, i) => i + 1));
  products.forEach((p, i) => {
    p.id = i + 1;
    p.popularity = 1 / Math.pow(ranks[i], 0.85);
  });
  return products;
}

export const PRODUCT_CATEGORIES = [...new Set(SPECS.map((s) => s.category))];

export function productRows(products: Product[]) {
  return products.map((p) => [p.id, p.name, p.category, p.subcategory, p.brand, p.price.toFixed(2), p.cost === null ? null : p.cost.toFixed(2), fmtDate(p.createdMs), p.isActive]);
}

/** Семплер товарів за популярністю з урахуванням дати появи в каталозі й улюбленої категорії. */
export function createProductSampler(products: Product[]) {
  const all = cumulativeSampler(products.map((p) => p.popularity));
  const byCategory = new Map<string, { items: Product[]; sample: (r: Rng) => number }>();
  for (const c of PRODUCT_CATEGORIES) {
    const items = products.filter((p) => p.category === c);
    byCategory.set(c, { items, sample: cumulativeSampler(items.map((p) => p.popularity)) });
  }
  return {
    categoryWeights: PRODUCT_CATEGORIES.map((c) => byCategory.get(c)!.items.reduce((n, p) => n + p.popularity, 0)),
    sample(r: Rng, ms: number, favorite: string | null): Product {
      for (let tries = 0; tries < 60; tries++) {
        let p: Product;
        if (favorite && r() < 0.45) {
          const group = byCategory.get(favorite)!;
          p = group.items[group.sample(r)];
        } else {
          p = products[all(r)];
        }
        if (p.createdMs <= ms) return p;
      }
      return products.find((p) => p.createdMs <= ms)!;
    },
  };
}

export { pick };
