import { setTargets, getTargets, getProgress } from '../targets.js';
import { dailySummary } from '../meal-log.js';

export async function handle(params) {
  const { action } = params;

  if (action === 'set') {
    return await setTargets({
      calories: params.calories,
      protein: params.protein,
      carbs: params.carbs,
      fat: params.fat,
      fiber: params.fiber,
    });
  }

  if (action === 'get') {
    return await getTargets();
  }

  if (action === 'progress') {
    return await getProgress(dailySummary, params.date);
  }

  throw new Error(`Unknown targets action: ${action}`);
}
