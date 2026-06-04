-- gocnho migration 001 — Full schema (Phase 1)
-- All tiền tệ là INTEGER VND. Tất cả timestamp là TEXT local time 'YYYY-MM-DD HH:MM:SS'.

-- ============ Bàn ============
CREATE TABLE tables (
   id          INTEGER PRIMARY KEY,
   name        TEXT NOT NULL,
   type        INTEGER NOT NULL,                  -- 1=Billiard, 2=Coffee
   hourly_rate INTEGER NOT NULL DEFAULT 0,        -- VND/giờ, 0 với Cafe
   is_occupied INTEGER NOT NULL DEFAULT 0,
   note        TEXT,
   is_deleted  INTEGER NOT NULL DEFAULT 0,
   created_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_tables_active ON tables(is_deleted, type);

-- ============ Danh mục ============
CREATE TABLE categories (
   id         INTEGER PRIMARY KEY,
   name       TEXT NOT NULL,
   is_hidden  INTEGER NOT NULL DEFAULT 0,
   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============ Sản phẩm ============
CREATE TABLE products (
   id           INTEGER PRIMARY KEY,
   name         TEXT NOT NULL,
   category_id  INTEGER NOT NULL REFERENCES categories(id),
   price        INTEGER NOT NULL DEFAULT 0,        -- VND
   image_file   TEXT,                              -- filename trong %APPDATA%/gocnho/products/
   track_stock  INTEGER NOT NULL DEFAULT 0,
   stock_qty    INTEGER NOT NULL DEFAULT 0,
   is_hidden    INTEGER NOT NULL DEFAULT 0,
   created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
   updated_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_products_category ON products(category_id, is_hidden);
CREATE INDEX ix_products_low_stock ON products(stock_qty) WHERE track_stock = 1;

-- ============ Đơn hàng ============
CREATE TABLE orders (
   id            INTEGER PRIMARY KEY,
   table_id      INTEGER NOT NULL REFERENCES tables(id),
   status        INTEGER NOT NULL DEFAULT 0,       -- 0=Pending, 1=Paid, 2=Cancelled
   food_amount   INTEGER NOT NULL DEFAULT 0,
   bida_amount   INTEGER NOT NULL DEFAULT 0,
   total_amount  INTEGER NOT NULL DEFAULT 0,
   cancel_reason TEXT,
   opened_at     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
   closed_at     TEXT
);
CREATE UNIQUE INDEX ux_order_table_pending ON orders(table_id) WHERE status = 0;
CREATE INDEX ix_orders_status ON orders(status, opened_at);

-- ============ Chi tiết đơn ============
CREATE TABLE order_details (
   id         INTEGER PRIMARY KEY,
   order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
   product_id INTEGER NOT NULL REFERENCES products(id),
   quantity   INTEGER NOT NULL,
   unit_price INTEGER NOT NULL,
   line_total INTEGER NOT NULL,
   created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_order_details_order ON order_details(order_id);

-- ============ Phiên bida ============
CREATE TABLE bida_sessions (
   id               INTEGER PRIMARY KEY,
   table_id         INTEGER NOT NULL REFERENCES tables(id),
   order_id         INTEGER NOT NULL REFERENCES orders(id),
   hourly_rate      INTEGER NOT NULL,
   started_at       TEXT NOT NULL,
   ended_at         TEXT,
   duration_minutes INTEGER,
   fee              INTEGER
);
CREATE UNIQUE INDEX ux_bida_session_running ON bida_sessions(table_id) WHERE ended_at IS NULL;
CREATE INDEX ix_bida_sessions_order ON bida_sessions(order_id);

-- ============ Hóa đơn ============
CREATE TABLE invoices (
   id              INTEGER PRIMARY KEY,
   invoice_no      TEXT NOT NULL UNIQUE,           -- HD-yyyyMMdd-XXX
   order_id        INTEGER NOT NULL UNIQUE REFERENCES orders(id),
   table_id        INTEGER NOT NULL REFERENCES tables(id),
   table_name_snap TEXT NOT NULL,                  -- snapshot tên bàn lúc Paid
   food_amount     INTEGER NOT NULL,
   bida_amount     INTEGER NOT NULL,
   total_amount    INTEGER NOT NULL,
   is_voided       INTEGER NOT NULL DEFAULT 0,
   voided_at       TEXT,
   void_reason     TEXT,
   updated_at      TEXT,
   paid_at         TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_invoices_paid ON invoices(paid_at, is_voided);

-- ============ Counter số HĐ atomic ============
CREATE TABLE invoice_sequence (
   date_key TEXT PRIMARY KEY,                     -- yyyyMMdd
   last_seq INTEGER NOT NULL
);

-- ============ Phiếu nhập hàng ============
CREATE TABLE stock_imports (
   id          INTEGER PRIMARY KEY,
   note        TEXT,
   imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE stock_import_details (
   id         INTEGER PRIMARY KEY,
   import_id  INTEGER NOT NULL REFERENCES stock_imports(id) ON DELETE CASCADE,
   product_id INTEGER NOT NULL REFERENCES products(id),
   quantity   INTEGER NOT NULL
);
CREATE INDEX ix_stock_import_details_import ON stock_import_details(import_id);

-- ============ Điều chỉnh tồn thủ công (kiểm kê) ============
CREATE TABLE stock_adjustments (
   id          INTEGER PRIMARY KEY,
   product_id  INTEGER NOT NULL REFERENCES products(id),
   qty_before  INTEGER NOT NULL,
   qty_after   INTEGER NOT NULL,
   qty_delta   INTEGER NOT NULL,
   reason      TEXT,
   adjusted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_stock_adjustments_product ON stock_adjustments(product_id, adjusted_at);
