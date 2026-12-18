/**
 * app.js
 * ตัวควบคุมหลัก (Controller / Hash Router / Event Delegation / Modals / Timers)
 */
(function (global) {
  const RV = (global.RecipeVault = global.RecipeVault || {});
  const { escapeHtml, aggregateShoppingItems, showToast, enableWakeLock, disableWakeLock, formatDurationMMSS, playTimerBeep } = RV.Utils;

  // Draft States ชั่วคราวสำหรับฟอร์ม
  let recipeFormDraft = createEmptyRecipeDraft();
  let recipeFormErrors = {};
  let authDraft = { name: '', email: '', password: '', confirmPassword: '' };
  let authErrors = {};
  let categoryError = '';
  let highlightScaled = false;
  let highlightTimeout = null;
  let lastRenderedRouteKey = '';

  function createEmptyRecipeDraft() {
    const categories = RV.State.data.categories;
    return {
      id: null,
      title: '',
      category: categories[0] || 'อาหารคาว',
      difficulty: 'ง่าย',
      prepTime: 10,
      cookTime: 15,
      baseServings: 2,
      image: '',
      ingredients: [{ name: '', qty: '', unit: 'กรัม' }],
      steps: [{ text: '', timerMinutes: 0 }]
    };
  }

  /* =========================================================================
     Router & Main Render
     ========================================================================= */
  function navigate(name, param = null) {
    // หยุด Wake Lock และ Timer หากออกจากโหมดทำอาหาร
    if (RV.State.data.route.name === 'cooking' && name !== 'cooking') {
      stopCookingTimer();
      disableWakeLock();
    }

    if (name === 'add') {
      recipeFormDraft = createEmptyRecipeDraft();
      recipeFormErrors = {};
    } else if (name === 'edit' && param) {
      const existing = RV.State.getRecipeById(param);
      if (existing) {
        recipeFormDraft = JSON.parse(JSON.stringify(existing));
        recipeFormErrors = {};
      }
    }

    RV.State.data.route = { name, param };
    const hash = param ? `#${name}/${encodeURIComponent(param)}` : `#${name}`;
    if (global.location.hash !== hash) {
      history.replaceState(null, '', hash);
    }

    renderApp();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function syncRouteFromHash() {
    const raw = (global.location.hash || '#home').replace(/^#/, '');
    const [name, encodedParam] = raw.split('/');
    const valid = ['home', 'detail', 'add', 'edit', 'cooking', 'shopping', 'auth', 'profile'];
    const routeName = valid.includes(name) ? name : 'home';
    const param = encodedParam ? decodeURIComponent(encodedParam) : null;

    if (routeName === 'edit' && param) {
      const existing = RV.State.getRecipeById(param);
      if (existing) recipeFormDraft = JSON.parse(JSON.stringify(existing));
    }
    if (routeName === 'cooking' && param) {
      initCookingSession(param);
      return;
    }

    RV.State.data.route = { name: routeName, param };
    renderApp();
  }

  function renderApp() {
    const state = RV.State.data;
    const main = document.getElementById('mainContent');
    if (!main) return;

    const routeKey = `${state.route.name}:${state.route.param || ''}`;
    const isRouteChanged = routeKey !== lastRenderedRouteKey;
    lastRenderedRouteKey = routeKey;

    let html = '';
    switch (state.route.name) {
      case 'detail':
        html = RV.Views.renderDetailView(state, state.route.param, highlightScaled);
        break;
      case 'add':
      case 'edit':
        html = RV.Views.renderRecipeFormView(state, recipeFormDraft, recipeFormErrors);
        break;
      case 'cooking':
        html = RV.Views.renderCookingView(state);
        break;
      case 'shopping':
        html = RV.Views.renderShoppingView(state);
        break;
      case 'auth':
        html = RV.Views.renderAuthView(state, authDraft, authErrors);
        break;
      case 'profile':
        html = RV.Views.renderProfileView(state, categoryError);
        break;
      case 'home':
      default:
        html = RV.Views.renderHomeView(state);
        break;
    }

    main.innerHTML = isRouteChanged ? `<div class="view-stage">${html}</div>` : html;
    updateNavigationChrome();
  }

  function updateNavigationChrome() {
    const state = RV.State.data;
    const activeTab = state.route.name === 'edit' ? 'add' : state.route.name;

    // ซ่อน Bottom Nav เมื่ออยู่ในโหมดทำอาหาร (Distraction-Free ตาม FR5)
    const bottomNav = document.getElementById('bottomNav');
    if (bottomNav) {
      bottomNav.hidden = state.route.name === 'cooking';
    }

    document.querySelectorAll('[data-nav]').forEach((el) => {
      const navTarget = el.getAttribute('data-nav');
      if (el.classList.contains('bottom-nav__item') || el.classList.contains('desktop-nav__btn')) {
        el.classList.toggle('is-active', navTarget === activeTab);
      }
    });

    // อัปเดต Badge จำนวนรายการซื้อของที่ยังไม่ได้ติ๊ก
    const pendingCount = aggregateShoppingItems(
      state.shoppingSelections,
      state.recipes,
      state.shoppingCheckedKeys
    ).filter((i) => !i.checked).length;

    ['desktopShoppingBadge', 'mobileShoppingBadge'].forEach((id) => {
      const badge = document.getElementById(id);
      if (!badge) return;
      badge.hidden = pendingCount === 0;
      badge.textContent = String(pendingCount);
    });

    // อัปเดตโปรไฟล์บน Header
    const avatar = document.getElementById('headerAvatar');
    const nameEl = document.getElementById('headerUserName');
    if (avatar && nameEl && state.currentUser) {
      avatar.textContent = state.currentUser.role === 'admin' ? 'AD' : 'HC';
      nameEl.textContent = state.currentUser.role === 'admin' ? 'Admin' : 'โปรไฟล์';
    }
  }

  /* =========================================================================
     Cooking Mode Helpers (FR5)
     ========================================================================= */
  async function initCookingSession(recipeId) {
    const recipe = RV.State.getRecipeById(recipeId);
    if (!recipe) {
      navigate('home');
      return;
    }

    stopCookingTimer();
    const wakeStatus = await enableWakeLock();
    const firstTimerMin = recipe.steps[0]?.timerMinutes || 0;

    RV.State.data.cooking = {
      recipeId: recipe.id,
      stepIndex: 0,
      servings: RV.State.getCurrentServings(recipe),
      wakeLockMode: wakeStatus.mode,
      timerRemainingSec: firstTimerMin * 60,
      timerRunning: false,
      timerIntervalId: null
    };

    navigate('cooking', recipe.id);
  }

  function stopCookingTimer() {
    const c = RV.State.data.cooking;
    if (c.timerIntervalId) {
      clearInterval(c.timerIntervalId);
      c.timerIntervalId = null;
    }
    c.timerRunning = false;
  }

  function setCookingStep(newIndex) {
    const c = RV.State.data.cooking;
    const recipe = RV.State.getRecipeById(c.recipeId);
    if (!recipe) return;

    stopCookingTimer();
    c.stepIndex = Math.max(0, Math.min(recipe.steps.length - 1, newIndex));
    const timerMin = recipe.steps[c.stepIndex]?.timerMinutes || 0;
    c.timerRemainingSec = timerMin * 60;
    renderApp();
  }

  function toggleCookingTimer() {
    const c = RV.State.data.cooking;
    if (c.timerRemainingSec <= 0) return;

    if (c.timerRunning) {
      stopCookingTimer();
      renderApp();
      return;
    }

    c.timerRunning = true;
    c.timerIntervalId = setInterval(() => {
      c.timerRemainingSec -= 1;
      const displayEl = document.getElementById('cookingTimerDisplay');
      if (displayEl) {
        displayEl.textContent = formatDurationMMSS(c.timerRemainingSec);
      }

      if (c.timerRemainingSec <= 0) {
        stopCookingTimer();
        playTimerBeep();
        showToast('⏰ ครบเวลาที่ตั้งไว้สำหรับขั้นตอนนี้แล้ว!', 'warning');
        renderApp();
      }
    }, 1000);
    renderApp();
  }

  /* =========================================================================
     Modal System (Fridge Filter, Notes & Rating, Confirm Delete/Clear)
     ========================================================================= */
  function openModal({ title, bodyHtml, footerHtml }) {
    const backdrop = document.getElementById('modalBackdrop');
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    document.getElementById('modalFooter').innerHTML = footerHtml || '';
    backdrop.hidden = false;
    backdrop.setAttribute('aria-hidden', 'false');
  }

  function closeModal() {
    const backdrop = document.getElementById('modalBackdrop');
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');
  }

  function openFridgeModal() {
    const state = RV.State.data;
    const selected = new Set(state.filters.fridgeTags);

    const renderBody = () => `
      <p class="form-hint" style="margin-top:0">เลือกวัตถุดิบที่มีอยู่ในตู้เย็น หรือพิมพ์เพิ่มเพื่อค้นหาสูตรที่ทำได้ทันที</p>
      <div style="display:flex;gap:8px;margin-bottom:14px">
        <input type="text" id="fridgeCustomInput" class="form-control" placeholder="พิมพ์ชื่อวัตถุดิบ (เช่น ไข่, กะเพรา)" />
        <button type="button" class="btn btn--secondary" id="fridgeAddCustomBtn">เพิ่ม</button>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px" id="fridgeTagPool">
        ${Array.from(new Set([...RV.MockData.FRIDGE_QUICK_TAGS, ...selected]))
          .map(
            (tag) => `
            <button type="button" class="chip ${selected.has(tag) ? 'is-active' : ''}" data-modal-fridge-tag="${escapeHtml(tag)}">
              ${selected.has(tag) ? '✓ ' : '+ '}${escapeHtml(tag)}
            </button>`
          )
          .join('')}
      </div>
    `;

    openModal({
      title: '🧊 ค้นหาจากของในตู้เย็น',
      bodyHtml: renderBody(),
      footerHtml: `
        <button type="button" class="btn btn--ghost" id="modalFridgeClear">ล้างที่เลือก</button>
        <button type="button" class="btn btn--primary" id="modalFridgeApply">ค้นหาสูตรอาหาร</button>
      `
    });

    const bodyEl = document.getElementById('modalBody');
    bodyEl.onclick = (e) => {
      const tagBtn = e.target.closest('[data-modal-fridge-tag]');
      if (tagBtn) {
        const tag = tagBtn.getAttribute('data-modal-fridge-tag');
        if (selected.has(tag)) selected.delete(tag);
        else selected.add(tag);
        bodyEl.innerHTML = renderBody();
      }
      if (e.target.id === 'fridgeAddCustomBtn') {
        const input = document.getElementById('fridgeCustomInput');
        const val = (input?.value || '').trim();
        if (val) {
          selected.add(val);
          bodyEl.innerHTML = renderBody();
        }
      }
    };

    document.getElementById('modalFridgeClear').onclick = () => {
      selected.clear();
      bodyEl.innerHTML = renderBody();
    };

    document.getElementById('modalFridgeApply').onclick = () => {
      state.filters.fridgeTags = Array.from(selected);
      closeModal();
      renderApp();
    };
  }

  function openNoteAndRatingModal(recipeId, returnToDetail = false) {
    const recipe = RV.State.getRecipeById(recipeId);
    if (!recipe) return;
    let chosenRating = Math.round(recipe.rating) || 5;

    const renderStars = (val) =>
      [1, 2, 3, 4, 5]
        .map(
          (n) => `<button type="button" class="star-btn ${n <= val ? 'is-filled' : ''}" data-pick-star="${n}" aria-label="ให้ ${n} ดาว">★</button>`
        )
        .join('');

    openModal({
      title: returnToDetail ? '🎉 ทำอาหารเสร็จแล้ว! ให้คะแนนและจดโน้ต' : '📝 โน้ตส่วนตัวและคะแนน',
      bodyHtml: `
        <div class="form-group">
          <label class="form-label">คะแนนความพึงพอใจ</label>
          <div class="star-picker" id="modalStarPicker">${renderStars(chosenRating)}</div>
        </div>
        <div class="form-group" style="margin-bottom:8px">
          <label class="form-label" for="modalNoteTextarea">บันทึกส่วนตัวสำหรับครั้งถัดไป</label>
          <textarea id="modalNoteTextarea" class="form-control" placeholder="เช่น คราวหน้าลดน้ำตาลลง 1 ช้อนชา...">${escapeHtml(recipe.notes || '')}</textarea>
          <div id="modalNoteError" class="form-error" hidden></div>
        </div>
        <p class="form-hint" style="margin:0">⚠️ โหมดจำลอง: อัปเดตเฉพาะข้อมูลบนหน้าจอชั่วคราว ยังไม่บันทึกลง Database จริง</p>
      `,
      footerHtml: `
        <button type="button" class="btn btn--ghost" id="modalCancelNote">ยกเลิก</button>
        <button type="button" class="btn btn--primary" id="modalSaveNote">อัปเดต (โหมดจำลอง)</button>
      `
    });

    document.getElementById('modalStarPicker').onclick = (e) => {
      const btn = e.target.closest('[data-pick-star]');
      if (!btn) return;
      chosenRating = Number(btn.getAttribute('data-pick-star'));
      document.getElementById('modalStarPicker').innerHTML = renderStars(chosenRating);
    };

    document.getElementById('modalCancelNote').onclick = () => {
      closeModal();
      if (returnToDetail) navigate('detail', recipe.id);
    };

    document.getElementById('modalSaveNote').onclick = () => {
      const noteText = (document.getElementById('modalNoteTextarea').value || '').trim();
      if (noteText.length > 500) {
        const err = document.getElementById('modalNoteError');
        err.textContent = 'โน้ตส่วนตัวต้องไม่เกิน 500 ตัวอักษร';
        err.hidden = false;
        return;
      }

      recipe.rating = chosenRating;
      recipe.notes = noteText;
      closeModal();
      showToast('อัปเดตโน้ตและคะแนนในโหมดจำลองชั่วคราวแล้ว (ยังไม่บันทึกลงฐานข้อมูล)', 'warning');
      if (returnToDetail) navigate('detail', recipe.id);
      else renderApp();
    };
  }

  /* =========================================================================
     Form Sync Helpers (Recipe Form Draft)
     ========================================================================= */
  function syncRecipeDraftFromDom() {
    const form = document.getElementById('recipeForm');
    if (!form) return;

    const urlInput = document.getElementById('recipeImageUrl');
    if (urlInput && urlInput.value.trim()) {
      recipeFormDraft.image = urlInput.value.trim();
    }
    recipeFormDraft.title = document.getElementById('recipeTitle')?.value || '';
    recipeFormDraft.category = document.getElementById('recipeCategory')?.value || '';
    recipeFormDraft.difficulty = document.getElementById('recipeDifficulty')?.value || '';
    recipeFormDraft.prepTime = document.getElementById('recipePrepTime')?.value ?? 0;
    recipeFormDraft.cookTime = document.getElementById('recipeCookTime')?.value ?? 0;
    recipeFormDraft.baseServings = document.getElementById('recipeBaseServings')?.value ?? 1;

    form.querySelectorAll('[data-ing-field]').forEach((el) => {
      const idx = Number(el.getAttribute('data-index'));
      const field = el.getAttribute('data-ing-field');
      if (recipeFormDraft.ingredients[idx]) {
        recipeFormDraft.ingredients[idx][field] = el.value;
      }
    });

    form.querySelectorAll('[data-step-field]').forEach((el) => {
      const idx = Number(el.getAttribute('data-index'));
      const field = el.getAttribute('data-step-field');
      if (recipeFormDraft.steps[idx]) {
        recipeFormDraft.steps[idx][field] = el.value;
      }
    });
  }

  /* =========================================================================
     Event Delegation (Clicks, Inputs, Changes, Submits)
     ========================================================================= */
  function bindEvents() {
    const app = document.getElementById('app');

    // Global Click Delegation
    app.addEventListener('click', (e) => {
      const navEl = e.target.closest('[data-nav]');
      if (navEl) {
        e.preventDefault();
        navigate(navEl.getAttribute('data-nav'), navEl.getAttribute('data-param'));
        return;
      }

      const openCard = e.target.closest('[data-open-recipe]');
      if (openCard) {
        navigate('detail', openCard.getAttribute('data-open-recipe'));
        return;
      }

      const catChip = e.target.closest('[data-filter-category]');
      if (catChip) {
        RV.State.data.filters.category = catChip.getAttribute('data-filter-category');
        RV.State.data.filters.visibleLimit = 6;
        renderApp();
        return;
      }

      const removeFridge = e.target.closest('[data-remove-fridge-tag]');
      if (removeFridge) {
        const tag = removeFridge.getAttribute('data-remove-fridge-tag');
        RV.State.data.filters.fridgeTags = RV.State.data.filters.fridgeTags.filter((t) => t !== tag);
        renderApp();
        return;
      }

      const shopRow = e.target.closest('[data-toggle-shop-item]');
      if (shopRow) {
        const key = shopRow.getAttribute('data-toggle-shop-item');
        RV.State.toggleShoppingItem(key);
        renderApp();
        return;
      }

      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.getAttribute('data-action');
      const id = actionEl.getAttribute('data-id');

      switch (action) {
        case 'clear-search':
          RV.State.data.filters.query = '';
          renderApp();
          break;
        case 'clear-fridge-tags':
          RV.State.data.filters.fridgeTags = [];
          renderApp();
          break;
        case 'reset-filters':
          RV.State.data.filters.query = '';
          RV.State.data.filters.category = 'ทั้งหมด';
          RV.State.data.filters.difficulty = 'ทั้งหมด';
          RV.State.data.filters.fridgeTags = [];
          renderApp();
          break;
        case 'load-more':
          RV.State.data.filters.visibleLimit += 6;
          renderApp();
          break;
        case 'open-fridge-modal':
          openFridgeModal();
          break;
        case 'scale-servings': {
          const recipe = RV.State.getRecipeById(id);
          if (!recipe) break;
          const delta = Number(actionEl.getAttribute('data-delta'));
          const next = RV.State.getCurrentServings(recipe) + delta;
          RV.State.setCurrentServings(id, next);
          highlightScaled = true;
          clearTimeout(highlightTimeout);
          highlightTimeout = setTimeout(() => {
            highlightScaled = false;
          }, 700);
          renderApp();
          break;
        }
        case 'add-to-shopping': {
          const recipe = RV.State.getRecipeById(id);
          if (!recipe) break;
          const servings = RV.State.getCurrentServings(recipe);
          RV.State.sendRecipeToShoppingList(recipe, servings);
          updateNavigationChrome();
          showToast(`เพิ่มวัตถุดิบของ "${recipe.title}" (${servings} ที่) ลงรายการซื้อของแล้ว (โหมดจำลอง)`);
          break;
        }
        case 'confirm-delete-recipe': {
          const recipe = RV.State.getRecipeById(id);
          if (!recipe) break;
          openModal({
            title: 'ยืนยันการลบสูตรอาหาร (โหมดจำลอง)',
            bodyHtml: `<p>ต้องการลบสูตร <strong>${escapeHtml(recipe.title)}</strong> ออกจากรายการจำลองชั่วคราวหรือไม่?</p>`,
            footerHtml: `
              <button type="button" class="btn btn--ghost" id="modalCancelDel">ยกเลิก</button>
              <button type="button" class="btn btn--danger" id="modalConfirmDel">ลบชั่วคราว</button>
            `
          });
          document.getElementById('modalCancelDel').onclick = closeModal;
          document.getElementById('modalConfirmDel').onclick = () => {
            RV.State.deleteRecipe(id);
            closeModal();
            showToast('ลบสูตรออกจากข้อมูลจำลองชั่วคราวแล้ว', 'warning');
            navigate('home');
          };
          break;
        }
        case 'open-note-modal':
          openNoteAndRatingModal(id, false);
          break;
        case 'start-cooking':
          initCookingSession(id);
          break;
        case 'exit-cooking':
          navigate('detail', RV.State.data.cooking.recipeId);
          break;
        case 'cooking-prev':
          setCookingStep(RV.State.data.cooking.stepIndex - 1);
          break;
        case 'cooking-next':
          setCookingStep(RV.State.data.cooking.stepIndex + 1);
          break;
        case 'finish-cooking':
          stopCookingTimer();
          disableWakeLock();
          openNoteAndRatingModal(RV.State.data.cooking.recipeId, true);
          break;
        case 'toggle-cooking-timer':
          toggleCookingTimer();
          break;
        case 'reset-cooking-timer': {
          const c = RV.State.data.cooking;
          const r = RV.State.getRecipeById(c.recipeId);
          stopCookingTimer();
          c.timerRemainingSec = (r?.steps[c.stepIndex]?.timerMinutes || 0) * 60;
          renderApp();
          break;
        }
        case 'cancel-recipe-form':
          navigate(recipeFormDraft.id ? 'detail' : 'home', recipeFormDraft.id);
          break;
        case 'add-ingredient-row':
          syncRecipeDraftFromDom();
          recipeFormDraft.ingredients.push({ name: '', qty: '', unit: 'กรัม' });
          renderApp();
          break;
        case 'remove-ingredient-row': {
          syncRecipeDraftFromDom();
          const idx = Number(actionEl.getAttribute('data-index'));
          if (recipeFormDraft.ingredients.length > 1) {
            recipeFormDraft.ingredients.splice(idx, 1);
            renderApp();
          }
          break;
        }
        case 'add-step-row':
          syncRecipeDraftFromDom();
          recipeFormDraft.steps.push({ text: '', timerMinutes: 0 });
          renderApp();
          break;
        case 'remove-step-row': {
          syncRecipeDraftFromDom();
          const idx = Number(actionEl.getAttribute('data-index'));
          if (recipeFormDraft.steps.length > 1) {
            recipeFormDraft.steps.splice(idx, 1);
            renderApp();
          }
          break;
        }
        case 'remove-shopping-menu':
          RV.State.removeShoppingSelection(id);
          renderApp();
          break;
        case 'toggle-checked-section':
          RV.State.data.showCheckedItems = !RV.State.data.showCheckedItems;
          renderApp();
          break;
        case 'confirm-clear-shopping':
          openModal({
            title: 'ล้างรายการซื้อของทั้งหมด?',
            bodyHtml: '<p>ต้องการล้างเมนูและรายการซื้อของทั้งหมดในโหมดจำลองหรือไม่?</p>',
            footerHtml: `
              <button type="button" class="btn btn--ghost" id="modalCancelClear">ยกเลิก</button>
              <button type="button" class="btn btn--danger" id="modalConfirmClear">ล้างรายการ</button>
            `
          });
          document.getElementById('modalCancelClear').onclick = closeModal;
          document.getElementById('modalConfirmClear').onclick = () => {
            RV.State.clearShoppingList();
            closeModal();
            renderApp();
          };
          break;
        case 'switch-auth-mode':
          RV.State.data.authMode = actionEl.getAttribute('data-mode');
          authErrors = {};
          renderApp();
          break;
        case 'demo-login-role': {
          const role = actionEl.getAttribute('data-role');
          const found = RV.MockData.MOCK_USERS.find((u) => u.role === role);
          if (found) {
            RV.State.data.currentUser = JSON.parse(JSON.stringify(found));
            showToast(`สลับเป็นบัญชีจำลอง "${found.name}" แล้ว (Demo Only)`);
            navigate('profile');
          }
          break;
        }
        case 'delete-category': {
          const cat = actionEl.getAttribute('data-category');
          if (RV.State.data.categories.length > 1) {
            RV.State.data.categories = RV.State.data.categories.filter((c) => c !== cat);
            showToast(`ลบหมวดหมู่ "${cat}" ในโหมดจำลองชั่วคราวแล้ว`, 'warning');
            renderApp();
          }
          break;
        }
        case 'reset-all-demo':
          RV.State.resetAllDemoData();
          showToast('รีเซ็ตข้อมูลจำลองกลับเป็นค่าเริ่มต้นแล้ว');
          renderApp();
          break;
      }
    });

    // Keyboard Support on Recipe Cards (Enter / Space)
    app.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.hasAttribute('data-open-recipe')) {
        e.preventDefault();
        navigate('detail', e.target.getAttribute('data-open-recipe'));
      }
    });

    // Input & Change Handlers (Search, Sort, Difficulty, Image Upload)
    app.addEventListener('input', (e) => {
      if (e.target.id === 'homeSearchInput') {
        RV.State.data.filters.query = e.target.value;
        RV.State.data.filters.visibleLimit = 6;
        const container = document.getElementById('homeResultsContainer');
        if (container) {
          container.innerHTML = RV.Views.renderHomeResultsSection(RV.State.data);
        }
        const clearBtn = document.getElementById('homeSearchClearBtn');
        if (clearBtn) {
          clearBtn.hidden = !e.target.value;
        }
      }
    });

    // Global image error fallback (handles offline URLs cleanly without inline onerror)
    app.addEventListener(
      'error',
      (e) => {
        const img = e.target;
        if (img && img.tagName === 'IMG' && !img.dataset.fallbackApplied) {
          img.dataset.fallbackApplied = '1';
          const title = img.getAttribute('data-fallback-title') || img.alt || 'Recipe Vault';
          img.src = RV.Utils.getFallbackImageDataUri(title);
        }
      },
      true
    );

    app.addEventListener('change', (e) => {
      if (e.target.id === 'difficultyFilterSelect') {
        RV.State.data.filters.difficulty = e.target.value;
        RV.State.data.filters.visibleLimit = 6;
        renderApp();
      } else if (e.target.id === 'sortSelect') {
        RV.State.data.filters.sort = e.target.value;
        renderApp();
      } else if (e.target.id === 'recipeImageFile') {
        syncRecipeDraftFromDom();
        const file = e.target.files?.[0];
        const imgErr = RV.Validation.validateImageFile(file);
        if (imgErr) {
          e.target.value = '';
          recipeFormErrors.imageFile = imgErr;
          renderApp();
          return;
        }
        delete recipeFormErrors.imageFile;
        if (file) {
          const dropzone = e.target.closest('.upload-dropzone');
          const reader = new FileReader();
          reader.onload = (ev) => {
            const dataUrl = ev.target?.result || '';
            recipeFormDraft.image = dataUrl;
            // อัปเดตภาพตัวอย่างใน DOM โดยไม่ renderApp() ซ้ำ เพื่อรักษาไฟล์ใน <input type="file"> สำหรับส่งไป PHP
            if (dropzone && dataUrl) {
              const oldPreview = dropzone.querySelector('img, span:first-child');
              if (oldPreview) {
                const img = document.createElement('img');
                img.src = dataUrl;
                img.alt = 'ตัวอย่างรูปอาหาร';
                oldPreview.replaceWith(img);
              }
            }
          };
          reader.readAsDataURL(file);
        }
      }
    });

    // Form Submit Handlers (Client Validation First -> POST to PHP Form Handler)
    app.addEventListener('submit', (e) => {
      if (e.target.id === 'recipeForm') {
        syncRecipeDraftFromDom();

        const normalizedPayload = {
          title: recipeFormDraft.title.trim(),
          category: recipeFormDraft.category,
          difficulty: recipeFormDraft.difficulty,
          prepTime: Number(recipeFormDraft.prepTime),
          cookTime: Number(recipeFormDraft.cookTime),
          baseServings: Number(recipeFormDraft.baseServings),
          image: recipeFormDraft.image,
          ingredients: recipeFormDraft.ingredients.map((i) => ({
            name: (i.name || '').trim(),
            qty: Number(i.qty),
            unit: i.unit
          })),
          steps: recipeFormDraft.steps.map((s) => ({
            text: (s.text || '').trim(),
            timerMinutes: Number(s.timerMinutes || 0)
          }))
        };

        const result = RV.Validation.validateRecipeForm(normalizedPayload);
        if (!result.isValid) {
          e.preventDefault();
          recipeFormErrors = result.errors;
          renderApp();
          showToast('กรุณาตรวจสอบข้อมูลที่กรอกให้ครบถ้วนและถูกต้อง', 'error');
          const firstErr = document.querySelector('.is-invalid, .form-error');
          if (firstErr) firstErr.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }

        recipeFormErrors = {};
        // ผ่านการตรวจสอบฝั่ง Client แล้ว ปล่อยให้เบราว์เซอร์ส่งข้อมูลแบบ POST ไปยัง form-handler.php
      } else if (e.target.id === 'authForm') {
        const mode = RV.State.data.authMode;
        authDraft = {
          name: document.getElementById('authName')?.value || '',
          email: document.getElementById('authEmail')?.value || '',
          password: document.getElementById('authPassword')?.value || '',
          confirmPassword: document.getElementById('authConfirmPassword')?.value || ''
        };

        const res = RV.Validation.validateAuthForm(mode, authDraft);
        if (!res.isValid) {
          e.preventDefault();
          authErrors = res.errors;
          renderApp();
          return;
        }

        authErrors = {};
        // ผ่านการตรวจสอบฝั่ง Client แล้ว ปล่อยให้เบราว์เซอร์ส่งข้อมูลแบบ POST ไปยัง form-handler.php
      } else if (e.target.id === 'adminCategoryForm') {
        const input = document.getElementById('newCategoryInput');
        const val = (input?.value || '').trim();
        const err = RV.Validation.validateCategoryName(val, RV.State.data.categories);
        if (err) {
          e.preventDefault();
          categoryError = err;
          renderApp();
          return;
        }

        categoryError = '';
        // ผ่านการตรวจสอบฝั่ง Client แล้ว ปล่อยให้เบราว์เซอร์ส่งข้อมูลแบบ POST ไปยัง form-handler.php
      }
    });

    // Modal Backdrop & Close Button
    document.getElementById('modalCloseBtn')?.addEventListener('click', closeModal);
    document.getElementById('modalBackdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'modalBackdrop') closeModal();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    global.addEventListener('hashchange', syncRouteFromHash);
    syncRouteFromHash();
  });
})(window);
