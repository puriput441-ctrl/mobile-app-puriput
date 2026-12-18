-- ============================================================================
-- Recipe Vault System (ระบบจัดเก็บและจัดการสูตรอาหาร)
-- Database Schema & Seed Data for MySQL / MariaDB (XAMPP)
-- Target DBMS: MariaDB 10.4+ / MySQL 8.0+
-- Character Set: utf8mb4 / Collation: utf8mb4_unicode_ci
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ----------------------------------------------------------------------------
-- 1. สร้างฐานข้อมูล (Database)
-- ----------------------------------------------------------------------------
CREATE DATABASE IF NOT EXISTS `recipe_vault`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `recipe_vault`;

-- ลบตารางเดิม (ถ้ามี) เรียงจากตารางลูกไปหาตารางแม่เพื่อให้รันซ้ำได้ปลอดภัย
DROP TABLE IF EXISTS `shopping_list_checks`;
DROP TABLE IF EXISTS `shopping_list_recipes`;
DROP TABLE IF EXISTS `recipe_steps`;
DROP TABLE IF EXISTS `recipe_ingredients`;
DROP TABLE IF EXISTS `recipes`;
DROP TABLE IF EXISTS `categories`;
DROP TABLE IF EXISTS `users`;

-- ----------------------------------------------------------------------------
-- 2. ตารางผู้ใช้งาน (users)
-- รองรับระบบยืนยันตัวตน (NFR3) และสิทธิ์การจัดการหมวดหมู่หลัก (Admin Only)
-- ----------------------------------------------------------------------------
CREATE TABLE `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(100) NOT NULL COMMENT 'ชื่อที่แสดง (2-100 ตัวอักษร)',
  `email` VARCHAR(150) NOT NULL COMMENT 'อีเมลสำหรับเข้าสู่ระบบ (ไม่ซ้ำ)',
  `password_hash` VARCHAR(255) NOT NULL COMMENT 'รหัสผ่านที่เข้ารหัสด้วย PHP password_hash()',
  `role` ENUM('user', 'admin') NOT NULL DEFAULT 'user' COMMENT 'บทบาทผู้ใช้ (user=ทั่วไป, admin=ผู้ดูแลระบบ)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='ข้อมูลบัญชีผู้ใช้งานระบบ Recipe Vault';

-- ----------------------------------------------------------------------------
-- 3. ตารางหมวดหมู่หลัก (categories)
-- จัดการโดยผู้ดูแลระบบ (Admin) และใช้อ้างอิงในการสร้าง/กรองสูตร (FR1, FR2)
-- ----------------------------------------------------------------------------
CREATE TABLE `categories` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(50) NOT NULL COMMENT 'ชื่อหมวดหมู่ (2-50 ตัวอักษร)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='หมวดหมู่หลักของสูตรอาหาร';

-- ----------------------------------------------------------------------------
-- 4. ตารางสูตรอาหาร (recipes)
-- ข้อมูลหลักของสูตรอาหาร การแบ่งปัน ความยาก เวลา เสิร์ฟ คะแนน และโน้ตส่วนตัว
-- ----------------------------------------------------------------------------
CREATE TABLE `recipes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL COMMENT 'รหัสเจ้าของสูตรอาหาร (FK -> users.id)',
  `category_id` INT UNSIGNED NOT NULL COMMENT 'รหัสหมวดหมู่สูตรอาหาร (FK -> categories.id)',
  `title` VARCHAR(100) NOT NULL COMMENT 'ชื่อเมนูอาหาร (2-100 ตัวอักษร)',
  `difficulty` ENUM('ง่าย', 'ปานกลาง', 'ยาก') NOT NULL DEFAULT 'ง่าย' COMMENT 'ระดับความยากของเมนู (FR2)',
  `prep_time` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'เวลาเตรียมวัตถุดิบ (นาที: 0-1440)',
  `cook_time` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'เวลาปรุงอาหาร (นาที: 0-1440)',
  `base_servings` TINYINT UNSIGNED NOT NULL DEFAULT 2 COMMENT 'จำนวนเสิร์ฟตั้งต้น (1-100 ที่) สำหรับคำนวณสัดส่วน (FR3)',
  `image_url` VARCHAR(500) NULL DEFAULT NULL COMMENT 'URL หรือพาธไฟล์รูปภาพประกอบเมนู',
  `rating` DECIMAL(2,1) NOT NULL DEFAULT 0.0 COMMENT 'คะแนนความพึงพอใจ 0.0-5.0 (0.0 = ยังไม่ให้คะแนน) (FR6)',
  `personal_notes` TEXT NULL COMMENT 'โน้ตส่วนตัว/เคล็ดลับหลังทดลองทำจริง (FR6)',
  `is_public` TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'สิทธิ์การเข้าถึง (0=ส่วนตัวเฉพาะเจ้าของ, 1=แชร์สาธารณะ) (NFR3)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_recipes_user_public` (`user_id`, `is_public`),
  KEY `idx_recipes_category` (`category_id`),
  KEY `idx_recipes_difficulty` (`difficulty`),
  KEY `idx_recipes_title` (`title`),
  KEY `idx_recipes_rating` (`rating`),
  KEY `idx_recipes_created_at` (`created_at`),
  CONSTRAINT `fk_recipes_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_recipes_category`
    FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_recipes_prep_time` CHECK (`prep_time` <= 1440),
  CONSTRAINT `chk_recipes_cook_time` CHECK (`cook_time` <= 1440),
  CONSTRAINT `chk_recipes_base_servings` CHECK (`base_servings` >= 1 AND `base_servings` <= 100),
  CONSTRAINT `chk_recipes_rating` CHECK (`rating` >= 0.0 AND `rating` <= 5.0),
  CONSTRAINT `chk_recipes_is_public` CHECK (`is_public` IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='ข้อมูลสูตรอาหารหลัก';

-- ----------------------------------------------------------------------------
-- 5. ตารางวัตถุดิบในสูตรอาหาร (recipe_ingredients)
-- แยกชื่อ ปริมาณ (ตัวเลข) และหน่วยตวง เพื่อใช้ค้นหา (FR2) ปรับสัดส่วน (FR3) และรวมยอดซื้อ (FR4)
-- ----------------------------------------------------------------------------
CREATE TABLE `recipe_ingredients` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recipe_id` INT UNSIGNED NOT NULL COMMENT 'รหัสสูตรอาหาร (FK -> recipes.id)',
  `ingredient_name` VARCHAR(100) NOT NULL COMMENT 'ชื่อวัตถุดิบ (เช่น อกไก่ลอกหนัง, ใบกะเพรา)',
  `quantity` DECIMAL(10,2) NOT NULL COMMENT 'ปริมาณวัตถุดิบ (> 0, รองรับทศนิยมสำหรับสัดส่วน)',
  `unit` VARCHAR(30) NOT NULL COMMENT 'หน่วยตวง (เช่น กรัม, ช้อนโต๊ะ, ถ้วย, เม็ด)',
  `sort_order` SMALLINT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'ลำดับการแสดงผลวัตถุดิบ',
  PRIMARY KEY (`id`),
  KEY `idx_ri_recipe_sort` (`recipe_id`, `sort_order`),
  KEY `idx_ri_ingredient_name` (`ingredient_name`),
  KEY `idx_ri_name_unit` (`ingredient_name`, `unit`),
  CONSTRAINT `fk_ri_recipe`
    FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_ri_quantity` CHECK (`quantity` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='รายการวัตถุดิบแบบแยกส่วนของแต่ละสูตรอาหาร';

-- ----------------------------------------------------------------------------
-- 6. ตารางขั้นตอนการทำอาหาร (recipe_steps)
-- เก็บวิธีทำทีละขั้นตอน พร้อมเวลาจับเวลาสำหรับโหมดทำอาหาร (FR5)
-- ----------------------------------------------------------------------------
CREATE TABLE `recipe_steps` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `recipe_id` INT UNSIGNED NOT NULL COMMENT 'รหัสสูตรอาหาร (FK -> recipes.id)',
  `step_number` SMALLINT UNSIGNED NOT NULL COMMENT 'ลำดับขั้นตอน (เริ่มที่ 1)',
  `instruction` TEXT NOT NULL COMMENT 'คำอธิบายวิธีทำในขั้นตอนนี้',
  `timer_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'เวลาจับเวลาใน Cooking Mode (นาที: 0-600)',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rs_recipe_step` (`recipe_id`, `step_number`),
  CONSTRAINT `fk_rs_recipe`
    FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_rs_step_number` CHECK (`step_number` >= 1),
  CONSTRAINT `chk_rs_timer_minutes` CHECK (`timer_minutes` <= 600)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='ขั้นตอนการทำอาหารและตัวจับเวลาในแต่ละขั้น';

