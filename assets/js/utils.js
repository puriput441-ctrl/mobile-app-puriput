/**
 * utils.js
 * ฟังก์ชันช่วยเหลือ: ป้องกัน XSS, จัดรูปแบบตัวเลข, รวมยอดวัตถุดิบ, Wake Lock, Toast
 */
(function (global) {
  const RV = (global.RecipeVault = global.RecipeVault || {});

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * แสดงตัวเลขสัดส่วนอย่างสะอาด เช่น 2.00 -> 2, 1.50 -> 1.5, 0.333 -> 0.33
   */
  function formatQuantity(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '0';
    const rounded = Math.round(num * 100) / 100;
    return Number.isInteger(rounded) ? String(rounded) : String(rounded);
  }

  function formatDurationMMSS(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const mins = String(Math.floor(safe / 60)).padStart(2, '0');
    const secs = String(safe % 60).padStart(2, '0');
    return `${mins}:${secs}`;
  }

  /**
   * รวมยอดวัตถุดิบชนิดเดียวกัน (ชื่อ + หน่วยเดียวกัน) จากหลายเมนูใน Smart Shopping List (FR4)
   */
  function aggregateShoppingItems(selections, recipes, checkedKeys) {
    const map = new Map();

    selections.forEach((sel) => {
      const recipe = recipes.find((r) => r.id === sel.recipeId);
      if (!recipe) return;

      const ratio = sel.multiplier;
      recipe.ingredients.forEach((ing) => {
        const normalizedName = ing.name.trim().toLowerCase();
        const normalizedUnit = ing.unit.trim().toLowerCase();
        const key = `${normalizedName}__${normalizedUnit}`;
        const scaledQty = Number(ing.qty) * ratio;

        if (map.has(key)) {
          const existing = map.get(key);
          existing.qty += scaledQty;
        } else {
          map.set(key, {
            key,
            name: ing.name.trim(),
            unit: ing.unit.trim(),
            qty: scaledQty,
            checked: checkedKeys.has(key)
          });
        }
      });
    });

    return Array.from(map.values());
  }

  /**
   * สร้าง SVG Fallback แบบออฟไลน์ในกรณีรูปภาพจาก URL โหลดไม่ได้
   */
  function getFallbackImageDataUri(title) {
    const label = escapeHtml((title || 'Recipe Vault').slice(0, 26));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
      <rect width="800" height="500" fill="#f3f4f6"/>
      <text x="400" y="235" text-anchor="middle" font-family="sans-serif" font-size="48" fill="#9ca3af">🍽️</text>
      <text x="400" y="290" text-anchor="middle" font-family="sans-serif" font-size="22" fill="#4b5563">${label}</text>
    </svg>`;
    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg).replace(/'/g, '%27')}`;
  }

  function showToast(message, variant = 'default') {
    const region = document.getElementById('toastRegion');
    if (!region) return;

    const toast = document.createElement('div');
    toast.className = `toast ${variant === 'warning' ? 'toast--warning' : variant === 'error' ? 'toast--error' : ''}`;
    toast.textContent = message;
    region.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 3600);
  }

  /**
   * Wake Lock API (FR5) พร้อมรองรับกรณีเบราว์เซอร์ไม่รองรับหรือเปิดผ่าน file://
   */
  let wakeLockSentinel = null;

  async function enableWakeLock() {
    if ('wakeLock' in navigator && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
      try {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        return { active: true, mode: 'native' };
      } catch (_err) {
        return { active: true, mode: 'simulated' };
      }
    }
    return { active: true, mode: 'simulated' };
  }

  async function disableWakeLock() {
    if (wakeLockSentinel) {
      try {
        await wakeLockSentinel.release();
      } catch (_err) {
        // ignore release errors
      }
      wakeLockSentinel = null;
    }
  }

  /**
   * ส่งเสียงแจ้งเตือนเบาๆ ด้วย Web Audio API เมื่อจับเวลาในโหมดทำอาหารครบ 00:00
   */
  function playTimerBeep() {
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (_err) {
      // ignore if audio context blocked
    }
  }

  RV.Utils = {
    escapeHtml,
    formatQuantity,
    formatDurationMMSS,
    aggregateShoppingItems,
    getFallbackImageDataUri,
    showToast,
    enableWakeLock,
    disableWakeLock,
    playTimerBeep
  };
})(window);
