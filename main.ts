const fs = require('node:fs');
const path = require('node:path');

function readReceipt(filePath = path.join(__dirname, 'evidence', 'receipt.txt')) {
  const receipt = fs.readFileSync(filePath);
  if (receipt.length === 0) throw new Error('receipt is empty');
  return receipt;
}

function resolveOutputDir(value = process.env.MAKEFUN_OUTPUT_DIR) {
  return value || '/output';
}

function runOffline() {
  const receipt = readReceipt();
  const outputPath = path.join(resolveOutputDir(), 'entry.txt');
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, receipt);
  process.stdout.write(receipt);
}

if (require.main === module) {
  try {
    runOffline();
  } catch {
    process.stderr.write('Error: offline receipt output failed\n');
    process.exitCode = 1;
  }
}

module.exports = { readReceipt, resolveOutputDir, runOffline };