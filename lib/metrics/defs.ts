/** Визначення метрик для калькулятора: формули, поля введення, орієнтири «добре/погано». Орієнтири — типові діапазони, а не закони. */

export type Verdict = "bad" | "ok" | "good" | "great" | "none";
export type Unit = "₴" | "%" | "шт." | "×" | "міс." | "дн." | "";

export interface MetricInput {
  key: string;
  label: string;
  unit?: Unit;
  value: number;
  min: number;
  max: number;
  step: number;
}

export interface MetricDef {
  id: string;
  title: string;
  /** Формула текстом (в уроці вона ж у KaTeX). */
  formula: string;
  inputs: MetricInput[];
  compute: (v: Record<string, number>) => number;
  unit: Unit;
  decimals: number;
  /** Оцінка значення; `none` — універсального орієнтира немає. */
  verdict: (value: number, v: Record<string, number>) => Verdict;
  /** Звідки взято орієнтир і в чому його межі. */
  benchmark: string;
  /** Пояснення до результату. */
  interpret: (value: number, v: Record<string, number>) => string;
  /** Параметр, за яким будується графік чутливості. */
  chartInput: string;
}

const div = (a: number, b: number) => (b === 0 ? NaN : a / b);
const lt = (value: number, limits: [number, number, number]): Verdict => (value < limits[0] ? "bad" : value < limits[1] ? "ok" : value < limits[2] ? "good" : "great");
/** Для метрик, де менше — краще. */
const lowIsGood = (value: number, limits: [number, number, number]): Verdict => (value < limits[0] ? "great" : value < limits[1] ? "good" : value < limits[2] ? "ok" : "bad");

const pct = (a: number, b: number) => div(a, b) * 100;

