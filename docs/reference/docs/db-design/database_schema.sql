-- CSMS | PostgreSQL / Neon | Initial schema reference
-- DO NOT execute this entire file on one database.
-- Extract each marked section into the corresponding service migration.
-- UUIDs supplied by application; Order ID stable on create retry.
-- Six tables only. invoices.checkout_id and invoices.order_id are unique.
-- Run each section once on an empty target; no runtime or automatic crash recovery.
-- TypeORM migration is the deployment mechanism, not this reference file.

-- ===== BEGIN neondb (user-service) (csms-user) =====
BEGIN;
CREATE TABLE users (
 id uuid PRIMARY KEY,
 username varchar(50) NOT NULL UNIQUE CHECK (username = lower(btrim(username)) AND username <> ''),
 password_hash varchar(255) NOT NULL,
 full_name varchar(100) NOT NULL,
 role varchar(20) NOT NULL CHECK (role IN ('MANAGER','STAFF')),
 status varchar(20) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','LOCKED')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;
-- ===== END neondb (user-service) =====

-- ===== BEGIN neondb (menu-service) (csms-menu) =====
BEGIN;
CREATE TABLE products (
 id uuid PRIMARY KEY,
 name varchar(150) NOT NULL,
 description text,
 category varchar(20) NOT NULL CHECK (category IN ('DRINK','CAKE','SNACK')),
 selling_price bigint NOT NULL CHECK (selling_price BETWEEN 1 AND 9007199254740991),
 image_url text,
 status varchar(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE','UNAVAILABLE')),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_category ON products(category);
COMMIT;
-- ===== END neondb (menu-service) =====

-- ===== BEGIN neondb (table-service) (csms-table) =====
BEGIN;
CREATE TABLE tables (
 id uuid PRIMARY KEY,
 name varchar(50) NOT NULL UNIQUE,
 capacity integer NOT NULL CHECK (capacity > 0),
 status varchar(20) NOT NULL DEFAULT 'AVAILABLE',
 current_order_id uuid UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((status = 'OCCUPIED' AND current_order_id IS NOT NULL) OR
 (status IN ('AVAILABLE','INACTIVE') AND current_order_id IS NULL))
);
COMMIT;
-- ===== END neondb (table-service) =====

-- ===== BEGIN neondb (order-service) (csms-order) =====
BEGIN;
CREATE TABLE orders (
 id uuid PRIMARY KEY,
 table_id uuid NOT NULL,
 staff_id uuid NOT NULL,
 status varchar(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','PAID','CANCELLED')),
 version integer NOT NULL DEFAULT 1 CHECK (version >= 1),
 checkout_id uuid UNIQUE,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 closed_at timestamptz,
 CHECK ((status = 'OPEN' AND closed_at IS NULL) OR (status IN ('PAID','CANCELLED') AND closed_at IS NOT NULL)),
 CHECK (status <> 'PAID' OR checkout_id IS NOT NULL),
 CHECK (status <> 'CANCELLED' OR checkout_id IS NULL)
);
CREATE UNIQUE INDEX uq_orders_open_table ON orders(table_id) WHERE status = 'OPEN';
CREATE INDEX idx_orders_table_created ON orders(table_id, created_at DESC);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);
CREATE TABLE order_items (
 id uuid PRIMARY KEY,
 order_id uuid NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
 product_id uuid NOT NULL,
 product_name varchar(150) NOT NULL,
 unit_price bigint NOT NULL CHECK (unit_price BETWEEN 1 AND 9007199254740991),
 quantity integer NOT NULL CHECK (quantity > 0),
 UNIQUE (order_id, product_id, unit_price)
);
-- The unique index above already supports order_id prefix lookups.
COMMIT;
-- ===== END neondb (order-service) =====

-- ===== BEGIN neondb (billing-service) (csms-billing) =====
BEGIN;
CREATE TABLE invoices (
 id uuid PRIMARY KEY,
 checkout_id uuid NOT NULL UNIQUE,
 order_id uuid NOT NULL UNIQUE,
 table_id uuid NOT NULL,
 staff_id uuid NOT NULL,
 items jsonb NOT NULL CHECK (CASE WHEN jsonb_typeof(items) = 'array' THEN jsonb_array_length(items) > 0 ELSE false END),
 total_amount bigint NOT NULL CHECK (total_amount BETWEEN 1 AND 9007199254740991),
 payment_method varchar(20) NOT NULL CHECK (payment_method IN ('CASH','BANK_TRANSFER')),
 paid_at timestamptz NOT NULL
);
CREATE INDEX idx_invoices_paid_at ON invoices(paid_at);
COMMIT;
-- ===== END neondb (billing-service) =====
