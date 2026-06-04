# gocnho — Handoff cho chat mới

> **Paste prompt này vào chat Claude mới** (đã mount folder `D:\GocNhoCoffeeDT`):
>
> ```
> Tôi cần bạn tiếp tục dự án gocnho (POS Cà Phê + Bida) tại D:\GocNhoCoffeeDT.
> Đọc D:\GocNhoCoffeeDT\HANDOFF.md TRƯỚC — file này có toàn bộ context,
> trạng thái hiện tại, conventions, và Phase 4 (việc cần làm tiếp).
> ```

---

## 1. Tổng quan dự án

**gocnho** — app desktop POS cho quán Cà Phê + Bida, chạy offline, 1 user (chủ quán). Build trên infrastructure cũ của OmniWare/TechWarehouse, đã đập sạch business logic và xây lại cho nghiệp vụ mới.

**Folder**: `D:\GocNhoCoffeeDT\`
**GitHub repo**: `https://github.com/anhviet06/GocNhoCoffeeDT.git` (cho auto-update)

**Stack**:
- Electron 30 + Vite 5 + React 18 + TypeScript
- better-sqlite3 (WAL mode, foreign_keys ON, INTEGER VND tiền tệ)
- Tailwind v4 + Zustand + HeadlessUI + lucide-react
- electron-builder → Windows installer NSIS
- Auto-update qua GitHub Releases

**Branding**: "Góc Nhỏ Coffee" — palette coffee brown (`#3D2817`, `#5A3D27`, `#4A2E1E`) trên cream (`#FAF7F2`).

---

## 2. Required reading

Đọc theo thứ tự trước khi code:

1. **`SPEC.md`** — toàn bộ nghiệp vụ 8 module (M1-M8). **Đây là source of truth.**
2. **`PHASE3_PROMPT.md`** — handoff Phase 3 (đã xong) — đọc để hiểu conventions
3. **`src/shared/types.ts`** — entities + DTOs
4. **`src/vite-env.d.ts`** — `window.api.*` typed surface (đầy đủ 50+ methods)
5. **`electron/main.ts`** — IPC handlers pattern + `wrap()` helper
6. **`electron/database/repositories/`** — 7 repos đã có sẵn (CRUD đầy đủ)
7. **`electron/services/`** — bida-fee, invoice-no, checkout, image-upload
8. **`src/components/Layout.tsx`** + **`TableCard.tsx`** + **`TableDrawer.tsx`** — pattern UI + color tokens
9. **`src/utils.ts`** — helpers `fmtVND`, `isError`, `RepoResult`, `removeDiacritics`, `fmtDuration`, `fmtSessionRange`

---

## 3. Trạng thái hiện tại (Phase 0-3 đã xong)

### ✅ Phase 0 — Reset infrastructure
Clone OmniWare → đập business logic → giữ infra Electron/Vite/React/SQLite. Đổi tên app, appId, repo URL. Build installer rỗng OK.

### ✅ Phase 1 — DB Layer + Repos
- `migrations/001_init.sql` — 11 bảng (tables, categories, products, orders, order_details, bida_sessions, invoices, invoice_sequence, stock_imports, stock_import_details, stock_adjustments) + indexes + partial unique constraints
- `migrations/002_seed.sql` — 5 Bida (30k/giờ) + 15 Cafe + 3 danh mục (Cà phê, Nước, Ăn vặt)
- 7 repository files đầy đủ CRUD
- Services: `bida-fee.ts` (làm tròn nghìn), `invoice-no.ts` (atomic counter), `checkout.ts` (transaction Hoàn thành đơn)
- 42+ IPC handlers + preload typed API
- **Smoke test PASS** (logged: tạo product → start phiên → add item → end → checkout → verify HĐ)

### ✅ Phase 2 — POS Core UI
- Layout coffee brown + sidebar + header
- Trang **Tổng quan** (`/`): 4 stat cards + Khu Bida + Khu Cafe + grid table cards + drawer chi tiết bàn
- Trang **Hóa đơn** (`/invoices`): list HĐ hôm nay + drawer chi tiết
- Trang **Cấu hình** (`/settings`): theme toggle skeleton
- TableDrawer 60% width: phiên bida realtime + order items +/- qty + menu picker + footer total + "Hoàn thành đơn"

