-- gocnho migration 005 - Cap nhat gia menu theo file M1. Quan ly Ban.txt
-- Chi cap nhat gia tien. Dong "Ca Rot" trong file gia dang de trong nen giu nguyen gia hien co.

UPDATE products
SET price = CASE
   WHEN LOWER(name) = LOWER('CF Sài gòn') THEN 17000
   WHEN LOWER(name) = LOWER('CF Đen/sữa/Máy') THEN 14000
   WHEN LOWER(name) = LOWER('đá + Nóng') THEN 14000
   WHEN LOWER(name) = LOWER('Bạc sỉu đá + Nóng') THEN 15000
   WHEN LOWER(name) = LOWER('Ca cao nóng + Đá') THEN 15000
   WHEN LOWER(name) = LOWER('Cốt dừa đá xay') THEN 20000
   WHEN LOWER(name) = LOWER('CF Muối') THEN 20000
   WHEN LOWER(name) = LOWER('Đá') THEN 15000
   WHEN LOWER(name) = LOWER('Dâu') THEN 20000
   WHEN LOWER(name) = LOWER('Hũ') THEN 10000
   WHEN LOWER(name) = LOWER('Việt Quất') THEN 20000
   WHEN LOWER(name) = LOWER('Hạt đác') THEN 20000
   WHEN LOWER(name) = LOWER('Nước Sôi') THEN 15000
   WHEN LOWER(name) = LOWER('Dừa') THEN 20000
   WHEN LOWER(name) = LOWER('Chanh xí muội') THEN 15000
   WHEN LOWER(name) = LOWER('Trà gừng') THEN 15000
   WHEN LOWER(name) = LOWER('Trà Lipton') THEN 15000
   WHEN LOWER(name) = LOWER('Trà đào') THEN 20000
   WHEN LOWER(name) = LOWER('Trà Ổi Hồng') THEN 20000
   WHEN LOWER(name) = LOWER('Trà Vải') THEN 20000
   WHEN LOWER(name) = LOWER('Nước Suối') THEN 10000
   WHEN LOWER(name) = LOWER('Twister') THEN 15000
   WHEN LOWER(name) = LOWER('Pepsi') THEN 15000
   WHEN LOWER(name) = LOWER('Revive trắng') THEN 15000
   WHEN LOWER(name) = LOWER('Sting') THEN 15000
   WHEN LOWER(name) = LOWER('Bí Đao') THEN 15000
   WHEN LOWER(name) = LOWER('Bò Húc') THEN 18000
   WHEN LOWER(name) = LOWER('Trà Olong') THEN 15000
   WHEN LOWER(name) = LOWER('Rockstar') THEN 15000
   WHEN LOWER(name) = LOWER('Rau Má') THEN 15000
   WHEN LOWER(name) = LOWER('7 UP') THEN 15000
   WHEN LOWER(name) = LOWER('Cam') THEN 20000
   WHEN LOWER(name) = LOWER('Dưa Hấu') THEN 20000
   WHEN LOWER(name) = LOWER('Thơm') THEN 20000
   WHEN LOWER(name) = LOWER('Hạt dưa') THEN 15000
   WHEN LOWER(name) = LOWER('Trái cây nhỏ') THEN 25000
   WHEN LOWER(name) = LOWER('Trái cây lớn') THEN 40000
   WHEN LOWER(name) = LOWER('Thuốc Sài gòn') THEN 20000
   WHEN LOWER(name) = LOWER('Mèo nhỏ') THEN 20000
   WHEN LOWER(name) = LOWER('Mèo Lớn') THEN 30000
   WHEN LOWER(name) = LOWER('Larue') THEN 15000
   WHEN LOWER(name) = LOWER('Sài Gòn') THEN 15000
   ELSE price
END
WHERE LOWER(name) IN (
   LOWER('CF Sài gòn'),
   LOWER('CF Đen/sữa/Máy'),
   LOWER('đá + Nóng'),
   LOWER('Bạc sỉu đá + Nóng'),
   LOWER('Ca cao nóng + Đá'),
   LOWER('Cốt dừa đá xay'),
   LOWER('CF Muối'),
   LOWER('Đá'),
   LOWER('Dâu'),
   LOWER('Hũ'),
   LOWER('Việt Quất'),
   LOWER('Hạt đác'),
   LOWER('Nước Sôi'),
   LOWER('Dừa'),
   LOWER('Chanh xí muội'),
   LOWER('Trà gừng'),
   LOWER('Trà Lipton'),
   LOWER('Trà đào'),
   LOWER('Trà Ổi Hồng'),
   LOWER('Trà Vải'),
   LOWER('Nước Suối'),
   LOWER('Twister'),
   LOWER('Pepsi'),
   LOWER('Revive trắng'),
   LOWER('Sting'),
   LOWER('Bí Đao'),
   LOWER('Bò Húc'),
   LOWER('Trà Olong'),
   LOWER('Rockstar'),
   LOWER('Rau Má'),
   LOWER('7 UP'),
   LOWER('Cam'),
   LOWER('Dưa Hấu'),
   LOWER('Thơm'),
   LOWER('Hạt dưa'),
   LOWER('Trái cây nhỏ'),
   LOWER('Trái cây lớn'),
   LOWER('Thuốc Sài gòn'),
   LOWER('Mèo nhỏ'),
   LOWER('Mèo Lớn'),
   LOWER('Larue'),
   LOWER('Sài Gòn')
);
