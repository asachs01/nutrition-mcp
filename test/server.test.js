import { describe, it, mock, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { handle as handleNutrition, extractMacros } from '../src/tools/nutrition.js';
import { handle as handleTargets } from '../src/tools/targets.js';
import { setTargets, getTargets } from '../src/targets.js';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { tmpdir } from 'node:os';

// Mock the USDA client for nutrition tests
const mockSearchResult = {
  totalHits: 2,
  foods: [
    { fdcId: 123, description: 'Chicken breast', dataType: 'SR Legacy', brandOwner: null },
    { fdcId: 456, description: 'Chicken thigh', dataType: 'SR Legacy', brandOwner: null },
  ],
};

const mockFoodDetail = {
  fdcId: 123,
  description: 'Chicken breast, raw',
  dataType: 'SR Legacy',
  servingSize: 100,
  servingSizeUnit: 'g',
  foodNutrients: [
    { nutrient: { id: 1008, name: 'Energy', unitName: 'kcal' }, amount: 165 },
    { nutrient: { id: 1003, name: 'Protein', unitName: 'g' }, amount: 31 },
    { nutrient: { id: 1004, name: 'Total lipid (fat)', unitName: 'g' }, amount: 3.6 },
    { nutrient: { id: 1005, name: 'Carbohydrate', unitName: 'g' }, amount: 0 },
    { nutrient: { id: 1079, name: 'Fiber', unitName: 'g' }, amount: 0 },
    { nutrient: { id: 2000, name: 'Sugars', unitName: 'g' }, amount: 0 },
    { nutrient: { id: 1093, name: 'Sodium', unitName: 'mg' }, amount: 74 },
    { nutrient: { id: 1253, name: 'Cholesterol', unitName: 'mg' }, amount: 85 },
  ],
};

describe('extractMacros', () => {
  it('extracts macros from nutrient array', () => {
    const macros = extractMacros(mockFoodDetail.foodNutrients);
    assert.equal(macros.calories, 165);
    assert.equal(macros.protein, 31);
    assert.equal(macros.fat, 3.6);
    assert.equal(macros.carbs, 0);
  });

  it('handles empty array', () => {
    const macros = extractMacros([]);
    assert.deepEqual(macros, {});
  });

  it('handles null', () => {
    const macros = extractMacros(null);
    assert.deepEqual(macros, {});
  });
});

describe('nutrition tool - error handling', () => {
  it('throws on unknown action', async () => {
    await assert.rejects(() => handleNutrition({ action: 'nope' }), /Unknown nutrition action/);
  });

  it('throws on search without query', async () => {
    await assert.rejects(() => handleNutrition({ action: 'search' }), /query is required/);
  });

  it('throws on get without fdcId', async () => {
    await assert.rejects(() => handleNutrition({ action: 'get' }), /fdcId is required/);
  });

  it('throws on compare without fdcIds', async () => {
    await assert.rejects(() => handleNutrition({ action: 'compare' }), /fdcIds array is required/);
  });
});

describe('targets tool', () => {
  const targetsPath = join(homedir(), '.nutrition-mcp', 'targets.json');
  let backup;

  beforeEach(async () => {
    try { backup = await readFile(targetsPath, 'utf8'); } catch { backup = null; }
  });

  afterEach(async () => {
    if (backup) await writeFile(targetsPath, backup);
    else try { await rm(targetsPath); } catch {}
  });

  it('set and get targets', async () => {
    const result = await handleTargets({ action: 'set', calories: 2000, protein: 150, carbs: 200, fat: 70 });
    assert.equal(result.calories, 2000);
    assert.equal(result.protein, 150);

    const got = await handleTargets({ action: 'get' });
    assert.equal(got.calories, 2000);
  });

  it('throws on unknown action', async () => {
    await assert.rejects(() => handleTargets({ action: 'bad' }), /Unknown targets action/);
  });
});

describe('MCP protocol', () => {
  it('server.js is valid module', async () => {
    // Just verify it parses without throwing
    const mod = await import('../src/server.js');
    assert.ok(mod);
  });
});
