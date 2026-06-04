-- gocnho migration 003 — Seed menu từ Excel (auto-gen)
-- Source: Mã hàng.xlsx
-- Generated: 2026-06-03T03:26:08.200Z
-- Tổng: 45 sản phẩm, 10 danh mục

-- Tạo danh mục mới nếu chưa có (so theo tên không phân biệt hoa thường)
INSERT INTO categories (name)
   SELECT 'Café'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Café'));
INSERT INTO categories (name)
   SELECT 'Sữa Chua'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Sữa Chua'));
INSERT INTO categories (name)
   SELECT 'Sữa đặc + 3 giọt cfe'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Sữa đặc + 3 giọt cfe'));
INSERT INTO categories (name)
   SELECT 'Sinh Tố'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Sinh Tố'));
INSERT INTO categories (name)
   SELECT 'Trà'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Trà'));
INSERT INTO categories (name)
   SELECT 'Nước'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Nước'));
INSERT INTO categories (name)
   SELECT 'Nước Ép'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Nước Ép'));
INSERT INTO categories (name)
   SELECT 'Đồ ăn'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Đồ ăn'));
INSERT INTO categories (name)
   SELECT 'Thuốc'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Thuốc'));
INSERT INTO categories (name)
   SELECT 'Bia'
   WHERE NOT EXISTS (SELECT 1 FROM categories WHERE LOWER(name) = LOWER('Bia'));

-- Thêm sản phẩm (skip nếu trùng tên — không phân biệt hoa thường)
INSERT INTO products (name, category_id, price)
   SELECT 'CF Sài gòn', c.id, 17000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('CF Sài gòn'));
INSERT INTO products (name, category_id, price)
   SELECT 'CF Đen/sữa/Máy', c.id, 14000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('CF Đen/sữa/Máy'));
INSERT INTO products (name, category_id, price)
   SELECT 'đá + Nóng', c.id, 14000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('đá + Nóng'));
INSERT INTO products (name, category_id, price)
   SELECT 'Bạc sỉu đá + Nóng', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Bạc sỉu đá + Nóng'));
INSERT INTO products (name, category_id, price)
   SELECT 'Ca cao nóng + Đá', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Ca cao nóng + Đá'));
INSERT INTO products (name, category_id, price)
   SELECT 'Cốt dừa đá xay', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Cốt dừa đá xay'));
INSERT INTO products (name, category_id, price)
   SELECT 'CF Muối', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Café')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('CF Muối'));
INSERT INTO products (name, category_id, price)
   SELECT 'Đá', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sữa Chua')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Đá'));
INSERT INTO products (name, category_id, price)
   SELECT 'Dâu', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sữa Chua')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Dâu'));
INSERT INTO products (name, category_id, price)
   SELECT 'Hũ', c.id, 10000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sữa Chua')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Hũ'));
INSERT INTO products (name, category_id, price)
   SELECT 'Việt Quất', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sữa Chua')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Việt Quất'));
INSERT INTO products (name, category_id, price)
   SELECT 'Hạt đác', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sữa Chua')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Hạt đác'));
INSERT INTO products (name, category_id, price)
   SELECT 'Nước Sôi', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sữa đặc + 3 giọt cfe')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Nước Sôi'));
INSERT INTO products (name, category_id, price)
   SELECT 'Dâu', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sinh Tố')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Dâu'));
INSERT INTO products (name, category_id, price)
   SELECT 'Việt Quất', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sinh Tố')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Việt Quất'));
INSERT INTO products (name, category_id, price)
   SELECT 'Dừa', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Sinh Tố')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Dừa'));
INSERT INTO products (name, category_id, price)
   SELECT 'Chanh xí muội', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Trà')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Chanh xí muội'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trà gừng', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Trà')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trà gừng'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trà Lipton', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Trà')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trà Lipton'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trà đào', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Trà')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trà đào'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trà Ổi Hồng', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Trà')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trà Ổi Hồng'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trà Vải', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Trà')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trà Vải'));
INSERT INTO products (name, category_id, price)
   SELECT 'Nước Suối', c.id, 10000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Nước Suối'));
INSERT INTO products (name, category_id, price)
   SELECT 'Twister', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Twister'));
INSERT INTO products (name, category_id, price)
   SELECT 'Pepsi', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Pepsi'));
INSERT INTO products (name, category_id, price)
   SELECT 'Revive trắng', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Revive trắng'));
INSERT INTO products (name, category_id, price)
   SELECT 'Sting', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Sting'));
INSERT INTO products (name, category_id, price)
   SELECT 'Bí Đao', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Bí Đao'));
INSERT INTO products (name, category_id, price)
   SELECT 'Bò Húc', c.id, 18000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Bò Húc'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trà Olong', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trà Olong'));
INSERT INTO products (name, category_id, price)
   SELECT 'Rockstar', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Rockstar'));
INSERT INTO products (name, category_id, price)
   SELECT 'Rau Má', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Rau Má'));
INSERT INTO products (name, category_id, price)
   SELECT '7 UP', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('7 UP'));
INSERT INTO products (name, category_id, price)
   SELECT 'Cam', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước Ép')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Cam'));
INSERT INTO products (name, category_id, price)
   SELECT 'Dưa Hấu', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước Ép')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Dưa Hấu'));
INSERT INTO products (name, category_id, price)
   SELECT 'Thơm', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước Ép')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Thơm'));
INSERT INTO products (name, category_id, price)
   SELECT 'Cà Rốt', c.id, 0
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Nước Ép')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Cà Rốt'));
INSERT INTO products (name, category_id, price)
   SELECT 'Hạt dưa', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Đồ ăn')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Hạt dưa'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trái cây nhỏ', c.id, 25000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Đồ ăn')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trái cây nhỏ'));
INSERT INTO products (name, category_id, price)
   SELECT 'Trái cây lớn', c.id, 40000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Đồ ăn')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Trái cây lớn'));
INSERT INTO products (name, category_id, price)
   SELECT 'Thuốc Sài gòn', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Thuốc')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Thuốc Sài gòn'));
INSERT INTO products (name, category_id, price)
   SELECT 'Mèo nhỏ', c.id, 20000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Thuốc')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Mèo nhỏ'));
INSERT INTO products (name, category_id, price)
   SELECT 'Mèo Lớn', c.id, 30000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Thuốc')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Mèo Lớn'));
INSERT INTO products (name, category_id, price)
   SELECT 'Larue', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Bia')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Larue'));
INSERT INTO products (name, category_id, price)
   SELECT 'Sài Gòn', c.id, 15000
   FROM categories c
   WHERE LOWER(c.name) = LOWER('Bia')
     AND NOT EXISTS (SELECT 1 FROM products WHERE LOWER(name) = LOWER('Sài Gòn'));
