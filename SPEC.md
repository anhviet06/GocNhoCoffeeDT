# gocnho — POS Cà Phê + Bida

App desktop POS dùng nội bộ, chạy offline. 1 user (chủ quán). Build từ infrastructure cũ của OmniWare/TechWarehouse.

## Stack
- Electron + Vite 5 + React 18 + TypeScript
- SQLite (better-sqlite3) — WAL mode, foreign_keys ON
- Tailwind CSS + Zustand
- electron-builder → Windows installer (.exe)
- Auto-update qua GitHub Releases

---

## 1. Module list (final)

### M1 — Quản lý Bàn
| # | Chức năng |
|---|---|
| 1.1 | Grid bàn (seed 5 Bida + 15 Cafe), chủ quán tạo bàn mới (tên, loại, giá/giờ nếu Bida) |
| 1.2 | Đổi tên bàn (inline edit) |
| 1.3 | Xóa bàn — soft-delete (`is_deleted=1`), chỉ cho xóa khi bàn không có order Pending |
| 1.4 | Phân biệt loại bằng icon + màu. Highlight trạng thái có khách |
| 1.5 | Click bàn → drawer phải: order hiện tại + tab phiên bida |
| 1.6 | Sửa giá/giờ (chỉ bàn Bida) |
| 1.7 | Sửa ghi chú (free text) |
| 1.8 | Timer realtime trên card khi phiên đang chạy |
| 1.9 | Tổng tiền tạm tính trên card khi có order Pending |

### M2 — Quản lý Đơn hàng
| # | Chức năng |
|---|---|
| 2.1 | Auto tạo order khi: start phiên bida, hoặc thêm món đầu vào bàn trống |
| 2.2 | Thêm món từ menu picker |
| 2.3 | +/− qty |
| 2.4 | Xóa 1 món |
| 2.5 | Xóa toàn bộ món |
| 2.6 | Auto tính `food_amount`, `bida_amount`, `total_amount` |
| 2.7 | 1 bàn = 1 order Pending (DB partial unique index) |
| 2.8 | Hủy order (chuyển `Cancelled`). Chỉ chủ quán. Phải end phiên bida trước. Lưu `cancel_reason` optional |
| 2.9 | Hiện giờ realtime start/end phiên trên drawer: `08:00 → 08:30` (cùng ngày), `01/06 23:50 → 02/06 00:30` (khác ngày) |
| 2.10 | Bida fee gộp vào bill trước khi "Hoàn thành đơn" |
| 2.11 | Cho thêm món sau khi end phiên, trước khi Hoàn thành |
| 2.12 | Trừ tồn kho khi Hoàn thành đơn (Paid). Sửa/hủy HĐ sau Paid → revert. Hủy Pending không trừ |
| 2.13 | Quy ngày HĐ qua đêm: theo `paid_at` |
| 2.14 | Block Hoàn thành nếu món `track_stock=true` thiếu tồn |

### M3 — Phiên Bida
| # | Chức năng |
|---|---|
| 3.1 | Start: `started_at` + snapshot `hourly_rate` |
| 3.2 | End: `ended_at`, tính `duration_minutes` + `fee` |
| 3.3 | Auto-create order nếu chưa có |
| 3.4 | Công thức fee: `roundUpToThousand(minutes / 60 × hourly_rate)`. Không có phí tối thiểu |
| 3.5 | Timer UI tick 1s + hiện fee tạm tính cập nhật mỗi phút |
| 3.6 | Recover phiên đang chạy khi reload (đọc `ended_at IS NULL`) |
| 3.7 | Lịch sử phiên đã end của 1 bàn (tab trong drawer) |
| 3.8 | 1 bàn = 1 phiên running (partial unique index) |
| 3.9 | KHÔNG có pause/resume |
| 3.10 | Cho start phiên mới trên cùng order. `bida_amount` = SUM(fee) các phiên thuộc order (query realtime, không snapshot) |

### M4 — Menu / Sản phẩm
| # | Chức năng |
|---|---|
| 4.1 | List sản phẩm, filter ẩn/hiện |
| 4.2 | Search tên (LIKE, normalize có dấu/không dấu) |
| 4.3 | Filter theo danh mục |
| 4.4 | Thêm sản phẩm: tên, giá (VND), danh mục, ảnh (optional), toggle `track_stock` |
| 4.5 | Sửa sản phẩm (tất cả field trên) |
| 4.6 | Ẩn sản phẩm (soft-delete). Order Pending đã có món vẫn giữ. Trang QL có tab "Đã ẩn" |
| 4.7 | Khôi phục |
| 4.8 | Danh mục CRUD: tạo, sửa tên, ẩn (không xóa), khôi phục. Ẩn danh mục → cascade ẩn sản phẩm con |
| 4.9 | Ảnh: accept JPG/PNG/WebP → resize 800×800 → convert JPEG → `%APPDATA%/gocnho/products/{id}.jpg` |
| 4.10 | Toggle `track_stock` trong form. Bật → hiện field "Tồn ban đầu" (default 0) |
| 4.11 | Giá: min 0đ (cho món miễn phí), không max, format dấu chấm |
| 4.12 | **Sửa giá cascade**: UPDATE giá → cập nhật `unit_price` + `line_total` trong order_details của order Pending. Paid không bị ảnh hưởng |
| 4.13 | Seed 48 sản phẩm — chờ list từ user |

