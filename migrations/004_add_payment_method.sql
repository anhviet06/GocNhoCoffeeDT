-- gocnho migration 004 — Thêm phương thức thanh toán vào hóa đơn
-- HĐ cũ mặc định là 'cash' (tiền mặt).

ALTER TABLE invoices ADD COLUMN payment_method TEXT NOT NULL DEFAULT 'cash';

CREATE INDEX ix_invoices_payment_method ON invoices(payment_method, paid_at);
