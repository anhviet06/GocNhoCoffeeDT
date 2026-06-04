-- gocnho migration 002 — Seed dữ liệu ban đầu

-- 3 danh mục mặc định
INSERT INTO categories (id, name) VALUES
   (1, 'Cà phê'),
   (2, 'Nước'),
   (3, 'Ăn vặt');

-- 5 bàn Bida (type=1), giá 30.000đ/giờ
INSERT INTO tables (name, type, hourly_rate) VALUES
   ('Bida 1', 1, 30000),
   ('Bida 2', 1, 30000),
   ('Bida 3', 1, 30000),
   ('Bida 4', 1, 30000),
   ('Bida 5', 1, 30000);

-- 15 bàn Cafe (type=2), không có giá giờ
INSERT INTO tables (name, type) VALUES
   ('Cafe 1', 2),
   ('Cafe 2', 2),
   ('Cafe 3', 2),
   ('Cafe 4', 2),
   ('Cafe 5', 2),
   ('Cafe 6', 2),
   ('Cafe 7', 2),
   ('Cafe 8', 2),
   ('Cafe 9', 2),
   ('Cafe 10', 2),
   ('Cafe 11', 2),
   ('Cafe 12', 2),
   ('Cafe 13', 2),
   ('Cafe 14', 2),
   ('Cafe 15', 2);
