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