### ✅ Phase 3 — Menu CRUD + Cài đặt bàn + Upload ảnh (done by agent khác)
- Trang **Menu** (`/menu`): CRUD sản phẩm + danh mục, tab active/hidden, filter/search không dấu, modal thêm/sửa, badge tồn kho, hide/restore
- Trang **Cài đặt bàn** (`/tables-config`): tab Bida/Cafe/Đã xóa, inline edit Enter/Esc, thêm bàn modal, xóa/khôi phục
- Upload ảnh: `services/image-upload.ts` dùng Electron `nativeImage` resize 800×800, lưu `%APPDATA%/gocnho/products/{id}.jpg`, IPC `products:upload-image` + `products:get-image-data-url`
- Thumbnail ảnh hiện trong menu picker drawer
- Build pass: `npx tsc --noEmit` + `npm run lint` + `npx vite build` ✓

---

## 4. Phase 4 — Việc cần làm (tiếp theo)

**M8 — Nhập hàng + Tồn kho UI**. Backend đã sẵn từ Phase 1, chỉ build UI.

### 4A. Trang Nhập hàng (`src/pages/Imports.tsx`, route `/imports`)
- **Form tạo phiếu nhập** (modal hoặc inline):
  - Mỗi dòng: dropdown product (CHỈ `track_stock=1`, dùng `window.api.listProducts()` filter), input qty, nút "−" xóa dòng
  - Nút "+ Thêm dòng"
  - Ghi chú (optional)
  - Nút "Lưu phiếu" → `window.api.createStockImport({ items, note })` → auto cộng tồn
- **List phiếu nhập**:
  - Filter date range (default: 7 ngày gần nhất)
  - Mỗi row: ngày, số dòng, ghi chú, nút "Xem"
  - Click → drawer chi tiết phiếu
- **Drawer chi tiết**:
  - List dòng với inline edit qty (Enter lưu, gọi `updateStockImportDetail`)
  - Nút "Xóa phiếu" (confirm) → `deleteStockImport` (auto revert tồn)

### 4B. Trang Tồn kho (`src/pages/Inventory.tsx`, route `/inventory`)
- **Tab 1 "Tồn hiện tại"**:
  - List sản phẩm `track_stock=1` (lấy từ `listProducts({ visibleOnly: false })` rồi filter ở client, hoặc thêm method mới)
  - Cột: ảnh thumbnail, tên, danh mục, tồn hiện (badge đỏ nếu <5), nút "Điều chỉnh"
  - Modal điều chỉnh: input "Tồn mới" (number) + textarea "Lý do" → `adjustStock({ product_id, qty_after, reason })`
- **Tab 2 "Lịch sử điều chỉnh"**:
  - `listStockAdjustments()` → bảng: thời gian, sản phẩm, trước → sau, delta (badge ± màu), lý do

### 4C. Khu "Sắp hết" trên Overview
- Section mới phía trên grid bàn trong `src/pages/Overview.tsx`
- Gọi `window.api.getLowStockProducts()` → nếu length > 0:
  - Card warning màu vàng/cam: list tên + tồn còn (max 5 dòng, hết thì "... và N sản phẩm khác")
  - Nút "Xem tất cả" → navigate `/inventory`
- Collapsible (mặc định mở)

### 4D. Nav update
Trong `src/components/Layout.tsx`, thêm 2 item vào `NAV` array (giữa "Cài đặt bàn" và "Hóa đơn"):
```ts
{ to: '/imports', label: 'Nhập hàng', icon: PackagePlus },
{ to: '/inventory', label: 'Tồn kho', icon: Boxes },
```
Import `PackagePlus, Boxes` từ `lucide-react`.

Trong `src/App.tsx` thêm 2 route mới import Imports + Inventory.

### 4E. APIs đã có sẵn (KHÔNG cần viết)
```ts
window.api.createStockImport({ items: [{product_id, quantity}], note? })
window.api.listStockImports({ fromDate?, toDate? })
window.api.getStockImport(id)
window.api.updateStockImportDetail(detailId, newQty)
window.api.deleteStockImport(importId)
window.api.adjustStock({ product_id, qty_after, reason? })
window.api.listStockAdjustments(productId?)
window.api.getLowStockProducts()
```

### 4F. Acceptance test (10 điểm)
- [ ] Tạo phiếu nhập 3 dòng → tồn tăng đúng cho 3 sản phẩm
- [ ] Sửa qty 1 dòng phiếu nhập từ 10 → 15 → tồn tăng thêm 5
- [ ] Xóa nguyên phiếu nhập → tồn của tất cả dòng revert về trước nhập
- [ ] Điều chỉnh tồn 1 sản phẩm từ 20 → 18 (mất mát 2) → tồn = 18, history hiện delta -2
- [ ] Sản phẩm có tồn 3 → badge đỏ "Sắp hết" hiện
- [ ] Khu "Sắp hết" trên Overview hiện đúng sản phẩm `<5`
- [ ] Khi không có sản phẩm `<5` → khu Sắp hết ẩn (hoặc hiện "Tất cả sản phẩm đủ tồn")
- [ ] Thử Hoàn thành đơn với 1 món tồn=2 nhưng order qty=3 → bị block với error
- [ ] Sau khi nhập thêm tồn → thử Hoàn thành lại → pass, tồn giảm đúng
- [ ] Hủy HĐ Paid có món `track_stock=1` → tồn revert đúng (đã code ở Phase 1, chỉ verify)

