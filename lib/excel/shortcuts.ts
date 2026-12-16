/** Гарячі клавіші Excel для тренажера <ShortcutTrainer>. Windows і Mac; «—» означає, що стандартного поєднання немає. */

export type ShortcutGroup = "Навігація" | "Виділення" | "Введення та редагування" | "Формули" | "Форматування" | "Дані та таблиці" | "Аркуш і файл";

export interface Shortcut {
  id: string;
  group: ShortcutGroup;
  /** Що робить поєднання. */
  action: string;
  win: string;
  mac: string;
  /** Коли це потрібно аналітику. */
  tip?: string;
}

export const SHORTCUT_GROUPS: ShortcutGroup[] = ["Навігація", "Виділення", "Введення та редагування", "Формули", "Форматування", "Дані та таблиці", "Аркуш і файл"];

export const SHORTCUTS: Shortcut[] = [
  // Навігація
  { id: "edge", group: "Навігація", action: "Перейти до краю блоку даних у напрямку стрілки", win: "Ctrl+Стрілка", mac: "⌘+Стрілка", tip: "Найшвидший спосіб дістатися до кінця таблиці зі 100 000 рядків." },
  { id: "home", group: "Навігація", action: "Перейти в клітинку A1", win: "Ctrl+Home", mac: "fn+⌃+←" },
  { id: "end", group: "Навігація", action: "Перейти до останньої використаної клітинки аркуша", win: "Ctrl+End", mac: "fn+⌃+→", tip: "Показує реальний розмір даних — корисно при «важкому» файлі." },
  { id: "goto", group: "Навігація", action: "Відкрити вікно «Перейти» (до адреси або імені)", win: "Ctrl+G або F5", mac: "⌃+G" },
  { id: "sheet-next", group: "Навігація", action: "Перейти на наступний аркуш книги", win: "Ctrl+PgDn", mac: "⌥+→" },
  { id: "sheet-prev", group: "Навігація", action: "Перейти на попередній аркуш книги", win: "Ctrl+PgUp", mac: "⌥+←" },
  { id: "find", group: "Навігація", action: "Знайти текст або число", win: "Ctrl+F", mac: "⌘+F" },
  { id: "replace", group: "Навігація", action: "Знайти й замінити", win: "Ctrl+H", mac: "⌃+H" },
  { id: "backspace-active", group: "Навігація", action: "Повернутися до активної клітинки після прокручування", win: "Ctrl+Backspace", mac: "⌘+Delete" },
  // Виділення
  { id: "sel-col", group: "Виділення", action: "Виділити стовпець", win: "Ctrl+Пробіл", mac: "⌃+Пробіл" },
  { id: "sel-row", group: "Виділення", action: "Виділити рядок", win: "Shift+Пробіл", mac: "⇧+Пробіл" },
  { id: "sel-all", group: "Виділення", action: "Виділити поточну область даних (повтор — увесь аркуш)", win: "Ctrl+A", mac: "⌘+A" },
  { id: "sel-edge", group: "Виділення", action: "Виділити до краю блоку даних", win: "Ctrl+Shift+Стрілка", mac: "⌘+⇧+Стрілка", tip: "Ctrl+Shift+↓ з першої клітинки стовпця виділяє всю колонку даних." },
  { id: "sel-end", group: "Виділення", action: "Виділити до останньої використаної клітинки", win: "Ctrl+Shift+End", mac: "fn+⌃+⇧+→" },
  { id: "sel-visible", group: "Виділення", action: "Виділити лише видимі клітинки (після фільтра)", win: "Alt+;", mac: "⌘+⇧+Z", tip: "Щоб скопіювати лише відфільтровані рядки, без прихованих." },
  { id: "sel-corners", group: "Виділення", action: "Перейти по кутах виділеного діапазону", win: "Ctrl+.", mac: "⌃+." },
  // Введення та редагування
  { id: "edit", group: "Введення та редагування", action: "Редагувати клітинку", win: "F2", mac: "⌃+U" },
  { id: "fill-all", group: "Введення та редагування", action: "Ввести значення одразу у всі виділені клітинки", win: "Ctrl+Enter", mac: "⌃+Return" },
  { id: "newline", group: "Введення та редагування", action: "Перенесення рядка всередині клітинки", win: "Alt+Enter", mac: "⌃+⌥+Return" },
  { id: "undo", group: "Введення та редагування", action: "Скасувати дію", win: "Ctrl+Z", mac: "⌘+Z" },
  { id: "redo", group: "Введення та редагування", action: "Повторити скасовану дію", win: "Ctrl+Y", mac: "⌘+Y" },
  { id: "fill-down", group: "Введення та редагування", action: "Заповнити вниз вмістом верхньої клітинки", win: "Ctrl+D", mac: "⌃+D" },
  { id: "fill-right", group: "Введення та редагування", action: "Заповнити вправо вмістом лівої клітинки", win: "Ctrl+R", mac: "⌃+R" },
  { id: "flash-fill", group: "Введення та редагування", action: "Миттєве заповнення за зразком (Flash Fill)", win: "Ctrl+E", mac: "⌃+E", tip: "Розділити та склеїти текст без формул: ПІБ, коди, телефони." },
  { id: "date-now", group: "Введення та редагування", action: "Вставити поточну дату (значенням)", win: "Ctrl+;", mac: "⌃+;" },
  { id: "time-now", group: "Введення та редагування", action: "Вставити поточний час (значенням)", win: "Ctrl+Shift+;", mac: "⌘+;" },
  { id: "dropdown", group: "Введення та редагування", action: "Відкрити випадаючий список клітинки або меню автофільтра", win: "Alt+↓", mac: "⌥+↓" },
  { id: "copy", group: "Введення та редагування", action: "Копіювати", win: "Ctrl+C", mac: "⌘+C" },
  { id: "paste", group: "Введення та редагування", action: "Вставити", win: "Ctrl+V", mac: "⌘+V" },
  { id: "cut", group: "Введення та редагування", action: "Вирізати", win: "Ctrl+X", mac: "⌘+X" },
  { id: "paste-special", group: "Введення та редагування", action: "Спеціальна вставка", win: "Ctrl+Alt+V", mac: "⌃+⌘+V", tip: "Вставка лише значень, форматів, транспонування." },
  { id: "paste-values", group: "Введення та редагування", action: "Вставити лише значення (послідовність на стрічці)", win: "Alt, H, V, V", mac: "—" },
  { id: "delete-cells", group: "Введення та редагування", action: "Видалити виділені клітинки, рядки або стовпці", win: "Ctrl+−", mac: "⌘+−" },
  { id: "insert-cells", group: "Введення та редагування", action: "Вставити клітинки, рядки або стовпці", win: "Ctrl+Shift+=", mac: "⌃+⇧+=" },
  { id: "comment", group: "Введення та редагування", action: "Вставити примітку до клітинки", win: "Shift+F2", mac: "⇧+F2" },
  { id: "hyperlink", group: "Введення та редагування", action: "Вставити гіперпосилання", win: "Ctrl+K", mac: "⌘+K" },
  // Формули
  { id: "f4", group: "Формули", action: "Перемкнути тип посилання (A1 → $A$1 → A$1 → $A1)", win: "F4", mac: "⌘+T", tip: "Курсор має стояти на посиланні в режимі редагування формули." },
  { id: "autosum", group: "Формули", action: "Автосума виділених клітинок", win: "Alt+=", mac: "⌘+⇧+T" },
  { id: "show-formulas", group: "Формули", action: "Показати формули замість значень", win: "Ctrl+`", mac: "⌃+`" },
  { id: "recalc", group: "Формули", action: "Перерахувати формули; у режимі редагування — обчислити виділену частину", win: "F9", mac: "fn+F9" },
  { id: "cse", group: "Формули", action: "Ввести формулу масиву (у старих версіях Excel)", win: "Ctrl+Shift+Enter", mac: "⌃+⇧+Return" },
  { id: "precedents", group: "Формули", action: "Перейти до клітинок-попередників формули", win: "Ctrl+[", mac: "⌃+[" },
  { id: "dependents", group: "Формули", action: "Перейти до клітинок, що залежать від поточної", win: "Ctrl+]", mac: "⌃+]" },
  { id: "formula-bar", group: "Формули", action: "Розгорнути або згорнути рядок формул", win: "Ctrl+Shift+U", mac: "⌃+⇧+U" },
  { id: "name-manager", group: "Формули", action: "Відкрити диспетчер імен", win: "Ctrl+F3", mac: "—" },
  { id: "names-from-selection", group: "Формули", action: "Створити імена із заголовків виділеного діапазону", win: "Ctrl+Shift+F3", mac: "⌘+⇧+F3" },
  // Форматування
  { id: "format-cells", group: "Форматування", action: "Відкрити вікно «Формат клітинок»", win: "Ctrl+1", mac: "⌘+1" },
  { id: "bold", group: "Форматування", action: "Жирний шрифт", win: "Ctrl+B", mac: "⌘+B" },
  { id: "italic", group: "Форматування", action: "Курсив", win: "Ctrl+I", mac: "⌘+I" },
  { id: "percent-fmt", group: "Форматування", action: "Відсотковий формат", win: "Ctrl+Shift+%", mac: "⌃+⇧+%" },
  { id: "money-fmt", group: "Форматування", action: "Грошовий формат", win: "Ctrl+Shift+$", mac: "⌃+⇧+$" },
  { id: "number-fmt", group: "Форматування", action: "Числовий формат із роздільниками розрядів", win: "Ctrl+Shift+!", mac: "⌃+⇧+!" },
  { id: "date-fmt", group: "Форматування", action: "Формат дати", win: "Ctrl+Shift+#", mac: "⌃+⇧+#" },
  { id: "general-fmt", group: "Форматування", action: "Загальний формат", win: "Ctrl+Shift+~", mac: "⌃+⇧+~" },
  { id: "autofit", group: "Форматування", action: "Автопідбір ширини стовпця (послідовність на стрічці)", win: "Alt, H, O, I", mac: "—", tip: "На будь-якій платформі працює подвійний клік по межі стовпця." },
  { id: "hide-rows", group: "Форматування", action: "Сховати виділені рядки", win: "Ctrl+9", mac: "⌃+9" },
  { id: "hide-cols", group: "Форматування", action: "Сховати виділені стовпці", win: "Ctrl+0", mac: "⌃+0" },
  { id: "group", group: "Форматування", action: "Згрупувати рядки або стовпці", win: "Alt+Shift+→", mac: "⌘+⇧+K" },
  { id: "ungroup", group: "Форматування", action: "Розгрупувати", win: "Alt+Shift+←", mac: "⌘+⇧+J" },
  // Дані та таблиці
  { id: "table", group: "Дані та таблиці", action: "Перетворити діапазон на розумну таблицю", win: "Ctrl+T", mac: "⌃+T", tip: "Розумні таблиці автоматично розширюються, а формули в них читаються за назвами стовпців." },
  { id: "filter", group: "Дані та таблиці", action: "Увімкнути або вимкнути автофільтр", win: "Ctrl+Shift+L", mac: "⌘+⇧+F" },
  { id: "pivot", group: "Дані та таблиці", action: "Вставити зведену таблицю (послідовність на стрічці)", win: "Alt, N, V", mac: "—" },
  { id: "chart-embedded", group: "Дані та таблиці", action: "Вставити діаграму на поточний аркуш", win: "Alt+F1", mac: "—" },
  { id: "chart-sheet", group: "Дані та таблиці", action: "Вставити діаграму на новий аркуш", win: "F11", mac: "fn+F11" },
  { id: "quick-analysis", group: "Дані та таблиці", action: "Швидкий аналіз виділених даних", win: "Ctrl+Q", mac: "—" },
  // Аркуш і файл
  { id: "save", group: "Аркуш і файл", action: "Зберегти книгу", win: "Ctrl+S", mac: "⌘+S" },
  { id: "print", group: "Аркуш і файл", action: "Друк", win: "Ctrl+P", mac: "⌘+P" },
  { id: "new-sheet", group: "Аркуш і файл", action: "Вставити новий аркуш", win: "Shift+F11", mac: "⇧+F11" },
  { id: "ribbon", group: "Аркуш і файл", action: "Згорнути або розгорнути стрічку", win: "Ctrl+F1", mac: "⌘+⌥+R" },
  { id: "keytips", group: "Аркуш і файл", action: "Показати підказки клавіш стрічки", win: "Alt", mac: "—" },
];
