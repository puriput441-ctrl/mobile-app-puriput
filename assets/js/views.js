/**
 * views.js
 * ฟังก์ชันเรนเดอร์ HTML ของทุกหน้าจอตาม System Design Document.md และ Sitemap
 */
(function (global) {
  const RV = (global.RecipeVault = global.RecipeVault || {});
  const { escapeHtml, formatQuantity, formatDurationMMSS, aggregateShoppingItems, getFallbackImageDataUri } = RV.Utils;

  function renderStarString(rating) {
    const val = Number(rating) || 0;
    return val > 0 ? val.toFixed(1) : 'ยังไม่มีคะแนน';
  }

  /* =========================================================================
     หน้าจอที่ 1: หน้าหลักและคลังสูตรอาหาร (Home / Recipe Vault)
     ========================================================================= */
  function renderHomeResultsSection(state) {
    const filtered = RV.State.getFilteredRecipes();
    const visible = filtered.slice(0, state.filters.visibleLimit);
    const hasMore = filtered.length > visible.length;

    const cardsHtml =
      visible.length > 0
        ? `<div class="recipe-grid">
            ${visible
              .map((r, idx) => {
                const totalMin = r.prepTime + r.cookTime;
                const fallback = getFallbackImageDataUri(r.title);
                const frameNo = String(idx + 1).padStart(2, '0');
                return `
                  <article class="recipe-card" style="--card-index: ${idx}" tabindex="0" role="button" data-open-recipe="${escapeHtml(r.id)}" aria-label="ดูสูตร ${escapeHtml(r.title)}">
                    <div class="recipe-card__media">
                      <img
                        class="recipe-card__img"
                        src="${escapeHtml(r.image || fallback)}"
                        alt="${escapeHtml(r.title)}"
                        loading="lazy"
                        data-fallback-title="${escapeHtml(r.title)}"
                      />
                      <span class="recipe-card__frame-tag">NO.${frameNo} • 35MM</span>
                      <div class="recipe-card__overlay">
                        <span class="media-pill">⭐ ${renderStarString(r.rating)}</span>
                        <span class="media-pill">🕒 ${totalMin} นาที</span>
                      </div>
                    </div>
                    <div class="recipe-card__body">
                      <h3 class="recipe-card__title">${escapeHtml(r.title)}</h3>
                      <div class="recipe-card__meta">
                        หมวดหมู่: ${escapeHtml(r.category)} • ระดับ: ${escapeHtml(r.difficulty)}
                      </div>
                    </div>
                  </article>`;
              })
              .join('')}
          </div>`
        : `
          <div class="empty-state">
            <div class="empty-state__icon" aria-hidden="true">🍳</div>
            <h3 class="empty-state__title">ไม่พบสูตรอาหารที่ตรงกับเงื่อนไข</h3>
            <p class="empty-state__desc">ลองเปลี่ยนคำค้นหา หมวดหมู่ หรือล้างตัวกรองวัตถุดิบในตู้เย็น</p>
            <button type="button" class="btn btn--secondary" data-action="reset-filters">ล้างตัวกรองทั้งหมด</button>
          </div>`;

    return `
      <div class="results-bar">
        <h1 class="results-bar__count">สูตรอาหารของฉัน (${filtered.length})</h1>
        <select id="sortSelect" class="sort-select" aria-label="เรียงลำดับสูตรอาหาร">
          <option value="rating_desc" ${state.filters.sort === 'rating_desc' ? 'selected' : ''}>เรียงตาม: คะแนนสูงสุด</option>
          <option value="time_asc" ${state.filters.sort === 'time_asc' ? 'selected' : ''}>เรียงตาม: ใช้เวลาน้อยสุด</option>
          <option value="newest" ${state.filters.sort === 'newest' ? 'selected' : ''}>เรียงตาม: เพิ่มล่าสุด</option>
          <option value="title_asc" ${state.filters.sort === 'title_asc' ? 'selected' : ''}>เรียงตาม: ชื่อ ก–ฮ</option>
        </select>
      </div>

      ${cardsHtml}

      ${
        hasMore
          ? `<div class="pagination-wrap">
              <button type="button" class="btn btn--secondary" data-action="load-more">แสดงสูตรเพิ่มเติม</button>
            </div>`
          : ''
      }
    `;
  }

  function renderHomeView(state) {
    const categoryOptions = ['ทั้งหมด', ...state.categories];

    const categoryChipsHtml = categoryOptions
      .map(
        (cat) => `
        <button type="button" class="chip ${state.filters.category === cat ? 'is-active' : ''}" data-filter-category="${escapeHtml(cat)}">
          ${escapeHtml(cat)}
        </button>`
      )
      .join('');

    const activeFridgeBar =
      state.filters.fridgeTags.length > 0
        ? `
        <div class="active-fridge-tags" aria-label="วัตถุดิบในตู้เย็นที่เลือกอยู่">
          <span>🧊 กรองจากของในตู้เย็น:</span>
          ${state.filters.fridgeTags
            .map(
              (tag) => `
              <span class="badge">
                ${escapeHtml(tag)}
                <button type="button" class="btn--ghost" style="border:none;padding:0 2px;font-weight:700" data-remove-fridge-tag="${escapeHtml(tag)}" aria-label="ลบ ${escapeHtml(tag)}">×</button>
              </span>`
            )
            .join('')}
          <button type="button" class="btn btn--ghost btn--sm" data-action="clear-fridge-tags">ล้างทั้งหมด</button>
        </div>`
        : '';

    return `
      <section aria-label="หน้าหลักและคลังสูตรอาหาร">
        <div class="search-panel">
          <div class="search-input-wrap">
            <span class="search-input-wrap__icon" aria-hidden="true">🔍</span>
            <input
              type="search"
              id="homeSearchInput"
              class="form-control search-input"
              placeholder="ค้นหาชื่อเมนู หรือ วัตถุดิบ..."
              value="${escapeHtml(state.filters.query)}"
              aria-label="ค้นหาชื่อเมนูหรือวัตถุดิบ"
            />
            <button
              type="button"
              id="homeSearchClearBtn"
              class="search-clear-btn"
              data-action="clear-search"
              aria-label="ล้างคำค้นหา"
              ${state.filters.query ? '' : 'hidden'}
            >✕</button>
          </div>

          <div class="chip-row" role="tablist" aria-label="หมวดหมู่อาหาร">
            ${categoryChipsHtml}
          </div>

          <div class="filter-toolbar">
            <button
              type="button"
              class="chip fridge-btn ${state.filters.fridgeTags.length > 0 ? 'has-tags' : ''}"
              data-action="open-fridge-modal"
            >
              🧊 ค้นหาจากของในตู้เย็น ${state.filters.fridgeTags.length > 0 ? `(${state.filters.fridgeTags.length})` : ''}
            </button>

            <select id="difficultyFilterSelect" class="difficulty-select" aria-label="กรองตามระดับความยาก">
              <option value="ทั้งหมด" ${state.filters.difficulty === 'ทั้งหมด' ? 'selected' : ''}>ความยาก: ทั้งหมด</option>
              <option value="ง่าย" ${state.filters.difficulty === 'ง่าย' ? 'selected' : ''}>ง่าย</option>
              <option value="ปานกลาง" ${state.filters.difficulty === 'ปานกลาง' ? 'selected' : ''}>ปานกลาง</option>
              <option value="ยาก" ${state.filters.difficulty === 'ยาก' ? 'selected' : ''}>ยาก</option>
            </select>
          </div>

          ${activeFridgeBar}
        </div>

        <div id="homeResultsContainer">
          ${renderHomeResultsSection(state)}
        </div>
      </section>
    `;
  }

  /* =========================================================================
     หน้าจอที่ 2: หน้ารายละเอียดสูตรอาหาร (Recipe Detail)
     ========================================================================= */
  function renderDetailView(state, recipeId, highlightScaled) {
    const recipe = RV.State.getRecipeById(recipeId);
    if (!recipe) {
      return `
        <div class="narrow-container empty-state">
          <div class="empty-state__icon">🔎</div>
          <h2 class="empty-state__title">ไม่พบสูตรอาหารนี้</h2>
          <p class="empty-state__desc">สูตรอาหารอาจถูกลบออกจากข้อมูลจำลองชั่วคราวแล้ว</p>
          <button type="button" class="btn btn--primary" data-nav="home">กลับหน้าหลัก</button>
        </div>`;
    }

    const currentServings = RV.State.getCurrentServings(recipe);
    const ratio = currentServings / recipe.baseServings;
    const isModifiedServings = currentServings !== recipe.baseServings;
    const fallback = getFallbackImageDataUri(recipe.title);

    const ingredientsHtml = recipe.ingredients
      .map((ing) => {
        const scaledQty = formatQuantity(ing.qty * ratio);
        return `
          <li class="ingredient-item">
            <span>• ${escapeHtml(ing.name)}</span>
            <span class="ingredient-qty ${highlightScaled ? 'is-scaled' : ''}">
              ${scaledQty} ${escapeHtml(ing.unit)}
            </span>
          </li>`;
      })
      .join('');

    const stepsHtml = recipe.steps
      .map(
        (step, idx) => `
        <li class="step-item">
          <span class="step-item__num">${idx + 1}</span>
          <div class="step-item__content">
            <p>${escapeHtml(step.text)}</p>
            ${step.timerMinutes > 0 ? `<span class="badge">⏱️ แนะนำจับเวลา ${step.timerMinutes} นาที</span>` : ''}
          </div>
        </li>`
      )
      .join('');

    return `
      <section class="narrow-container" aria-label="รายละเอียดสูตรอาหาร">
        <div class="view-topbar">
          <button type="button" class="btn btn--ghost" data-nav="home">‹ กลับ</button>
          <div class="view-topbar__actions">
            <button type="button" class="btn btn--secondary btn--sm" data-nav="edit" data-param="${escapeHtml(recipe.id)}">✏️ แก้ไข</button>
            <button type="button" class="btn btn--danger btn--sm" data-action="confirm-delete-recipe" data-id="${escapeHtml(recipe.id)}">🗑️ ลบ</button>
          </div>
        </div>

        <div class="detail-hero">
          <img
            src="${escapeHtml(recipe.image || fallback)}"
            alt="${escapeHtml(recipe.title)}"
            data-fallback-title="${escapeHtml(recipe.title)}"
          />
          <div class="detail-hero__filmstrip">
            <span>KODAK ARCHIVE • RECIPE PRINT</span>
            <span>SERVINGS ×${currentServings}</span>
          </div>
        </div>

        <div class="detail-header">
          <h1 class="detail-title">${escapeHtml(recipe.title)}</h1>
          <button type="button" class="detail-rating-btn" data-action="open-note-modal" data-id="${escapeHtml(recipe.id)}">
            ⭐ ${renderStarString(recipe.rating)} <span class="form-hint">(แก้ไข)</span>
          </button>
        </div>

        <div class="detail-meta-bar">
          <span class="badge">🕒 เตรียม ${recipe.prepTime} น.</span>
          <span class="badge">🔥 ปรุง ${recipe.cookTime} น.</span>
          <span class="badge">📂 ${escapeHtml(recipe.category)}</span>
          <span class="badge">📊 ระดับ: ${escapeHtml(recipe.difficulty)}</span>
        </div>

        <!-- FR3: Dynamic Portion Scaler -->
        <div class="surface-card portion-bar">
          <div>
            <strong>จำนวนเสิร์ฟ</strong>
            <div class="form-hint">สูตรตั้งต้น ${recipe.baseServings} ที่ ${isModifiedServings ? '• ปรับสัดส่วนแล้ว' : ''}</div>
          </div>
          <div class="portion-stepper">
            <button type="button" class="icon-btn" data-action="scale-servings" data-delta="-1" data-id="${escapeHtml(recipe.id)}" aria-label="ลดจำนวนเสิร์ฟ">−</button>
            <span class="portion-stepper__value">${currentServings} ที่</span>
            <button type="button" class="icon-btn" data-action="scale-servings" data-delta="1" data-id="${escapeHtml(recipe.id)}" aria-label="เพิ่มจำนวนเสิร์ฟ">+</button>
          </div>
        </div>

        <!-- วัตถุดิบ + ส่งเข้ารายการซื้อของ -->
        <div class="surface-card detail-section">
          <h2 class="detail-section__title">วัตถุดิบ (สำหรับ ${currentServings} ที่)</h2>
          <ul class="ingredient-list">${ingredientsHtml}</ul>
          <button type="button" class="btn btn--secondary btn--block" data-action="add-to-shopping" data-id="${escapeHtml(recipe.id)}">
            🛒 ส่งวัตถุดิบทั้งหมดลงรายการซื้อของ
          </button>
        </div>

        <!-- ขั้นตอนการทำ -->
        <div class="surface-card detail-section">
          <h2 class="detail-section__title">ขั้นตอนการทำ (${recipe.steps.length} ขั้นตอน)</h2>
          <ol class="step-list">${stepsHtml}</ol>
        </div>

        <!-- FR6: โน้ตส่วนตัว -->
        <div class="surface-card detail-section">
          <h2 class="detail-section__title">📝 โน้ตส่วนตัวของฉัน</h2>
          <div class="note-box">
            ${recipe.notes ? `"${escapeHtml(recipe.notes)}"` : 'ยังไม่มีบันทึกส่วนตัวสำหรับเมนูนี้'}
          </div>
          <button type="button" class="btn btn--secondary btn--sm" data-action="open-note-modal" data-id="${escapeHtml(recipe.id)}">
            + เพิ่ม/แก้ไขโน้ตและคะแนน
          </button>
        </div>

        <!-- Sticky Bottom CTA: Cooking Mode -->
        <div class="sticky-cooking-cta">
          <button type="button" class="btn btn--primary btn--lg btn--block" data-action="start-cooking" data-id="${escapeHtml(recipe.id)}">
            👨‍🍳 เริ่มโหมดทำอาหาร (Cooking Mode)
          </button>
        </div>
      </section>
    `;
  }

  /* =========================================================================
     หน้าจอที่ 3: หน้าเพิ่ม / แก้ไขสูตรอาหาร (Add / Edit Recipe)
     ========================================================================= */
  function renderRecipeFormView(state, formDraft, errors) {
    const isEdit = Boolean(formDraft.id);
    const unitOptions = RV.MockData.INGREDIENT_UNITS;

    const ingredientsHtml = formDraft.ingredients
      .map((ing, idx) => {
        const rowErr = (errors.ingredients && errors.ingredients[idx]) || {};
        return `
          <div class="dynamic-row" data-ing-index="${idx}">
            <div>
              <input
                type="text"
                name="ingredients[${idx}][name]"
                class="form-control ${rowErr.name ? 'is-invalid' : ''}"
                placeholder="ชื่อวัตถุดิบ (เช่น อกไก่)"
                data-ing-field="name"
                data-index="${idx}"
                value="${escapeHtml(ing.name)}"
              />
              ${rowErr.name ? `<div class="form-error">${escapeHtml(rowErr.name)}</div>` : ''}
            </div>
            <div>
              <input
                type="number"
                step="any"
                min="0.01"
                name="ingredients[${idx}][qty]"
                class="form-control ${rowErr.qty ? 'is-invalid' : ''}"
                placeholder="ปริมาณ"
                data-ing-field="qty"
                data-index="${idx}"
                value="${escapeHtml(ing.qty)}"
              />
              ${rowErr.qty ? `<div class="form-error">${escapeHtml(rowErr.qty)}</div>` : ''}
            </div>
            <div>
              <select name="ingredients[${idx}][unit]" class="form-control ${rowErr.unit ? 'is-invalid' : ''}" data-ing-field="unit" data-index="${idx}">
                ${unitOptions
                  .map((u) => `<option value="${escapeHtml(u)}" ${ing.unit === u ? 'selected' : ''}>${escapeHtml(u)}</option>`)
                  .join('')}
              </select>
              ${rowErr.unit ? `<div class="form-error">${escapeHtml(rowErr.unit)}</div>` : ''}
            </div>
            <button
              type="button"
              class="icon-btn"
              data-action="remove-ingredient-row"
              data-index="${idx}"
              aria-label="ลบวัตถุดิบแถวที่ ${idx + 1}"
              ${formDraft.ingredients.length <= 1 ? 'disabled' : ''}
            >✕</button>
          </div>`;
      })
      .join('');

    const stepsHtml = formDraft.steps
      .map((step, idx) => {
        const rowErr = (errors.steps && errors.steps[idx]) || {};
        return `
          <div class="step-builder-card" data-step-index="${idx}">
            <div class="step-builder-card__head">
              <strong>ขั้นตอนที่ ${idx + 1}</strong>
              <button
                type="button"
                class="btn btn--ghost btn--sm"
                data-action="remove-step-row"
                data-index="${idx}"
                ${formDraft.steps.length <= 1 ? 'disabled' : ''}
              >ลบ</button>
            </div>
            <div class="form-group" style="margin-bottom:8px">
              <textarea
                name="steps[${idx}][text]"
                class="form-control ${rowErr.text ? 'is-invalid' : ''}"
                placeholder="อธิบายขั้นตอนที่ ${idx + 1}..."
                data-step-field="text"
                data-index="${idx}"
              >${escapeHtml(step.text)}</textarea>
              ${rowErr.text ? `<div class="form-error">${escapeHtml(rowErr.text)}</div>` : ''}
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <label class="form-hint" for="stepTimer-${idx}">⏱️ จับเวลา (ถ้ามี):</label>
              <input
                id="stepTimer-${idx}"
                name="steps[${idx}][timerMinutes]"
                type="number"
                min="0"
                max="600"
                class="form-control ${rowErr.timerMinutes ? 'is-invalid' : ''}"
                style="width:92px;min-height:36px"
                data-step-field="timerMinutes"
                data-index="${idx}"
                value="${escapeHtml(step.timerMinutes)}"
              />
              <span class="form-hint">นาที</span>
            </div>
            ${rowErr.timerMinutes ? `<div class="form-error">${escapeHtml(rowErr.timerMinutes)}</div>` : ''}
          </div>`;
      })
      .join('');

    return `
      <section class="narrow-container" aria-label="${isEdit ? 'แก้ไขสูตรอาหาร' : 'เพิ่มสูตรอาหารใหม่'}">
        <form id="recipeForm" action="form-handler.php" method="POST" enctype="multipart/form-data" novalidate>
          <input type="hidden" name="form_type" value="recipe" />
          <input type="hidden" name="recipe_id" value="${escapeHtml(formDraft.id || '')}" />
          <div class="view-topbar">
            <button type="button" class="btn btn--ghost" data-action="cancel-recipe-form">ยกเลิก</button>
            <h1 class="view-topbar__title">${isEdit ? 'แก้ไขสูตรอาหาร' : 'เพิ่มสูตรอาหารใหม่'}</h1>
            <button type="submit" class="btn btn--primary btn--sm">บันทึก (จำลอง)</button>
          </div>

          <div class="surface-card detail-section" style="background: var(--color-warning-bg); border-color: #fde68a;">
            <div class="form-hint" style="color: var(--color-warning); font-weight: 600;">
              ⚠️ โหมดจำลอง Frontend: การกดบันทึกจะตรวจสอบ Validation และอัปเดตเฉพาะ State ชั่วคราวบนหน้าจอเท่านั้น (ยังไม่บันทึกลง Database จริง)
            </div>
          </div>

          <!-- อัปโหลดรูปภาพ -->
          <label class="upload-dropzone" for="recipeImageFile">
            ${
              formDraft.image
                ? `<img src="${escapeHtml(formDraft.image)}" alt="ตัวอย่างรูปอาหาร" />`
                : `<span style="font-size:2rem;margin-bottom:6px">📷</span>`
            }
            <strong>แตะเพื่ออัปโหลดรูปภาพอาหาร (JPG, PNG, WebP ไม่เกิน 5MB)</strong>
            <span class="form-hint">หรือระบุลิงก์รูปภาพด้านล่าง</span>
            <input type="file" id="recipeImageFile" name="image_file" accept="image/*" hidden />
          </label>
          ${errors.imageFile ? `<div class="form-error" style="margin-bottom:12px">${escapeHtml(errors.imageFile)}</div>` : ''}

          <div class="surface-card detail-section">
            <div class="form-group">
              <label class="form-label" for="recipeImageUrl">ลิงก์รูปภาพ (ไม่บังคับ)</label>
              <input
                type="url"
                id="recipeImageUrl"
                name="image_url"
                class="form-control"
                placeholder="https://images.unsplash.com/..."
                value="${formDraft.image && !formDraft.image.startsWith('data:') ? escapeHtml(formDraft.image) : ''}"
              />
            </div>

            <div class="form-group">
              <label class="form-label" for="recipeTitle">ชื่อเมนู <span class="required">*</span></label>
              <input
                type="text"
                id="recipeTitle"
                name="title"
                class="form-control ${errors.title ? 'is-invalid' : ''}"
                placeholder="ระบุชื่อเมนูอาหาร..."
                value="${escapeHtml(formDraft.title)}"
              />
              ${errors.title ? `<div class="form-error">${escapeHtml(errors.title)}</div>` : ''}
            </div>

            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label" for="recipeCategory">หมวดหมู่ <span class="required">*</span></label>
                <select id="recipeCategory" name="category" class="form-control ${errors.category ? 'is-invalid' : ''}">
                  ${state.categories
                    .map((c) => `<option value="${escapeHtml(c)}" ${formDraft.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`)
                    .join('')}
                </select>
                ${errors.category ? `<div class="form-error">${escapeHtml(errors.category)}</div>` : ''}
              </div>

              <div class="form-group">
                <label class="form-label" for="recipeDifficulty">ระดับความยาก <span class="required">*</span></label>
                <select id="recipeDifficulty" name="difficulty" class="form-control ${errors.difficulty ? 'is-invalid' : ''}">
                  ${['ง่าย', 'ปานกลาง', 'ยาก']
                    .map((d) => `<option value="${d}" ${formDraft.difficulty === d ? 'selected' : ''}>${d}</option>`)
                    .join('')}
                </select>
                ${errors.difficulty ? `<div class="form-error">${escapeHtml(errors.difficulty)}</div>` : ''}
              </div>
            </div>

            <div class="form-grid-2">
              <div class="form-group">
                <label class="form-label" for="recipePrepTime">เวลาเตรียม (นาที)</label>
                <input
                  type="number"
                  id="recipePrepTime"
                  name="prep_time"
                  min="0"
                  class="form-control ${errors.prepTime ? 'is-invalid' : ''}"
                  value="${escapeHtml(formDraft.prepTime)}"
                />
                ${errors.prepTime ? `<div class="form-error">${escapeHtml(errors.prepTime)}</div>` : ''}
              </div>

              <div class="form-group">
                <label class="form-label" for="recipeCookTime">เวลาปรุง (นาที)</label>
                <input
                  type="number"
                  id="recipeCookTime"
                  name="cook_time"
                  min="0"
                  class="form-control ${errors.cookTime ? 'is-invalid' : ''}"
                  value="${escapeHtml(formDraft.cookTime)}"
                />
                ${errors.cookTime ? `<div class="form-error">${escapeHtml(errors.cookTime)}</div>` : ''}
              </div>
            </div>

            <div class="form-group" style="margin-bottom:0">
              <label class="form-label" for="recipeBaseServings">จำนวนเสิร์ฟเริ่มต้น (ที่) <span class="required">*</span></label>
              <input
                type="number"
                id="recipeBaseServings"
                name="base_servings"
                min="1"
                class="form-control ${errors.baseServings ? 'is-invalid' : ''}"
                value="${escapeHtml(formDraft.baseServings)}"
              />
              ${errors.baseServings ? `<div class="form-error">${escapeHtml(errors.baseServings)}</div>` : ''}
            </div>
          </div>

          <!-- วัตถุดิบแยกส่วน -->
          <div class="surface-card detail-section">
            <h2 class="detail-section__title">รายการวัตถุดิบ <span class="required">*</span></h2>
            <p class="form-hint" style="margin-top:-8px;margin-bottom:12px">แยกชื่อ ปริมาณ และหน่วย เพื่อคำนวณสัดส่วนเสิร์ฟและรวมยอดรายการซื้อของอัตโนมัติ</p>
            ${errors.ingredientsGlobal ? `<div class="form-error" style="margin-bottom:8px">${escapeHtml(errors.ingredientsGlobal)}</div>` : ''}
            <div id="ingredientRows">${ingredientsHtml}</div>
            <button type="button" class="btn btn--secondary btn--block" data-action="add-ingredient-row">+ เพิ่มรายการวัตถุดิบ</button>
          </div>

          <!-- ขั้นตอนการทำ -->
          <div class="surface-card detail-section">
            <h2 class="detail-section__title">ขั้นตอนการทำ <span class="required">*</span></h2>
            ${errors.stepsGlobal ? `<div class="form-error" style="margin-bottom:8px">${escapeHtml(errors.stepsGlobal)}</div>` : ''}
            <div id="stepRows">${stepsHtml}</div>
            <button type="button" class="btn btn--secondary btn--block" data-action="add-step-row">+ เพิ่มขั้นตอนถัดไป</button>
          </div>

          <button type="submit" class="btn btn--primary btn--lg btn--block">
            ${isEdit ? 'อัปเดตสูตรอาหาร (โหมดจำลอง)' : 'เพิ่มสูตรอาหารเข้าคลังจำลอง'}
          </button>
        </form>
      </section>
    `;
  }

  /* =========================================================================
     หน้าจอที่ 4: โหมดทำอาหาร (Cooking Mode - Distraction-Free)
     ========================================================================= */
  function renderCookingView(state) {
    const { cooking } = state;
    const recipe = RV.State.getRecipeById(cooking.recipeId);
    if (!recipe || !recipe.steps.length) {
      return `
        <div class="narrow-container empty-state">
          <h2>ไม่พบข้อมูลสำหรับโหมดทำอาหาร</h2>
          <button type="button" class="btn btn--primary" data-nav="home">กลับหน้าหลัก</button>
        </div>`;
    }

    const totalSteps = recipe.steps.length;
    const currentStep = recipe.steps[cooking.stepIndex];
    const progressPct = Math.round(((cooking.stepIndex + 1) / totalSteps) * 100);
    const isFirst = cooking.stepIndex === 0;
    const isLast = cooking.stepIndex === totalSteps - 1;
    const hasTimer = Number(currentStep.timerMinutes) > 0;

    return `
      <section class="narrow-container cooking-screen" aria-label="โหมดทำอาหาร">
        <div>
          <div class="cooking-top">
            <button type="button" class="btn btn--secondary btn--sm" data-action="exit-cooking">✕ ออกจากโหมดทำอาหาร</button>
            <span class="wakelock-pill" title="ป้องกันหน้าจอดับอัตโนมัติระหว่างทำอาหาร">
              ☀️ จอไม่ดับ ${cooking.wakeLockMode === 'native' ? '(Wake Lock)' : '(โหมดจำลอง)'}
            </span>
          </div>

          <div class="cooking-progress-wrap">
            <div class="cooking-progress-meta">
              <span>${escapeHtml(recipe.title)} (สำหรับ ${cooking.servings} ที่)</span>
              <span>ขั้นตอนที่ ${cooking.stepIndex + 1} จาก ${totalSteps} (${progressPct}%)</span>
            </div>
            <div class="progress-bar" role="progressbar" aria-valuenow="${progressPct}" aria-valuemin="0" aria-valuemax="100">
              <div class="progress-bar__fill" style="width: ${progressPct}%"></div>
            </div>
          </div>
        </div>

        <div class="cooking-stage">
          <div class="cooking-stage__step-label">ขั้นตอนที่ ${cooking.stepIndex + 1}</div>
          <p class="cooking-stage__instruction">"${escapeHtml(currentStep.text)}"</p>

          ${
            hasTimer
              ? `
              <div class="timer-box ${cooking.timerRunning ? 'is-running' : ''}">
                <div class="form-hint">⏱️ ตัวจับเวลาสำหรับขั้นตอนนี้ (${currentStep.timerMinutes} นาที)</div>
                <div id="cookingTimerDisplay" class="timer-box__display">${formatDurationMMSS(cooking.timerRemainingSec)}</div>
                <div class="timer-box__actions">
                  <button type="button" class="btn btn--primary" data-action="toggle-cooking-timer">
                    ${cooking.timerRunning ? '⏸ พัก' : '▶ เริ่มจับเวลา'}
                  </button>
                  <button type="button" class="btn btn--secondary" data-action="reset-cooking-timer">↺ รีเซ็ต</button>
                </div>
              </div>`
              : ''
          }
        </div>

        <div class="cooking-controls">
          <button type="button" class="btn btn--secondary" data-action="cooking-prev" ${isFirst ? 'disabled' : ''}>
            ⬅️ ย้อนกลับ
          </button>
          ${
            isLast
              ? `<button type="button" class="btn btn--primary" data-action="finish-cooking">✅ เสร็จสิ้นการทำอาหาร</button>`
              : `<button type="button" class="btn btn--primary" data-action="cooking-next">ขั้นตอนถัดไป ➡️</button>`
          }
        </div>
      </section>
    `;
  }

  /* =========================================================================
     หน้าจอที่ 5: รายการซื้อของอัจฉริยะ (Smart Shopping List)
     ========================================================================= */
  function renderShoppingView(state) {
    const items = aggregateShoppingItems(state.shoppingSelections, state.recipes, state.shoppingCheckedKeys);
    const pendingItems = items.filter((i) => !i.checked);
    const checkedItems = items.filter((i) => i.checked);

    const chipsHtml = state.shoppingSelections
      .map((sel) => {
        const r = RV.State.getRecipeById(sel.recipeId);
        if (!r) return '';
        return `
          <span class="shopping-chip">
            ${escapeHtml(r.title)} ×${formatQuantity(sel.multiplier)}
            <button type="button" data-action="remove-shopping-menu" data-id="${escapeHtml(r.id)}" aria-label="ลบเมนู ${escapeHtml(r.title)}">✕</button>
          </span>`;
      })
      .join('');

    const contentHtml =
      items.length === 0
        ? `
          <div class="empty-state">
            <div class="empty-state__icon">🛒</div>
            <h2 class="empty-state__title">รายการซื้อของยังว่างอยู่</h2>
            <p class="empty-state__desc">เปิดสูตรอาหารที่ต้องการ แล้วกด "ส่งวัตถุดิบทั้งหมดลงรายการซื้อของ" ระบบจะรวมยอดให้อัตโนมัติ</p>
            <button type="button" class="btn btn--primary" data-nav="home">เลือกดูสูตรอาหาร</button>
          </div>`
        : `
          <div style="margin-bottom: 12px;">
            <div class="form-hint" style="margin-bottom:6px">เมนูที่เลือกไว้ (${state.shoppingSelections.length}):</div>
            <div class="shopping-recipe-chips">${chipsHtml}</div>
          </div>

          <div class="surface-card detail-section">
            <h2 class="detail-section__title">รายการที่ต้องซื้อ (${pendingItems.length} รายการ)</h2>
            ${
              pendingItems.length > 0
                ? `<ul class="checklist">
                    ${pendingItems
                      .map(
                        (item) => `
                        <li class="checklist-item" data-toggle-shop-item="${escapeHtml(item.key)}">
                          <span class="checklist-item__left">
                            <input type="checkbox" class="checklist-item__checkbox" aria-label="เลือก ${escapeHtml(item.name)}" />
                            <span class="checklist-item__name">${escapeHtml(item.name)}</span>
                          </span>
                          <strong class="checklist-item__qty">${formatQuantity(item.qty)} ${escapeHtml(item.unit)}</strong>
                        </li>`
                      )
                      .join('')}
                  </ul>`
                : `<p class="form-hint" style="margin:0">🎉 เยี่ยมเลย! ซื้อวัตถุดิบครบทุกรายการแล้ว</p>`
            }
          </div>

          ${
            checkedItems.length > 0
              ? `
              <div class="surface-card detail-section">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:${state.showCheckedItems ? '8px' : '0'}">
                  <h2 class="detail-section__title" style="margin:0">ซื้อแล้ว (${checkedItems.length} รายการ)</h2>
                  <button type="button" class="btn btn--ghost btn--sm" data-action="toggle-checked-section">
                    ${state.showCheckedItems ? 'ซ่อน ▴' : 'แสดง ▾'}
                  </button>
                </div>
                ${
                  state.showCheckedItems
                    ? `<ul class="checklist">
                        ${checkedItems
                          .map(
                            (item) => `
                            <li class="checklist-item is-checked" data-toggle-shop-item="${escapeHtml(item.key)}">
                              <span class="checklist-item__left">
                                <input type="checkbox" class="checklist-item__checkbox" checked aria-label="ยกเลิก ${escapeHtml(item.name)}" />
                                <span class="checklist-item__name">${escapeHtml(item.name)}</span>
                              </span>
                              <span class="checklist-item__qty">${formatQuantity(item.qty)} ${escapeHtml(item.unit)}</span>
                            </li>`
                          )
                          .join('')}
                      </ul>`
                    : ''
                }
              </div>`
              : ''
          }
        `;

    return `
      <section class="narrow-container" aria-label="รายการซื้อของอัจฉริยะ">
        <div class="view-topbar">
          <h1 class="view-topbar__title">รายการซื้อของของฉัน</h1>
          ${
            items.length > 0
              ? `<button type="button" class="btn btn--danger btn--sm" data-action="confirm-clear-shopping">ล้างรายการ</button>`
              : ''
          }
        </div>
        ${contentHtml}
      </section>
    `;
  }

  /* =========================================================================
     หน้าจอที่ 6: หน้าเข้าสู่ระบบ / สมัครสมาชิก (Auth - ตาม Sitemap)
     ========================================================================= */
  function renderAuthView(state, authDraft, errors) {
    const mode = state.authMode;
    return `
      <section class="narrow-container" aria-label="เข้าสู่ระบบหรือสมัครสมาชิก">
        <div class="surface-card auth-card">
          <div style="text-align:center;margin-bottom:16px">
            <div style="font-size:2rem">🍳</div>
            <h1 style="margin:4px 0 4px;font-size:1.35rem">Recipe Vault Account</h1>
            <p class="form-hint" style="margin:0">โหมดจำลอง UI และ Validation (ยังไม่เชื่อมต่อ Server Auth จริง)</p>
          </div>

          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${mode === 'login' ? 'is-active' : ''}" data-action="switch-auth-mode" data-mode="login">เข้าสู่ระบบ</button>
            <button type="button" class="tab-btn ${mode === 'register' ? 'is-active' : ''}" data-action="switch-auth-mode" data-mode="register">สมัครสมาชิก</button>
          </div>

          <form id="authForm" action="form-handler.php" method="POST" novalidate>
            <input type="hidden" name="form_type" value="auth" />
            <input type="hidden" name="auth_mode" value="${escapeHtml(mode)}" />
            ${
              mode === 'register'
                ? `
                <div class="form-group">
                  <label class="form-label" for="authName">ชื่อที่แสดง <span class="required">*</span></label>
                  <input type="text" id="authName" name="name" class="form-control ${errors.name ? 'is-invalid' : ''}" placeholder="เช่น เชฟต้น" value="${escapeHtml(authDraft.name || '')}" />
                  ${errors.name ? `<div class="form-error">${escapeHtml(errors.name)}</div>` : ''}
                </div>`
                : ''
            }

            <div class="form-group">
              <label class="form-label" for="authEmail">อีเมล <span class="required">*</span></label>
              <input type="email" id="authEmail" name="email" class="form-control ${errors.email ? 'is-invalid' : ''}" placeholder="name@example.com" value="${escapeHtml(authDraft.email || '')}" />
              ${errors.email ? `<div class="form-error">${escapeHtml(errors.email)}</div>` : ''}
            </div>

            <div class="form-group">
              <label class="form-label" for="authPassword">รหัสผ่าน (อย่างน้อย 6 ตัวอักษร) <span class="required">*</span></label>
              <input type="password" id="authPassword" name="password" class="form-control ${errors.password ? 'is-invalid' : ''}" placeholder="••••••" value="${escapeHtml(authDraft.password || '')}" />
              ${errors.password ? `<div class="form-error">${escapeHtml(errors.password)}</div>` : ''}
            </div>

            ${
              mode === 'register'
                ? `
                <div class="form-group">
                  <label class="form-label" for="authConfirmPassword">ยืนยันรหัสผ่าน <span class="required">*</span></label>
                  <input type="password" id="authConfirmPassword" name="confirm_password" class="form-control ${errors.confirmPassword ? 'is-invalid' : ''}" placeholder="••••••" value="${escapeHtml(authDraft.confirmPassword || '')}" />
                  ${errors.confirmPassword ? `<div class="form-error">${escapeHtml(errors.confirmPassword)}</div>` : ''}
                </div>`
                : ''
            }

            <button type="submit" class="btn btn--primary btn--block">
              ${mode === 'login' ? 'เข้าสู่ระบบ (โหมดจำลอง)' : 'สมัครสมาชิก (โหมดจำลอง)'}
            </button>
          </form>

          <hr style="border:none;border-top:1px solid var(--color-border);margin:20px 0" />
          <div class="form-hint" style="margin-bottom:8px;text-align:center">สลับบัญชีจำลองด่วนสำหรับทดสอบสิทธิ์:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <button type="button" class="btn btn--secondary btn--sm" data-action="demo-login-role" data-role="user">👤 Home Cook</button>
            <button type="button" class="btn btn--secondary btn--sm" data-action="demo-login-role" data-role="admin">🛡️ Admin</button>
          </div>
        </div>
      </section>
    `;
  }

  /* =========================================================================
     หน้าจอที่ 7: โปรไฟล์และการตั้งค่า + จัดการหมวดหมู่ (Admin Only)
     ========================================================================= */
  function renderProfileView(state, catError) {
    const user = state.currentUser;
    const isAdmin = user && user.role === 'admin';
    const pendingShoppingCount = aggregateShoppingItems(
      state.shoppingSelections,
      state.recipes,
      state.shoppingCheckedKeys
    ).filter((i) => !i.checked).length;

    return `
      <section class="narrow-container" aria-label="โปรไฟล์และการตั้งค่า">
        <div class="view-topbar">
          <button type="button" class="btn btn--ghost" data-nav="home">‹ หน้าหลัก</button>
          <h1 class="view-topbar__title">โปรไฟล์และการตั้งค่า</h1>
          <button type="button" class="btn btn--secondary btn--sm" data-nav="auth">สลับบัญชี</button>
        </div>

        <div class="surface-card detail-section">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;">
            <div>
              <h2 style="margin:0 0 4px;font-size:1.2rem">${escapeHtml(user.name)}</h2>
              <div class="form-hint">${escapeHtml(user.email)} • ${escapeHtml(user.roleLabel)}</div>
            </div>
            <span class="badge ${isAdmin ? 'badge--success' : ''}">${isAdmin ? '🛡️ Admin Role' : '👤 Home Cook'}</span>
          </div>
        </div>

        <div class="form-grid-2" style="margin-bottom:16px">
          <div class="surface-card detail-section" style="margin:0">
            <div class="form-hint">สูตรอาหารในคลังจำลอง</div>
            <div style="font-size:1.6rem;font-weight:700">${state.recipes.length} สูตร</div>
          </div>
          <div class="surface-card detail-section" style="margin:0">
            <div class="form-hint">รายการซื้อของที่รอซื้อ</div>
            <div style="font-size:1.6rem;font-weight:700">${pendingShoppingCount} รายการ</div>
          </div>
        </div>

        <!-- Admin Only: จัดการหมวดหมู่หลัก (ตาม Sitemap) -->
        ${
          isAdmin
            ? `
            <div class="surface-card detail-section admin-box">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <h2 class="detail-section__title" style="margin:0">🛡️ จัดการหมวดหมู่หลัก (Admin Only)</h2>
                <span class="badge badge--demo">Mock State</span>
              </div>
              <p class="form-hint" style="margin-top:0">เพิ่มหรือลบหมวดหมู่สำหรับหน้าคลังสูตรอาหารและฟอร์มเพิ่มสูตร (ทำงานเฉพาะในหน่วยความจำ)</p>

              <form id="adminCategoryForm" action="form-handler.php" method="POST" style="display:flex;gap:8px;margin-bottom:8px" novalidate>
                <input type="hidden" name="form_type" value="category" />
                <input type="text" id="newCategoryInput" name="category_name" class="form-control ${catError ? 'is-invalid' : ''}" placeholder="ชื่อหมวดหมู่ใหม่ (เช่น อาหารคลีน)" />
                <button type="submit" class="btn btn--primary">เพิ่ม</button>
              </form>
              ${catError ? `<div class="form-error" style="margin-bottom:10px">${escapeHtml(catError)}</div>` : ''}

              <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
                ${state.categories
                  .map(
                    (c) => `
                    <span class="shopping-chip">
                      ${escapeHtml(c)}
                      ${
                        state.categories.length > 1
                          ? `<button type="button" data-action="delete-category" data-category="${escapeHtml(c)}" aria-label="ลบหมวดหมู่ ${escapeHtml(c)}">✕</button>`
                          : ''
                      }
                    </span>`
                  )
                  .join('')}
              </div>
            </div>`
            : `
            <div class="surface-card detail-section">
              <h2 class="detail-section__title">สิทธิ์ผู้ดูแลระบบ (Admin)</h2>
              <p class="form-hint">บัญชีปัจจุบันเป็น Home Cook หากต้องการทดสอบหน้าจอ "จัดการหมวดหมู่หลัก (Admin Only)" สามารถสลับเป็นบัญชี Admin จำลองได้</p>
              <button type="button" class="btn btn--secondary btn--sm" data-action="demo-login-role" data-role="admin">สลับเป็น Admin จำลอง</button>
            </div>`
        }

        <div class="surface-card detail-section">
          <h2 class="detail-section__title">การจัดการข้อมูลจำลอง (Prototype)</h2>
          <p class="form-hint">ระบบนี้ยังไม่มี PHP และ Database จริง การรีเซ็ตจะคืนค่าสูตรและรายการซื้อของกลับเป็นชุดเริ่มต้น</p>
          <button type="button" class="btn btn--secondary" data-action="reset-all-demo">↺ รีเซ็ตข้อมูลจำลองทั้งหมด</button>
        </div>
      </section>
    `;
  }

  RV.Views = {
    renderHomeView,
    renderHomeResultsSection,
    renderDetailView,
    renderRecipeFormView,
    renderCookingView,
    renderShoppingView,
    renderAuthView,
    renderProfileView
  };
})(window);
