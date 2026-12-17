import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const adminWebRoot = path.resolve(__dirname, '..');

function listJsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) {
    return results;
  }
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...listJsFiles(full));
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.jsx')) {
      results.push(full);
    }
  }
  return results;
}

const FORBIDDEN_SECRET_PATTERNS = [
  'RAZORPAY_KEY_SECRET',
  'rzp_live_',
  'rzp_test_',
  'META_ACCESS_TOKEN',
  'IG_USER_ID',
  'GEMINI_API_KEY',
  'GROQ_API_KEY',
  'CLOUDINARY_UPLOAD_PRESET',
  'firebase-admin',
  'serviceAccountKey',
  'BEGIN PRIVATE KEY',
];

test('vercel.json is configured for Root Directory admin-web with SPA fallback rewrite', () => {
  const vercelCfg = JSON.parse(
    fs.readFileSync(path.join(adminWebRoot, 'vercel.json'), 'utf8')
  );
  assert.equal(vercelCfg.buildCommand, 'npm run build');
  assert.equal(vercelCfg.outputDirectory, 'dist');
  assert.ok(Array.isArray(vercelCfg.rewrites));
  assert.deepEqual(vercelCfg.rewrites[0], {
    source: '/(.*)',
    destination: '/index.html',
  });
});

test('admin-web src/ and dist/ contain zero backend, Razorpay, Meta, or service-account secrets', () => {
  const srcFiles = listJsFiles(path.join(adminWebRoot, 'src'));
  const distFiles = listJsFiles(path.join(adminWebRoot, 'dist'));

  assert.ok(srcFiles.length > 0, 'Expected source files in admin-web/src');
  assert.ok(distFiles.length > 0, 'Expected built bundle files in admin-web/dist');

  for (const file of [...srcFiles, ...distFiles]) {
    const content = fs.readFileSync(file, 'utf8');
    for (const pattern of FORBIDDEN_SECRET_PATTERNS) {
      assert.equal(
        content.includes(pattern),
        false,
        `Forbidden secret/backend marker "${pattern}" found in ${file}`
      );
    }
  }
});
