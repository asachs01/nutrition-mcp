import { searchFoods, getFood, getMultipleFoods } from '../usda-client.js';

const NUTRIENT_IDS = {
  calories: 1008, protein: 1003, fat: 1004, carbs: 1005,
  fiber: 1079, sugar: 2000, sodium: 1093, cholesterol: 1253,
};

function extractMacros(nutrients) {
  const result = {};
  if (!nutrients) return result;
  for (const [name, id] of Object.entries(NUTRIENT_IDS)) {
    const n = nutrients.find(n => n.nutrientId === id || n.nutrient?.id === id);
    if (n) result[name] = Math.round((n.amount ?? n.value ?? 0) * 10) / 10;
  }
  return result;
}

export async function handle(params) {
  const { action } = params;

  if (action === 'search') {
    if (!params.query) throw new Error('query is required');
    const data = await searchFoods({
      query: params.query,
      dataType: params.dataType,
      pageSize: params.pageSize || 10,
      pageNumber: params.pageNumber || 1,
    });
    const foods = (data.foods || []).map(f => ({
      fdcId: String(f.fdcId),
      name: f.description,
      dataType: f.dataType,
      brandOwner: f.brandOwner || null,
    }));
    return { totalHits: data.totalHits, foods };
  }

  if (action === 'get') {
    if (!params.fdcId) throw new Error('fdcId is required');
    const food = await getFood(params.fdcId);
    const nutrients = food.foodNutrients || [];
    const macros = extractMacros(nutrients);
    const allNutrients = nutrients.map(n => ({
      name: n.nutrient?.name || n.nutrientName,
      amount: Math.round((n.amount ?? n.value ?? 0) * 10) / 10,
      unit: n.nutrient?.unitName || n.unitName || '',
    })).filter(n => n.name);
    return {
      fdcId: String(food.fdcId),
      name: food.description,
      dataType: food.dataType,
      brandOwner: food.brandOwner || null,
      servingSize: food.servingSize || null,
      servingSizeUnit: food.servingSizeUnit || null,
      macros,
      allNutrients,
    };
  }

  if (action === 'compare') {
    if (!params.fdcIds || !params.fdcIds.length) throw new Error('fdcIds array is required');
    const foods = await getMultipleFoods(params.fdcIds);
    const comparison = (Array.isArray(foods) ? foods : [foods]).map(f => {
      const macros = extractMacros(f.foodNutrients || []);
      return { fdcId: String(f.fdcId), name: f.description, macros };
    });
    return { comparison };
  }

  throw new Error(`Unknown nutrition action: ${action}`);
}

export { extractMacros };
