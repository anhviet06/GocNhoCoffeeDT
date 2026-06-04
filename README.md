# gocnho

App desktop POS cho quán Cà Phê + Bida. Chạy offline, 1 user (chủ quán).

> **Trạng thái:** Phase 0 — skeleton (chưa có nghiệp vụ). Spec đầy đủ ở [`SPEC.md`](./SPEC.md).

## Stack

- Electron 30 + Vite 5 + React 18 + TypeScript
- better-sqlite3 (WAL mode)
- Tailwind CSS v4 + Zustand + HeadlessUI
- electron-builder → Windows installer (NSIS)
- Auto-update qua GitHub Releases ([anhviet06/GocNhoCoffeeDT](https://github.com/anhviet06/GocNhoCoffeeDT))

## Yêu cầu

- Node.js v20+
- npm

## Setup

```bash
# Cài dependencies
npm install

# Rebuild native module (better-sqlite3) cho Electron runtime
npx electron-rebuild -f -w better-sqlite3
```

## Phát triển

```bash
npm run dev
```

Vite dev server + Electron sẽ tự khởi chạy. Window mở ra với title "gocnho".

## Đóng gói

```bash
npm run build:win
```

Output: `release/${version}/gocnho-Setup-${version}.exe`

## Phát hành Auto-Update

1. Tăng `version` trong `package.json`.
2. Chạy `npm run build:win`.
3. Tạo GitHub Release với tag `v${version}` ở repo `anhviet06/GocNhoCoffeeDT`.
4. Upload `gocnho-Setup-${version}.exe` + `latest.yml` (cả 2 đều ở `release/${version}/`).

## Cấu trúc

```
gocnho/
├── electron/
│   ├── main.ts                 # Electron bootstrap + autoUpdater + IPC root
│   ├── preload.ts              # contextBridge (window.api)
│   ├── database/
│   │   ├── index.ts            # better-sqlite3 init + WAL pragmas
│   │   ├── migrate.ts          # Migration runner (chạy migrations/*.sql)
│   │   ├── handle.database.ts  # Backup/restore (skeleton)
│   │   ├── setting.json.ts     # Settings JSON (theme, log retention)
│   │   └── repositories/       # (Phase 1+) Repository pattern per table
│   └── services/               # (Phase 1+) Business logic (bida fee, invoice no...)
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── index.css               # Tailwind v4 + dark mode tokens
│   ├── pages/
│   │   └── Home.tsx
│   ├── components/common/      # Button, Input, Modal, Select, Table, Confirm
│   ├── stores/                 # (Phase 1+) Zustand stores
│   ├── hooks/                  # (Phase 1+)
│   └── shared/                 # (Phase 1+) Shared types main↔renderer
├── migrations/                 # SQL migrations (000_placeholder.sql)
├── public/                     # favicon
├── electron-builder.json5
├── vite.config.ts
└── SPEC.md                     # Full spec nghiệp vụ
```

## Roadmap

Xem [`SPEC.md`](./SPEC.md) mục **4. Roadmap theo Phase**.

| Phase | Trạng thái |
|---|---|
| 0. Reset infrastructure | ✅ Đang verify |
| 1. DB layer + repositories | ⏳ Tiếp theo |
| 2. POS core (bàn, order, phiên bida, checkout) | ⏳ |
| 3. Menu CRUD | ⏳ |
| 4. Nhập hàng + tồn kho | ⏳ |
| 5. Hóa đơn đầy đủ + Thống kê | ⏳ |
| 6. Backup/Log + UI polish | ⏳ |

## Bản quyền

Nội bộ. Phát triển bởi [@anhviet06](https://github.com/anhviet06).
Khung infrastructure kế thừa từ OmniWare/TechWarehouse (@NQHxDev).
