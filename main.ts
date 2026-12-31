const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');

class CliError extends Error {}

function readReceipt(filePath = path.join(__dirname, 'evidence', 'receipt.txt')) {
  let receipt: Buffer;
  try {
    receipt = fs.readFileSync(filePath);
  } catch {
    throw new CliError('receipt is missing or unreadable');
  }
  if (receipt.length === 0) throw new CliError('receipt is empty');
  return receipt;
}

function resolveOutputDir(value?: string) {
  return value || '/output';
}

function runOffline(filePath?: string, outputDir = process.env.MAKEFUN_OUTPUT_DIR) {
  const receipt = readReceipt(filePath);
  const outputPath = path.join(resolveOutputDir(outputDir), 'entry.txt');
  try {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, receipt);
  } catch {
    throw new CliError('cannot write receipt output');
  }
  process.stdout.write(receipt);
}

function parseLiveArgs(args: string[]) {
  const usage = 'Usage: node main.ts [--live <candidate-url> [--key-file <path>]]';
  let values;
  try {
    ({ values } = parseArgs({ args, options: {
      live: { type: 'string', multiple: true },
      'key-file': { type: 'string', multiple: true },
    } }));
  } catch {
    throw new CliError('invalid argument or unknown option. ' + usage);
  }
  const files = values['key-file'];
  if (values.live?.length !== 1 || (files && (files.length !== 1 || !files[0].trim()))) {
    throw new CliError(usage);
  }
  return { candidate: values.live[0], keyFile: files?.[0] };
}

function httpsUrl(value: unknown, label: string) {
  const url = typeof value === 'string' && /^https:\/\//i.test(value) && !/[\s\\#]/.test(value)
    ? URL.parse(value) : null;
  if (!url || url.username || url.password) {
    throw new CliError('invalid ' + label + ' HTTPS URL');
  }
  return url;
}

function checkCandidate(candidate: string) {
  const url = httpsUrl(candidate, 'candidate');
  const disabled = /adk\.dev\.?(?::\d+)?\/+integrations/i;
  let decoded;
  try {
    // Unwrap nested percent escapes before checking the normalized URL.
    decoded = decodeURIComponent(url.href.replace(/%(?:25)+(?=[0-9a-f]{2})/gi, '%'));
  } catch {
    throw new CliError('invalid candidate URL encoding');
  }
  if (disabled.test(candidate) || disabled.test(decoded)) {
    throw new CliError('disabled candidate page');
  }
}

function readKey(env: NodeJS.ProcessEnv, keyFile?: string) {
  let key = env.WAYIN_KEY;
  if (keyFile) {
    if (key !== undefined) throw new CliError('choose only one of WAYIN_KEY and --key-file');
    try {
      key = fs.readFileSync(keyFile, 'utf8');
    } catch {
      throw new CliError('cannot read key file');
    }
  }
  key = key?.trim();
  if (!key || /\s/.test(key)) throw new CliError('missing or invalid WAYIN_KEY or key file');
  return key;
}

const mask = '[REDACTED]';
const credential = /^(?:key|auth|jwt|signature)$|(?:api|private|access|wayin|auth|signing|client)key|token|secret|password|passwd|passphrase|credential|authorization|cookie|session|bearer/i;

function redact(value: unknown, key = ''): unknown {
  function clean(text: string) {
    return (key ? text.replaceAll(key, mask) : text)
      .replace(/(?:https?:)?\/\/[^\s"'<>]+/gi, mask)
      .replace(/\bbearer\s+\S+/gi, mask)
      .replace(/(?:token|secret|key|password|passphrase|signature)[=/:]\s*[^\s&]+/gi, mask);
  }
  if (typeof value === 'string') return clean(value);
  if (Array.isArray(value)) return value.map(item => redact(item, key));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([name, item]) => [
      clean(name), credential.test(name.replace(/[^a-z0-9]/gi, '')) ? mask : redact(item, key),
    ]));
  }
  return value;
}

async function runLive(args: string[], env: NodeJS.ProcessEnv, send: typeof fetch) {
  const { candidate, keyFile } = parseLiveArgs(args);
  checkCandidate(candidate);
  const endpoint = httpsUrl(env.WAYIN_STEP1_URL, 'WAYIN_STEP1_URL');
  const key = readKey(env, keyFile);
  const { request } = require('./evidence/step1_haystack.json');
  const { answer } = require('./evidence/wayin_step2_response.json');

  async function post(step: number, url: URL, body: object) {
    let response;
    try {
      response = await send(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify(body),
      });
    } catch {
      throw new CliError('step ' + step + ' request failed');
    }
    if (!response.ok || response.redirected) throw new CliError('step ' + step + ' HTTP failure');
    try {
      return await response.json();
    } catch {
      throw new CliError('step ' + step + ' returned invalid JSON');
    }
  }

  const first = await post(1, endpoint, { ...request, address: candidate });
  const next = first?.now_answer;
  if (next?.method !== 'POST') throw new CliError('invalid step 1 answer instruction');
  const target = httpsUrl(next.url, 'step 2 answer');
  if (target.origin !== endpoint.origin) throw new CliError('cross-origin step 2 answer refused');
  const result = await post(2, target, { answer });
  if (typeof result?.the_receipt !== 'string' || !result.the_receipt.trim()) {
    throw new CliError('missing step 2 receipt');
  }
  return redact(result, key);
}

async function main(args: string[]) {
  if (!args.length) return runOffline();
  const result = await runLive(args, process.env, fetch);
  process.stdout.write(JSON.stringify(result) + '\n');
}

if (require.main === module) {
  function fail(error: unknown) {
    const message = error instanceof CliError ? error.message : 'receipt processing failed';
    process.stderr.write('Error: ' + message + '\n');
    process.exitCode = 1;
  }
  process.stdout.on('error', fail);
  main(process.argv.slice(2)).catch(fail);
}

module.exports = { readReceipt, resolveOutputDir, runOffline, redact, runLive };
