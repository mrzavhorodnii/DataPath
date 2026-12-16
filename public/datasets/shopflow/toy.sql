-- ShopFlow: навчальна база інтернет-магазину з мобільним застосунком.
-- Діалект: PostgreSQL 16 (працює в PGlite). Усі гроші в гривнях, час — київський, без часового поясу.

CREATE TABLE users (
    id                  integer   PRIMARY KEY,
    registered_at       timestamp NOT NULL,
    country             text      NOT NULL,
    city                text,
    acquisition_channel text      NOT NULL,
    device              text      NOT NULL,
    gender              text,
    age                 integer
);

CREATE TABLE products (
    id          integer       PRIMARY KEY,
    name        text          NOT NULL,
    category    text          NOT NULL,
    subcategory text          NOT NULL,
    brand       text          NOT NULL,
    price       numeric(10,2) NOT NULL,
    cost        numeric(10,2),
    created_at  date          NOT NULL,
    is_active   boolean       NOT NULL
);

CREATE TABLE orders (
    id             integer   PRIMARY KEY,
    user_id        integer   NOT NULL REFERENCES users (id),
    ordered_at     timestamp NOT NULL,
    status         text      NOT NULL CHECK (status IN ('completed', 'cancelled', 'returned')),
    promo_code     text,
    payment_method text      NOT NULL,
    platform       text      NOT NULL
);

CREATE TABLE order_items (
    order_id   integer       NOT NULL REFERENCES orders (id),
    product_id integer       NOT NULL REFERENCES products (id),
    quantity   integer       NOT NULL CHECK (quantity > 0),
    unit_price numeric(10,2) NOT NULL,
    discount   numeric(10,2) NOT NULL DEFAULT 0,
    PRIMARY KEY (order_id, product_id)
);

CREATE TABLE events (
    id         bigint    PRIMARY KEY,
    user_id    integer   NOT NULL REFERENCES users (id),
    session_id text      NOT NULL,
    event_ts   timestamp NOT NULL,
    event_type text      NOT NULL
        CHECK (event_type IN ('app_open', 'view_item', 'add_to_cart', 'checkout', 'purchase')),
    product_id integer   REFERENCES products (id),
    platform   text      NOT NULL,
    properties jsonb
);

CREATE TABLE subscriptions (
    id         integer       PRIMARY KEY,
    user_id    integer       NOT NULL REFERENCES users (id),
    plan       text          NOT NULL,
    started_at date          NOT NULL,
    ended_at   date,
    status     text          NOT NULL CHECK (status IN ('active', 'canceled', 'expired')),
    mrr        numeric(10,2) NOT NULL
);

CREATE TABLE marketing_spend (
    date        date          NOT NULL,
    channel     text          NOT NULL,
    spend       numeric(12,2) NOT NULL,
    impressions integer,
    clicks      integer,
    PRIMARY KEY (date, channel)
);

CREATE TABLE ab_test_results (
    id          integer       PRIMARY KEY,
    experiment  text          NOT NULL,
    user_id     integer       NOT NULL REFERENCES users (id),
    group_name  text          NOT NULL CHECK (group_name IN ('A', 'B')),
    assigned_at timestamp     NOT NULL,
    converted   boolean       NOT NULL,
    revenue     numeric(10,2) NOT NULL DEFAULT 0,
    UNIQUE (experiment, user_id)
);

CREATE TABLE employees (
    id         integer       PRIMARY KEY,
    full_name  text          NOT NULL,
    title      text          NOT NULL,
    department text          NOT NULL,
    manager_id integer       REFERENCES employees (id),
    hired_at   date          NOT NULL,
    salary     numeric(10,2) NOT NULL
);

-- «Іграшкова» версія ShopFlow: по 5–10 рядків у таблиці, щоб результат запиту вміщувався на екран.
-- Дані підібрано під наочні випадки:
--   • користувач 6 жодного разу не замовляв (LEFT JOIN, anti-join), у користувача 5 єдине замовлення скасовано;
--   • замовлення 5 складається з двох позицій — при JOIN з order_items воно «розмножується» (вибух рядків);
--   • NULL у age, gender, city, cost, promo_code, ended_at — для тризначної логіки та COALESCE;
--   • у користувача 1 три замовлення — для LAG/LEAD, накопичувальних сум і когорт;
--   • сесія s000002 обірвалася на оформленні (покинутий кошик).