### M5 — Hóa đơn
| # | Chức năng |
|---|---|
| 5.1 | Sinh số `HD-yyyyMMdd-XXX` atomic qua counter table |
| 5.2 | Tạo HĐ trong transaction "Hoàn thành đơn" |
| 5.3 | Bỏ payment method. Chỉ 1 nút "Hoàn thành đơn" |
| 5.4 | List filter theo **ngày / tuần (ISO) / tháng** |
| 5.5 | Chi tiết HĐ: phiên bida (start→end + duration + fee) + món + tổng |
| 5.6 | Bỏ in HĐ |
| 5.7a | Sửa HĐ sau Paid: thêm/bớt món, đổi qty, đổi giờ bida. Revert tồn cũ + trừ tồn mới. Badge "Đã sửa" |
| 5.7b | Hủy HĐ sau Paid: `is_voided=1`, revert tồn, không mở lại bàn. Hiện list với badge "ĐÃ HỦY", không tính doanh thu |
| 5.8 | Lưu giờ start/end phiên bida vào HĐ |
| 5.9 | Export Excel: 2 sheet (Summary HĐ + Chi tiết món). Preset Hôm nay / Tuần / Tháng / Tùy chọn. Save dialog mỗi lần |

### M6 — Thống kê
| # | Chức năng |
|---|---|
| 6.1 | Dashboard 1 trang, 4 khu: Hôm nay / 7 ngày / 30 ngày / Tùy chọn |
| 6.2 | Mỗi khu: tổng doanh thu (food+bida tách), số đơn, số sản phẩm bán, top 5 món (theo qty), doanh thu theo danh mục |
| 6.3 | Top sản phẩm: top 5 trên card + "Xem tất cả" mở modal full list |
| 6.4 | Khoảng tùy chọn: unlimited (từ ngày app start tới nay) |
| 6.5 | Quy tắc: HĐ `is_voided=1` không tính. Theo `paid_at` |
| 6.6 | Export Excel "Báo cáo doanh thu" 3 sheet: summary ngày + top sản phẩm + theo danh mục |

### M7 — Hệ thống
| # | Chức năng |
|---|---|
| 7.1 | Backup tự động daily 03:00, giữ 7 bản gần nhất + 1 bản đầu mỗi tháng (giữ 6 tháng). Lưu `%APPDATA%/gocnho/backups/gocnho-yyyyMMdd-HHmm.db` |
| 7.2 | Nút "Backup ngay" thủ công + list backup + nút "Mở folder backup" trong Cấu hình |
| 7.3 | Restore: chọn file `.db` → xác nhận 2 lần → app restart |
| 7.4 | Auto-update qua GitHub Releases (repo: `anhviet06/GocNhoCoffeeDT`) |
| 7.5 | Log lỗi: `%APPDATA%/gocnho/logs/app.log`, rotate khi >5MB, giữ 5 file cũ. Nút "Mở folder log" trong Cấu hình |
| 7.6 | Không phân quyền, 1 user |

### M8 — Nhập hàng / Tồn kho
| # | Chức năng |
|---|---|
| 8.1 | Form nhập **nhiều dòng cùng lúc** = 1 phiếu nhập. Field mỗi dòng: sản phẩm + qty. Phiếu có ngày + ghi chú optional |
| 8.2 | Dropdown chọn sản phẩm chỉ liệt kê sản phẩm `track_stock=true` |
| 8.3 | Trang "Nhập hàng" list phiếu nhập theo ngày, click xem chi tiết |
| 8.4 | Sửa qty / xóa phiếu nhập → auto revert tồn tương ứng |
| 8.5 | Điều chỉnh tồn thủ công (kiểm kê): chức năng riêng "Điều chỉnh tồn" với lý do free text, ghi log audit riêng (không lẫn vào phiếu nhập) |
| 8.6 | Auto + tồn khi nhập, − tồn khi Hoàn thành đơn |
| 8.7 | Cảnh báo `<5`: badge nhỏ trên card sản phẩm + khu "Sắp hết" trên Dashboard |
| 8.8 | **Block** Hoàn thành đơn nếu tồn = 0 hoặc thiếu (đối với sản phẩm `track_stock=true`) |

---

## 2. DB Schema (SQLite DDL)

