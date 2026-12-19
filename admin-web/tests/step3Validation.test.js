import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildCustomProductId,
  validateProductForm,
} from '../src/utils/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const adminWebRoot = path.resolve(__dirname, '..');

test('validateProductForm enforces required fields and blocks duplicate product names', () => {
  const existing = [
    { productId: 'calif-wp-001', productName: 'Califnco AquaPure Pro 8-Stage RO+UV+UF' },
  ];

  const dupErrors = validateProductForm(
    {
      productName: 'califnco aquapure pro 8-stage ro+uv+uf',
      category: 'Water Purifiers',
      brand: 'Califnco',
      description: 'Clean drinking water purifier unit.',
      retailPrice: '15990',
      wholesalePrice: '11800',
      minOrderQty: '2',
      stockQuantity: '10',
      imageUrl: 'https://example.com/img.jpg',
    },
    existing,
    null
  );
  assert.ok(dupErrors.productName, 'Should block duplicate product name');

  // Editing the same product ID should allow keeping its own name
  const editOk = validateProductForm(
    {
      productName: 'Califnco AquaPure Pro 8-Stage RO+UV+UF',
      category: 'Water Purifiers',
      brand: 'Califnco',
      description: 'Clean drinking water purifier unit.',
      retailPrice: '15990',
      wholesalePrice: '11800',
      minOrderQty: '2',
      stockQuantity: '10',
      imageUrl: 'https://example.com/img.jpg',
    },
    existing,
    'calif-wp-001'
  );
  assert.equal(Object.keys(editOk).length, 0);

  // Wholesale price > retail price must fail
  const priceErrors = validateProductForm(
    {
      productName: 'Califnco New Purifier',
      category: 'Water Purifiers',
      brand: 'Califnco',
      description: 'Clean drinking water purifier unit.',
      retailPrice: '10000',
      wholesalePrice: '12000',
      minOrderQty: '2',
      stockQuantity: '10',
      imageUrl: 'https://example.com/img.jpg',
    },
    existing,
    null
  );
  assert.ok(priceErrors.wholesalePrice);

  const customId = buildCustomProductId('Califnco Mineral RO');
  assert.ok(customId.startsWith('calif-califnco-mineral-ro-'));
});

test('adminApi and pages never mutate payment verification fields or expose backend secrets', () => {
  const apiSource = fs.readFileSync(
    path.join(adminWebRoot, 'src/services/adminApi.js'),
    'utf8'
  );

  // Verify updateOrderFulfilmentStatus only sends orderStatus and updatedAt
  const match = apiSource.match(
    /export async function updateOrderFulfilmentStatus[\s\S]*?updateDoc\([\s\S]*?\{([\s\S]*?)\}\s*\)/
  );
  assert.ok(match, 'updateOrderFulfilmentStatus updateDoc call must exist');
  const updateBody = match[1];
  assert.equal(updateBody.includes('paymentStatus'), false);
  assert.equal(updateBody.includes('razorpayPaymentId'), false);
  assert.equal(updateBody.includes('amountPaid'), false);
  assert.equal(updateBody.includes('paymentVerifiedAt'), false);

  // Ensure zero private secrets inside admin-web/src
  const srcFiles = [
    'src/config/firebase.js',
    'src/context/AdminAuthContext.jsx',
    'src/services/adminApi.js',
    'src/pages/OrdersPage.jsx',
    'src/pages/ProductsPage.jsx',
    'src/pages/DealersPage.jsx',
    'src/pages/ServicesPage.jsx',
  ];
  for (const rel of srcFiles) {
    const content = fs.readFileSync(path.join(adminWebRoot, rel), 'utf8');
    assert.equal(content.includes('RAZORPAY_KEY_SECRET'), false);
    assert.equal(content.includes('firebase-admin'), false);
    assert.equal(content.includes('BEGIN PRIVATE KEY'), false);
  }

  // Verify notification endpoints are wired cleanly across order, service, and dealer updates
  assert.equal(apiSource.includes("'/api/notifications/order-status'"), true);
  assert.equal(apiSource.includes("'/api/notifications/service-status'"), true);
  assert.equal(apiSource.includes("'/api/notifications/dealer-status'"), true);
});