-- ----------------------------------------------------------------------------
-- 7. ตารางสูตรอาหารที่ส่งเข้ารายการซื้อของ (shopping_list_recipes)
-- เก็บเมนูที่ผู้ใช้เลือกพร้อมตัวคูณเสิร์ฟ เพื่อคำนวณรวมยอดวัตถุดิบอัตโนมัติ (FR4)
-- ----------------------------------------------------------------------------
CREATE TABLE `shopping_list_recipes` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL COMMENT 'รหัสผู้ใช้งาน (FK -> users.id)',
  `recipe_id` INT UNSIGNED NOT NULL COMMENT 'รหัสสูตรอาหารที่เลือก (FK -> recipes.id)',
  `multiplier` DECIMAL(6,2) NOT NULL DEFAULT 1.00 COMMENT 'ตัวคูณสัดส่วนจากจำนวนเสิร์ฟที่เลือก (เช่น 2.00 = x2)',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_slr_user_recipe` (`user_id`, `recipe_id`),
  KEY `idx_slr_recipe` (`recipe_id`),
  CONSTRAINT `fk_slr_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_slr_recipe`
    FOREIGN KEY (`recipe_id`) REFERENCES `recipes` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_slr_multiplier` CHECK (`multiplier` > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='เมนูอาหารที่ผู้ใช้เลือกไว้ใน Smart Shopping List';

-- ----------------------------------------------------------------------------
-- 8. ตารางสถานะการติ๊กซื้อวัตถุดิบแล้ว (shopping_list_checks)
-- เก็บรายการวัตถุดิบ (ตามชื่อและหน่วย) ที่ผู้ใช้ติ๊กถูกเมื่อซื้อเสร็จแล้ว (FR4)
-- ----------------------------------------------------------------------------
CREATE TABLE `shopping_list_checks` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` INT UNSIGNED NOT NULL COMMENT 'รหัสผู้ใช้งาน (FK -> users.id)',
  `ingredient_name` VARCHAR(100) NOT NULL COMMENT 'ชื่อวัตถุดิบที่ติ๊กซื้อแล้ว',
  `unit` VARCHAR(30) NOT NULL COMMENT 'หน่วยตวงที่ตรงกับรายการรวมยอด',
  `checked_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_slc_user_item` (`user_id`, `ingredient_name`, `unit`),
  CONSTRAINT `fk_slc_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='บันทึกสถานะวัตถุดิบที่ผู้ใช้ติ๊กซื้อแล้วใน Shopping List';

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 9. ข้อมูลจำลองสำหรับทดสอบ (Seed / Mock Data)
-- สอดคล้องกับ mock-data.js, state.js และ Wireframe ใน System Design Document
-- ============================================================================

-- 9.1 ผู้ใช้งานทดสอบ
-- รหัสผ่านทดสอบ:
--   panpan@example.com       -> 123456
--   admin@recipevault.local  -> admin123
INSERT INTO `users` (`id`, `name`, `email`, `password_hash`, `role`) VALUES
(1, 'ปันปัน (Home Cook)', 'panpan@example.com', '$2y$10$0zpZOoP3uGeHbNZBXxoLeOG7SVijkX.UKc2YWfnMNrwUtNp5B7GM.', 'user'),
(2, 'ภูริพัฒน์ (Admin)', 'admin@recipevault.local', '$2y$10$A4T62sdFq1YaemRcl5pXHeI0IAhc8j0MC7n98SNycWu7typy8guD2', 'admin');

-- 9.2 หมวดหมู่หลักเริ่มต้น
INSERT INTO `categories` (`id`, `name`) VALUES
(1, 'อาหารคาว'),
(2, 'ของหวาน'),
(3, 'เครื่องดื่ม'),
(4, 'อาหารว่าง');

-- 9.3 สูตรอาหารตัวอย่าง 8 เมนู
-- กำหนดสูตรที่ 6 เป็นส่วนตัว (is_public = 0) และสูตรที่ 8 เป็นของ Admin เพื่อทดสอบสิทธิ์ NFR3
INSERT INTO `recipes`
  (`id`, `user_id`, `category_id`, `title`, `difficulty`, `prep_time`, `cook_time`, `base_servings`, `image_url`, `rating`, `personal_notes`, `is_public`, `created_at`)
VALUES
(1, 1, 1, 'ข้าวกะเพราอกไก่คลีน', 'ง่าย', 10, 15, 2,
 'https://images.unsplash.com/photo-1569562211093-4ed0d0758f12?auto=format&fit=crop&w=900&q=80',
 4.8, 'คราวหน้าลดพริกลง 2 เม็ด เผ็ดไปนิดสำหรับเด็ก', 1, '2026-11-28 10:00:00'),

(2, 1, 1, 'ต้มยำกุ้งน้ำข้น', 'ปานกลาง', 15, 20, 2,
 'https://images.unsplash.com/photo-1548943487-a2e4e43b4853?auto=format&fit=crop&w=900&q=80',
 4.9, 'บีบมะนาวหลังปิดไฟเพื่อรักษาความหอมและไม่ให้ขม', 1, '2026-11-26 11:30:00'),

(3, 1, 2, 'บราวนี่ดาร์กช็อกโกแลตหนึบ', 'ปานกลาง', 15, 30, 4,
 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?auto=format&fit=crop&w=900&q=80',
 5.0, 'อบไฟ 170 องศา ประมาณ 25 นาที เนื้อจะหนึบกำลังดี', 1, '2026-11-24 14:15:00'),

(4, 1, 1, 'ไข่ข้นกุ้งกระเทียมพริกไทย', 'ง่าย', 5, 7, 1,
 'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=900&q=80',
 4.7, 'ใช้ไฟอ่อนตลอดตอนทำไข่ข้น จะได้เนื้อเนียนนุ่มไม่แห้ง', 1, '2026-11-22 08:45:00'),

(5, 1, 3, 'มัทฉะลาเต้เย็นไม่ใส่น้ำตาล', 'ง่าย', 5, 2, 1,
 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=900&q=80',
 4.6, 'ร่อนผงมัทฉะก่อนตี จะไม่จับตัวเป็นก้อน', 1, '2026-11-20 09:20:00'),

(6, 1, 4, 'สลัดอกไก่ย่างงาคั่วญี่ปุ่น', 'ง่าย', 10, 12, 2,
 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=80',
 4.5, 'หมักอกไก่ทิ้งไว้ 15 นาทีก่อนย่างจะนุ่มขึ้นมาก', 0, '2026-11-18 12:00:00'),

(7, 1, 3, 'สมูทตี้เบอร์รี่โยเกิร์ต', 'ง่าย', 5, 2, 1,
 'https://images.unsplash.com/photo-1553530666-ba11a7da3888?auto=format&fit=crop&w=900&q=80',
 4.8, 'ใช้เบอร์รี่แช่แข็งแทนน้ำแข็ง รสชาติจะเข้มข้นไม่จืด', 1, '2026-11-15 16:10:00'),

(8, 2, 1, 'หมูสับผัดกะเพราพริกแห้ง', 'ยาก', 10, 12, 2,
 'https://images.unsplash.com/photo-1562565652-a0d8f0c59eb4?auto=format&fit=crop&w=900&q=80',
 4.9, 'คั่วพริกแห้งให้กรอบก่อนโขลก จะหอมกว่าผัดสดๆ', 1, '2026-11-10 18:00:00');

-- 9.4 วัตถุดิบของแต่ละสูตร
INSERT INTO `recipe_ingredients` (`recipe_id`, `ingredient_name`, `quantity`, `unit`, `sort_order`) VALUES
-- สูตรที่ 1: ข้าวกะเพราอกไก่คลีน
(1, 'อกไก่ลอกหนัง', 200.00, 'กรัม', 1),
(1, 'ใบกะเพรา', 1.00, 'ถ้วย', 2),
(1, 'พริกจินดาแดง', 5.00, 'เม็ด', 3),
(1, 'กระเทียมไทย', 4.00, 'กลีบ', 4),
(1, 'ซอสปรุงรสโซเดียมต่ำ', 1.50, 'ช้อนโต๊ะ', 5),

-- สูตรที่ 2: ต้มยำกุ้งน้ำข้น
(2, 'กุ้งขาว', 300.00, 'กรัม', 1),
(2, 'ข่า ตะไคร้ ใบมะกรูด', 1.00, 'ชุด', 2),
(2, 'พริกจินดาแดง', 5.00, 'เม็ด', 3),
(2, 'กระเทียมไทย', 4.00, 'กลีบ', 4),
(2, 'นมข้นจืด', 120.00, 'มิลลิลิตร', 5),
(2, 'มะนาว', 2.00, 'ชิ้น', 6),

-- สูตรที่ 3: บราวนี่ดาร์กช็อกโกแลตหนึบ
(3, 'ดาร์กช็อกโกแลต 70%', 180.00, 'กรัม', 1),
(3, 'เนยสดจืด', 100.00, 'กรัม', 2),
(3, 'ไข่ไก่', 3.00, 'ฟอง', 3),
(3, 'น้ำตาลทราย', 120.00, 'กรัม', 4),
(3, 'แป้งสาลีอเนกประสงค์', 75.00, 'กรัม', 5),

-- สูตรที่ 4: ไข่ข้นกุ้งกระเทียมพริกไทย
(4, 'ไข่ไก่', 3.00, 'ฟอง', 1),
(4, 'กุ้งขาว', 120.00, 'กรัม', 2),
(4, 'นมสด', 2.00, 'ช้อนโต๊ะ', 3),
(4, 'กระเทียมไทย', 3.00, 'กลีบ', 4),

-- สูตรที่ 5: มัทฉะลาเต้เย็นไม่ใส่น้ำตาล
(5, 'ผงมัทฉะเกรดพิธี', 4.00, 'กรัม', 1),
(5, 'น้ำร้อน 80 องศา', 45.00, 'มิลลิลิตร', 2),
(5, 'นมสด', 150.00, 'มิลลิลิตร', 3),

-- สูตรที่ 6: สลัดอกไก่ย่างงาคั่วญี่ปุ่น
(6, 'อกไก่ลอกหนัง', 250.00, 'กรัม', 1),
(6, 'ผักสลัดรวม', 2.00, 'ถ้วย', 2),
(6, 'ไข่ไก่', 2.00, 'ฟอง', 3),
(6, 'น้ำสลัดงาคั่ว', 4.00, 'ช้อนโต๊ะ', 4),

-- สูตรที่ 7: สมูทตี้เบอร์รี่โยเกิร์ต
(7, 'มิกซ์เบอร์รี่แช่แข็ง', 120.00, 'กรัม', 1),
(7, 'กรีกโยเกิร์ต', 100.00, 'กรัม', 2),
(7, 'นมสด', 100.00, 'มิลลิลิตร', 3),

-- สูตรที่ 8: หมูสับผัดกะเพราพริกแห้ง
(8, 'หมูสับ', 250.00, 'กรัม', 1),
(8, 'ใบกะเพรา', 1.50, 'ถ้วย', 2),
(8, 'กระเทียมไทย', 6.00, 'กลีบ', 3),
(8, 'พริกจินดาแดง', 4.00, 'เม็ด', 4);

-- 9.5 ขั้นตอนการทำอาหาร (พร้อมเวลาจับเวลาใน Cooking Mode)
INSERT INTO `recipe_steps` (`recipe_id`, `step_number`, `instruction`, `timer_minutes`) VALUES
-- สูตรที่ 1
(1, 1, 'สับพริกจินดาแดงและกระเทียมไทยให้พอหยาบ หั่นอกไก่เป็นชิ้นพอดีคำ', 0),
(1, 2, 'ตั้งกระทะใช้ไฟกลาง ใส่น้ำเปล่าเล็กน้อยแทนน้ำมัน ใส่พริกและกระเทียมลงไปผัดจนมีกลิ่นหอม', 2),
(1, 3, 'ใส่อกไก่ลงผัดจนสุก ปรุงรสด้วยซอสปรุงรสโซเดียมต่ำและน้ำซุปเล็กน้อย', 5),
(1, 4, 'ใส่ใบกะเพราลงไปคลุกเคล้าเร็วๆ แล้วปิดไฟ ตักเสิร์ฟคู่ข้าวสวยร้อนๆ', 1),

-- สูตรที่ 2
(2, 1, 'ล้างกุ้งขาว ผ่าหลังดึงเส้นดำออก เตรียมเครื่องต้มยำและบุบพริกจินดาแดง', 0),
(2, 2, 'ต้มน้ำซุปให้เดือด ใส่ข่า ตะไคร้ ใบมะกรูด ต้มจนกลิ่นหอมฟุ้ง', 4),
(2, 3, 'ใส่กุ้งขาวและเห็ดฟาง รอจนกุ้งเปลี่ยนสีเป็นสีส้มสุกพอดี', 3),
(2, 4, 'เติมน้ำพริกเผา นมข้นจืด ปิดไฟแล้วปรุงรสด้วยน้ำปลาและมะนาว', 0),

-- สูตรที่ 3
(3, 1, 'อุ่นเตาอบที่อุณหภูมิ 170 องศาเซลเซียส และปูกระดาษไขในพิมพ์ขนาด 8x8 นิ้ว', 0),
(3, 2, 'ละลายดาร์กช็อกโกแลตกับเนยสดบนหม้อน้ำอุ่นจนเนียนเข้ากัน แล้วพักให้อุ่น', 3),
(3, 3, 'ตีไข่ไก่กับน้ำตาลจนขึ้นฟูสีอ่อน จากนั้นเทช็อกโกแลตละลายลงผสม', 4),
(3, 4, 'ร่อนแป้งสาลีลงตะล่อมเบาๆ เทใส่พิมพ์แล้วนำเข้าอบจนหน้าฟิล์มสวย', 25),

-- สูตรที่ 4
(4, 1, 'ตอกไข่ไก่ผสมนมสด ตีเบาๆ พอเข้ากัน', 0),
(4, 2, 'ผัดกระเทียมกับกุ้งขาวให้สุกหอม พักไว้', 2),
(4, 3, 'เทไข่ลงกระทะเทฟลอนไฟอ่อน ค่อยๆ กวาดขอบไข่เข้าตรงกลางแล้ววางกุ้งด้านบน', 3),

-- สูตรที่ 5
(5, 1, 'ร่อนผงมัทฉะลงในถ้วย เติมน้ำร้อนแล้วใช้แปรงไม้ไผ่ตีเป็นรูปตัว W จนเกิดฟองละเอียด', 1),
(5, 2, 'ใส่น้ำแข็งและนมสดลงในแก้ว จากนั้นเทชามัทฉะทับด้านบนเป็นเลเยอร์สวยงาม', 0),

-- สูตรที่ 6
(6, 1, 'ย่างอกไก่บนกระทะจนสุกเหลืองทั้งสองด้าน แล้วหั่นเป็นชิ้นพอดีคำ', 8),
(6, 2, 'ต้มไข่ไก่ให้ได้ไข่ยางมะตูม 7 นาทีแล้วปอกเปลือกผ่าครึ่ง', 7),
(6, 3, 'จัดผักสลัด อกไก่ และไข่ต้มใส่จาน ราดด้วยน้ำสลัดงาคั่วพร้อมเสิร์ฟ', 0),

-- สูตรที่ 7
(7, 1, 'ใส่มิกซ์เบอร์รี่แช่แข็ง กรีกโยเกิร์ต และนมสดลงในโถปั่น', 0),
(7, 2, 'ปั่นด้วยความเร็วสูงจนเนื้อเนียนละเอียด เทใส่แก้วพร้อมดื่ม', 1),

-- สูตรที่ 8
(8, 1, 'คั่วพริกแห้งในกระทะไฟอ่อนจนหอม แล้วโขลกรวมกับพริกจินดาและกระเทียมไทย', 2),
(8, 2, 'ผัดเครื่องโขลกให้หอม ใส่หมูสับลงคั่วจนแห้งร่วนและปรุงรสจัดจ้าน', 5),
(8, 3, 'โรยใบกะเพราลงไปผัดเร็วๆ บนไฟแรง ปิดไฟพร้อมเสิร์ฟ', 1);

-- 9.6 ตัวอย่าง Smart Shopping List ของผู้ใช้คนที่ 1 (ปันปัน)
-- ข้าวกะเพราอกไก่คลีน x2 + ต้มยำกุ้งน้ำข้น x1 (รวม พริกจินดาแดง 15 เม็ด, กระเทียมไทย 12 กลีบ)
INSERT INTO `shopping_list_recipes` (`user_id`, `recipe_id`, `multiplier`) VALUES
(1, 1, 2.00),
(1, 2, 1.00);

INSERT INTO `shopping_list_checks` (`user_id`, `ingredient_name`, `unit`) VALUES
(1, 'พริกจินดาแดง', 'เม็ด'),
(1, 'กระเทียมไทย', 'กลีบ');
