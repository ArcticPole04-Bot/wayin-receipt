const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { readReceipt, resolveOutputDir } = require('../main.ts');

const root = path.join(__dirname, '..');
const main = path.join(root, 'main.ts');
const expected = fs.readFileSync(path.join(root, 'evidence', 'receipt.txt'));

 test('offline CLI writes and prints the exact evidence bytes', () => {
  const outputDir = path.join(root, '.scratch', 'basic-output');
  const result = spawnSync(process.execPath, [main], {
    cwd: root,
    env: { ...process.env, MAKEFUN_OUTPUT_DIR: outputDir },
  });
  assert.equal(result.status, 0, result.stderr.toString());
  assert.deepEqual(result.stdout, expected);
  assert.deepEqual(fs.readFileSync(path.join(outputDir, 'entry.txt')), expected);
});

test('default output directory is /output and can be overridden', () => {
  assert.equal(resolveOutputDir(undefined), '/output');
  assert.equal(resolveOutputDir('chosen'), 'chosen');
});

test('receipt input is a nonempty Buffer', () => {
  assert.ok(Buffer.isBuffer(readReceipt()));
  assert.deepEqual(readReceipt(), expected);
});