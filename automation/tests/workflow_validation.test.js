import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_PRODUCTS } from '../../src/data/seedCatalogData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const automationDir = path.resolve(__dirname, '..');

test('califnco_instagram_products.csv matches all 52 verified catalog products', () => {
  const csvPath = path.join(automationDir, 'califnco_instagram_products.csv');
  const content = fs.readFileSync(csvPath, 'utf8').trim();
  const lines = content.split(/\r?\n/);

  assert.equal(lines.length, SEED_PRODUCTS.length + 1); // header + 52 products
  assert.ok(lines[0].includes('Product ID'));
  assert.ok(lines[0].includes('Instagram posting status'));
  assert.ok(lines[0].includes('Published Instagram URL'));

  for (const product of SEED_PRODUCTS) {
    assert.ok(
      content.includes(product.productId),
      `Missing productId ${product.productId} in CSV`
    );
    assert.ok(
      product.imageUrl.startsWith('https://'),
      `Non-HTTPS image URL for ${product.productId}`
    );
  }
});

test('califnco-daily-instagram-workflow.json is valid, scheduled at 10 AM IST, and contains zero secrets', () => {
  const wfPath = path.join(automationDir, 'califnco-daily-instagram-workflow.json');
  const raw = fs.readFileSync(wfPath, 'utf8');
  const wf = JSON.parse(raw);

  assert.equal(wf.settings.timezone, 'Asia/Kolkata');

  const scheduleNode = wf.nodes.find((n) => n.id === 'schedule-trigger-10am-ist');
  assert.ok(scheduleNode, 'Schedule trigger node missing');
  assert.equal(scheduleNode.parameters.rule.interval[0].triggerAtHour, 10);
  assert.equal(scheduleNode.parameters.rule.interval[0].triggerAtMinute, 0);

  // Zero hardcoded secrets
  assert.equal(raw.includes('AIzaSy'), false);
  assert.equal(raw.includes('EAA'), false);
  assert.equal(raw.includes('gsk_'), false);
});