INSERT INTO users (id, registered_at, country, city, acquisition_channel, device, gender, age) VALUES
    (1, '2025-06-10 10:15:00', 'Україна',    'Київ',          'organic',     'ios',     'F',  28),
    (2, '2025-06-12 18:40:00', 'Україна',    'Львів', 'paid_search', 'android', 'M',  35),
    (3, '2025-06-25 09:05:00', 'Польща', 'Варшава',          'referral',    'android', 'F',  NULL),
    (4, '2025-07-01 21:30:00', 'Німеччина',  'Берлін',           'social_ads',  'web',     'M',  41),
    (5, '2025-07-15 12:00:00', 'Україна',    'Харків',          'email',       'ios',     NULL, 23),
    (6, '2025-08-01 15:45:00', 'Україна',    NULL,              'organic',     'web',     'F',  31);

INSERT INTO products (id, name, category, subcategory, brand, price, cost, created_at, is_active) VALUES
    (1, 'Смартфон Nordex Pro 12',      'Електроніка',    'Смартфони', 'Nordex', 45990.00, 38000.00, '2024-06-01', true),
    (2, 'Навушники Lumio Air 5',       'Електроніка',    'Навушники',  'Lumio',   5990.00,  3200.00, '2024-08-15', true),
    (3, 'Футболка Brisa Core 7',       'Одяг і взуття', 'Футболки',  'Brisa',   1490.00,   520.00, '2024-03-10', true),
    (4, 'Кросівки Veloxa Max 3',       'Одяг і взуття', 'Кросівки', 'Veloxa',  7990.00,     NULL, '2024-05-20', true),
    (5, 'Книга: бізнес Mirra One 9',   'Книги',          'Бізнес',    'Mirra',    690.00,   310.00, '2024-01-15', true),
    (6, 'Плед Zefira Neo 4',           'Дім і кухня',    'Текстиль',  'Zefira',  2490.00,  1100.00, '2024-02-02', false);

INSERT INTO orders (id, user_id, ordered_at, status, promo_code, payment_method, platform) VALUES
    (1, 1, '2025-07-02 10:03:00', 'completed', 'WELCOME10', 'card',        'ios'),
    (2, 1, '2025-07-20 19:20:00', 'completed', NULL,        'wallet',         'ios'),
    (3, 2, '2025-07-03 20:15:00', 'completed', NULL,        'card',        'web'),
    (4, 2, '2025-08-02 22:10:00', 'returned',  'SUMMER20',  'card',        'web'),
    (5, 3, '2025-07-04 14:00:00', 'completed', 'WELCOME10', 'cash',        'web'),
    (6, 4, '2025-07-05 10:10:00', 'cancelled', NULL,        'installment', 'web'),
    (7, 5, '2025-07-16 13:25:00', 'cancelled', NULL,        'card',        'ios'),
    (8, 1, '2025-08-20 20:00:00', 'completed', 'FREESHIP',  'card',        'ios');

INSERT INTO order_items (order_id, product_id, quantity, unit_price, discount) VALUES
    (1, 2, 1,  5990.00,  599.00),
    (2, 5, 1,   690.00,    0.00),
    (3, 1, 1, 45990.00,    0.00),
    (4, 4, 1,  7990.00, 1598.00),
    (5, 2, 1,  5990.00,  599.00),
    (5, 5, 3,   690.00,  207.00),
    (6, 6, 1,  2490.00,    0.00),
    (7, 3, 1,  1490.00,    0.00),
    (8, 2, 2,  5990.00,    0.00);

