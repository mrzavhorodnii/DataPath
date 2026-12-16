import { Rng, choice, fmtDate, int, round2, streamRng, DAY, START } from "./rng";

const MALE = ["Олександр", "Дмитро", "Максим", "Сергій", "Андрій", "Олексій", "Артем", "Ілля", "Кирило", "Михайло", "Микита", "Матвій", "Роман", "Єгор", "Арсеній", "Тарас", "Володимир", "Денис", "Павло", "Іван"];
const FEMALE = ["Анна", "Марія", "Олена", "Ольга", "Наталія", "Катерина", "Тетяна", "Ірина", "Світлана", "Юлія", "Анастасія", "Дарина", "Поліна", "Аліна", "Вікторія", "Оксана", "Віра", "Софія", "Марина", "Діана"];
const SURNAMES = ["Іваненко", "Шевченко", "Коваленко", "Бондаренко", "Ткаченко", "Кравченко", "Олійник", "Шевчук", "Поліщук", "Бойко", "Мельник", "Коваль", "Савченко", "Руденко", "Марченко", "Лисенко", "Петренко", "Мороз", "Гончаренко", "Кравчук", "Литвиненко", "Онищенко", "Павленко", "Карпенко", "Тимошенко", "Зінченко", "Клименко", "Ковальчук", "Левченко", "Остапенко", "Гаврилюк", "Пономаренко", "Мартинюк", "Демченко", "Захарченко", "Головко", "Степаненко", "Король", "Гуменюк", "Кисіль"];

/** Українські прізвища на -енко, -ук, -ник тощо однакові для чоловіків і жінок; -ський/-цький змінюються. */
function femaleSurname(s: string) {
  if (s.endsWith("ський") || s.endsWith("цький")) return s.slice(0, -2) + "а";
  return s;
}

function fullName(r: Rng) {
  const female = r() < 0.48;
  const surname = choice(r, SURNAMES);
  return female ? `${choice(r, FEMALE)} ${femaleSurname(surname)}` : `${choice(r, MALE)} ${surname}`;
}

interface Employee {
  id: number;
  fullName: string;
  title: string;
  department: string;
  managerId: number | null;
  hiredMs: number;
  salary: number;
}

interface DeptSpec {
  department: string;
  vp: string;
  directors: { title: string; managers: { title: string; ics: string[] }[] }[];
}