```sql
-- PRAGMA: journal_mode=WAL, foreign_keys=ON, synchronous=NORMAL

-- ============ Bàn ============
CREATE TABLE tables (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  type        INTEGER NOT NULL,                -- 1=Billiard, 2=Coffee
  hourly_rate INTEGER NOT NULL DEFAULT 0,      -- VND/giờ, 0 với Cafe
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
  price        INTEGER NOT NULL DEFAULT 0,
  image_file   TEXT,                            -- filename trong %APPDATA%/gocnho/products/
  track_stock  INTEGER NOT NULL DEFAULT 0,      -- 0=không track, 1=track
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
  status        INTEGER NOT NULL DEFAULT 0,     -- 0=Pending, 1=Paid, 2=Cancelled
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
  unit_price INTEGER NOT NULL,                  -- snapshot khi Paid; cascade update khi Pending
  line_total INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_order_details_order ON order_details(order_id);

-- ============ Phiên bida ============
CREATE TABLE bida_sessions (
  id               INTEGER PRIMARY KEY,
  table_id         INTEGER NOT NULL REFERENCES tables(id),
  order_id         INTEGER NOT NULL REFERENCES orders(id),
  hourly_rate      INTEGER NOT NULL,            -- snapshot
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
  invoice_no      TEXT NOT NULL UNIQUE,         -- HD-yyyyMMdd-XXX
  order_id        INTEGER NOT NULL UNIQUE REFERENCES orders(id),
  table_id        INTEGER NOT NULL REFERENCES tables(id),
  table_name_snap TEXT NOT NULL,                -- snapshot tên bàn lúc Paid
  food_amount     INTEGER NOT NULL,
  bida_amount     INTEGER NOT NULL,
  total_amount    INTEGER NOT NULL,
  is_voided       INTEGER NOT NULL DEFAULT 0,
  voided_at       TEXT,
  void_reason     TEXT,
  updated_at      TEXT,                          -- ghi khi sửa HĐ
  paid_at         TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_invoices_paid ON invoices(paid_at, is_voided);

-- ============ Counter số HĐ ============
CREATE TABLE invoice_sequence (
  date_key TEXT PRIMARY KEY,                    -- yyyyMMdd
  last_seq INTEGER NOT NULL
);

-- ============ Phiếu nhập hàng ============
CREATE TABLE stock_imports (
  id          INTEGER PRIMARY KEY,
  note        TEXT,
  imported_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE stock_import_details (
  id        INTEGER PRIMARY KEY,
  import_id INTEGER NOT NULL REFERENCES stock_imports(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id),
  quantity  INTEGER NOT NULL
);
CREATE INDEX ix_stock_import_details_import ON stock_import_details(import_id);

-- ============ Điều chỉnh tồn thủ công ============
CREATE TABLE stock_adjustments (
  id            INTEGER PRIMARY KEY,
  product_id    INTEGER NOT NULL REFERENCES products(id),
  qty_before    INTEGER NOT NULL,
  qty_after     INTEGER NOT NULL,
  qty_delta     INTEGER NOT NULL,                -- qty_after - qty_before, có thể âm
  reason        TEXT,
  adjusted_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX ix_stock_adjustments_product ON stock_adjustments(product_id, adjusted_at);
```

---

## 3. Critical design rules

### Tiền tệ
- **INTEGER VND** trong tất cả field tiền. Không dùng REAL. Không dùng DECIMAL.
- Format hiển thị: `25.000đ` (chấm phân nhóm 3 chữ số).

### Làm tròn fee bida
```ts
fee = Math.ceil((minutes / 60 * hourlyRate) / 1000) * 1000
```
Áp dụng cho cả fee tạm tính (realtime) và fee final.

### Số hóa đơn atomic
Trong transaction Hoàn thành đơn:
```sql
INSERT OR IGNORE INTO invoice_sequence(date_key, last_seq) VALUES(?, 0);
UPDATE invoice_sequence SET last_seq = last_seq + 1 WHERE date_key = ? RETURNING last_seq;
-- format: HD-{date_key}-{last_seq:03d}
```

### Price snapshot vs cascade
- Order **Pending**: `unit_price` follow giá hiện tại của product. Khi sửa giá product → UPDATE cascade vào order_details của order Pending.
- Order **Paid**: `unit_price` freeze vĩnh viễn. Sửa giá product không ảnh hưởng.
- Khi sửa HĐ sau Paid: dùng giá hiện tại của product tại thời điểm sửa cho dòng mới thêm; dòng cũ giữ giá đã snapshot trừ khi user chủ động sửa.

