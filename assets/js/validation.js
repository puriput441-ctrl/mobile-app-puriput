/**
 * validation.js
 * ตรวจสอบความถูกต้องของข้อมูลฟอร์มฝั่ง Client (Form Validation)
 */
(function (global) {
  const RV = (global.RecipeVault = global.RecipeVault || {});

  function validateRecipeForm(data) {
    const errors = {};

    const title = (data.title || '').trim();
    if (!title) {
      errors.title = 'กรุณาระบุชื่อเมนูอาหาร';
    } else if (title.length < 2) {
      errors.title = 'ชื่อเมนูต้องมีอย่างน้อย 2 ตัวอักษร';
    } else if (title.length > 100) {
      errors.title = 'ชื่อเมนูต้องไม่เกิน 100 ตัวอักษร';
    }

    if (!data.category) {
      errors.category = 'กรุณาเลือกหมวดหมู่';
    }

    if (!data.difficulty) {
      errors.difficulty = 'กรุณาเลือกระดับความยาก';
    }

    const prepTime = Number(data.prepTime);
    if (!Number.isInteger(prepTime) || prepTime < 0 || prepTime > 1440) {
      errors.prepTime = 'เวลาเตรียมต้องเป็นจำนวนเต็ม 0–1440 นาที';
    }

    const cookTime = Number(data.cookTime);
    if (!Number.isInteger(cookTime) || cookTime < 0 || cookTime > 1440) {
      errors.cookTime = 'เวลาปรุงต้องเป็นจำนวนเต็ม 0–1440 นาที';
    }

    const baseServings = Number(data.baseServings);
    if (!Number.isInteger(baseServings) || baseServings < 1 || baseServings > 100) {
      errors.baseServings = 'จำนวนเสิร์ฟเริ่มต้นต้องอยู่ระหว่าง 1–100 ที่';
    }

    // ตรวจสอบรายการวัตถุดิบแบบแยกส่วน (FR1 + FR3)
    const ingredientErrors = [];
    if (!Array.isArray(data.ingredients) || data.ingredients.length === 0) {
      errors.ingredientsGlobal = 'กรุณาเพิ่มวัตถุดิบอย่างน้อย 1 รายการ';
    } else {
      data.ingredients.forEach((ing, idx) => {
        const rowErr = {};
        if (!(ing.name || '').trim()) {
          rowErr.name = 'ระบุชื่อวัตถุดิบ';
        }
        const qty = Number(ing.qty);
        if (!Number.isFinite(qty) || qty <= 0) {
          rowErr.qty = 'ระบุปริมาณมากกว่า 0';
        }
        if (!(ing.unit || '').trim()) {
          rowErr.unit = 'เลือกหน่วย';
        }
        if (Object.keys(rowErr).length > 0) {
          ingredientErrors[idx] = rowErr;
        }
      });
      if (ingredientErrors.length > 0) {
        errors.ingredients = ingredientErrors;
      }
    }

    // ตรวจสอบขั้นตอนการทำและเวลาจับเวลา
    const stepErrors = [];
    if (!Array.isArray(data.steps) || data.steps.length === 0) {
      errors.stepsGlobal = 'กรุณาเพิ่มขั้นตอนการทำอย่างน้อย 1 ขั้นตอน';
    } else {
      data.steps.forEach((step, idx) => {
        const rowErr = {};
        if (!(step.text || '').trim()) {
          rowErr.text = 'กรุณาอธิบายขั้นตอนการทำ';
        }
        const timer = Number(step.timerMinutes || 0);
        if (!Number.isFinite(timer) || timer < 0 || timer > 600) {
          rowErr.timerMinutes = 'เวลาจับเวลาต้องอยู่ระหว่าง 0–600 นาที';
        }
        if (Object.keys(rowErr).length > 0) {
          stepErrors[idx] = rowErr;
        }
      });
      if (stepErrors.length > 0) {
        errors.steps = stepErrors;
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }

  function validateAuthForm(mode, data) {
    const errors = {};
    const email = (data.email || '').trim();
    const password = data.password || '';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!email) {
      errors.email = 'กรุณาระบุอีเมล';
    } else if (!emailPattern.test(email)) {
      errors.email = 'รูปแบบอีเมลไม่ถูกต้อง (เช่น name@example.com)';
    }

    if (!password) {
      errors.password = 'กรุณาระบุรหัสผ่าน';
    } else if (password.length < 6) {
      errors.password = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    }

    if (mode === 'register') {
      const name = (data.name || '').trim();
      if (!name || name.length < 2) {
        errors.name = 'กรุณาระบุชื่อที่แสดงอย่างน้อย 2 ตัวอักษร';
      }
      if (data.confirmPassword !== password) {
        errors.confirmPassword = 'รหัสผ่านยืนยันไม่ตรงกัน';
      }
    }

    return {
      isValid: Object.keys(errors).length === 0,
      errors
    };
  }

  function validateCategoryName(name, existingCategories) {
    const trimmed = (name || '').trim();
    if (!trimmed) return 'กรุณาระบุชื่อหมวดหมู่';
    if (trimmed.length < 2) return 'ชื่อหมวดหมู่ต้องมีอย่างน้อย 2 ตัวอักษร';
    if (existingCategories.some((c) => c.toLowerCase() === trimmed.toLowerCase())) {
      return 'มีหมวดหมู่นี้อยู่ในระบบแล้ว';
    }
    return '';
  }

  function validateImageFile(file) {
    if (!file) return '';
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowed.includes(file.type)) {
      return 'รองรับเฉพาะไฟล์รูปภาพ JPG, PNG, WebP หรือ GIF';
    }
    if (file.size > 5 * 1024 * 1024) {
      return 'ขนาดไฟล์รูปภาพต้องไม่เกิน 5 MB';
    }
    return '';
  }

  RV.Validation = {
    validateRecipeForm,
    validateAuthForm,
    validateCategoryName,
    validateImageFile
  };
})(window);