const DEPARTMENTS: DeptSpec[] = [
  {
    department: "Розробка",
    vp: "Технічний директор (CTO)",
    directors: [
      {
        title: "Директор із бекенду",
        managers: [
          { title: "Керівник команди замовлень", ics: ["Бекенд-розробник", "Бекенд-розробник", "Старший бекенд-розробник", "QA-інженер", "Бекенд-розробник"] },
          { title: "Керівник платформи даних", ics: ["Дата-інженер", "Дата-інженер", "Старший дата-інженер", "DevOps-інженер", "Дата-інженер"] },
        ],
      },
      {
        title: "Директор із клієнтських застосунків",
        managers: [
          { title: "Керівник мобільної розробки", ics: ["iOS-розробник", "Android-розробник", "Старший Android-розробник", "iOS-розробник", "QA-інженер"] },
          { title: "Керівник веброзробки", ics: ["Фронтенд-розробник", "Фронтенд-розробник", "Старший фронтенд-розробник", "QA-інженер"] },
        ],
      },
    ],
  },
  {
    department: "Продукт",
    vp: "Директор із продукту (CPO)",
    directors: [
      {
        title: "Директор з управління продуктом",
        managers: [
          { title: "Керівник продуктів каталогу", ics: ["Продакт-менеджер", "Продакт-менеджер", "Менеджер проєктів", "Продакт-менеджер"] },
          { title: "Керівник продуктів покупки", ics: ["Продакт-менеджер", "Старший продакт-менеджер", "Менеджер проєктів", "Продакт-менеджер"] },
        ],
      },
      {
        title: "Директор із дизайну",
        managers: [{ title: "Керівник продуктового дизайну", ics: ["Продуктовий дизайнер", "Продуктовий дизайнер", "UX-дослідник", "Старший дизайнер"] }],
      },
      {
        title: "Керівник аналітики",
        managers: [
          { title: "Керівник продуктової аналітики", ics: ["Продуктовий аналітик", "Продуктовий аналітик", "Старший продуктовий аналітик", "Junior-аналітик"] },
          { title: "Керівник маркетингової аналітики", ics: ["Маркетинговий аналітик", "BI-аналітик", "Старший BI-аналітик", "Junior-аналітик"] },
        ],
      },
    ],
  },
  {
    department: "Маркетинг",
    vp: "Директор із маркетингу (CMO)",
    directors: [
      {
        title: "Директор із перформанс-маркетингу",
        managers: [
          { title: "Керівник контекстної реклами", ics: ["Фахівець із контекстної реклами", "Фахівець із контекстної реклами", "Таргетолог"] },
          { title: "Керівник партнерського каналу", ics: ["Партнерський менеджер", "Партнерський менеджер", "Аналітик трафіку"] },
        ],
      },
      {
        title: "Директор із бренду та CRM",
        managers: [
          { title: "Керівник CRM", ics: ["CRM-маркетолог", "Email-маркетолог", "CRM-маркетолог"] },
          { title: "Керівник контенту", ics: ["Копірайтер", "SMM-менеджер", "Контент-менеджер"] },
        ],
      },
    ],
  },
  {
    department: "Операції",
    vp: "Операційний директор (COO)",
    directors: [
      {
        title: "Директор із логістики",
        managers: [
          { title: "Керівник складу", ics: ["Комірник", "Комірник", "Фахівець із комплектації", "Фахівець із комплектації", "Менеджер із закупівель"] },
          { title: "Керівник доставки", ics: ["Логіст", "Логіст", "Диспетчер", "Менеджер із доставки", "Диспетчер"] },
        ],
      },
      {
        title: "Директор із клієнтського сервісу",
        managers: [
          { title: "Керівник підтримки", ics: ["Фахівець підтримки", "Фахівець підтримки", "Старший фахівець підтримки", "Фахівець підтримки", "Фахівець підтримки"] },
          { title: "Керівник якості сервісу", ics: ["Контролер якості", "Фахівець із претензій", "Фахівець із повернень", "Фахівець підтримки", "Фахівець підтримки"] },
        ],
      },
    ],
  },
  {
    department: "Фінанси",
    vp: "Фінансовий директор (CFO)",
    directors: [
      {
        title: "Фінансовий контролер",
        managers: [
          { title: "Керівник бухгалтерії", ics: ["Бухгалтер", "Бухгалтер", "Головний бухгалтер"] },
          { title: "Керівник планування", ics: ["Фінансовий аналітик", "Фінансовий аналітик", "Економіст"] },
        ],
      },
    ],
  },
  {
    department: "Персонал",
    vp: "Директор із персоналу",
    directors: [
      {
        title: "Керівник HR",
        managers: [{ title: "Керівник підбору", ics: ["Рекрутер", "Рекрутер", "HR-менеджер"] }],
      },
    ],
  },
];

const SALARY: Record<"ceo" | "vp" | "director" | "manager" | "ic", [number, number]> = {
  ceo: [750_000, 750_000],
  vp: [420_000, 620_000],
  director: [270_000, 380_000],
  manager: [180_000, 250_000],
  ic: [70_000, 190_000],
};

export function generateEmployees() {
  const r = streamRng(30, 0);
  const rows: Employee[] = [];
  const add = (title: string, department: string, managerId: number | null, level: keyof typeof SALARY, hiredFrom: number, hiredTo: number) => {
    const [lo, hi] = SALARY[level];
    let salary = lo + (hi - lo) * r();
    if (level === "ic") {
      if (/Старший|Головний/.test(title)) salary = Math.max(salary, 150_000 + r() * 60_000);
      if (/Junior|Комірник|Фахівець із комплектації|Диспетчер/.test(title)) salary = Math.min(salary, 70_000 + r() * 40_000);
    }
    const id = rows.length + 1;
    rows.push({
      id,
      fullName: fullName(r),
      title,
      department,
      managerId,
      hiredMs: START - int(r, hiredFrom, hiredTo) * DAY,
      salary: round2(Math.round(salary / 500) * 500),
    });
    return id;
  };

  const ceo = add("Генеральний директор", "Керівництво", null, "ceo", 2200, 2600);
  for (const dept of DEPARTMENTS) {
    const vp = add(dept.vp, dept.department, ceo, "vp", 1500, 2100);
    for (const d of dept.directors) {
      const dir = add(d.title, dept.department, vp, "director", 900, 1700);
      for (const m of d.managers) {
        const mgr = add(m.title, dept.department, dir, "manager", 500, 1400);
        for (const t of m.ics) add(t, dept.department, mgr, "ic", -600, 1000);
      }
    }
  }
  return rows;
}

export function employeeRows(rows: Employee[]) {
  return rows.map((e) => [e.id, e.fullName, e.title, e.department, e.managerId, fmtDate(e.hiredMs), e.salary.toFixed(2)]);
}