---

## 5. Code conventions BẮT BUỘC tuân thủ

### Tailwind v4 color tokens
- Sidebar bg: `bg-[#3D2817]`, active: `bg-[#5A3D27]`, hover: `bg-[#4A3221]`
- Page bg: `bg-[#FAF7F2]`
- Card: `bg-white border border-[#E8E4DC] rounded-xl shadow-sm`
- Primary button: `bg-[#4A2E1E] hover:bg-[#5C3924] text-white`
- Outline button: `border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6]`
- Danger button: `bg-red-600 hover:bg-red-700 text-white`
- Success button: `bg-emerald-600 hover:bg-emerald-700 text-white`
- Text dark: `text-[#1F1610]`, muted: `text-[#7A6F65]`, dim: `text-[#A89684]`
- Pill states: emerald (running), amber (có order), slate (trống), red (cảnh báo)

### Format & helpers
- Indent **3 spaces** (đã set trong `.prettierrc`)
- Tiền: dùng `fmtVND(n)` → "25.000đ"
- Thời gian: `fmtDuration(seconds)`, `fmtSessionRange(startedAt, endedAt)`, `fmtTodayHeader()`
- Search Vietnamese: `removeDiacritics(s.toLowerCase())`
- Repo result: **luôn** `if (isError(r)) { setError(r.error); return; }` trước khi dùng

### IPC + Repo pattern
- Mỗi action: `wrap(() => Repo.method())` ở main.ts → trả về `T | { error: string }`
- Renderer: `const r = await window.api.X(); if (isError(r)) { ... } else { use r }`
- Mutation thành công → gọi `reload()` để re-fetch data

### UI patterns
- Modal: backdrop full-screen `bg-black/30` + click backdrop để đóng
- Drawer: trượt từ phải, 60% width (POS drawer) hoặc 500px (info drawer)
- Confirm: `confirm()` browser-native cho Phase 1-5 (Phase 6 mới custom)
- Form: header + body scroll + footer fixed với nút Hủy/Lưu
- Inline edit: click → input + Enter lưu / Esc hủy

---

## 6. Gotchas quan trọng

1. **Tiền tệ INTEGER VND**. KHÔNG dùng float. Làm tròn fee bida = `Math.ceil((min/60 * rate) / 1000) * 1000`.

2. **Snapshot vs cascade**:
   - `order_details.unit_price` snapshot khi Paid, freeze vĩnh viễn
   - Khi Pending: cascade update theo `products.price` (đã code ở `products.repo.update()`)
   - `invoices.table_name_snap` snapshot tên bàn lúc Paid

3. **Partial unique indexes**:
   - 1 bàn = 1 order Pending (`status=0`)
   - 1 bàn = 1 phiên bida running (`ended_at IS NULL`)

4. **Tồn kho**:
   - Chỉ áp với `track_stock=1`
   - Trừ khi Paid (trong `checkoutOrder` service)
   - Cộng khi: nhập phiếu, hủy HĐ, sửa HĐ giảm qty
   - Block Paid nếu thiếu (`CheckoutError: INSUFFICIENT_STOCK`)

5. **Atomic invoice number**: dùng `invoice_sequence` counter table với `UPDATE...RETURNING` trong cùng transaction Paid.

6. **Soft-delete cascade**: ẩn category → product con KHÔNG bị set `is_hidden`, nhưng menu picker query có check cả 2 → không hiện. Restore category → product hiện lại.

7. **Phiên bida nhiều/1 order**: cho phép start phiên mới trên order Pending có phiên cũ đã end. `bida_amount` = SUM realtime.

8. **Encoding issue khi patch**: khi sửa file chứa nhiều tiếng Việt + dấu đặc biệt (`—`, `→`, `'`), nếu Edit/string-replace fail → dùng Write full file.

9. **TypeScript narrow**: `let var: T | undefined` không tự narrow sau if/else reassignment. Viết explicit:
   ```ts
   let orderId: number;
   if (order?.id) orderId = order.id;
   else { const o = await ...; orderId = o.id; }
   ```

10. **Không cài thêm npm package** trừ khi bắt buộc. Phase 4 dùng đồ có sẵn (lucide-react icons, HeadlessUI nếu cần modal nâng cao — nhưng modal đơn giản tự build OK).

---

