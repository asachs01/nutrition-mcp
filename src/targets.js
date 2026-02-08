import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { homedir } from 'node:os';

const TARGETS_PATH = join(homedir(), '.nutrition-mcp', 'targets.json');

async function read() {
  try {
    return JSON.parse(await readFile(TARGETS_PATH, 'utf8'));
  } catch {
    return null;
  }
}

async function write(targets) {
  await mkdir(dirname(TARGETS_PATH), { recursive: true });
  await writeFile(TARGETS_PATH, JSON.stringify(targets, null, 2));
}

export async function setTargets({ calories, protein, carbs, fat, fiber }) {
  const existing = (await read()) || {};
  const targets = {
    calories: calories ?? existing.calories ?? null,
    protein: protein ?? existing.protein ?? null,
    carbs: carbs ?? existing.carbs ?? null,
    fat: fat ?? existing.fat ?? null,
    fiber: fiber ?? existing.fiber ?? null,
    updatedAt: new Date().toISOString(),
  };
  await write(targets);
  return targets;
}

export async function getTargets() {
  const t = await read();
  if (!t) return { error: 'No targets set. Use targets/set to configure daily macro targets.' };
  return t;
}

export async function getProgress(dailySummaryFn, date) {
  const targets = await read();
  if (!targets) return { error: 'No targets set.' };
  const summary = await dailySummaryFn(date);
  const progress = {};
  for (const k of ['calories', 'protein', 'carbs', 'fat', 'fiber']) {
    if (targets[k] != null) {
      const consumed = summary.totals[k] || 0;
      progress[k] = {
        target: targets[k],
        consumed: Math.round(consumed * 10) / 10,
        remaining: Math.round((targets[k] - consumed) * 10) / 10,
        percent: Math.round((consumed / targets[k]) * 1000) / 10,
      };
    }
  }
  return { date: summary.date, progress, entryCount: summary.entryCount };
}
