import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID } from 'node:crypto';

const LOG_DIR = join(homedir(), '.nutrition-mcp', 'logs');

function logPath(date) {
  const ym = date.slice(0, 7); // YYYY-MM
  return join(LOG_DIR, `${ym}.json`);
}

async function readLog(date) {
  try {
    return JSON.parse(await readFile(logPath(date), 'utf8'));
  } catch {
    return [];
  }
}

async function writeLog(date, entries) {
  await mkdir(LOG_DIR, { recursive: true });
  await writeFile(logPath(date), JSON.stringify(entries, null, 2));
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export async function logEntry({ fdcId, servings = 1, servingSize, mealType, date, notes, foodName, nutrients }) {
  const d = date || today();
  const entries = await readLog(d);
  const entry = {
    id: randomUUID(),
    fdcId,
    foodName: foodName || fdcId,
    servings,
    servingSize: servingSize || null,
    mealType: mealType || 'snack',
    date: d,
    notes: notes || null,
    nutrients: nutrients || {},
    loggedAt: new Date().toISOString(),
  };
  entries.push(entry);
  await writeLog(d, entries);
  return entry;
}

export async function listEntries({ date, mealType } = {}) {
  const d = date || today();
  const entries = await readLog(d);
  const forDate = entries.filter(e => e.date === d);
  if (mealType) return forDate.filter(e => e.mealType === mealType);
  return forDate;
}

export async function deleteEntry(entryId) {
  // Search recent months
  const now = new Date();
  for (let i = 0; i < 3; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const ym = d.toISOString().slice(0, 10);
    const entries = await readLog(ym);
    const idx = entries.findIndex(e => e.id === entryId);
    if (idx !== -1) {
      const removed = entries.splice(idx, 1)[0];
      await writeLog(removed.date, entries);
      return removed;
    }
  }
  throw new Error(`Entry ${entryId} not found`);
}

export async function dailySummary(date) {
  const d = date || today();
  const entries = await listEntries({ date: d });
  const macros = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  const byMeal = {};

  for (const e of entries) {
    const s = e.servings || 1;
    const n = e.nutrients || {};
    for (const k of Object.keys(macros)) {
      macros[k] += (n[k] || 0) * s;
    }
    if (!byMeal[e.mealType]) byMeal[e.mealType] = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, items: [] };
    const m = byMeal[e.mealType];
    for (const k of Object.keys(macros)) {
      m[k] += (n[k] || 0) * s;
    }
    m.items.push(e.foodName);
  }

  return { date: d, totals: round(macros), byMeal: Object.fromEntries(Object.entries(byMeal).map(([k, v]) => [k, { ...round(v), items: v.items }])), entryCount: entries.length };
}

export async function weeklySummary(weekOf) {
  const monday = weekOf ? new Date(weekOf + 'T00:00:00') : getMonday(new Date());
  const days = [];
  const totals = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  let dayCount = 0;

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    const ds = d.toISOString().slice(0, 10);
    const summary = await dailySummary(ds);
    days.push(summary);
    if (summary.entryCount > 0) {
      dayCount++;
      for (const k of Object.keys(totals)) totals[k] += summary.totals[k];
    }
  }

  const avg = dayCount > 0
    ? round(Object.fromEntries(Object.entries(totals).map(([k, v]) => [k, v / dayCount])))
    : totals;

  return { weekOf: monday.toISOString().slice(0, 10), days, totals: round(totals), dailyAverage: avg, daysWithEntries: dayCount };
}

function getMonday(d) {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.getFullYear(), d.getMonth(), diff);
}

function round(obj) {
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 10) / 10 : v]));
}