## 7. File structure hiện tại

```
D:\GocNhoCoffeeDT\
├── electron/
│   ├── main.ts                      (50+ IPC handlers)
│   ├── preload.ts                   (window.api typed)
│   ├── database/
│   │   ├── index.ts                 (better-sqlite3 init + WAL)
│   │   ├── migrate.ts               (runs migrations/*.sql)
│   │   ├── setting.json.ts          (theme + log retention)
│   │   ├── handle.database.ts       (backup/restore skeleton)
│   │   └── repositories/
│   │       ├── tables.repo.ts
│   │       ├── categories.repo.ts
│   │       ├── products.repo.ts     (có cascade update giá)
│   │       ├── orders.repo.ts       (CRUD details + recompute)
│   │       ├── bida-sessions.repo.ts
│   │       ├── invoices.repo.ts     (list + void)
│   │       └── stock.repo.ts        (imports + adjustments)
│   └── services/
│       ├── bida-fee.ts              (calculateBidaFee, diffMinutes)
│       ├── invoice-no.ts            (generateInvoiceNo atomic)
│       ├── checkout.ts              (transaction Hoàn thành đơn)
│       └── image-upload.ts          (nativeImage resize 800x800)
├── src/
│   ├── App.tsx                      (HashRouter, 6 routes)
│   ├── main.tsx
│   ├── index.css                    (Tailwind v4 + dark mode)
│   ├── vite-env.d.ts                (window.api typed full)
│   ├── utils.ts                     (fmtVND, isError, etc.)
│   ├── shared/types.ts              (entities + DTOs)
│   ├── hooks/useTick.ts             (1s tick cho timer)
│   ├── components/
│   │   ├── Layout.tsx               (sidebar + header)
│   │   ├── StatCard.tsx
│   │   ├── TableCard.tsx
│   │   ├── TableDrawer.tsx          (big — phiên bida + order + menu picker)
│   │   └── common/                  (Button, Input, Modal — từ OmniWare, có thể dùng)
│   └── pages/
│       ├── Overview.tsx             (Phase 2)
│       ├── Invoices.tsx             (Phase 2)
│       ├── Settings.tsx             (Phase 2 skeleton)
│       ├── Menu.tsx                 (Phase 3)
│       ├── TablesConfig.tsx         (Phase 3)
│       └── Home.tsx                 (orphan từ Phase 1 — DB inspector, không loaded)
├── migrations/
│   ├── 000_placeholder.sql          (Phase 0)
│   ├── 001_init.sql                 (Phase 1 schema)
│   └── 002_seed.sql                 (Phase 1 seed)
├── public/favicon.ico
├── package.json                     (name=gocnho, appId=com.gocnho.pos)
├── electron-builder.json5
├── vite.config.ts
├── tsconfig.json
├── SPEC.md                          (toàn bộ nghiệp vụ)
├── PHASE3_PROMPT.md                 (handoff Phase 3 — đã xong)
└── HANDOFF.md                       (file này)
```

---

## 8. Lộ trình còn lại

| Phase | Phạm vi |
|---|---|
| **4** (TIẾP THEO) | M8 Nhập hàng + Tồn kho UI |
| **5** | M5 sửa/hủy HĐ + Excel export + M6 Dashboard Thống kê + Excel báo cáo |
| **6** | M7 Backup tự động + Restore + Log rotate + Auto-update polish + UI polish toàn diện (animation, dark mode, loading states) → Release v1.0 |

**Sau v1**: list 48 sản phẩm seed (user gửi), icon `.ico` mới (nếu có), code signing cert (optional).

---

## 9. Cách chạy app

```powershell
cd D:\GocNhoCoffeeDT
npm run dev                   # dev mode
npm run build:win             # build installer Windows
```

Build artifact: `release/${version}/gocnho-Setup-${version}.exe`

DB user: `%APPDATA%/gocnho/gocnho.db`

---

## 10. Gợi ý prompt cho chat mới

Sau khi paste prompt mở đầu (trên cùng file này), chat mới sẽ tự đọc HANDOFF.md. Bạn chỉ cần nói tiếp:

> "Phase 3 đã pass build (tsc + lint + vite build). Bạn bắt đầu Phase 4 luôn theo mục 4 trong HANDOFF.md. Code conventions ở mục 5, gotchas ở mục 6, APIs đã có ở mục 4E. Khi xong báo tôi để test 10 acceptance ở mục 4F."

Hoặc nếu muốn spot-test Phase 3 trước:

> "Trước khi vào Phase 4, gợi ý tôi 5 case test nhanh Phase 3 (Menu + TablesConfig + upload ảnh). Sau khi tôi báo OK thì bạn code Phase 4."
