import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, 'src');
const UNIT_DIR = path.join(ROOT, 'tests', 'unit');

const ALLOWED_EXTENSIONS = new Set(['.astro', '.tsx', '.ts', '.css']);
const FIXTURE_EXTENSIONS = new Set(['.astro', '.tsx', '.css']);

// Yasak fiziksel yönlü Tailwind sınıfları:
// ml-, mr-, pl-, pr-, text-left, text-right (negatif ve variant ön ekleri dahil)
const FORBIDDEN_CLASS_REGEX =
  /(?:^|[\s"'`:!(])(?:-?(?:ml|mr|pl|pr)-(?:[a-z0-9[\]./%-]+)|text-(?:left|right))(?=$|[\s"'`),;])/gi;

function collectFiles(dir: string, extensions: Set<string>): string[] {
  if (!fs.existsSync(dir)) return [];
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, extensions));
    } else if (entry.isFile() && extensions.has(path.extname(entry.name))) {
      results.push(fullPath);
    }
  }
  return results;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '))
    .replace(/^\s*\/\/.*$/gm, '');
}

interface Violation {
  file: string;
  line: number;
  match: string;
}

function findViolations(filePath: string): Violation[] {
  const raw = fs.readFileSync(filePath, 'utf8');
  const cleaned = stripComments(raw);
  const lines = cleaned.split(/\r?\n/);
  const violations: Violation[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? '';
    FORBIDDEN_CLASS_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = FORBIDDEN_CLASS_REGEX.exec(line)) !== null) {
      violations.push({
        file: path.relative(ROOT, filePath),
        line: i + 1,
        match: m[0].trim(),
      });
    }
  }

  return violations;
}

test('Tailwind CSS: yalnızca logical sınıflar kullanılmalı (ml-, mr-, pl-, pr-, text-left, text-right yasak)', () => {
  const files = [
    ...collectFiles(SRC_DIR, ALLOWED_EXTENSIONS),
    ...collectFiles(UNIT_DIR, FIXTURE_EXTENSIONS),
  ];

  const allViolations: Violation[] = [];
  for (const file of files) {
    allViolations.push(...findViolations(file));
  }

  assert.equal(
    allViolations.length,
    0,
    `Yasak fiziksel yönlü Tailwind sınıfları bulundu:\n${allViolations
      .map((v) => `  - ${v.file}:${v.line} -> "${v.match}"`)
      .join('\n')}`
  );
});
