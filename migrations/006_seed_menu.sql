-- gocnho migration: Seed menu (auto-generated)
-- Generated: 2026-06-03T15:35:00.306Z
-- Source: machine dev. KHÔNG sửa tay — chạy lại "Xuất menu" trong app nếu update.
-- Bao gồm 11 danh mục + 43 sản phẩm.

-- Wipe existing menu (an toàn vì fresh install chưa có HĐ ref tới products)
DELETE FROM products;
DELETE FROM categories;
DELETE FROM sqlite_sequence WHERE name IN ('products', 'categories');

-- Categories
INSERT INTO categories (id, name, is_hidden) VALUES (2, 'Nước', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (3, 'Ăn vặt', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (4, 'Café', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (5, 'Sữa Chua', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (6, 'Sữa đặc + 3 giọt cfe', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (7, 'Sinh Tố', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (8, 'Trà', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (9, 'Nước Ép', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (10, 'Đồ ăn', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (11, 'Thuốc', 0);
INSERT INTO categories (id, name, is_hidden) VALUES (12, 'Bia', 0);

-- Products
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (3, 'CF Sài gòn', 4, 17000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (4, 'CF Đen/sữa/Máy', 4, 14000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (5, 'đá + Nóng', 4, 14000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (6, 'Bạc sỉu đá + Nóng', 4, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (7, 'Ca cao nóng + Đá', 4, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (8, 'Cốt dừa đá xay', 4, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (9, 'CF Muối', 4, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (10, 'Đá', 5, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (11, 'Dâu', 5, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (12, 'Hũ', 5, 10000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (13, 'Việt Quất', 5, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (14, 'Hạt đác', 5, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (15, 'Nước Sôi', 6, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (16, 'Dừa', 7, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (17, 'Chanh xí muội', 8, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (18, 'Trà gừng', 8, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (19, 'Trà Lipton', 8, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (20, 'Trà đào', 8, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (21, 'Trà Ổi Hồng', 8, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (22, 'Trà Vải', 8, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (23, 'Nước Suối', 2, 10000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (24, 'Twister', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (25, 'Pepsi', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (26, 'Revive trắng', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (27, 'Sting', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (28, 'Bí Đao', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (29, 'Bò Húc', 2, 18000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (30, 'Trà Olong', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (31, 'Rockstar', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (32, 'Rau Má', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (33, '7 UP', 2, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (34, 'Cam', 9, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (35, 'Dưa Hấu', 9, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (36, 'Thơm', 9, 20000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (37, 'Cà Rốt', 9, 20000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (38, 'Hạt dưa', 10, 15000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (39, 'Trái cây nhỏ', 10, 25000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (40, 'Trái cây lớn', 10, 40000, NULL, 0, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (41, 'Thuốc Sài gòn', 11, 20000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (42, 'Mèo nhỏ', 11, 20000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (43, 'Mèo Lớn', 11, 30000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (44, 'Larue', 12, 15000, NULL, 1, 0, 0);
INSERT INTO products (id, name, category_id, price, image_file, track_stock, stock_qty, is_hidden) VALUES (45, 'Sài Gòn', 12, 15000, NULL, 1, 0, 0);
