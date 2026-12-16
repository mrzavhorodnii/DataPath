/** Пояснення до типових помилок Python українською мовою. */

export interface PythonErrorExplanation {
  title: string;
  hint: string;
}

const RULES: { type: RegExp; message?: RegExp; title: string; hint: (m: RegExpMatchArray | null) => string }[] = [
  { type: /^IndentationError$|^TabError$/, title: "Помилка відступу", hint: () => "У Python відступи задають структуру коду. Блок після if, for, def або while має бути зсунутий на 4 пробіли, а сусідні рядки блоку — вирівняні однаково." },
  { type: /^SyntaxError$/, message: /was never closed|unexpected EOF|expected an indented block/i, title: "Синтаксична помилка", hint: () => "Найімовірніше, не закрита дужка або лапка, або після двокрапки немає тіла блоку." },
  { type: /^SyntaxError$/, title: "Синтаксична помилка", hint: () => "Python не зміг розібрати рядок. Перевірте двокрапки після if/for/def, дужки, лапки та друкарські помилки в ключових словах." },
  { type: /^NameError$/, message: /name '(.*)' is not defined/, title: "Ім’я не визначено", hint: (m) => `Змінної або функції «${m?.[1]}» немає. Перевірте друкарські помилки, регістр літер і що рядок з її створенням виконано раніше. Для pd, np і plt потрібен import.` },
  { type: /^KeyError$/, title: "Ключ не знайдено", hint: () => "У словнику або таблиці немає такого ключа. Для DataFrame це зазвичай означає, що стовпця з такою назвою немає: перегляньте df.columns." },
  { type: /^AttributeError$/, message: /'(.*)' object has no attribute '(.*)'/, title: "Немає такого атрибута або методу", hint: (m) => `У об’єкта типу ${m?.[1]} немає «${m?.[2]}». Перевірте назву методу та тип об’єкта: можливо, ви викликаєте метод DataFrame у Series або навпаки.` },
  { type: /^TypeError$/, message: /unsupported operand/, title: "Несумісні типи", hint: () => "Операція не визначена для цих типів, наприклад додавання числа й рядка. Приведіть значення до одного типу: int(), float(), str()." },
  { type: /^TypeError$/, message: /not subscriptable/, title: "Не можна взяти елемент за індексом", hint: () => "Ви звертаєтеся через [] до об’єкта, який так не працює: можливо, це число, None або функція (потрібні круглі дужки)." },
  { type: /^TypeError$/, message: /missing \d+ required|takes \d+ positional|unexpected keyword/, title: "Неправильні аргументи функції", hint: () => "Кількість або назви аргументів не збігаються з описом функції. Перевірте документацію: help(функція)." },
  { type: /^TypeError$/, title: "Помилка типу", hint: () => "Операцію застосовано до значення непридатного типу. Перевірте типи через type(x) або df.dtypes." },
  { type: /^ValueError$/, message: /could not convert string to float|invalid literal for int/, title: "Не можна перетворити на число", hint: () => "Рядок не схожий на число. Очистіть дані (пробіли, коми замість крапок) або використовуйте pd.to_numeric(..., errors='coerce')." },
  { type: /^ValueError$/, title: "Недопустиме значення", hint: () => "Тип правильний, але значення неприпустиме для цієї операції. Прочитайте повідомлення вище: воно зазвичай називає причину." },
  { type: /^IndexError$/, title: "Індекс поза діапазоном", hint: () => "Ви звертаєтеся до елемента, якого немає: індекси починаються з 0, а останній — на одиницю менший за довжину." },
  { type: /^ZeroDivisionError$/, title: "Ділення на нуль", hint: () => "Знаменник виявився рівним нулю. Перевірте його перед діленням або використовуйте умову." },
  { type: /^ModuleNotFoundError$|^ImportError$/, message: /No module named '(.*)'/, title: "Модуль не знайдено", hint: (m) => `Модуля «${m?.[1]}» немає в браузерній версії Python. Доступні стандартна бібліотека, numpy, pandas, matplotlib, scipy та інші пакети Pyodide.` },
  { type: /^FileNotFoundError$/, title: "Файл не знайдено", hint: () => "У пісочниці немає такого файлу. Таблиці ShopFlow вже завантажені як змінні users, orders та інші — читати CSV самостійно не потрібно." },
  { type: /^UnboundLocalError$/, title: "Змінна використовується до присвоєння", hint: () => "Всередині функції ви читаєте змінну, якій ще не присвоїли значення." },
  { type: /^RecursionError$/, title: "Занадто глибока рекурсія", hint: () => "Функція викликає саму себе без зупинки. Перевірте умову виходу." },
  { type: /^MemoryError$/, title: "Не вистачило пам’яті", hint: () => "Операція створює надто велику таблицю. Відфільтруйте дані або не робіть merge без ключів." },
];

export function explainPythonError(type: string, message: string): PythonErrorExplanation {
  for (const rule of RULES) {
    if (!rule.type.test(type)) continue;
    const m = rule.message ? message.match(rule.message) : null;
    if (rule.message && !m) continue;
    return { title: rule.title, hint: rule.hint(m) };
  }
  return { title: "Помилка виконання", hint: "Код завершився помилкою. Прочитайте останній рядок трасування: у ньому тип і причина." };
}
