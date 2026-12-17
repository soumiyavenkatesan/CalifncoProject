import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEED_PRODUCTS } from '../../src/data/seedCatalogData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const automationDir = path.resolve(__dirname, '..');

function csvEscape(value) {
  const str = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function formatKeyFeatures(specifications) {
  if (!specifications || typeof specifications !== 'object') {
    return '';
  }
  return Object.entries(specifications)
    .map(([key, val]) => {
      const label = key
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (s) => s.toUpperCase())
        .trim();
      return `${label}: ${val}`;
    })
    .join(' | ');
}

function getScheduledDateIst(offsetDays) {
  const now = new Date();
  const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  istNow.setUTCDate(istNow.getUTCDate() + offsetDays);
  const y = istNow.getUTCFullYear();
  const m = String(istNow.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istNow.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const productHeaders = [
  'Product ID',
  'Product name',
  'Product category',
  'Product description',
  'Product price',
  'Product image URL',
  'Key features',
  'Instagram posting status',
  'Scheduled posting date',
  'Published Instagram URL',
];

const productRows = SEED_PRODUCTS.map((product, index) => [
  product.productId,
  product.productName,
  product.category,
  product.description,
  `INR ${Number(product.retailPrice).toLocaleString('en-IN')}`,
  product.imageUrl,
  formatKeyFeatures(product.specifications),
  'Pending',
  getScheduledDateIst(index),
  '',
]);

const productsCsv = [
  productHeaders.map(csvEscape).join(','),
  ...productRows.map((row) => row.map(csvEscape).join(',')),
].join('\n');

const productsOutPath = path.join(automationDir, 'califnco_instagram_products.csv');
fs.writeFileSync(productsOutPath, productsCsv, 'utf8');

const logHeaders = [
  'Product ID',
  'Product name',
  'Date and time',
  'Generated caption',
  'Image URL',
  'Publishing status',
  'Instagram post ID',
  'Instagram post URL',
  'Error message',
];

const logOutPath = path.join(automationDir, 'califnco_posting_log_headers.csv');
fs.writeFileSync(logOutPath, `${logHeaders.map(csvEscape).join(',')}\n`, 'utf8');

console.log(`Generated ${SEED_PRODUCTS.length} products -> ${productsOutPath}`);
console.log(`Generated log template -> ${logOutPath}`);
