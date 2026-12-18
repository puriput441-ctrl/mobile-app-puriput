# เอกสารออกแบบฐานข้อมูล (Database Design Document)
**ชื่อระบบ:** ระบบจัดเก็บและจัดการสูตรอาหาร (Recipe Vault System)  
**ฐานข้อมูลเป้าหมาย:** MySQL / MariaDB (รองรับ XAMPP — ทดสอบเทียบกับ MariaDB 10.4.32)  
**ชุดอักขระ (Character Set / Collation):** `utf8mb4` / `utf8mb4_unicode_ci`  
**ไฟล์ SQL ที่เกี่ยวข้อง:** [schema.sql](file:///c:/xampp/htdocs/bank_mb/schema.sql)

---

## 1. ภาพรวม สมมติฐาน และขอบเขตการออกแบบ (Overview & Assumptions)

เอกสารฉบับนี้ออกแบบฐานข้อมูลเชิงสัมพันธ์ (Relational Database) ให้สอดคล้องกับข้อกำหนดใน [Requirements](file:///c:/xampp/htdocs/bank_mb/docs/ภูริพัฒน์อินนิมิตรRequirements%20(1).md), [System Design Document](file:///c:/xampp/htdocs/bank_mb/docs/System%20Design%20Document%20(1).md) รวมถึงโครงสร้างข้อมูลและกฎการตรวจสอบใน [mock-data.js](file:///c:/xampp/htdocs/bank_mb/assets/js/mock-data.js), [validation.js](file:///c:/xampp/htdocs/bank_mb/assets/js/validation.js) และ [form-handler.php](file:///c:/xampp/htdocs/bank_mb/form-handler.php)

### สมมติฐานในการออกแบบ (Design Assumptions)
1. **รหัสอ้างอิงหลัก (Primary Key):** เปลี่ยนจาก String ID ในฝั่ง Frontend Mock (เช่น `rcp-1`) มาใช้ `INT UNSIGNED AUTO_INCREMENT` เพื่อความรวดเร็วในการ JOIN ลดขนาดพื้นที่จัดเก็บ และเหมาะกับโปรเจกต์ขนาดเล็กบน MySQL/MariaDB
2. **คลังสูตรส่วนตัวและการแชร์สาธารณะ (NFR3):** สูตรอาหารทุกสูตรมีเจ้าของ (`user_id`) โดยค่าเริ่มต้นเป็นสูตรส่วนตัว (`is_public = 0`) และเจ้าของสามารถเลือกเปิดแชร์สาธารณะ (`is_public = 1`) ได้
3. **คะแนนความพึงพอใจและโน้ตส่วนตัว (FR6):** ตาม Design Document และ Wireframe หน้าจอที่ 2 ระบบมี "คะแนนดาว" และ "บันทึกส่วนตัวของฉัน" ประจำแต่ละสูตรสำหรับเจ้าของสูตรเพื่ออ่านทบทวนก่อนทำครั้งถัดไป ไม่ใช่ระบบรีวิวหรือคอมเมนต์จากผู้ใช้หลายคน จึงจัดเก็บ `rating` และ `personal_notes` ไว้ในตาราง `recipes` โดยตรงเพื่อไม่ให้เกิดตารางเกินขอบเขต Requirements
4. **วัตถุดิบและหน่วยตวงแบบกรอกอิสระ:** ผู้ใช้งานสามารถพิมพ์ชื่อวัตถุดิบเฉพาะทางได้หลากหลาย (เช่น `อกไก่ลอกหนัง`, `ซอสปรุงรสโซเดียมต่ำ`, `ดาร์กช็อกโกแลต 70%`) และใน Sitemap มีเพียงหน้า "จัดการหมวดหมู่หลัก (Admin Only)" เท่านั้น ไม่มีหน้าจัดการฐานวัตถุดิบกลาง (Master Ingredients) จึงเก็บ `ingredient_name` และ `unit` ในตาราง `recipe_ingredients` โดยตรง
5. **โหมดทำอาหาร (FR5):** ฟีเจอร์ป้องกันหน้าจอดับ (Screen Wake Lock API) และตัวนับถอยหลัง (Countdown Timer) ทำงานแบบชั่วคราวฝั่ง Client (JavaScript) โดยอ่านค่าตั้งต้น `timer_minutes` จากฐานข้อมูล จึงไม่จำเป็นต้องสร้างตารางเก็บ Session ของตัวจับเวลา
6. **การจัดเก็บรูปภาพ:** เก็บเป็น URL หรือ Path ของไฟล์รูปภาพในระบบ (`image_url`) แทนการเก็บไฟล์ไบนารี (`BLOB`) ในฐานข้อมูล เพื่อรักษาความเร็วในการคิวรีตาม NFR4

---

## 2. การวิเคราะห์ข้อมูลที่ระบบจำเป็นต้องจัดเก็บ (Data Requirements Analysis)

จากการวิเคราะห์ Functional และ Non-Functional Requirements สามารถจำแนกกลุ่มข้อมูลที่ต้องจัดเก็บได้ 5 กลุ่มหลัก ดังนี้

| กลุ่มข้อมูล | แหล่งที่มาใน Requirements / Design | รายละเอียดข้อมูลที่ต้องจัดเก็บ |
| :--- | :--- | :--- |
| **1. ข้อมูลบัญชีผู้ใช้และสิทธิ์** | NFR3, Sitemap (Auth & Admin) | ชื่อที่แสดง, อีเมล (ไม่ซ้ำ), รหัสผ่านที่เข้ารหัส (`password_hash`), บทบาท (`user` / `admin`) |
| **2. ข้อมูลหมวดหมู่หลัก** | FR1, FR2, Sitemap (Admin Only) | ชื่อหมวดหมู่หลัก (เช่น อาหารคาว, ของหวาน, เครื่องดื่ม, อาหารว่าง) |
| **3. ข้อมูลสูตรอาหารและโน้ต** | FR1, FR2, FR3, FR6, NFR3 | เจ้าของสูตร, หมวดหมู่, ชื่อเมนู, ความยาก, เวลาเตรียม, เวลาปรุง, จำนวนเสิร์ฟตั้งต้น, รูปภาพ, คะแนนความพึงพอใจ, โน้ตส่วนตัว, สถานะสาธารณะ, วันเวลาสร้าง/แก้ไข |
| **4. วัตถุดิบและขั้นตอนทำ** | FR1, FR2, FR3, FR4, FR5 | **วัตถุดิบ:** ชื่อวัตถุดิบ, ปริมาณตัวเลข, หน่วยตวง, ลำดับ<br>**ขั้นตอน:** ลำดับขั้น, คำอธิบาย, เวลาจับเวลาในโหมดทำอาหาร |
| **5. รายการซื้อของอัจฉริยะ** | FR4, Wireframe หน้าจอที่ 5 | รายการสูตรอาหารที่ผู้ใช้เลือกส่งเข้าตะกร้าพร้อมตัวคูณเสิร์ฟ และสถานะการติ๊กถูกวัตถุดิบที่ซื้อเสร็จแล้ว |

---

## 3. การระบุ Entity, Attribute, Data Type และ Keys (Database Schema Specification)

ระบบประกอบด้วย **7 ตาราง** (Tables) ใช้ Storage Engine `InnoDB` เพื่อให้รองรับ Foreign Key Constraints และ Transaction อย่างสมบูรณ์

### 3.1 ตาราง `users` (ผู้ใช้งานระบบ)
ใช้ยืนยันตัวตน แยกคลังสูตรส่วนตัว และแยกสิทธิ์ผู้ดูแลระบบ (Admin)

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสผู้ใช้หลัก รองรับได้ถึง ~4.2 พันล้านรายการ |
| `name` | `VARCHAR(100)` | NO | - | - | ชื่อที่แสดงของผู้ใช้ (เผื่อชื่อไทยยาวและนามสกุล) |
| `email` | `VARCHAR(150)` | NO | - | **UNIQUE** | อีเมลเข้าสู่ระบบ กำหนด Unique Index เพื่อป้องกันสมัครซ้ำ |
| `password_hash` | `VARCHAR(255)` | NO | - | - | รองรับผลลัพธ์ของ PHP `password_hash()` (bcrypt/argon2id) |
| `role` | `ENUM('user','admin')` | NO | `'user'` | - | จำกัดค่าบทบาทให้ชัดเจน มีเพียงผู้ใช้ทั่วไปและผู้ดูแลระบบ |
| `created_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่สมัครสมาชิก |
| `updated_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | อัปเดตอัตโนมัติ (`ON UPDATE CURRENT_TIMESTAMP`) |

### 3.2 ตาราง `categories` (หมวดหมู่หลัก)
เก็บหมวดหมู่กลางที่ Admin เป็นผู้เพิ่ม/แก้ไข และใช้อ้างอิงในสูตรอาหาร

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสหมวดหมู่ |
| `name` | `VARCHAR(50)` | NO | - | **UNIQUE** | ชื่อหมวดหมู่ สอดคล้องกับ Validation สูงสุด 50 ตัวอักษร |
| `created_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่สร้างหมวดหมู่ |
| `updated_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่แก้ไขล่าสุด |

### 3.3 ตาราง `recipes` (สูตรอาหารหลัก)
เก็บรายละเอียดหลักของสูตรอาหาร เชื่อมโยงเจ้าของสูตรและหมวดหมู่

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสสูตรอาหาร |
| `user_id` | `INT UNSIGNED` | NO | - | **FK, IDX** | อ้างอิง `users.id` เพื่อระบุเจ้าของสูตร (NFR3) |
| `category_id` | `INT UNSIGNED` | NO | - | **FK, IDX** | อ้างอิง `categories.id` เพื่อกรองตามหมวดหมู่ (FR2) |
| `title` | `VARCHAR(100)` | NO | - | **IDX** | ชื่อเมนูอาหาร ตรงตาม Validation 2–100 ตัวอักษร |
| `difficulty` | `ENUM('ง่าย','ปานกลาง','ยาก')` | NO | `'ง่าย'` | **IDX** | ระดับความยากตรงตาม Whitelist ใน `form-handler.php` |
| `prep_time` | `SMALLINT UNSIGNED` | NO | `0` | - | เวลาเตรียม (นาที) รองรับ 0–1,440 (`SMALLINT` เก็บได้ถึง 65,535) |
| `cook_time` | `SMALLINT UNSIGNED` | NO | `0` | - | เวลาปรุง (นาที) รองรับ 0–1,440 |
| `base_servings` | `TINYINT UNSIGNED` | NO | `2` | - | จำนวนเสิร์ฟตั้งต้น (1–100 ที่ ตาม Validation) ใช้คำนวณ FR3 |
| `image_url` | `VARCHAR(500)` | YES | `NULL` | - | URL หรือพาธไฟล์รูปภาพเมนู (ยาวพอสำหรับ URL ที่มี Query String) |
| `rating` | `DECIMAL(2,1)` | NO | `0.0` | **IDX** | คะแนน 0.0–5.0 (`0.0` = ยังไม่ให้คะแนน) ใช้ `DECIMAL` เพื่อความแม่นยำและเรียงลำดับได้ |
| `personal_notes` | `TEXT` | YES | `NULL` | - | ข้อเสนอแนะ/เคล็ดลับส่วนตัวหลังทำจริง (FR6) |
| `is_public` | `TINYINT(1)` | NO | `0` | **IDX** | `0` = ส่วนตัวเฉพาะเจ้าของ, `1` = เปิดแชร์สาธารณะ (NFR3) |
| `created_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | **IDX** | วันเวลาสร้างสูตร (รองรับการเรียงลำดับ `newest`) |
| `updated_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่แก้ไขล่าสุด |

### 3.4 ตาราง `recipe_ingredients` (วัตถุดิบในสูตรอาหาร)
แยกวัตถุดิบเป็น 1 แถวต่อ 1 รายการ เพื่อให้คำนวณสัดส่วนและค้นหาจากตู้เย็นได้

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสรายการวัตถุดิบ |
| `recipe_id` | `INT UNSIGNED` | NO | - | **FK, IDX** | อ้างอิง `recipes.id` |
| `ingredient_name` | `VARCHAR(100)` | NO | - | **IDX** | ชื่อวัตถุดิบ สร้าง Index เพื่อค้นหาจากของในตู้เย็น (FR2) |
| `quantity` | `DECIMAL(10,2)` | NO | - | - | ปริมาณตัวเลข (`> 0`) ใช้ `DECIMAL` แทน `FLOAT` เพื่อป้องกันค่าคลาดเคลื่อนตอนคูณสัดส่วน (FR3) |
| `unit` | `VARCHAR(30)` | NO | - | **IDX** | หน่วยตวง (เช่น กรัม, ช้อนโต๊ะ, ถ้วย) ใช้ร่วมกับชื่อในการรวมยอด FR4 |
| `sort_order` | `SMALLINT UNSIGNED` | NO | `1` | **IDX** | ลำดับการแสดงผลวัตถุดิบตามที่ผู้ใช้กรอก |

### 3.5 ตาราง `recipe_steps` (ขั้นตอนการทำอาหาร)
เก็บขั้นตอนการทำอาหารเรียงตามลำดับ พร้อมเวลาจับเวลาใน Cooking Mode

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสขั้นตอน |
| `recipe_id` | `INT UNSIGNED` | NO | - | **FK, UQ** | อ้างอิง `recipes.id` |
| `step_number` | `SMALLINT UNSIGNED` | NO | - | **UQ** | ลำดับขั้นตอน (`>= 1`) กำหนด `UNIQUE(recipe_id, step_number)` ป้องกันเลขซ้ำ |
| `instruction` | `TEXT` | NO | - | - | คำอธิบายวิธีทำในขั้นตอนนี้ (รองรับข้อความยาวใน Cooking Mode) |
| `timer_minutes` | `SMALLINT UNSIGNED` | NO | `0` | - | เวลาจับเวลา (0–600 นาที; `0` = ไม่มีตัวจับเวลา) |

### 3.6 ตาราง `shopping_list_recipes` (สูตรอาหารที่ส่งเข้ารายการซื้อของ)
เก็บเมนูที่ผู้ใช้เลือกไว้ใน Smart Shopping List พร้อมตัวคูณสัดส่วน

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสรายการที่เลือก |
| `user_id` | `INT UNSIGNED` | NO | - | **FK, UQ** | อ้างอิง `users.id` (แยก Shopping List รายบุคคล) |
| `recipe_id` | `INT UNSIGNED` | NO | - | **FK, UQ** | อ้างอิง `recipes.id` กำหนด `UNIQUE(user_id, recipe_id)` ถ้าส่งซ้ำให้อัปเดต `multiplier` |
| `multiplier` | `DECIMAL(6,2)` | NO | `1.00` | - | ตัวคูณสัดส่วนเสิร์ฟ (`target_servings / base_servings`) รองรับทศนิยมเช่น `2.50` |
| `created_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่เพิ่มเข้าตะกร้า |
| `updated_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่อัปเดตตัวคูณล่าสุด |

### 3.7 ตาราง `shopping_list_checks` (สถานะการติ๊กถูกวัตถุดิบที่ซื้อแล้ว)
เก็บรายการวัตถุดิบที่ผู้ใช้ติ๊กถูกหลังซื้อเสร็จ แยกตาม `(user_id, ingredient_name, unit)`

| Attribute | Data Type | Null | Default | Key | คำอธิบายและเหตุผลในการเลือก Data Type |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `INT UNSIGNED` | NO | AUTO_INCREMENT | **PK** | รหัสสถานะการติ๊กถูก |
| `user_id` | `INT UNSIGNED` | NO | - | **FK, UQ** | อ้างอิง `users.id` |
| `ingredient_name` | `VARCHAR(100)` | NO | - | **UQ** | ชื่อวัตถุดิบที่ติ๊กซื้อแล้ว |
| `unit` | `VARCHAR(30)` | NO | - | **UQ** | หน่วยตวง กำหนด `UNIQUE(user_id, ingredient_name, unit)` ให้ตรงกับคีย์รวมยอด |
| `checked_at` | `DATETIME` | NO | `CURRENT_TIMESTAMP` | - | วันเวลาที่ติ๊กซื้อเสร็จ |

---

## 4. เหตุผลของการออกแบบและการกำหนดข้อจำกัด (Design Rationale & Constraints)

### 4.1 การปรับโครงสร้างให้เป็นบรรทัดฐาน (Normalization & Practicality)
* **3NF ในส่วนหลัก:** แยก `categories`, `recipes`, `recipe_ingredients` และ `recipe_steps` ออกจากกัน ทำให้แก้ไขชื่อหมวดหมู่ได้จากจุดเดียว ไม่เกิดข้อมูลซ้ำซ้อน และลบ/แก้ไขส่วนประกอบย่อยของสูตรได้โดยไม่กระทบหัวสูตร
* **เหตุผลที่แยก `shopping_list_recipes` กับ `shopping_list_checks` แทนตารางรายการซื้อของแบบคงที่:**
  * หน้าจอ Smart Shopping List (Wireframe หน้าจอที่ 5) ต้องแสดงทั้ง **"เมนูที่เลือกไว้ (เช่น ข้าวกะเพราอกไก่ x2, ต้มยำกุ้ง x1)"** และ **"รายการวัตถุดิบที่รวมยอดอัตโนมัติ (เช่น พริกจินดาแดง 15 เม็ด)"**
  * หากเก็บเฉพาะรายการวัตถุดิบที่รวมยอดแล้วลงตารางเดียว เมื่อผู้ใช้กดลบเมนู `[ต้มยำกุ้ง x1]` ออก ระบบจะไม่สามารถหักลบปริมาณวัตถุดิบเฉพาะของต้มยำกุ้งออกได้อย่างแม่นยำ
  * การเก็บเมนูที่เลือกพร้อม `multiplier` แล้วใช้ SQL `SUM(quantity * multiplier) GROUP BY ingredient_name, unit` ร่วมกับ `LEFT JOIN shopping_list_checks` ทำให้คำนวณรวมยอดได้ถูกต้องเสมอ และลบเมนูรายจานได้ทันที

### 4.2 กฎ Referential Integrity (`ON DELETE` / `ON UPDATE`)
| Foreign Key | ตารางต้นทาง -> ตารางปลายทาง | ON DELETE | เหตุผล |
| :--- | :--- | :---: | :--- |
| `fk_recipes_user` | `recipes.user_id -> users.id` | `CASCADE` | เมื่อลบบัญชีผู้ใช้ สูตรอาหารส่วนตัวของผู้ใช้จะถูกลบตามเพื่อไม่ให้มีข้อมูลกำพร้า |
| `fk_recipes_category` | `recipes.category_id -> categories.id` | `RESTRICT` | ป้องกัน Admin ลบหมวดหมู่ที่ยังมีสูตรอาหารอ้างอิงอยู่โดยไม่ตั้งใจ |
| `fk_ri_recipe` | `recipe_ingredients.recipe_id -> recipes.id` | `CASCADE` | เมื่อลบสูตรอาหาร วัตถุดิบทั้งหมดของสูตรนั้นต้องถูกลบอัตโนมัติ |
| `fk_rs_recipe` | `recipe_steps.recipe_id -> recipes.id` | `CASCADE` | เมื่อลบสูตรอาหาร ขั้นตอนทั้งหมดของสูตรนั้นต้องถูกลบอัตโนมัติ |
| `fk_slr_user` | `shopping_list_recipes.user_id -> users.id` | `CASCADE` | เมื่อลบผู้ใช้ รายการซื้อของของผู้ใช้ถูกลบตาม |
| `fk_slr_recipe` | `shopping_list_recipes.recipe_id -> recipes.id` | `CASCADE` | เมื่อเจ้าของลบสูตรอาหาร สูตรนั้นจะถูกนำออกจาก Shopping List อัตโนมัติ |
| `fk_slc_user` | `shopping_list_checks.user_id -> users.id` | `CASCADE` | เมื่อลบผู้ใช้ ประวัติติ๊กถูกใน Shopping List ถูกลบตาม |

*(ทุก Foreign Key กำหนด `ON UPDATE CASCADE` เพื่อความสอดคล้องของคีย์อ้างอิง)*

### 4.3 การรองรับประสิทธิภาพ (NFR4: โหลดไม่เกิน 2 วินาทีเมื่อมี 1,000+ สูตร)
* กำหนด Composite Index `idx_recipes_user_public (user_id, is_public)` สำหรับกรองสิทธิ์การเข้าถึงสูตรของฉันและสูตรสาธารณะ
* กำหนด Index บนคอลัมน์ที่ใช้ค้นหาและเรียงลำดับบ่อย ได้แก่ `recipes(category_id)`, `recipes(difficulty)`, `recipes(title)`, `recipes(rating)`, `recipes(created_at)`
* กำหนด Index `idx_ri_ingredient_name (ingredient_name)` และ `idx_ri_name_unit (ingredient_name, unit)` เพื่อเร่งความเร็วการค้นหาจากวัตถุดิบในตู้เย็น (FR2) และการรวมยอดใน Shopping List (FR4)

---

## 5. ER Diagram (Entity-Relationship Diagram)

```mermaid
erDiagram
    USERS ||--o{ RECIPES : "owns (user_id)"
    CATEGORIES ||--o{ RECIPES : "categorizes (category_id)"
    RECIPES ||--|{ RECIPE_INGREDIENTS : "contains (recipe_id)"
    RECIPES ||--|{ RECIPE_STEPS : "has (recipe_id)"
    USERS ||--o{ SHOPPING_LIST_RECIPES : "selects (user_id)"
    RECIPES ||--o{ SHOPPING_LIST_RECIPES : "included_in (recipe_id)"
    USERS ||--o{ SHOPPING_LIST_CHECKS : "checks_off (user_id)"

    USERS {
        INT id PK
        VARCHAR name
        VARCHAR email UK
        VARCHAR password_hash
        ENUM role
        DATETIME created_at
        DATETIME updated_at
    }

    CATEGORIES {
        INT id PK
        VARCHAR name UK
        DATETIME created_at
        DATETIME updated_at
    }

    RECIPES {
        INT id PK
        INT user_id FK
        INT category_id FK
        VARCHAR title
        ENUM difficulty
        SMALLINT prep_time
        SMALLINT cook_time
        TINYINT base_servings
        VARCHAR image_url
        DECIMAL rating
        TEXT personal_notes
        TINYINT is_public
        DATETIME created_at
        DATETIME updated_at
    }

    RECIPE_INGREDIENTS {
        INT id PK
        INT recipe_id FK
        VARCHAR ingredient_name
        DECIMAL quantity
        VARCHAR unit
        SMALLINT sort_order
    }

    RECIPE_STEPS {
        INT id PK
        INT recipe_id FK
        SMALLINT step_number
        TEXT instruction
        SMALLINT timer_minutes
    }

    SHOPPING_LIST_RECIPES {
        INT id PK
        INT user_id FK
        INT recipe_id FK
        DECIMAL multiplier
        DATETIME created_at
        DATETIME updated_at
    }

    SHOPPING_LIST_CHECKS {
        INT id PK
        INT user_id FK
        VARCHAR ingredient_name
        VARCHAR unit
        DATETIME checked_at
    }
```

### สรุปความสัมพันธ์ (Cardinality)
* `USERS` **1 : 0..N** `RECIPES` — ผู้ใช้ 1 คนสร้างสูตรอาหารได้หลายสูตร (หรือยังไม่มีสูตรเลย)
* `CATEGORIES` **1 : 0..N** `RECIPES` — หมวดหมู่ 1 หมวดหมู่มีสูตรอาหารได้หลายสูตร
* `RECIPES` **1 : 1..N** `RECIPE_INGREDIENTS` — สูตรอาหาร 1 สูตรต้องมีวัตถุดิบอย่างน้อย 1 รายการ
* `RECIPES` **1 : 1..N** `RECIPE_STEPS` — สูตรอาหาร 1 สูตรต้องมีขั้นตอนการทำอย่างน้อย 1 ขั้นตอน
* `USERS` **1 : 0..N** `SHOPPING_LIST_RECIPES` และ `RECIPES` **1 : 0..N** `SHOPPING_LIST_RECIPES` — เป็นความสัมพันธ์แบบ Many-to-Many (`M:N`) ระหว่างผู้ใช้กับสูตรอาหารที่เลือกเข้าตะกร้าซื้อของ โดยมี `multiplier` เป็น Attribute ประจำความสัมพันธ์
* `USERS` **1 : 0..N** `SHOPPING_LIST_CHECKS` — ผู้ใช้ 1 คนบันทึกรายการวัตถุดิบที่ติ๊กซื้อแล้วได้หลายรายการ

---

## 6. คำสั่ง SQL และการติดตั้งบน XAMPP

คำสั่ง SQL ฉบับสมบูรณ์สำหรับสร้างฐานข้อมูล `recipe_vault` ตารางทั้ง 7 ตาราง ข้อกำหนด Integrity Constraints และข้อมูลจำลอง ถูกจัดเก็บไว้ที่ไฟล์ [schema.sql](file:///c:/xampp/htdocs/bank_mb/schema.sql)

### ขั้นตอนการนำเข้า (Import) บน XAMPP
1. เปิด **XAMPP Control Panel** แล้วกด Start บริการ **Apache** และ **MySQL**
2. **วิธีที่ 1 (ผ่าน phpMyAdmin):**
   * เปิดเบราว์เซอร์ไปที่ `http://localhost/phpmyadmin`
   * กดแท็บ **Import** แล้วเลือกไฟล์ `schema.sql` จากโฟลเดอร์โปรเจกต์
   * กดปุ่ม **Import** (ระบบจะสร้างฐานข้อมูล `recipe_vault` พร้อมตารางและข้อมูลทดสอบให้อัตโนมัติ)
3. **วิธีที่ 2 (ผ่าน Command Line / PowerShell):**
   ```powershell
   & "C:\xampp\mysql\bin\mysql.exe" -u root < "C:\xampp\htdocs\bank_mb\schema.sql"
   ```

---

## 7. ข้อมูลจำลองสำหรับทดสอบและตัวอย่าง SQL Queries

ภายใน [schema.sql](file:///c:/xampp/htdocs/bank_mb/schema.sql) ได้เตรียมข้อมูลทดสอบครบทุกตาราง (อ้างอิงจาก [mock-data.js](file:///c:/xampp/htdocs/bank_mb/assets/js/mock-data.js)) ดังนี้:
* **ผู้ใช้งาน (`users`) 2 บัญชี:**
  * `panpan@example.com` (รหัสผ่านทดสอบ: `123456`, บทบาท: `user`)
  * `admin@recipevault.local` (รหัสผ่านทดสอบ: `admin123`, บทบาท: `admin`)
* **หมวดหมู่ (`categories`) 4 รายการ:** `อาหารคาว`, `ของหวาน`, `เครื่องดื่ม`, `อาหารว่าง`
* **สูตรอาหาร (`recipes`) 8 เมนู** พร้อมวัตถุดิบ (`recipe_ingredients`) 34 รายการ และขั้นตอน (`recipe_steps`) 25 ขั้นตอน (มีทั้งสูตรสาธารณะ `is_public = 1` และสูตรส่วนตัว `is_public = 0` ในสูตรที่ 6 เพื่อทดสอบ NFR3)
* **รายการซื้อของ (`shopping_list_recipes` & `shopping_list_checks`):** เมนูที่ 1 (`x2.00`) และเมนูที่ 2 (`x1.00`) พร้อมรายการที่ติ๊กซื้อแล้ว (`พริกจินดาแดง`, `กระเทียมไทย`)

### ตัวอย่าง SQL Queries สำหรับตรวจสอบการทำงานตาม Requirements

1. **ค้นหาสูตรที่เข้าถึงได้จาก "วัตถุดิบในตู้เย็น" เช่นมี `อกไก่` และ `กะเพรา` (FR2 + NFR3):**
```sql
SELECT r.id, r.title, c.name AS category_name, r.difficulty,
       (r.prep_time + r.cook_time) AS total_minutes, r.rating
FROM recipes r
JOIN categories c ON c.id = r.category_id
JOIN recipe_ingredients ri ON ri.recipe_id = r.id
WHERE (r.user_id = 1 OR r.is_public = 1)
  AND (ri.ingredient_name LIKE '%อกไก่%' OR ri.ingredient_name LIKE '%กะเพรา%')
GROUP BY r.id, r.title, c.name, r.difficulty, r.prep_time, r.cook_time, r.rating
HAVING COUNT(DISTINCT CASE
    WHEN ri.ingredient_name LIKE '%อกไก่%' THEN 'อกไก่'
    WHEN ri.ingredient_name LIKE '%กะเพรา%' THEN 'กะเพรา'
END) = 2
ORDER BY r.rating DESC;
```

2. **คำนวณสัดส่วนวัตถุดิบอัตโนมัติเมื่อปรับจาก 2 เสิร์ฟ เป็น 5 เสิร์ฟ (FR3):**
```sql
SELECT ri.ingredient_name,
       ROUND((ri.quantity / r.base_servings) * 5, 2) AS scaled_quantity,
       ri.unit
FROM recipes r
JOIN recipe_ingredients ri ON ri.recipe_id = r.id
WHERE r.id = 1
ORDER BY ri.sort_order ASC;
```

3. **รวมยอดวัตถุดิบอัตโนมัติใน Smart Shopping List พร้อมสถานะติ๊กถูก (FR4):**
```sql
SELECT ri.ingredient_name,
       SUM(ri.quantity * slr.multiplier) AS total_quantity,
       ri.unit,
       CASE WHEN slc.id IS NOT NULL THEN 1 ELSE 0 END AS is_checked
FROM shopping_list_recipes slr
JOIN recipe_ingredients ri ON ri.recipe_id = slr.recipe_id
LEFT JOIN shopping_list_checks slc
  ON slc.user_id = slr.user_id
 AND slc.ingredient_name = ri.ingredient_name
 AND slc.unit = ri.unit
WHERE slr.user_id = 1
GROUP BY ri.ingredient_name, ri.unit, slc.id
ORDER BY is_checked ASC, ri.ingredient_name ASC;
```

4. **ดึงขั้นตอนการทำและตัวจับเวลาสำหรับโหมดทำอาหาร (FR5):**
```sql
SELECT step_number, instruction, timer_minutes
FROM recipe_steps
WHERE recipe_id = 1
ORDER BY step_number ASC;
```

---

## 8. การตรวจสอบความสอดคล้องกับ Requirements (Traceability Matrix)

| รหัส | ข้อกำหนด (จาก `Requirements.md`) | ตารางและคอลัมน์ที่รองรับในฐานข้อมูล | สถานะ |
| :--- | :--- | :--- | :---: |
| **FR1** | จัดการสูตรอาหาร (สร้าง, แก้ไข, ลบ, ดูรายละเอียด พร้อมรูป หมวดหมู่ เวลา เสิร์ฟ วัตถุดิบ และขั้นตอน) | `recipes`, `categories`, `recipe_ingredients`, `recipe_steps` (พร้อม `ON DELETE CASCADE`) | ✅ ครบถ้วน |
| **FR2** | ค้นหาและคัดกรองจากชื่อเมนู หมวดหมู่ ความยาก และวัตถุดิบในตู้เย็น | `recipes.title`, `recipes.category_id`, `recipes.difficulty`, `recipe_ingredients.ingredient_name` พร้อม Index | ✅ ครบถ้วน |
| **FR3** | คำนวณสัดส่วนวัตถุดิบอัตโนมัติเมื่อปรับจำนวนเสิร์ฟ | `recipes.base_servings`, `recipe_ingredients.quantity` (`DECIMAL(10,2)`), `recipe_ingredients.unit` | ✅ ครบถ้วน |
| **FR4** | สร้างรายการซื้อของอัตโนมัติ รวมยอดซ้ำ และติ๊กถูกเมื่อซื้อเสร็จ | `shopping_list_recipes` (`multiplier`) + `shopping_list_checks` (`ingredient_name`, `unit`) | ✅ ครบถ้วน |
| **FR5** | โหมดทำอาหารทีละขั้นตอน พร้อมตัวจับเวลาในตัว | `recipe_steps.step_number`, `recipe_steps.instruction`, `recipe_steps.timer_minutes` | ✅ ครบถ้วน |
| **FR6** | บันทึกโน้ตส่วนตัวและให้คะแนนความพึงพอใจ | `recipes.personal_notes`, `recipes.rating` (`0.0–5.0`) | ✅ ครบถ้วน |
| **NFR1–2** | Responsive Mobile-First & เข้าถึงภายใน 3 คลิก | ระดับ UI/Frontend (ฐานข้อมูลแยกตารางชัดเจน ดึงรายละเอียดสูตรได้ใน 1–3 คิวรี) | ✅ รองรับ |
| **NFR3** | ความปลอดภัย รหัสผ่านเข้ารหัส และจำกัดสิทธิ์เจ้าของ/สาธารณะ | `users.password_hash`, `users.role`, `recipes.user_id`, `recipes.is_public` | ✅ ครบถ้วน |
| **NFR4** | แสดงผลรวดเร็วภายใน 2 วินาที แม้มี 1,000+ สูตร | InnoDB + B-Tree Index บนทุกคีย์ค้นหา/กรอง/เรียงลำดับ และหลีกเลี่ยง `BLOB` | ✅ ครบถ้วน |
| **Admin** | จัดการหมวดหมู่หลัก (Admin Only ตาม Sitemap) | `users.role = 'admin'` และตาราง `categories` (`ON DELETE RESTRICT`) | ✅ ครบถ้วน |
