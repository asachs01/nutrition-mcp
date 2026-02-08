#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { handle as handleNutrition } from './tools/nutrition.js';
import { handle as handleMealLog } from './tools/meal-log.js';
import { handle as handleTargets } from './tools/targets.js';

const TOOLS = [
  {
    name: 'nutrition',
    description: 'Search USDA FoodData Central, get nutrition details, or compare foods. Actions: search, get, compare.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['search', 'get', 'compare'], description: 'Action to perform' },
        query: { type: 'string', description: 'Search query (for search action)' },
        dataType: { type: 'string', enum: ['Foundation', 'SR Legacy', 'Branded', 'Survey'], description: 'Filter by data type' },
        pageSize: { type: 'number', description: 'Results per page (default 10)' },
        pageNumber: { type: 'number', description: 'Page number (default 1)' },
        fdcId: { type: 'string', description: 'FDC ID (for get action)' },
        fdcIds: { type: 'array', items: { type: 'string' }, description: 'FDC IDs (for compare action)' },
      },
      required: ['action'],
    },
  },
  {
    name: 'meal_log',
    description: 'Log meals, view daily/weekly summaries, manage food diary. Actions: log, list, delete, daily_summary, weekly_summary.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['log', 'list', 'delete', 'daily_summary', 'weekly_summary'], description: 'Action to perform' },
        fdcId: { type: 'string', description: 'FDC ID of food to log' },
        servings: { type: 'number', description: 'Number of servings (default 1)' },
        servingSize: { type: 'string', description: 'Serving size description' },
        mealType: { type: 'string', enum: ['breakfast', 'lunch', 'dinner', 'snack'], description: 'Meal type' },
        date: { type: 'string', description: 'Date (YYYY-MM-DD, default today)' },
        notes: { type: 'string', description: 'Optional notes' },
        entryId: { type: 'string', description: 'Entry ID (for delete action)' },
        weekOf: { type: 'string', description: 'Monday of week (YYYY-MM-DD, for weekly_summary)' },
      },
      required: ['action'],
    },
  },
  {
    name: 'targets',
    description: 'Set and track daily macro nutrient targets. Actions: set, get, progress.',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['set', 'get', 'progress'], description: 'Action to perform' },
        calories: { type: 'number', description: 'Daily calorie target' },
        protein: { type: 'number', description: 'Daily protein target (grams)' },
        carbs: { type: 'number', description: 'Daily carbs target (grams)' },
        fat: { type: 'number', description: 'Daily fat target (grams)' },
        fiber: { type: 'number', description: 'Daily fiber target (grams)' },
        date: { type: 'string', description: 'Date (YYYY-MM-DD, for progress)' },
      },
      required: ['action'],
    },
  },
];

const handlers = {
  nutrition: handleNutrition,
  meal_log: handleMealLog,
  targets: handleTargets,
};

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

async function handleMessage(msg) {
  const { method, id, params } = msg;

  if (method === 'initialize') {
    return send({ jsonrpc: '2.0', id, result: {
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'nutrition-mcp', version: '1.0.0' },
    }});
  }

  if (method === 'notifications/initialized') return;

  if (method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }

  if (method === 'tools/call') {
    const { name, arguments: args } = params;
    const handler = handlers[name];
    if (!handler) {
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true } });
    }
    try {
      const result = await handler(args || {});
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] } });
    } catch (err) {
      return send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true } });
    }
  }

  // Unknown method
  send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
}

const rl = createInterface({ input: process.stdin });
rl.on('line', (line) => {
  try {
    handleMessage(JSON.parse(line));
  } catch (err) {
    process.stderr.write(`Parse error: ${err.message}\n`);
  }
});
