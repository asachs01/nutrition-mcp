import { logEntry, listEntries, deleteEntry, dailySummary, weeklySummary } from '../meal-log.js';
import { getFood } from '../usda-client.js';
import { extractMacros } from './nutrition.js';

export async function handle(params) {
  const { action } = params;

  if (action === 'log') {
    if (!params.fdcId) throw new Error('fdcId is required');
    // Fetch food to get name and nutrients
    const food = await getFood(params.fdcId);
    const macros = extractMacros(food.foodNutrients || []);
    const entry = await logEntry({
      fdcId: params.fdcId,
      servings: params.servings,
      servingSize: params.servingSize,
      mealType: params.mealType,
      date: params.date,
      notes: params.notes,
      foodName: food.description,
      nutrients: macros,
    });
    return entry;
  }

  if (action === 'list') {
    return { entries: await listEntries({ date: params.date, mealType: params.mealType }) };
  }

  if (action === 'delete') {
    if (!params.entryId) throw new Error('entryId is required');
    const removed = await deleteEntry(params.entryId);
    return { deleted: removed };
  }

  if (action === 'daily_summary') {
    return await dailySummary(params.date);
  }

  if (action === 'weekly_summary') {
    return await weeklySummary(params.weekOf);
  }

  throw new Error(`Unknown meal_log action: ${action}`);
}
