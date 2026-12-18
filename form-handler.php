<?php
/**
 * form-handler.php
 * ตัวรับและตรวจสอบข้อมูลจากฟอร์มฝั่ง Server ด้วย Vanilla PHP
 * หมายเหตุสำคัญ: ไฟล์นี้ทำงานแบบ Stateless (ไม่มีการเชื่อมต่อ MySQL/Database และไม่มีการบันทึกข้อมูลจริง)
 */

declare(strict_types=1);

// กำหนดให้ตอบกลับเป็น HTML UTF-8 เพื่อรองรับภาษาไทยอย่างถูกต้อง
header('Content-Type: text/html; charset=UTF-8');

/* =========================================================================
   1. ฟังก์ชันช่วยเหลือพื้นฐาน (Helper Functions)
   ========================================================================= */

/**
 * ป้องกัน XSS ด้วย htmlspecialchars ก่อนแสดงข้อความของผู้ใช้ใน HTML เสมอ
 */
function h(mixed $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * นับความยาวตัวอักษรภาษาไทยอย่างถูกต้อง (รองรับกรณีที่ไม่มี mbstring extension)
 */
function strLength(string $text): int
{
    if (function_exists('mb_strlen')) {
        return mb_strlen($text, 'UTF-8');
    }
    return strlen($text);
}

/**
 * ดึงค่าข้อความจาก $_POST อย่างปลอดภัย พร้อมตัดช่องว่างหัว-ท้าย
 */
function postString(array $post, string $key, string $default = ''): string
{
    if (!isset($post[$key]) || is_array($post[$key])) {
        return $default;
    }
    return trim((string) $post[$key]);
}

/**
 * แปลงค่าเป็นจำนวนเต็ม พร้อมตรวจสอบขอบเขตขั้นต่ำ-สูงสุด
 */
function validateIntRange(mixed $raw, int $min, int $max): ?int
{
    if ($raw === null || $raw === '' || is_array($raw)) {
        return null;
    }
    $filtered = filter_var($raw, FILTER_VALIDATE_INT);
    if ($filtered === false || $filtered < $min || $filtered > $max) {
        return null;
    }
    return (int) $filtered;
}

/* =========================================================================
   2. ฟังก์ชันตรวจสอบข้อมูลฝั่ง Server สำหรับแต่ละฟอร์ม (Server-Side Validation)
   ========================================================================= */

/**
 * ตรวจสอบข้อมูลฟอร์มเพิ่ม/แก้ไขสูตรอาหาร (#recipeForm)
 */
function validateRecipeSubmission(array $post, array $files): array
{
    $errors = [];

    $recipeId = postString($post, 'recipe_id');
    $title = postString($post, 'title');
    $category = postString($post, 'category');
    $difficulty = postString($post, 'difficulty');
    $imageUrl = postString($post, 'image_url');

    // ตรวจสอบชื่อเมนู
    $titleLen = strLength($title);
    if ($title === '') {
        $errors[] = 'กรุณาระบุชื่อเมนูอาหาร';
    } elseif ($titleLen < 2) {
        $errors[] = 'ชื่อเมนูต้องมีอย่างน้อย 2 ตัวอักษร';
    } elseif ($titleLen > 100) {
        $errors[] = 'ชื่อเมนูต้องไม่เกิน 100 ตัวอักษร';
    }

    // ตรวจสอบหมวดหมู่
    if ($category === '' || strLength($category) > 50) {
        $errors[] = 'กรุณาเลือกหมวดหมู่ให้ถูกต้อง (ไม่เกิน 50 ตัวอักษร)';
    }

    // ตรวจสอบระดับความยาก (Whitelist)
    $allowedDifficulties = ['ง่าย', 'ปานกลาง', 'ยาก'];
    if (!in_array($difficulty, $allowedDifficulties, true)) {
        $errors[] = 'กรุณาเลือกระดับความยากที่ถูกต้อง (ง่าย / ปานกลาง / ยาก)';
    }

    // ตรวจสอบเวลาเตรียม เวลาปรุง และจำนวนเสิร์ฟ
    $prepTime = validateIntRange($post['prep_time'] ?? null, 0, 1440);
    if ($prepTime === null) {
        $errors[] = 'เวลาเตรียมต้องเป็นจำนวนเต็ม 0–1440 นาที';
    }

    $cookTime = validateIntRange($post['cook_time'] ?? null, 0, 1440);
    if ($cookTime === null) {
        $errors[] = 'เวลาปรุงต้องเป็นจำนวนเต็ม 0–1440 นาที';
    }

    $baseServings = validateIntRange($post['base_servings'] ?? null, 1, 100);
    if ($baseServings === null) {
        $errors[] = 'จำนวนเสิร์ฟเริ่มต้นต้องเป็นจำนวนเต็ม 1–100 ที่';
    }

    // ตรวจสอบลิงก์รูปภาพ (ถ้ามีการกรอก)
    if ($imageUrl !== '') {
        $isValidUrl = filter_var($imageUrl, FILTER_VALIDATE_URL) !== false;
        $scheme = strtolower((string) parse_url($imageUrl, PHP_URL_SCHEME));
        if (!$isValidUrl || !in_array($scheme, ['http', 'https'], true)) {
            $errors[] = 'ลิงก์รูปภาพต้องเป็น URL ที่ถูกต้อง (ขึ้นต้นด้วย http:// หรือ https://)';
        }
    }

    // ตรวจสอบไฟล์รูปภาพที่อัปโหลด (ถ้ามี — ไม่มีการบันทึกไฟล์ลงดิสก์)
    $uploadedImageInfo = null;
    if (isset($files['image_file']) && is_array($files['image_file'])) {
        $fileError = (int) ($files['image_file']['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($fileError !== UPLOAD_ERR_NO_FILE) {
            if ($fileError !== UPLOAD_ERR_OK) {
                $errors[] = 'การอัปโหลดไฟล์รูปภาพไม่สำเร็จ (รหัสข้อผิดพลาด: ' . $fileError . ')';
            } else {
                $fileSize = (int) ($files['image_file']['size'] ?? 0);
                $tmpPath = (string) ($files['image_file']['tmp_name'] ?? '');
                $origName = basename((string) ($files['image_file']['name'] ?? ''));

                if ($fileSize <= 0 || $fileSize > 5 * 1024 * 1024) {
                    $errors[] = 'ขนาดไฟล์รูปภาพต้องมากกว่า 0 และไม่เกิน 5 MB';
                }

                // ตรวจสอบ MIME Type จริงจากเนื้อหาไฟล์ฝั่ง Server
                $detectedMime = '';
                if ($tmpPath !== '' && is_file($tmpPath)) {
                    if (function_exists('finfo_open')) {
                        $finfo = finfo_open(FILEINFO_MIME_TYPE);
                        if ($finfo !== false) {
                            $detectedMime = (string) finfo_file($finfo, $tmpPath);
                            finfo_close($finfo);
                        }
                    } elseif (function_exists('mime_content_type')) {
                        $detectedMime = (string) mime_content_type($tmpPath);
                    }
                }

                $allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
                if ($detectedMime !== '' && !in_array($detectedMime, $allowedMimes, true)) {
                    $errors[] = 'รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ GIF เท่านั้น';
                }

                $uploadedImageInfo = [
                    'name' => $origName,
                    'mime' => $detectedMime !== '' ? $detectedMime : (string) ($files['image_file']['type'] ?? 'unknown'),
                    'size' => $fileSize,
                ];
            }
        }
    }

    // ตรวจสอบรายการวัตถุดิบ
    $cleanIngredients = [];
    $rawIngredients = $post['ingredients'] ?? null;
    if (!is_array($rawIngredients) || count($rawIngredients) === 0) {
        $errors[] = 'กรุณาเพิ่มวัตถุดิบอย่างน้อย 1 รายการ';
    } else {
        foreach ($rawIngredients as $idx => $row) {
            if (!is_array($row)) {
                $errors[] = 'ข้อมูลวัตถุดิบแถวที่ ' . ($idx + 1) . ' ไม่ถูกต้อง';
                continue;
            }
            $ingName = trim((string) ($row['name'] ?? ''));
            $ingUnit = trim((string) ($row['unit'] ?? ''));
            $rawQty = $row['qty'] ?? '';
            $ingQty = is_numeric($rawQty) ? (float) $rawQty : 0.0;

            $rowNum = is_numeric($idx) ? ((int) $idx + 1) : 1;
            if ($ingName === '') {
                $errors[] = "วัตถุดิบแถวที่ {$rowNum}: กรุณาระบุชื่อวัตถุดิบ";
            }
            if (!is_finite($ingQty) || $ingQty <= 0) {
                $errors[] = "วัตถุดิบแถวที่ {$rowNum}: กรุณาระบุปริมาณมากกว่า 0";
            }
            if ($ingUnit === '') {
                $errors[] = "วัตถุดิบแถวที่ {$rowNum}: กรุณาเลือกหน่วย";
            }

            $cleanIngredients[] = [
                'name' => $ingName,
                'qty'  => $ingQty,
                'unit' => $ingUnit,
            ];
        }
    }

    // ตรวจสอบขั้นตอนการทำ
    $cleanSteps = [];
    $rawSteps = $post['steps'] ?? null;
    if (!is_array($rawSteps) || count($rawSteps) === 0) {
        $errors[] = 'กรุณาเพิ่มขั้นตอนการทำอย่างน้อย 1 ขั้นตอน';
    } else {
        foreach ($rawSteps as $idx => $row) {
            if (!is_array($row)) {
                $errors[] = 'ข้อมูลขั้นตอนที่ ' . ($idx + 1) . ' ไม่ถูกต้อง';
                continue;
            }
            $stepText = trim((string) ($row['text'] ?? ''));
            $rawTimer = $row['timerMinutes'] ?? '0';
            $timer = is_numeric($rawTimer) ? (float) $rawTimer : -1.0;

            $rowNum = is_numeric($idx) ? ((int) $idx + 1) : 1;
            if ($stepText === '') {
                $errors[] = "ขั้นตอนที่ {$rowNum}: กรุณาอธิบายขั้นตอนการทำ";
            }
            if (!is_finite($timer) || $timer < 0 || $timer > 600) {
                $errors[] = "ขั้นตอนที่ {$rowNum}: เวลาจับเวลาต้องอยู่ระหว่าง 0–600 นาที";
            }

            $cleanSteps[] = [
                'text'         => $stepText,
                'timerMinutes' => (int) round($timer),
            ];
        }
    }

    return [
        'errors' => $errors,
        'data'   => [
            'mode'          => $recipeId !== '' ? 'edit' : 'create',
            'recipe_id'     => $recipeId,
            'title'         => $title,
            'category'      => $category,
            'difficulty'    => $difficulty,
            'prep_time'     => $prepTime ?? 0,
            'cook_time'     => $cookTime ?? 0,
            'base_servings' => $baseServings ?? 1,
            'image_url'     => $imageUrl,
            'image_file'    => $uploadedImageInfo,
            'ingredients'   => $cleanIngredients,
            'steps'         => $cleanSteps,
        ],
    ];
}

/**
 * ตรวจสอบข้อมูลฟอร์มเข้าสู่ระบบ / สมัครสมาชิก (#authForm)
 */
function validateAuthSubmission(array $post): array
{
    $errors = [];

    $mode = postString($post, 'auth_mode', 'login');
    if (!in_array($mode, ['login', 'register'], true)) {
        $errors[] = 'โหมดการยืนยันตัวตนไม่ถูกต้อง';
    }

    $name = postString($post, 'name');
    $email = postString($post, 'email');
    $password = (string) ($post['password'] ?? '');
    $confirmPassword = (string) ($post['confirm_password'] ?? '');

    if ($email === '') {
        $errors[] = 'กรุณาระบุอีเมล';
    } elseif (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        $errors[] = 'รูปแบบอีเมลไม่ถูกต้อง (เช่น name@example.com)';
    }

    if ($password === '') {
        $errors[] = 'กรุณาระบุรหัสผ่าน';
    } elseif (strLength($password) < 6) {
        $errors[] = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    }

    if ($mode === 'register') {
        if ($name === '' || strLength($name) < 2) {
            $errors[] = 'กรุณาระบุชื่อที่แสดงอย่างน้อย 2 ตัวอักษร';
        }
        if ($confirmPassword !== $password) {
            $errors[] = 'รหัสผ่านยืนยันไม่ตรงกัน';
        }
    }

    return [
        'errors' => $errors,
        'data'   => [
            'auth_mode'       => $mode,
            'name'            => $name,
            'email'           => $email,
            // เพื่อความปลอดภัย ไม่นำรหัสผ่านจริงมาแสดงซ้ำใน HTML
            'password_length' => strLength($password),
        ],
    ];
}

/**
 * ตรวจสอบข้อมูลฟอร์มเพิ่มหมวดหมู่ (#adminCategoryForm)
 */
function validateCategorySubmission(array $post): array
{
    $errors = [];
    $categoryName = postString($post, 'category_name');
    $len = strLength($categoryName);

    if ($categoryName === '') {
        $errors[] = 'กรุณาระบุชื่อหมวดหมู่';
    } elseif ($len < 2) {
        $errors[] = 'ชื่อหมวดหมู่ต้องมีอย่างน้อย 2 ตัวอักษร';
    } elseif ($len > 50) {
        $errors[] = 'ชื่อหมวดหมู่ต้องไม่เกิน 50 ตัวอักษร';
    }

    return [
        'errors' => $errors,
        'data'   => [
            'category_name' => $categoryName,
        ],
    ];
}

/* =========================================================================
   3. ประมวลผลคำขอ HTTP (Request Routing & Processing)
   ========================================================================= */

$requestMethod = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$formType = '';
$validationResult = null;
$pageStatus = 'invalid_method'; // 'invalid_method' | 'unknown_form' | 'validation_error' | 'success'

if ($requestMethod === 'POST') {
    $formType = postString($_POST, 'form_type');

    switch ($formType) {
        case 'recipe':
            $validationResult = validateRecipeSubmission($_POST, $_FILES);
            break;
        case 'auth':
            $validationResult = validateAuthSubmission($_POST);
            break;
        case 'category':
            $validationResult = validateCategorySubmission($_POST);
            break;
        default:
            $pageStatus = 'unknown_form';
            http_response_code(400);
            break;
    }

    if ($validationResult !== null) {
        if (count($validationResult['errors']) > 0) {
            $pageStatus = 'validation_error';
            http_response_code(422);
        } else {
            $pageStatus = 'success';
            http_response_code(200);
        }
    }
} else {
    http_response_code(405);
}

$submittedAt = date('Y-m-d H:i:s');
?>
<!DOCTYPE html>
<html lang="th">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>ผลการรับข้อมูลฟอร์ม (PHP) — Recipe Vault</title>

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link
    href="https://fonts.googleapis.com/css2?family=Courier+Prime:wght@400;700&family=IBM+Plex+Sans+Thai:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&display=swap"
    rel="stylesheet"
  />

  <!-- ใช้ CSS ชุดเดียวกับหน้าหลักเพื่อให้ UI กลมกลืนกัน -->
  <link rel="stylesheet" href="assets/css/tokens.css" />
  <link rel="stylesheet" href="assets/css/base.css" />
  <link rel="stylesheet" href="assets/css/layout.css" />
  <link rel="stylesheet" href="assets/css/views.css" />
</head>
<body>
  <div class="film-grain" aria-hidden="true"></div>

  <div class="app-shell">
    <div class="demo-banner" role="status" aria-live="polite">
      <span class="demo-banner__badge">PHP HANDLER</span>
      <span class="demo-banner__text">
        โหมดทดสอบรับข้อมูลด้วย Vanilla PHP เท่านั้น — ยังไม่มีการเชื่อมต่อ MySQL หรือบันทึกข้อมูลลง Database จริง
      </span>
    </div>

    <header class="app-header">
      <div class="app-header__inner">
        <div class="app-header__left">
          <a href="index.html#home" class="brand" aria-label="กลับหน้าหลัก Recipe Vault">
            <span class="brand__icon" aria-hidden="true">🍳</span>
            <span class="brand__title">Recipe Vault</span>
          </a>
        </div>
        <nav class="desktop-nav" aria-label="เมนูลัด">
          <a href="index.html#home" class="desktop-nav__btn">🏠 หน้าหลัก</a>
          <a href="index.html#add" class="desktop-nav__btn">➕ เพิ่มสูตร</a>
        </nav>
      </div>
    </header>

    <main class="app-main">
      <section class="narrow-container">
        <div class="view-topbar">
          <a href="index.html#home" class="btn btn--ghost">‹ กลับหน้าหลัก</a>
          <h1 class="view-topbar__title">ผลลัพธ์จาก PHP Form Handler</h1>
          <span class="badge badge--demo">HTTP <?= h($requestMethod) ?></span>
        </div>

        <?php if ($pageStatus === 'invalid_method'): ?>
          <div class="surface-card detail-section">
            <h2 class="detail-section__title">ยังไม่มีข้อมูลที่ส่งเข้ามา</h2>
            <p class="form-hint" style="margin-bottom:16px">
              หน้านี้ใช้สำหรับรับข้อมูลจากฟอร์มผ่านเมธอด <code>POST</code> เท่านั้น กรุณากรอกข้อมูลผ่านหน้าเว็บแอปพลิเคชันก่อนกดส่ง
            </p>
            <a href="index.html#add" class="btn btn--primary">ไปที่ฟอร์มเพิ่มสูตรอาหาร</a>
          </div>

        <?php elseif ($pageStatus === 'unknown_form'): ?>
          <div class="surface-card detail-section" style="border-color: var(--color-danger);">
            <h2 class="detail-section__title" style="color: var(--color-danger);">ไม่สามารถระบุประเภทฟอร์มได้</h2>
            <p class="form-hint" style="margin-bottom:16px">
              ค่า <code>form_type</code> ที่ส่งมา (<?= h($formType) ?>) ไม่อยู่ในรายการที่ระบบรองรับ
            </p>
            <a href="index.html#home" class="btn btn--secondary">กลับหน้าหลัก</a>
          </div>

        <?php elseif ($pageStatus === 'validation_error'): ?>
          <div class="surface-card detail-section" style="background: var(--color-danger-bg); border-color: #dfb4af;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">
              <h2 class="detail-section__title" style="margin:0;color:var(--color-danger);">❌ ตรวจสอบข้อมูลฝั่ง Server ไม่ผ่าน</h2>
              <span class="badge">พบ <?= h(count($validationResult['errors'])) ?> รายการ</span>
            </div>
            <p class="form-hint" style="color:var(--color-danger);margin-top:0;">
              Server ปฏิเสธการประมวลผลเนื่องจากข้อมูลไม่ครบถ้วนหรือไม่ถูกต้อง กรุณากลับไปแก้ไข:
            </p>
            <ul style="margin:0 0 16px;padding-left:20px;color:var(--color-danger);">
              <?php foreach ($validationResult['errors'] as $err): ?>
                <li><?= h($err) ?></li>
              <?php endforeach; ?>
            </ul>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn--primary" onclick="history.back()">‹ กลับไปแก้ไขฟอร์ม</button>
              <a href="index.html#home" class="btn btn--secondary">กลับหน้าหลัก</a>
            </div>
          </div>

        <?php elseif ($pageStatus === 'success'): ?>
          <?php $data = $validationResult['data']; ?>

          <div class="surface-card detail-section" style="background: var(--color-success-bg); border-color: #b7ceb9;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <h2 class="detail-section__title" style="margin:0;color:var(--color-success);">✅ PHP ได้รับและตรวจสอบข้อมูลเรียบร้อยแล้ว</h2>
              <span class="badge badge--success">Server Validated</span>
            </div>
            <p class="form-hint" style="margin:0;color:var(--color-text-secondary);">
              เวลาที่รับข้อมูล: <?= h($submittedAt) ?> •
              <strong>หมายเหตุ:</strong> ระบบนี้ยังไม่ได้เชื่อมต่อ Database (MySQL) จึงไม่ได้บันทึกข้อมูลจริง เพียงนำข้อมูลที่ผ่านการตรวจสอบมาแสดงผลเท่านั้น
            </p>
          </div>

          <?php if ($formType === 'recipe'): ?>
            <div class="surface-card detail-section">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
                <h2 class="detail-section__title" style="margin:0;">ข้อมูลสูตรอาหารที่ผู้ใช้ส่งมา</h2>
                <span class="badge badge--demo">
                  <?= $data['mode'] === 'edit' ? 'โหมดทดสอบแก้ไข (' . h($data['recipe_id']) . ')' : 'โหมดทดสอบเพิ่มสูตรใหม่' ?>
                </span>
              </div>

              <div class="note-box" style="font-style:normal;">
                <div><strong>ชื่อเมนู:</strong> <?= h($data['title']) ?></div>
                <div><strong>หมวดหมู่:</strong> <?= h($data['category']) ?></div>
                <div><strong>ระดับความยาก:</strong> <?= h($data['difficulty']) ?></div>
                <div><strong>เวลาเตรียม:</strong> <?= h($data['prep_time']) ?> นาที | <strong>เวลาปรุง:</strong> <?= h($data['cook_time']) ?> นาที</div>
                <div><strong>จำนวนเสิร์ฟเริ่มต้น:</strong> <?= h($data['base_servings']) ?> ที่</div>
                <div>
                  <strong>ลิงก์รูปภาพ:</strong>
                  <?= $data['image_url'] !== '' ? h($data['image_url']) : '<span class="form-hint">(ไม่ได้ระบุ)</span>' ?>
                </div>
                <div>
                  <strong>ไฟล์รูปภาพที่อัปโหลด:</strong>
                  <?php if ($data['image_file'] !== null): ?>
                    <?= h($data['image_file']['name']) ?>
                    (<?= h($data['image_file']['mime']) ?>, <?= h(number_format($data['image_file']['size'] / 1024, 1)) ?> KB — ไม่ได้บันทึกลงดิสก์)
                  <?php else: ?>
                    <span class="form-hint">(ไม่ได้แนบไฟล์)</span>
                  <?php endif; ?>
                </div>
              </div>

              <h3 class="detail-section__title" style="font-size:1rem;margin-top:16px;">
                รายการวัตถุดิบ (<?= h(count($data['ingredients'])) ?> รายการ)
              </h3>
              <ul style="margin:0 0 16px;padding-left:20px;">
                <?php foreach ($data['ingredients'] as $ing): ?>
                  <li>
                    <strong><?= h($ing['name']) ?></strong> —
                    <?= h($ing['qty']) ?> <?= h($ing['unit']) ?>
                  </li>
                <?php endforeach; ?>
              </ul>

              <h3 class="detail-section__title" style="font-size:1rem;">
                ขั้นตอนการทำ (<?= h(count($data['steps'])) ?> ขั้นตอน)
              </h3>
              <div>
                <?php foreach ($data['steps'] as $idx => $step): ?>
                  <div class="step-item">
                    <span class="step-item__num"><?= h($idx + 1) ?></span>
                    <div class="step-item__content">
                      <p><?= nl2br(h($step['text'])) ?></p>
                      <?php if ($step['timerMinutes'] > 0): ?>
                        <span class="badge">⏱️ จับเวลา <?= h($step['timerMinutes']) ?> นาที</span>
                      <?php endif; ?>
                    </div>
                  </div>
                <?php endforeach; ?>
              </div>
            </div>

          <?php elseif ($formType === 'auth'): ?>
            <div class="surface-card detail-section">
              <h2 class="detail-section__title">ข้อมูลจากฟอร์มบัญชีผู้ใช้ที่ส่งมา</h2>
              <div class="note-box" style="font-style:normal;">
                <div><strong>ประเภทคำขอ:</strong> <?= $data['auth_mode'] === 'register' ? 'สมัครสมาชิก (Register)' : 'เข้าสู่ระบบ (Login)' ?></div>
                <?php if ($data['auth_mode'] === 'register'): ?>
                  <div><strong>ชื่อที่แสดง:</strong> <?= h($data['name']) ?></div>
                <?php endif; ?>
                <div><strong>อีเมล:</strong> <?= h($data['email']) ?></div>
                <div><strong>รหัสผ่าน:</strong> <?= h(str_repeat('•', min(12, $data['password_length']))) ?> (ความยาว <?= h($data['password_length']) ?> ตัวอักษร — ซ่อนเพื่อความปลอดภัย)</div>
              </div>
              <p class="form-hint" style="margin:0;">
                หมายเหตุ: เป็นเพียงการรับและตรวจสอบข้อมูลจากฟอร์มเท่านั้น ยังไม่ได้สร้าง Session หรือบันทึกลง Database จริง
              </p>
            </div>

          <?php elseif ($formType === 'category'): ?>
            <div class="surface-card detail-section">
              <h2 class="detail-section__title">ข้อมูลหมวดหมู่ใหม่ที่ส่งมา</h2>
              <div class="note-box" style="font-style:normal;">
                <div><strong>ชื่อหมวดหมู่:</strong> <?= h($data['category_name']) ?></div>
              </div>
              <p class="form-hint" style="margin:0;">
                หมายเหตุ: ข้อมูลนี้ผ่านการตรวจสอบฝั่ง Server แล้ว แต่ยังไม่ได้บันทึกลง Database จริง
              </p>
            </div>
          <?php endif; ?>

          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:16px;">
            <a href="index.html#add" class="btn btn--primary">➕ กลับไปทดสอบส่งฟอร์มอีกครั้ง</a>
            <a href="index.html#home" class="btn btn--secondary">🏠 กลับหน้าหลัก</a>
          </div>
        <?php endif; ?>
      </section>
    </main>
  </div>
</body>
</html>