INSERT INTO events (id, user_id, session_id, event_ts, event_type, product_id, platform, properties) VALUES
    (1,  1, 's000001', '2025-07-02 09:58:00', 'app_open',    NULL, 'ios',     '{"app_version": "4.1.0", "source": "direct"}'),
    (2,  1, 's000001', '2025-07-02 09:58:40', 'view_item',   2,    'ios',     '{"list": "search"}'),
    (3,  1, 's000001', '2025-07-02 10:00:10', 'add_to_cart', 2,    'ios',     NULL),
    (4,  1, 's000001', '2025-07-02 10:02:00', 'checkout',    NULL, 'ios',     NULL),
    (5,  1, 's000001', '2025-07-02 10:03:00', 'purchase',    NULL, 'ios',     '{"order_value": 5391.00, "items": 1}'),
    (6,  2, 's000002', '2025-07-03 20:05:00', 'app_open',    NULL, 'android', '{"app_version": "4.1.0", "source": "push"}'),
    (7,  2, 's000002', '2025-07-03 20:05:30', 'view_item',   1,    'android', '{"list": "category"}'),
    (8,  2, 's000002', '2025-07-03 20:07:00', 'add_to_cart', 1,    'android', NULL),
    (9,  2, 's000002', '2025-07-03 20:08:20', 'checkout',    NULL, 'android', NULL),
    (10, 5, 's000003', '2025-07-15 12:00:00', 'app_open',    NULL, 'ios',     '{"app_version": "4.1.0", "source": "direct"}');

INSERT INTO subscriptions (id, user_id, plan, started_at, ended_at, status, mrr) VALUES
    (1, 1, 'plus_monthly',    '2025-07-02', '2025-09-02', 'canceled', 299.00),
    (2, 1, 'premium_monthly', '2025-10-01', NULL,         'active',   599.00),
    (3, 2, 'plus_annual',     '2025-07-03', NULL,         'active',   207.50),
    (4, 3, 'plus_monthly',    '2025-07-10', '2025-08-10', 'expired',  299.00),
    (5, 5, 'plus_monthly',    '2025-07-20', '2025-08-20', 'canceled', 299.00);

INSERT INTO marketing_spend (date, channel, spend, impressions, clicks) VALUES
    ('2025-07-01', 'paid_search', 12400.00, 11300, 480),
    ('2025-07-02', 'paid_search', 13100.00, 11900, 505),
    ('2025-07-03', 'paid_search',  9800.00,  8900, 360),
    ('2025-07-01', 'social_ads',   8200.00, 12600, 140),
    ('2025-07-02', 'social_ads',   7900.00, 12100, 133),
    ('2025-07-03', 'social_ads',   8600.00, 13200, 151),
    ('2025-07-01', 'email',         900.00,  7500, 210),
    ('2025-07-01', 'referral',     3000.00,  NULL, NULL);

INSERT INTO ab_test_results (id, experiment, user_id, group_name, assigned_at, converted, revenue) VALUES
    (1, 'checkout_redesign',    1, 'A', '2025-10-21 09:00:00', false,     0.00),
    (2, 'checkout_redesign',    2, 'B', '2025-10-21 11:30:00', true,   4590.00),
    (3, 'checkout_redesign',    3, 'A', '2025-10-22 08:15:00', true,   1990.00),
    (4, 'checkout_redesign',    4, 'B', '2025-10-22 19:40:00', false,     0.00),
    (5, 'free_shipping_banner', 3, 'B', '2025-11-18 10:00:00', false,     0.00),
    (6, 'free_shipping_banner', 4, 'A', '2025-11-18 12:20:00', false,     0.00),
    (7, 'free_shipping_banner', 5, 'B', '2025-11-19 09:45:00', true,   2490.00),
    (8, 'free_shipping_banner', 6, 'A', '2025-11-19 14:05:00', true,    690.00);

INSERT INTO employees (id, full_name, title, department, manager_id, hired_at, salary) VALUES
    (1, 'Ігор Білоус',     'Генеральний директор',              'Керівництво', NULL, '2018-03-01', 750000.00),
    (2, 'Марина Литвиненко',   'Директор із продукту (CPO)',        'Продукт',     1,    '2019-06-15', 520000.00),
    (3, 'Павло Громенко',    'Технічний директор (CTO)',        'Розробка',  1,    '2019-01-10', 540000.00),
    (4, 'Олена Мироненко',  'Керівник аналітики',            'Продукт',     2,    '2020-09-01', 300000.00),
    (5, 'Артем Лисенко',     'Керівник мобільної розробки', 'Розробка',  3,    '2021-02-01', 230000.00),
    (6, 'Дарина Кім',       'Продуктовий аналітик',              'Продукт',     4,    '2022-05-12', 150000.00),
    (7, 'Микита Руденко',   'Junior-аналітик',                   'Продукт',     4,    '2024-10-01',  90000.00),
    (8, 'Ольга Сафронюк',    'iOS-розробник',                   'Розробка',  5,    '2023-04-03', 170000.00);