### Tồn kho
- Chỉ áp với product `track_stock = 1`.
- − tồn khi Hoàn thành đơn (transaction).
- + tồn khi: nhập phiếu, hủy HĐ Paid, sửa HĐ giảm qty.
- Block Hoàn thành đơn nếu `stock_qty < quantity` cho bất kỳ món `track_stock=1`.
- Trigger không dùng — handle ở repo layer để dễ test.

### Soft-delete cascade
- Ẩn danh mục → ẩn tất cả sản phẩm con qua query: menu picker chỉ hiện product có `product.is_hidden=0 AND category.is_hidden=0`.

### Phiên bida nhiều phiên / 1 order
- `bida_amount` trên order = SUM realtime của `bida_sessions.fee` thuộc order.
- Khi Hoàn thành đơn: snapshot SUM vào `orders.bida_amount` + `invoices.bida_amount`.

### Timezone
- Lưu hết theo local time format `YYYY-MM-DD HH:MM:SS`. Không lưu UTC vì 1 quán 1 timezone.

---

## 4. Roadmap theo Phase

| Phase | Phạm vi | Done = |
|---|---|---|
| **0** | Reset infra: clear code OmniWare, giữ Electron/Vite/React/Zustand/Tailwind/better-sqlite3/electron-builder. Đổi tên app → gocnho, icon, productName, GitHub repo target | Build installer rỗng chạy mở được window trống |
| **1** | DB layer: migration runner, full schema trên, seed 5 Bida + 15 Cafe + 3 danh mục (Cafe/Nuoc/Anavat). Repository pattern (TableRepo, OrderRepo, ProductRepo, etc.) + vitest unit test cho phép tính fee bida + sinh số HĐ atomic | All repo tests pass |
| **2** | POS core: M1 (table grid + drawer) + M2 (order CRUD) + M3 (phiên bida start/end + timer) + M5 partial (Hoàn thành đơn → sinh HĐ atomic) | Demo end-to-end 1 đơn từ mở bàn → thanh toán |
| **3** | M4 Menu CRUD (sản phẩm + danh mục + ảnh + track_stock toggle) + M4.12 cascade update giá | Trang menu chạy đầy đủ |
| **4** | M8 Nhập hàng + Điều chỉnh tồn + Cảnh báo `<5`. Block flow Hoàn thành đơn nếu thiếu tồn | Trang nhập hàng + tồn kho chạy |
| **5** | M5 đầy đủ: sửa/hủy HĐ + Excel HĐ + M6 Dashboard thống kê + Excel báo cáo doanh thu | Đủ trang thống kê |
| **6** | M7 Backup/Restore + Log + Auto-update qua GitHub Releases. Test build installer signed (nếu có cert). UI polish (animation, dark mode, empty/loading states) | Release v1.0 |

**Nguyên tắc xây**: feature trước, UI polish sau. Phase 1-5 build functional UI cơ bản (Tailwind + HeadlessUI sẵn). Phase 6 mới đẹp UI.

---

## 5. Phase 0 checklist

- [x] Quyết định folder: `D:\GocNhoCoffeeDT`
- [ ] Copy `D:\OmniWare\*` → `D:\GocNhoCoffeeDT\` (trừ `.git`, `node_modules`, `dist`, `dist-electron`, `release`, `Database.sqlite3`)
- [ ] Xóa business code cũ:
  - `electron/database/schema.sql`
  - `electron/database/repositories/` (item, transaction, unit, variant)
  - `electron/database/migrate.ts` (sẽ rewrite)
  - `resources/Database.sqlite3`, `resources/settings.json`
  - `src/pages/` toàn bộ
  - `src/components/Inventory/`, `Materials/`, `Products/`, `Layout/` (giữ `common/`)
  - `src/stores/item, search, unit, variant, settings` cũ
  - `tomtat.md`, `Makefile`
  - `public/Logo.png`
- [ ] Rewrite skeleton:
  - `package.json`: name=gocnho, productName=gocnho, appId=com.gocnho.pos, repo=anhviet06/GocNhoCoffeeDT
  - `electron-builder.json5`: appId/productName + publish GitHub
  - `electron/main.ts`: giữ pattern, xóa IPC cũ
  - `electron/preload.ts`: skeleton trống
  - `electron/database/migrate.ts`: chạy migration SQL files
  - `src/App.tsx`: skeleton 1 page rỗng "gocnho"
  - `README.md`: rewrite ngắn
- [ ] Tạo folder cấu trúc:
  - `migrations/` (cho Phase 1)
  - `electron/services/`
  - `electron/database/repositories/` (rỗng cho Phase 1)
  - `src/pages/`, `src/hooks/`, `src/shared/`
- [ ] User chạy `npm install` + `npm run dev` → window trống "gocnho"

---

## 6. Open items (cần input bạn sau)

- [ ] Danh sách 48 sản phẩm seed (tên + giá + danh mục)
- [ ] Icon app (.ico Windows)
- [ ] Code signing cert (nếu có) cho installer signed