export const METRICS: MetricDef[] = [
  {
    id: "cr",
    title: "Конверсія (CR)",
    formula: "CR = цільові дії / відвідувачі × 100%",
    inputs: [
      { key: "visitors", label: "Відвідувачі (сесії)", unit: "шт.", value: 61307, min: 100, max: 200000, step: 100 },
      { key: "orders", label: "Покупки", unit: "шт.", value: 6411, min: 0, max: 50000, step: 10 },
    ],
    compute: (v) => pct(v.orders, v.visitors),
    unit: "%",
    decimals: 2,
    verdict: (x) => lt(x, [1, 2.5, 4]),
    benchmark: "Інтернет-магазини: ≈ 1–4% сесій завершуються покупкою; у застосунків і прямих заходів конверсія вища, у холодного трафіку нижча.",
    interpret: (x) => `Зі 100 сесій покупкою завершуються ≈ ${x.toFixed(1)}. Конверсію завжди рахують за однією одиницею підрахунку (сесії або користувачі) і за один період.`,
    chartInput: "orders",
  },
  {
    id: "aov",
    title: "Середній чек (AOV)",
    formula: "AOV = виручка / кількість замовлень",
    inputs: [
      { key: "revenue", label: "Виручка", unit: "₴", value: 229295000, min: 1000, max: 500000000, step: 100000 },
      { key: "orders", label: "Замовлення", unit: "шт.", value: 25711, min: 1, max: 100000, step: 10 },
    ],
    compute: (v) => div(v.revenue, v.orders),
    unit: "₴",
    decimals: 0,
    verdict: () => "none",
    benchmark: "Універсального орієнтира немає: середній чек залежить від категорії. Порівнюйте з власною історією й тримайте поруч медіану.",
    interpret: (x) => `Середній чек ≈ ${Math.round(x).toLocaleString("uk-UA")} ₴. Якщо медіана помітно нижча за середнє — кілька великих замовлень тягнуть AOV вгору.`,
    chartInput: "orders",
  },
  {
    id: "arpu",
    title: "ARPU",
    formula: "ARPU = виручка / активні користувачі",
    inputs: [
      { key: "revenue", label: "Виручка за період", unit: "₴", value: 4000000, min: 0, max: 100000000, step: 50000 },
      { key: "users", label: "Активні користувачі", unit: "шт.", value: 12000, min: 1, max: 500000, step: 100 },
    ],
    compute: (v) => div(v.revenue, v.users),
    unit: "₴",
    decimals: 0,
    verdict: () => "none",
    benchmark: "Орієнтира немає: порівнюйте динаміку й сегменти. ARPU = частка платників × ARPPU.",
    interpret: (x) => `У середньому кожен активний користувач приносить ≈ ${Math.round(x).toLocaleString("uk-UA")} ₴ за період, включно з неплатниками.`,
    chartInput: "users",
  },
  {
    id: "arppu",
    title: "ARPPU і частка платників",
    formula: "ARPPU = виручка / платники;  частка платників = платники / користувачі",
    inputs: [
      { key: "revenue", label: "Виручка за період", unit: "₴", value: 4000000, min: 0, max: 100000000, step: 50000 },
      { key: "payers", label: "Платні користувачі", unit: "шт.", value: 900, min: 1, max: 100000, step: 10 },
      { key: "users", label: "Усі користувачі", unit: "шт.", value: 12000, min: 1, max: 500000, step: 100 },
    ],
    compute: (v) => div(v.revenue, v.payers),
    unit: "₴",
    decimals: 0,
    verdict: (_x, v) => lt(pct(v.payers, v.users), [2, 5, 10]),
    benchmark: "Оцінка йде за часткою платників: 2–5% — типово для freemium, понад 10% — високий показник.",
    interpret: (x, v) => `Платник приносить ≈ ${Math.round(x).toLocaleString("uk-UA")} ₴; платить ${pct(v.payers, v.users).toFixed(1)}% користувачів. ARPU = ${Math.round(div(v.revenue, v.users)).toLocaleString("uk-UA")} ₴.`,
    chartInput: "payers",
  },
  {
    id: "stickiness",
    title: "Stickiness (DAU/MAU)",
    formula: "Stickiness = DAU / MAU × 100%",
    inputs: [
      { key: "dau", label: "DAU (середнє за місяць)", unit: "шт.", value: 285, min: 1, max: 100000, step: 5 },
      { key: "mau", label: "MAU", unit: "шт.", value: 838, min: 1, max: 300000, step: 5 },
    ],
    compute: (v) => pct(v.dau, v.mau),
    unit: "%",
    decimals: 1,
    verdict: (x) => lt(x, [10, 20, 30]),
    benchmark: "Застосунки в середньому 10–20%; ≥ 25–30% — добра звичка; соцмережі й месенджери 50%+.",
    interpret: (x) => `Типовий місячний користувач заходить приблизно ${((x / 100) * 30).toFixed(0)} днів із 30. Для магазину висока частота не обов’язкова: оцінюйте відносно типового циклу покупки.`,
    chartInput: "dau",
  },
  {
    id: "retention",
    title: "Retention N-го дня",
    formula: "Retention(N) = ті, що повернулися на день N / розмір когорти × 100%",
    inputs: [
      { key: "cohort", label: "Розмір когорти", unit: "шт.", value: 1000, min: 10, max: 100000, step: 10 },
      { key: "returned", label: "Повернулися на N-й день", unit: "шт.", value: 90, min: 0, max: 100000, step: 5 },
      { key: "day", label: "День N", unit: "дн.", value: 30, min: 1, max: 90, step: 1 },
    ],
    compute: (v) => pct(v.returned, v.cohort),
    unit: "%",
    decimals: 1,
    verdict: (x, v) => (v.day <= 1 ? lt(x, [15, 25, 40]) : v.day <= 7 ? lt(x, [5, 10, 20]) : lt(x, [3, 7, 15])),
    benchmark: "Мобільні застосунки: D1 ≈ 25%, D7 ≈ 10%, D30 ≈ 5% — типові значення; для магазинів нижче, ніж для ігор і месенджерів.",
    interpret: (x, v) => `До ${v.day}-го дня в продукт повертається ${x.toFixed(1)}% когорти. Дивіться на криву утримання: вона має виходити на плато, а не падати до нуля.`,
    chartInput: "returned",
  },
  {
    id: "churn",
    title: "Churn Rate (відтік)",
    formula: "Churn = ті, що пішли за період / клієнти на початок періоду × 100%",
    inputs: [
      { key: "start", label: "Клієнти на початок місяця", unit: "шт.", value: 1000, min: 10, max: 100000, step: 10 },
      { key: "churned", label: "Пішли за місяць", unit: "шт.", value: 65, min: 0, max: 50000, step: 1 },
    ],
    compute: (v) => pct(v.churned, v.start),
    unit: "%",
    decimals: 1,
    verdict: (x) => lowIsGood(x, [3, 5, 8]),
    benchmark: "Підписки для приватних клієнтів: 3–7% на місяць — типово; менше 3% — відмінний показник, понад 8% — тривожний.",
    interpret: (x) => `Середній строк життя клієнта ≈ ${(100 / x).toFixed(1)} міс. (1 / churn). Зниження відтоку на 1 п. п. помітно збільшує LTV.`,
    chartInput: "churned",
  },
  {
    id: "abandon",
    title: "Покинуті кошики",
    formula: "Cart abandonment = 1 − оформлені / кошики × 100%",
    inputs: [
      { key: "carts", label: "Кошики", unit: "шт.", value: 19717, min: 1, max: 100000, step: 50 },
      { key: "checkouts", label: "Дійшли до оформлення/оплати", unit: "шт.", value: 6411, min: 0, max: 100000, step: 50 },
    ],
    compute: (v) => 100 - pct(v.checkouts, v.carts),
    unit: "%",
    decimals: 1,
    verdict: (x) => lowIsGood(x, [55, 70, 80]),
    benchmark: "Середній показник по e-commerce близько 70%; нижче 60% — добре, вище 80% — привід шукати проблему в оформленні.",
    interpret: (x) => `${x.toFixed(0)}% кошиків не перетворюються на покупку. Причини: несподівані витрати на доставку, обов’язкова реєстрація, складна форма.`,
    chartInput: "checkouts",
  },
  {
    id: "margin",
    title: "Валова маржа",
    formula: "Маржа = (виручка − собівартість) / виручка × 100%",
    inputs: [
      { key: "revenue", label: "Виручка", unit: "₴", value: 1000000, min: 1000, max: 100000000, step: 10000 },
      { key: "cogs", label: "Собівартість продажів", unit: "₴", value: 616000, min: 0, max: 100000000, step: 10000 },
    ],
    compute: (v) => pct(v.revenue - v.cogs, v.revenue),
    unit: "%",
    decimals: 1,
    verdict: (x) => lt(x, [20, 35, 50]),
    benchmark: "Роздрібна торгівля: 20–45% типово, в електроніці нижче, в одязі та послугах вище. Порівнюйте всередині галузі.",
    interpret: (x, v) => `З кожної гривні виручки залишається ${(x / 100).toFixed(2)} ₴ на покриття реклами, зарплат і прибутку; валовий прибуток ${Math.round(v.revenue - v.cogs).toLocaleString("uk-UA")} ₴.`,
    chartInput: "cogs",
  },
  {
    id: "refund",
    title: "Refund / Return Rate",
    formula: "Refund Rate = повернення / (виконані + повернені) × 100%",
    inputs: [
      { key: "returns", label: "Повернення", unit: "шт.", value: 148, min: 0, max: 50000, step: 10 },
      { key: "orders", label: "Замовлення без скасувань", unit: "шт.", value: 2284, min: 1, max: 200000, step: 100 },
    ],
    compute: (v) => pct(v.returns, v.orders),
    unit: "%",
    decimals: 1,
    verdict: (x) => lowIsGood(x, [4, 8, 15]),
    benchmark: "Для онлайн-роздрібу 5–10% — типово, для одягу більше; зростання повернень — сигнал про проблеми з якістю або описом.",
    interpret: (x) => `Повертається ${x.toFixed(1)}% замовлень. Повернення зменшують чисту виручку й навантажують логістику — дивіться їх за категоріями.`,
    chartInput: "returns",
  },
  {
    id: "nrr",
    title: "NRR і GRR",
    formula: "NRR = (MRR₀ + розширення − скорочення − відтік) / MRR₀;  GRR = (MRR₀ − скорочення − відтік) / MRR₀",
    inputs: [
      { key: "mrr0", label: "MRR на початок періоду", unit: "₴", value: 1000000, min: 1000, max: 100000000, step: 10000 },
      { key: "expansion", label: "Розширення (upsell)", unit: "₴", value: 80000, min: 0, max: 10000000, step: 5000 },
      { key: "contraction", label: "Скорочення (downgrade)", unit: "₴", value: 30000, min: 0, max: 10000000, step: 5000 },
      { key: "churned", label: "Відтік (churned MRR)", unit: "₴", value: 60000, min: 0, max: 10000000, step: 5000 },
    ],
    compute: (v) => pct(v.mrr0 + v.expansion - v.contraction - v.churned, v.mrr0),
    unit: "%",
    decimals: 1,
    verdict: (x) => lt(x, [90, 100, 110]),
    benchmark: "NRR вище 100% — виручка зростає навіть без нових клієнтів; добрі SaaS: 105–120%. GRR не буває вище 100%, добре — від 90%.",
    interpret: (x, v) => `NRR ${x.toFixed(1)}%; GRR ${pct(v.mrr0 - v.contraction - v.churned, v.mrr0).toFixed(1)}%. ${x >= 100 ? "База клієнтів зростає сама за рахунок розширень." : "База клієнтів «худне»: потрібні нові клієнти, щоб просто триматися на місці."}`,
    chartInput: "churned",
  },
  {
    id: "quick",
    title: "SaaS Quick Ratio",
    formula: "Quick Ratio = (новий MRR + розширення) / (відтік + скорочення)",
    inputs: [
      { key: "new", label: "Новий MRR", unit: "₴", value: 150000, min: 0, max: 10000000, step: 5000 },
      { key: "expansion", label: "Розширення", unit: "₴", value: 80000, min: 0, max: 10000000, step: 5000 },
      { key: "churned", label: "Відтік", unit: "₴", value: 60000, min: 0, max: 10000000, step: 5000 },
      { key: "contraction", label: "Скорочення", unit: "₴", value: 30000, min: 0, max: 10000000, step: 5000 },
    ],
    compute: (v) => div(v.new + v.expansion, v.churned + v.contraction),
    unit: "×",
    decimals: 2,
    verdict: (x) => lt(x, [1, 2, 4]),
    benchmark: "Quick Ratio ≥ 4 вважають ознакою здорового зростання; від 1 до 2 — зростання ледве перекриває втрати; менше 1 — виручка стискається.",
    interpret: (x) => `На кожну втрачену гривню MRR припадає ${x.toFixed(2)} ₴ нового й розширеного доходу.`,
    chartInput: "new",
  },
  {
    id: "ctr",
    title: "CTR, CPC, CPM",
    formula: "CTR = кліки / покази × 100%;  CPC = витрати / кліки;  CPM = витрати / покази × 1000",
    inputs: [
      { key: "spend", label: "Витрати", unit: "₴", value: 100000, min: 100, max: 10000000, step: 1000 },
      { key: "impressions", label: "Покази", unit: "шт.", value: 400000, min: 100, max: 50000000, step: 1000 },
      { key: "clicks", label: "Кліки", unit: "шт.", value: 4000, min: 0, max: 1000000, step: 50 },
    ],
    compute: (v) => pct(v.clicks, v.impressions),
    unit: "%",
    decimals: 2,
    verdict: (x) => lt(x, [0.5, 1, 3]),
    benchmark: "Банерна реклама 0,5–1% — норма; пошук і ретаргетинг 3–6%; CPC і CPM порівнюють у межах каналу.",
    interpret: (x, v) => `CTR ${x.toFixed(2)}%, CPC ${div(v.spend, v.clicks).toFixed(1)} ₴, CPM ${(div(v.spend, v.impressions) * 1000).toFixed(0)} ₴. Високий CTR за низької конверсії сайту — «клікбейтне» оголошення.`,
    chartInput: "clicks",
  },
  {
    id: "cac",
    title: "CAC і CPA",
    formula: "CAC = витрати на залучення / нові клієнти",
    inputs: [
      { key: "spend", label: "Маркетингові витрати", unit: "₴", value: 500000, min: 1000, max: 50000000, step: 5000 },
      { key: "customers", label: "Нові клієнти", unit: "шт.", value: 400, min: 1, max: 100000, step: 5 },
    ],
    compute: (v) => div(v.spend, v.customers),
    unit: "₴",
    decimals: 0,
    verdict: () => "none",
    benchmark: "Універсальної норми немає: CAC оцінюють лише разом із LTV (LTV/CAC ≥ 3) і строком окупності.",
    interpret: (x) => `Кожен новий клієнт коштує ≈ ${Math.round(x).toLocaleString("uk-UA")} ₴. Рахуйте CAC за каналами й за платними клієнтами, а не за всіма реєстраціями.`,
    chartInput: "customers",
  },
  {
    id: "roas",
    title: "ROAS, ROMI, ROI",
    formula: "ROAS = виручка / витрати;  ROMI = (валовий прибуток − витрати) / витрати × 100%",
    inputs: [
      { key: "revenue", label: "Виручка від реклами", unit: "₴", value: 1500000, min: 0, max: 100000000, step: 10000 },
      { key: "spend", label: "Витрати на рекламу", unit: "₴", value: 500000, min: 1000, max: 50000000, step: 5000 },
      { key: "margin", label: "Валова маржа", unit: "%", value: 38, min: 1, max: 90, step: 1 },
    ],
    compute: (v) => div(v.revenue, v.spend),
    unit: "×",
    decimals: 2,
    verdict: (x, v) => (x * (v.margin / 100) < 1 ? (x < 1 ? "bad" : "ok") : x < 4 ? "good" : "great"),
    benchmark: "ROAS треба порівнювати з маржею: реклама окупається, коли ROAS × маржа > 1. Часто орієнтир ROAS 3–4× для роздрібу.",
    interpret: (x, v) => {
      const romi = ((v.revenue * (v.margin / 100) - v.spend) / v.spend) * 100;
      return `ROAS ${x.toFixed(2)}×, ROMI ${romi.toFixed(0)}%. ${romi >= 0 ? "Реклама окупається за валовим прибутком." : "Реклама не окупається: виручка є, а прибутку немає."}`;
    },
    chartInput: "revenue",
  },
  {
    id: "ltv",
    title: "LTV",
    formula: "LTV = ARPU × маржа / churn",
    inputs: [
      { key: "arpu", label: "ARPU на місяць", unit: "₴", value: 300, min: 10, max: 10000, step: 10 },
      { key: "margin", label: "Маржа", unit: "%", value: 70, min: 5, max: 100, step: 1 },
      { key: "churn", label: "Відтік на місяць", unit: "%", value: 6, min: 0.5, max: 30, step: 0.5 },
    ],
    compute: (v) => div(v.arpu * (v.margin / 100), v.churn / 100),
    unit: "₴",
    decimals: 0,
    verdict: () => "none",
    benchmark: "LTV оцінюють лише відносно CAC: LTV/CAC ≥ 3.",
    interpret: (x, v) => `Клієнт живе ≈ ${(100 / v.churn).toFixed(1)} міс. і приносить ≈ ${Math.round(x).toLocaleString("uk-UA")} ₴ валового прибутку. Формула припускає сталий відтік — це груба оцінка.`,
    chartInput: "churn",
  },
  {
    id: "ltvcac",
    title: "LTV/CAC і строк окупності",
    formula: "LTV/CAC;  Payback = CAC / (ARPU × маржа) міс.",
    inputs: [
      { key: "ltv", label: "LTV", unit: "₴", value: 3500, min: 100, max: 100000, step: 100 },
      { key: "cac", label: "CAC", unit: "₴", value: 1200, min: 50, max: 50000, step: 50 },
      { key: "arpu", label: "ARPU на місяць", unit: "₴", value: 300, min: 10, max: 10000, step: 10 },
      { key: "margin", label: "Маржа", unit: "%", value: 70, min: 5, max: 100, step: 1 },
    ],
    compute: (v) => div(v.ltv, v.cac),
    unit: "×",
    decimals: 2,
    verdict: (x) => lt(x, [1, 3, 5]),
    benchmark: "LTV/CAC ≥ 3 — класичний орієнтир; понад 5 — можливо, ви недоінвестуєте в зростання; менше 1 — клієнти збиткові.",
    interpret: (x, v) => `LTV/CAC = ${x.toFixed(2)}; строк окупності ≈ ${div(v.cac, v.arpu * (v.margin / 100)).toFixed(1)} міс. Для підписок добрий строк — до 12 місяців.`,
    chartInput: "cac",
  },
  {
    id: "nps",
    title: "NPS",
    formula: "NPS = % промоутерів (9–10) − % критиків (0–6)",
    inputs: [
      { key: "promoters", label: "Оцінки 9–10", unit: "шт.", value: 520, min: 0, max: 10000, step: 5 },
      { key: "passives", label: "Оцінки 7–8", unit: "шт.", value: 300, min: 0, max: 10000, step: 5 },
      { key: "detractors", label: "Оцінки 0–6", unit: "шт.", value: 180, min: 0, max: 10000, step: 5 },
    ],
    compute: (v) => pct(v.promoters, v.promoters + v.passives + v.detractors) - pct(v.detractors, v.promoters + v.passives + v.detractors),
    unit: "",
    decimals: 0,
    verdict: (x) => lt(x, [0, 30, 50]),
    benchmark: "NPS вище 0 — уже добре, 30–50 — відмінно, вище 50 — видатний результат; сильно залежить від галузі й країни.",
    interpret: (x) => `NPS = ${x.toFixed(0)}. Окремо стежте за часткою критиків і читайте їхні коментарі — саме там причини.`,
    chartInput: "detractors",
  },
  {
    id: "csat",
    title: "CSAT і CES",
    formula: "CSAT = відповіді «4–5» / усі відповіді × 100%;  CES = середня оцінка зусиль",
    inputs: [
      { key: "satisfied", label: "Відповіді 4–5", unit: "шт.", value: 840, min: 0, max: 10000, step: 10 },
      { key: "total", label: "Усі відповіді", unit: "шт.", value: 1000, min: 1, max: 10000, step: 10 },
      { key: "ces", label: "Середній CES (1–7, вище = легше)", unit: "", value: 5.4, min: 1, max: 7, step: 0.1 },
    ],
    compute: (v) => pct(v.satisfied, v.total),
    unit: "%",
    decimals: 1,
    verdict: (x) => lt(x, [70, 80, 90]),
    benchmark: "CSAT: 80–85% — добрий рівень, 90%+ — відмінний. CES (шкала згоди 1–7): вище 5 — клієнтам легко вирішувати завдання.",
    interpret: (x, v) => `CSAT ${x.toFixed(0)}%. CES ${v.ces.toFixed(1)} з 7 — ${v.ces >= 5 ? "вирішувати завдання достатньо легко" : "клієнтам доводиться докладати зусиль, шукайте вузькі місця"}.`,
    chartInput: "satisfied",
  },
  {
    id: "turnover",
    title: "Оборотність запасів",
    formula: "Оборотність = собівартість продажів / середній запас;  дні = 365 / оборотність",
    inputs: [
      { key: "cogs", label: "Собівартість продажів за рік", unit: "₴", value: 144000000, min: 100000, max: 1000000000, step: 1000000 },
      { key: "inventory", label: "Середній запас на складі", unit: "₴", value: 24000000, min: 100000, max: 500000000, step: 500000 },
    ],
    compute: (v) => div(v.cogs, v.inventory),
    unit: "×",
    decimals: 1,
    verdict: (x) => lt(x, [3, 5, 8]),
    benchmark: "Роздрібна торгівля: 4–8 обертів на рік — типово; вище — склад працює ефективніше, але є ризик дефіциту.",
    interpret: (x) => `Запас обертається ${x.toFixed(1)} раза на рік: товар лежить на складі в середньому ${(365 / x).toFixed(0)} днів. Чим довше лежить, тим більше заморожених грошей.`,
    chartInput: "inventory",
  },
  {
    id: "breakeven",
    title: "Точка беззбитковості",
    formula: "Q = постійні витрати / (ціна − змінні витрати на одиницю)",
    inputs: [
      { key: "fixed", label: "Постійні витрати на місяць", unit: "₴", value: 1200000, min: 1000, max: 50000000, step: 10000 },
      { key: "price", label: "Ціна одиниці", unit: "₴", value: 4000, min: 10, max: 100000, step: 50 },
      { key: "variable", label: "Змінні витрати на одиницю", unit: "₴", value: 2400, min: 0, max: 100000, step: 50 },
    ],
    compute: (v) => (v.price > v.variable ? v.fixed / (v.price - v.variable) : NaN),
    unit: "шт.",
    decimals: 0,
    verdict: () => "none",
    benchmark: "Норми немає — важливо порівняти точку беззбитковості з реальними й досяжними продажами.",
    interpret: (x, v) => (Number.isNaN(x) ? "Ціна не покриває змінні витрати: беззбитковість недосяжна." : `Потрібно продавати ≈ ${Math.ceil(x).toLocaleString("uk-UA")} шт. на місяць (виручка ≈ ${Math.round(x * v.price).toLocaleString("uk-UA")} ₴), щоб вийти на нуль.`),
    chartInput: "fixed",
  },
  {
    id: "ebitda",
    title: "EBITDA і маржа EBITDA",
    formula: "EBITDA = виручка − операційні витрати (без амортизації, відсотків і податків)",
    inputs: [
      { key: "revenue", label: "Виручка", unit: "₴", value: 10000000, min: 1000, max: 1000000000, step: 100000 },
      { key: "cogs", label: "Собівартість", unit: "₴", value: 6200000, min: 0, max: 1000000000, step: 100000 },
      { key: "opex", label: "Операційні витрати (маркетинг, зарплати, оренда)", unit: "₴", value: 2600000, min: 0, max: 1000000000, step: 100000 },
    ],
    compute: (v) => pct(v.revenue - v.cogs - v.opex, v.revenue),
    unit: "%",
    decimals: 1,
    verdict: (x) => lt(x, [5, 10, 20]),
    benchmark: "Роздрібна торгівля: 5–15% маржі EBITDA; для софту й платформ — вище. Від’ємна маржа допустима лише на стадії швидкого зростання.",
    interpret: (x, v) => `EBITDA ${Math.round(v.revenue - v.cogs - v.opex).toLocaleString("uk-UA")} ₴, маржа ${x.toFixed(1)}%. Це операційний прибуток «до податків і амортизації», а не грошовий потік.`,
    chartInput: "opex",
  },
];

export const METRIC_BY_ID = new Map(METRICS.map((m) => [m.id, m]));

export function formatValue(value: number, unit: Unit, decimals: number): string {
  if (!Number.isFinite(value)) return "—";
  const s = value.toLocaleString("uk-UA", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return unit === "%" ? `${s}%` : unit === "₴" ? `${s} ₴` : unit === "×" ? `${s}×` : unit ? `${s} ${unit}` : s;
}

export function defaultValues(def: MetricDef): Record<string, number> {
  return Object.fromEntries(def.inputs.map((i) => [i.key, i.value]));
}
