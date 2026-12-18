/**
 * state.js
 * จัดการ State จำลองทั้งหมดในหน่วยความจำ (In-Memory State Store)
 * หมายเหตุ: ไม่มีการบันทึกลง Database จริงตามข้อกำหนดของ Frontend Prototype
 */
(function (global) {
  const RV = (global.RecipeVault = global.RecipeVault || {});

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  const state = {
    // Route state
    route: { name: 'home', param: null },

    // Mock Data
    recipes: deepClone(RV.MockData.INITIAL_RECIPES),
    categories: [...RV.MockData.INITIAL_CATEGORIES],

    // Search, Filter & Pagination (FR2 & NFR4)
    filters: {
      query: '',
      category: 'ทั้งหมด',
      difficulty: 'ทั้งหมด',
      fridgeTags: [],
      sort: 'rating_desc',
      visibleLimit: 6
    },

    // Recipe Detail Scaling (FR3)
    detailServingsMap: {}, // { [recipeId]: currentServings }

    // Smart Shopping List (FR4)
    shoppingSelections: deepClone(RV.MockData.INITIAL_SHOPPING_SELECTIONS),
    shoppingCheckedKeys: new Set(['พริกจินดาแดง__เม็ด', 'กระเทียมไทย__กลีบ']),
    showCheckedItems: true,

    // Cooking Mode (FR5)
    cooking: {
      recipeId: null,
      stepIndex: 0,
      servings: 2,
      wakeLockMode: 'inactive',
      timerRemainingSec: 0,
      timerRunning: false,
      timerIntervalId: null
    },

    // Auth & Profile Session (Mock)
    currentUser: deepClone(RV.MockData.MOCK_USERS[0]),
    authMode: 'login' // 'login' | 'register'
  };

  function resetAllDemoData() {
    state.recipes = deepClone(RV.MockData.INITIAL_RECIPES);
    state.categories = [...RV.MockData.INITIAL_CATEGORIES];
    state.shoppingSelections = deepClone(RV.MockData.INITIAL_SHOPPING_SELECTIONS);
    state.shoppingCheckedKeys = new Set(['พริกจินดาแดง__เม็ด', 'กระเทียมไทย__กลีบ']);
    state.detailServingsMap = {};
    state.filters = {
      query: '',
      category: 'ทั้งหมด',
      difficulty: 'ทั้งหมด',
      fridgeTags: [],
      sort: 'rating_desc',
      visibleLimit: 6
    };
  }

  function getFilteredRecipes() {
    const q = state.filters.query.trim().toLowerCase();
    const cat = state.filters.category;
    const diff = state.filters.difficulty;
    const tags = state.filters.fridgeTags.map((t) => t.trim().toLowerCase()).filter(Boolean);

    const filtered = state.recipes.filter((recipe) => {
      if (cat !== 'ทั้งหมด' && recipe.category !== cat) return false;
      if (diff !== 'ทั้งหมด' && recipe.difficulty !== diff) return false;

      if (q) {
        const inTitle = recipe.title.toLowerCase().includes(q);
        const inIng = recipe.ingredients.some((i) => i.name.toLowerCase().includes(q));
        if (!inTitle && !inIng) return false;
      }

      if (tags.length > 0) {
        // ต้องมีวัตถุดิบตรงกับทุก Tag ของในตู้เย็น (หรืออย่างน้อยทุกคำที่เลือก)
        const ingNames = recipe.ingredients.map((i) => i.name.toLowerCase());
        const matchesAllTags = tags.every((tag) => ingNames.some((n) => n.includes(tag)));
        if (!matchesAllTags) return false;
      }

      return true;
    });

    const sorted = [...filtered];
    switch (state.filters.sort) {
      case 'time_asc':
        sorted.sort((a, b) => a.prepTime + a.cookTime - (b.prepTime + b.cookTime));
        break;
      case 'newest':
        sorted.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
        break;
      case 'title_asc':
        sorted.sort((a, b) => a.title.localeCompare(b.title, 'th'));
        break;
      case 'rating_desc':
      default:
        sorted.sort((a, b) => b.rating - a.rating);
        break;
    }

    return sorted;
  }

  function getRecipeById(id) {
    return state.recipes.find((r) => r.id === id) || null;
  }

  function getCurrentServings(recipe) {
    return state.detailServingsMap[recipe.id] || recipe.baseServings;
  }

  function setCurrentServings(recipeId, servings) {
    state.detailServingsMap[recipeId] = Math.max(1, Math.min(100, servings));
  }

  function addOrUpdateRecipe(payload, editId) {
    if (editId) {
      const idx = state.recipes.findIndex((r) => r.id === editId);
      if (idx !== -1) {
        state.recipes[idx] = {
          ...state.recipes[idx],
          ...payload
        };
        return state.recipes[idx];
      }
    }

    const newRecipe = {
      id: `rcp-demo-${Date.now()}`,
      rating: 0,
      notes: '',
      createdAt: new Date().toISOString().slice(0, 10),
      ...payload
    };
    state.recipes.unshift(newRecipe);
    return newRecipe;
  }

  function deleteRecipe(id) {
    state.recipes = state.recipes.filter((r) => r.id !== id);
    state.shoppingSelections = state.shoppingSelections.filter((s) => s.recipeId !== id);
    delete state.detailServingsMap[id];
  }

  function sendRecipeToShoppingList(recipe, currentServings) {
    const multiplier = currentServings / recipe.baseServings;
    const existing = state.shoppingSelections.find((s) => s.recipeId === recipe.id);
    if (existing) {
      existing.multiplier += multiplier;
    } else {
      state.shoppingSelections.push({ recipeId: recipe.id, multiplier });
    }
  }

  function removeShoppingSelection(recipeId) {
    state.shoppingSelections = state.shoppingSelections.filter((s) => s.recipeId !== recipeId);
  }

  function clearShoppingList() {
    state.shoppingSelections = [];
    state.shoppingCheckedKeys.clear();
  }

  function toggleShoppingItem(key) {
    if (state.shoppingCheckedKeys.has(key)) {
      state.shoppingCheckedKeys.delete(key);
    } else {
      state.shoppingCheckedKeys.add(key);
    }
  }

  RV.State = {
    data: state,
    resetAllDemoData,
    getFilteredRecipes,
    getRecipeById,
    getCurrentServings,
    setCurrentServings,
    addOrUpdateRecipe,
    deleteRecipe,
    sendRecipeToShoppingList,
    removeShoppingSelection,
    clearShoppingList,
    toggleShoppingItem
  };
})(window);
