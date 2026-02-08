import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';

const BASE_URL = 'https://api.nal.usda.gov/fdc/v1';
const CACHE_DIR = join(homedir(), '.nutrition-mcp', 'cache');
const CACHE_TTL = 24 * 60 * 60 * 1000; // 24h

function getApiKey() {
  const key = process.env.USDA_API_KEY || 'DEMO_KEY';
  return key;
}

async function cachedFetch(cacheKey, fetchFn) {
  const cachePath = join(CACHE_DIR, `${cacheKey}.json`);
  try {
    const raw = await readFile(cachePath, 'utf8');
    const cached = JSON.parse(raw);
    if (Date.now() - cached.ts < CACHE_TTL) return cached.data;
  } catch {}
  const data = await fetchFn();
  try {
    await mkdir(CACHE_DIR, { recursive: true });
    await writeFile(cachePath, JSON.stringify({ ts: Date.now(), data }));
  } catch {}
  return data;
}

async function apiGet(path) {
  const sep = path.includes('?') ? '&' : '?';
  const url = `${BASE_URL}${path}${sep}api_key=${getApiKey()}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`USDA API error ${res.status}: ${await res.text()}`);
  return res.json();
}

async function apiPost(path, body) {
  const sep = path.includes('?') ? '&' : '?';
  const url = `${BASE_URL}${path}${sep}api_key=${getApiKey()}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`USDA API error ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function searchFoods({ query, dataType, pageSize = 10, pageNumber = 1 }) {
  const body = { query, pageSize, pageNumber };
  if (dataType) body.dataType = [dataType];
  const cacheKey = `search_${Buffer.from(JSON.stringify(body)).toString('base64url')}`;
  return cachedFetch(cacheKey, () => apiPost('/foods/search', body));
}

export async function getFood(fdcId) {
  const cacheKey = `food_${fdcId}`;
  return cachedFetch(cacheKey, () => apiGet(`/food/${fdcId}`));
}

export async function getMultipleFoods(fdcIds) {
  const key = fdcIds.sort().join(',');
  const cacheKey = `multi_${Buffer.from(key).toString('base64url')}`;
  return cachedFetch(cacheKey, () => apiGet(`/foods?fdcIds=${key}`));
}
