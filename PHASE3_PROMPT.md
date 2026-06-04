# Phase 3 — Handoff Prompt cho Agent kế tiếp

> **Đọc file này TRƯỚC khi làm bất cứ gì.** Tất cả thông tin cần để hoàn thành Phase 3 đều ở đây và trong `SPEC.md`.

---

## 0. Context dự án

**Dự án**: `gocnho` — POS desktop cho quán Cà Phê + Bida, build trên Electron + Vite + React 18 + TypeScript + better-sqlite3 + Tailwind v4 + Zustand + electron-builder.

**Folder làm việc**: `D:\GocNhoCoffeeDT\` (đã mount/checkout sẵn).

**Trạng thái hiện tại**: Phase 0 (reset infra) + Phase 1 (DB layer + repos) + Phase 2 (POS core UI) đã hoàn thành và đã test pass. App đang chạy được với:
- Layout sidebar coffee brown
- Trang Tổng quan có grid bàn + drawer chi tiết bàn
- Phiên bida start/end realtime + checkout atomic
- Trang Hóa đơn cơ bản

**Style branding** (đã chốt): "Góc Nhỏ Coffee" theme, palette coffee brown trên cream — tham khảo `src/components/Layout.tsx` và `TableCard.tsx`.

## 1. Required reading

Đọc theo thứ tự trước khi code:

1. **`SPEC.md`** — toàn bộ nghiệp vụ, đặc biệt M4 (Menu/Sản phẩm) và M1 (Quản lý bàn — phần admin).
2. **`src/shared/types.ts`** — entities + DTOs đã định nghĩa.
3. **`src/vite-env.d.ts`** — `window.api.*` typed surface (đã có sẵn methods cần dùng).
4. **`electron/main.ts`** — pattern IPC handlers + cách wrap repo result.
5. **`electron/preload.ts`** — pattern expose API qua contextBridge.
6. **`electron/database/repositories/products.repo.ts`** + **`categories.repo.ts`** + **`tables.repo.ts`** — repo có sẵn, KHÔNG cần viết lại.
7. **`src/components/Layout.tsx`** + **`src/components/TableCard.tsx`** + **`src/components/TableDrawer.tsx`** — style + pattern UI cần match.
8. **`src/utils.ts`** — helpers `fmtVND`, `isError`, `RepoResult`, `removeDiacritics`.

## 2. Phase 3 scope (chính xác)

Build 3 thứ:

### 3A. Trang Menu (`/menu`) — quản lý sản phẩm + danh mục (SPEC M4)
### 3B. Trang Cài đặt bàn (`/tables-config`) — quản lý bàn (SPEC M1 admin features)
### 3C. Upload ảnh sản phẩm (SPEC M4.9) — nativeImage resize 800×800

KHÔNG làm trong Phase 3 (để Phase 4+):
- Trang Nhập hàng / Tồn kho (Phase 4)
- Trang Thống kê (Phase 5)
- Sửa/hủy HĐ sau Paid (Phase 5)
- Backup/restore/log (Phase 6)
- UI polish toàn diện (Phase 6)

---

## 3. Detailed acceptance criteria

### 3A. Trang Menu (`src/pages/Menu.tsx`)

**Cấu trúc trang**:
- Title: "Menu" + subtitle "Quản lý sản phẩm và danh mục"
- Section trên: **Danh mục** — list dạng chip/pill với 3 action mỗi danh mục (sửa tên / ẩn / khôi phục) + nút "+ Thêm danh mục"
- Section dưới: **Sản phẩm**
  - Tabs: "Đang hoạt động" / "Đã ẩn"
  - Filter chip: "Tất cả" + theo từng danh mục (giống menu picker trong drawer)
  - Search box (insensitive cả dấu, dùng `removeDiacritics` từ utils)
  - Nút "+ Thêm sản phẩm"
  - List dạng grid card (4 cột): ảnh thumbnail (nếu có) / tên / danh mục / giá / badge tồn (nếu `track_stock=1`: "Tồn: X" — màu đỏ nếu <5)
  - Click card → modal sửa
  - Hover hiện 2 nút overlay: Sửa / Ẩn (hoặc Khôi phục nếu đang ẩn)

**Modal Thêm/Sửa sản phẩm**:
- Field:
  - Tên (required)
  - Danh mục (select từ list danh mục đang hoạt động)
  - Giá VND (number, min 0, format dấu chấm khi blur)
  - Toggle "Theo dõi tồn kho"
  - Nếu toggle bật → hiện "Tồn ban đầu" (number, default 0)
  - Upload ảnh (optional) — UI button "Chọn ảnh" → mở native dialog → preview thumbnail
- 2 nút footer: Hủy / Lưu
- Khi sửa: prefill data, nút lưu gọi `updateProduct()`. Khi thêm: gọi `createProduct()`. Sau lưu thành công → đóng modal + reload.
- Warning nhẹ nếu sửa giá (SPEC M4.12 đã handle cascade trong backend, chỉ cần show toast info "Giá đã đổi sẽ áp ngay vào các đơn Pending có món này").

**Modal Quản lý danh mục** (hoặc inline edit):
- Tạo: input tên + Lưu
- Sửa tên: inline edit hoặc modal nhỏ
- Ẩn: confirm "Ẩn danh mục này? Tất cả sản phẩm trong danh mục sẽ không hiện trong menu picker." → gọi `hideCategory(id)`
- Khôi phục: gọi `restoreCategory(id)`
- KHÔNG có nút xóa (chỉ ẩn)

**APIs cần dùng** (đã có sẵn, không phải viết):
```ts
window.api.listProducts(opts?)           // có filter visibleOnly, categoryId, search
window.api.listHiddenProducts()
window.api.createProduct(input)
window.api.updateProduct(input)
window.api.hideProduct(id)
window.api.restoreProduct(id)
window.api.listAllCategories()            // bao gồm cả ẩn để hiện trong tab quản lý
window.api.listCategories()               // chỉ active, cho dropdown chọn khi thêm sản phẩm
window.api.createCategory({ name })
window.api.renameCategory(id, name)
window.api.hideCategory(id)
window.api.restoreCategory(id)
```

### 3B. Trang Cài đặt bàn (`src/pages/TablesConfig.tsx`)

**Cấu trúc**:
- Title: "Cài đặt bàn" + subtitle "Thêm, sửa, xóa bàn"
- Tabs: "Bida" / "Cafe" / "Đã xóa" (chỉ Bida tab có cột "Giá/giờ")
- Nút "+ Thêm bàn" trên đầu
- Table view (không phải grid để admin thao tác nhanh):
  - Tên (inline edit khi click — Enter để lưu, Esc để hủy)
  - Loại (badge, không sửa được)
  - Giá/giờ (chỉ Bida, inline edit)
  - Ghi chú (inline edit, full text)
  - Trạng thái (Trống / Có khách / Đã xóa)
  - Action: Xóa / Khôi phục

**Modal Thêm bàn**:
- Tên
- Loại: Bida / Cafe (radio)
- Giá/giờ (chỉ hiện khi chọn Bida, default 30.000)
- Ghi chú (optional)

**Hành vi xóa**:
- Gọi `deleteTable(id)` → return `{ success, error? }`. Nếu `error: "Bàn đang có order chưa thanh toán..."` → alert error, không xóa được.

**APIs cần dùng** (đã có sẵn):
```ts
window.api.listAllTables()                // bao gồm cả deleted
window.api.createTable(input)
window.api.updateTable({ id, name?, hourly_rate?, note? })
window.api.deleteTable(id)
window.api.restoreTable(id)
```

### 3C. Upload ảnh sản phẩm

**Backend (electron/services/image-upload.ts)** — viết mới:

```ts
import { app, dialog, nativeImage } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';

