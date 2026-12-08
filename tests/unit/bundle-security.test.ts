import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const PUBLIC_DIR = path.join(ROOT, 'public');
const ISLANDS_DIR = path.join(SRC_DIR, 'islands');
const COMPONENTS_DIR = path.join(SRC_DIR, 'components');
const DIST_CLIENT_DIR = path.join(ROOT, 'dist', 'client');

const SOURCE_EXTENSIONS = new Set(['.astro', '.tsx', '.ts', '.js', '.mjs', '.css', '.html', '.svg']);
const CLIENT_BUNDLE_TEXT_EXTENSIONS = new Set([
  '.js',
  '.mjs',
  '.cjs',
  '.css',
  '.html',
  '.svg',
  '.json',
  '.webmanifest',
  '.txt',
  '.map',
]);

function collectFiles(dir: string, allowedExts: Set<string>): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, allowedExts));
    } else if (entry.isFile() && allowedExts.has(path.extname(entry.name).toLowerCase())) {
      results.push(fullPath);
    }
  }
  return results;
}

function findMatches(files: string[], pattern: RegExp): string[] {
  const hits: string[] = [];
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    pattern.lastIndex = 0;
    if (pattern.test(content)) {
      hits.push(path.relative(ROOT, file));
    }
  }
  return hits;
}

test('bundle-security: zero Google Fonts links or @import references in src/ and public/', () => {
  const files = [
    ...collectFiles(SRC_DIR, SOURCE_EXTENSIONS),
    ...collectFiles(PUBLIC_DIR, SOURCE_EXTENSIONS),
  ];
  const googleFontsHits = findMatches(files, /fonts\.(?:googleapis|gstatic)\.com/i);
  assert.deepEqual(
    googleFontsHits,
    [],
    `Google Fonts references found in: ${googleFontsHits.join(', ')}`
  );
});

test('bundle-security: zero Motion / Framer Motion imports in src/', () => {
  const files = collectFiles(SRC_DIR, SOURCE_EXTENSIONS);
  const motionHits = findMatches(
    files,
    /(?:from\s+['"](?:framer-motion|motion(?:\/[^'"]*)?)['"]|require\(\s*['"](?:framer-motion|motion(?:\/[^'"]*)?)['"]\s*\)|import\(\s*['"](?:framer-motion|motion(?:\/[^'"]*)?)['"]\s*\))/i
  );
  assert.deepEqual(
    motionHits,
    [],
    `Motion / Framer Motion imports found in: ${motionHits.join(', ')}`
  );
});

test('bundle-security: zero service_role key references in client islands, components, and public scripts', () => {
  const clientFiles = [
    ...collectFiles(ISLANDS_DIR, SOURCE_EXTENSIONS),
    ...collectFiles(COMPONENTS_DIR, SOURCE_EXTENSIONS),
    ...collectFiles(PUBLIC_DIR, SOURCE_EXTENSIONS),
  ];

  const keyHits = findMatches(
    clientFiles,
    /(?:PUBLIC_SUPABASE_SERVICE_ROLE|SUPABASE_SERVICE_ROLE_KEY|service_role)/i
  );
  assert.deepEqual(
    keyHits,
    [],
    `Service role reference found in client/component/public code: ${keyHits.join(', ')}`
  );
});

test('bundle-security: zero Astro.locals.runtime.env usages in src/', () => {
  const files = collectFiles(SRC_DIR, SOURCE_EXTENSIONS);
  const runtimeEnvHits = findMatches(files, /Astro\.locals\.runtime\.env\b/);
  assert.deepEqual(
    runtimeEnvHits,
    [],
    `Forbidden Astro.locals.runtime.env usage found in: ${runtimeEnvHits.join(', ')}`
  );
});

test('bundle-security: built dist/client/ contains zero service_role leaks or Google Fonts', (t) => {
  const distExists = fs.existsSync(DIST_CLIENT_DIR);
  if (process.env.REQUIRE_DIST_CHECK === '1') {
    assert.ok(distExists, 'REQUIRE_DIST_CHECK=1 requires dist/client/ to exist after build');
  } else if (!distExists) {
    t.skip('dist/client/ not present yet (run npm run build or set REQUIRE_DIST_CHECK=1)');
    return;
  }

  const bundleFiles = collectFiles(DIST_CLIENT_DIR, CLIENT_BUNDLE_TEXT_EXTENSIONS);
  assert.ok(bundleFiles.length > 0, 'Expected built assets in dist/client/');

  const secretKeyHits = findMatches(
    bundleFiles,
    /(?:PUBLIC_SUPABASE_SERVICE_ROLE|SUPABASE_SERVICE_ROLE_KEY|service_role)/i
  );
  assert.deepEqual(
    secretKeyHits,
    [],
    `Service role leak detected in dist/client/: ${secretKeyHits.join(', ')}`
  );

  const googleFontHits = findMatches(bundleFiles, /fonts\.(?:googleapis|gstatic)\.com/i);
  assert.deepEqual(
    googleFontHits,
    [],
    `Google Fonts reference detected in dist/client/: ${googleFontHits.join(', ')}`
  );
});