const PRODUCTS_DIR = () => {
   const dir = path.join(app.getPath('userData'), 'products');
   return fs.mkdir(dir, { recursive: true }).then(() => dir);
};

/** Mở dialog chọn ảnh → resize 800×800 → lưu JPEG → trả về filename. */
export async function pickAndProcessProductImage(productId: number): Promise<{ filename?: string; canceled?: boolean; error?: string }> {
   try {
      const { canceled, filePaths } = await dialog.showOpenDialog({
         title: 'Chọn ảnh sản phẩm',
         filters: [{ name: 'Ảnh', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
         properties: ['openFile'],
      });
      if (canceled || !filePaths[0]) return { canceled: true };

      const img = nativeImage.createFromPath(filePaths[0]);
      if (img.isEmpty()) return { error: 'Không đọc được ảnh' };

      // Resize giữ aspect ratio, max 800x800
      const size = img.getSize();
      const maxDim = Math.max(size.width, size.height);
      const scale = maxDim > 800 ? 800 / maxDim : 1;
      const resized = img.resize({
         width: Math.round(size.width * scale),
         height: Math.round(size.height * scale),
         quality: 'good',
      });

      const buf = resized.toJPEG(85);
      const dir = await PRODUCTS_DIR();
      const filename = `${productId}.jpg`;
      await fs.writeFile(path.join(dir, filename), buf);

      return { filename };
   } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) };
   }
}
```

**IPC handler trong `electron/main.ts`**:
```ts
import { pickAndProcessProductImage } from './services/image-upload';
// ...trong registerIpcHandlers():
ipcMain.handle('products:upload-image', (_, productId: number) =>
   pickAndProcessProductImage(productId)
);
```

**Preload trong `electron/preload.ts`** (thêm vào object `api`):
```ts
uploadProductImage: (productId: number) => ipcRenderer.invoke('products:upload-image', productId),
```

**Type trong `src/vite-env.d.ts`** (thêm vào interface `api`):
```ts
uploadProductImage: (productId: number) => Promise<{ filename?: string; canceled?: boolean; error?: string }>;
```

**Hiển thị ảnh trong renderer**:
- Ảnh lưu ở `%APPDATA%/gocnho/products/{id}.jpg`. Renderer không truy cập trực tiếp filesystem.
- **Giải pháp**: viết IPC handler `products:get-image-data-url` trả về data URL base64:
  ```ts
  ipcMain.handle('products:get-image-data-url', async (_, filename: string) => {
     const fp = path.join(app.getPath('userData'), 'products', filename);
     try {
        const buf = await fs.readFile(fp);
        return `data:image/jpeg;base64,${buf.toString('base64')}`;
     } catch { return null; }
  });
  ```
- Renderer dùng useEffect load → set state → render `<img src={dataUrl}/>`.

**Flow trong form thêm/sửa sản phẩm**:
1. User bấm "Chọn ảnh"
2. Nếu chưa có productId (đang tạo mới) → cần tạo product trước với image_file=null, rồi upload ảnh sau, rồi update product với image_file. Hoặc: tạo product → ngay sau khi `createProduct` thành công, mới enable upload button. Khuyến nghị approach 2 (hai bước).
3. Nếu đang sửa → có productId → gọi `uploadProductImage(productId)` → nếu có `filename` → gọi `updateProduct({ id, image_file: filename })`.

---

## 4. Code conventions cần tuân thủ

- **Tailwind v4** với arbitrary values cho coffee palette. Color tokens hay dùng:
   - Sidebar bg: `bg-[#3D2817]`, active: `bg-[#5A3D27]`
   - Page bg: `bg-[#FAF7F2]`
   - Card: `bg-white border border-[#E8E4DC] rounded-xl`
   - Primary button: `bg-[#4A2E1E] hover:bg-[#5C3924] text-white`
   - Outline button: `border border-[#4A2E1E] text-[#4A2E1E] hover:bg-[#FAF0E6]`
   - Text dark: `text-[#1F1610]`, muted: `text-[#7A6F65]`, dim: `text-[#A89684]`
- **Indent 3 spaces** (theo `.prettierrc` của project — vẫn giữ Phase 0 trở đi).
- Mỗi component file **default export 1 component**.
- Dùng `lucide-react` cho icons (đã cài). Khuyến nghị: `Plus`, `Pencil`, `Trash2`, `Eye`, `EyeOff`, `Image`, `Save`, `X`, `Tag`, `Search`.
- **Wrap mọi window.api call** check `isError(result)` trước khi dùng.
- **Form modal** dùng pattern overlay full-screen + click backdrop để đóng (như `TableDrawer.tsx`).
- **Confirm dialog**: dùng `confirm()` browser-native (đơn giản, đủ dùng). Phase 6 mới làm modal custom.
- **Refresh data** sau mỗi mutation thành công.

## 5. Cập nhật App.tsx

Trong `src/App.tsx`, thay 2 placeholder bằng route thật:
```tsx
<Route path="/menu" element={<Menu key={refreshKey} />} />
<Route path="/tables-config" element={<TablesConfig key={refreshKey} />} />
```

Import:
```tsx
import Menu from './pages/Menu';
import TablesConfig from './pages/TablesConfig';
```

Trong `src/components/Layout.tsx`, **xóa property `soon: true`** ở các nav item `/menu` và `/tables-config`.

## 6. Gotchas quan trọng

1. **Sửa giá cascade** (M4.12): backend đã handle, frontend chỉ cần gọi `updateProduct({ id, price })`. KHÔNG cần update từng order_details ở client.

2. **Ẩn danh mục cascade**: backend `categories.repo.ts:hide()` chỉ set `is_hidden=1` của category. Sản phẩm con KHÔNG bị set `is_hidden`. Việc cascade thực hiện ở query `products.repo.ts:list()` có check `WHERE p.is_hidden = 0 AND c.is_hidden = 0`. Nghĩa là: sản phẩm thuộc danh mục ẩn → không hiện trong menu picker, nhưng `products.is_hidden` vẫn là 0. Khi khôi phục danh mục, sản phẩm tự hiện lại. OK đúng spec.

3. **listProducts với visibleOnly=false** trả về cả product có category ẩn. Nếu cần list sản phẩm thực sự đã ẩn (`is_hidden=1`), dùng `listHiddenProducts()`.

4. **Image filename `{id}.jpg`** — vì là deterministic, nên overwrite OK khi user upload ảnh mới cho cùng product.

5. **Tránh re-render loop** trong useEffect: dùng `useCallback` cho reload functions như đã làm ở `Overview.tsx`.

6. **`updateProduct({ id, image_file: null })`** để xóa ảnh — chú ý `null` vs `undefined`. Trong repo, undefined = không đổi, null = set NULL.

## 7. Test acceptance (Done = pass hết)

- [ ] Tab Menu: tạo 1 sản phẩm mới có ảnh → ảnh hiện trên card + trong menu picker drawer
- [ ] Sửa giá 1 sản phẩm đang có trong order Pending → quay lại Tổng quan → mở drawer bàn đó → giá đã update + tổng order đã recompute
- [ ] Ẩn 1 sản phẩm → không hiện trong menu picker, vẫn hiện trong order Pending nếu đã thêm trước đó
- [ ] Tạo danh mục mới → hiện trong dropdown form thêm sản phẩm + trong tab filter
- [ ] Ẩn 1 danh mục có sản phẩm → toàn bộ sản phẩm trong danh mục đó biến mất khỏi menu picker
- [ ] Tab Cài đặt bàn: tạo bàn Bida 6 mới với giá 35.000đ/giờ → hiện trong Khu Bida ở Tổng quan
- [ ] Đổi tên Bida 1 → "VIP 1" → tên cập nhật ở grid Tổng quan
- [ ] Thử xóa bàn đang có order Pending → báo lỗi không cho xóa
- [ ] Xóa 1 bàn không có order → biến mất khỏi Tổng quan, hiện trong tab "Đã xóa"
- [ ] Khôi phục bàn đã xóa → quay lại Tổng quan

## 8. Sau khi xong

Báo user test các điểm acceptance ở mục 7. Nếu pass → Phase 3 đóng, sẵn sàng Phase 4 (Nhập hàng + Tồn kho).

Nếu có lỗi TypeScript khi build → đọc kỹ và fix tại chỗ. Đặc biệt chú ý:
- `RepoResult<T>` narrow type bằng `isError()` trước khi dùng `.id`, `.name`, etc.
- `let var: Type | undefined` không tự narrow sau if/else — viết explicit hoặc dùng if-else assignment riêng cho từng nhánh.

**Đừng** chạy `npm install` thêm package mới — Phase 3 chỉ dùng những gì đã có trong `package.json`. Đặc biệt KHÔNG cài `sharp` (dùng `nativeImage` của Electron).

**Đừng** sửa `migrations/001_init.sql` và `002_seed.sql` — schema đã ổn định.

**Đừng** sửa repository files trừ khi có bug — chúng đã được test ở Phase 1 smoke test.
