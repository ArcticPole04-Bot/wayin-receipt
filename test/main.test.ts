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

const { randomUUID } = require('node:crypto');
const { redact, runLive, runOffline } = require('../main.ts');
const first = require('../evidence/step1_haystack.json');
const second = require('../evidence/wayin_step2_response.json');
fs.mkdirSync(path.join(root, '.scratch'), { recursive: true });
const scratch = fs.mkdtempSync(path.join(root, '.scratch', 'checks-'));
const candidate = 'https://candidate.invalid/page';
const endpoint = 'https://api.invalid/first';
const next = 'https://api.invalid/second';
const live = ['--live', candidate];

function cli(args: string[], output: string, env = {}) {
  return spawnSync(process.execPath, [main, ...args], {
    cwd: scratch,
    env: { ...process.env, WAYIN_KEY: '', WAYIN_STEP1_URL: '', MAKEFUN_OUTPUT_DIR: output, ...env },
    encoding: 'utf8',
  });
}

test('default target is /output/entry.txt and the environment overrides it outside the repo', () => {
  assert.equal(path.posix.join(resolveOutputDir(''), 'entry.txt'), '/output/entry.txt');
  assert.equal(expected.length, 347);
  const output = path.join(scratch, 'nested', 'out');
  const result = cli([], output);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(Buffer.from(result.stdout), expected);
  assert.deepEqual(fs.readFileSync(path.join(output, 'entry.txt')), expected);
});

test('offline mode never calls fetch', (t) => {
  const fake = t.mock.method(globalThis, 'fetch', () => { throw Error('unexpected fetch'); });
  const mkdir = t.mock.method(fs, 'mkdirSync', () => {});
  const write = t.mock.method(fs, 'writeFileSync', () => {});
  const stdout = t.mock.method(process.stdout, 'write', () => true);
  runOffline(undefined, '');
  stdout.mock.restore();
  assert.equal(fake.mock.callCount(), 0);
  assert.equal(mkdir.mock.calls[0].arguments[0], path.normalize('/output'));
  assert.deepEqual(write.mock.calls[0].arguments, [path.join('/output', 'entry.txt'), expected]);
  assert.deepEqual(stdout.mock.calls[0].arguments[0], expected);
});

test('missing and empty receipts fail before creating an output directory', () => {
  const missing = path.join(scratch, 'missing');
  const empty = path.join(scratch, 'empty');
  const output = path.join(scratch, 'rejected');
  fs.writeFileSync(empty, '');
  assert.throws(() => runOffline(missing, output), /receipt.*(missing|read)/i);
  assert.throws(() => runOffline(empty, output), /receipt is empty/i);
  assert.equal(fs.existsSync(output), false);
});

test('invalid CLI options fail without echoing values or producing output', () => {
  const output = path.join(scratch, 'invalid');
  for (const args of [
    ['--unknown'], ['unexpected'], ['--live'], ['--key-file', 'file'],
    [...live, '--live', candidate], [...live, '--key-file'],
    [...live, '--key-file', 'one', '--key-file', 'two'],
    [...live, '--key-file', ''], [...live, '--unsupported'],
  ]) {
    const result = cli(args, output);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /usage|option|argument/i);
    assert.equal(result.stderr.includes(candidate), false);
    assert.equal(result.stdout, '');
  }
  assert.equal(fs.existsSync(output), false);
});

test('invalid and disabled candidate pages fail at the CLI before live configuration', () => {
  const invalid = ['bad', 'http://candidate.invalid', 'https://user@candidate.invalid'];
  const disabled = [
    'https://adk.dev/integrations', 'https://ADK.dev:443/a/../%69ntegrations/',
    'https://adk.dev./integrations?q=1', 'https://candidate.invalid/?next=adk.dev%2Fintegrations',
    'https://adk.dev/integrations/../other', 'https://adk.dev/%2569ntegrations',
  ];
  for (const page of [...invalid, ...disabled]) {
    const result = cli(['--live', page], path.join(scratch, 'forbidden'));
    assert.equal(result.status, 1);
    assert.match(result.stderr, disabled.includes(page) ? /disabled candidate/i : /invalid candidate/i);
    assert.equal(result.stderr.includes(page), false);
    assert.equal(result.stdout, '');
  }
});

test('filesystem errors give a safe, nonzero CLI failure', () => {
  const result = cli([], main);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /output/i);
  assert.equal(result.stderr.includes(main), false);
  assert.equal(result.stdout, '');
});

test('redaction keeps scores and receipts while masking nested credentials, links and echoes', () => {
  const secret = randomUUID();
  const input = {
    score: 82, the_receipt: 'kept', ok: true, other: null,
    nested: [{ Authorization: secret, 'x-api-key': secret, access_token: secret,
      WAYIN_KEY: secret, 'x-wayin-key': secret, auth_key: secret, signing_key: secret, passphrase: secret,
      clientSecret: secret, password: secret, cookie: secret, credentials: { value: secret } }],
    note: 'value ' + ['Bearer', secret].join(' '),
    link: 'see https://example.invalid/check?token=' + secret,
    path: 'https://example.invalid/token/' + secret,
  };
  const clean = redact(input);
  assert.equal(JSON.stringify(clean).includes(secret), false);
  for (const name of Object.keys(input.nested[0])) assert.equal(clean.nested[0][name], '[REDACTED]');
  assert.equal(clean.score, 82);
  assert.equal(clean.the_receipt, 'kept');
  assert.equal(clean.ok, true);
  assert.equal(clean.other, null);
  assert.ok(input.nested[0].password === secret);
  assert.equal(JSON.stringify(redact({ [secret]: 'echo ' + secret }, secret)).includes(secret), false);
});

function challenge(url = next, method = 'POST') {
  return Response.json({ now_answer: { method, url } });
}

test('live mode sends exactly two same-origin JSON POSTs and returns only redacted results', async () => {
  const key = randomUUID();
  let count = 0;
  const clean = await runLive(live, { WAYIN_STEP1_URL: endpoint, WAYIN_KEY: key }, async (url, init) => {
    count++;
    assert.equal(String(url), count === 1 ? endpoint : next);
    assert.equal(init.method, 'POST');
    assert.equal(init.redirect, 'error');
    const headers = new Headers(init.headers);
    assert.equal(headers.get('content-type'), 'application/json');
    assert.ok(headers.get('authorization') === ['Bearer', key].join(' '));
    assert.deepEqual(JSON.parse(init.body), count === 1
      ? { ...first.request, address: candidate } : { answer: second.answer });
    return count === 1 ? challenge() : Response.json({ ...second.response, echo: key, token: key });
  });
  assert.equal(count, 2);
  assert.equal(clean.score, 82);
  assert.equal(clean.the_receipt, expected.toString());
  assert.equal(JSON.stringify(clean).includes(key), false);
});

test('key file is read only for live mode and trimmed in memory', async (t) => {
  const key = randomUUID();
  const read = fs.readFileSync;
  t.mock.method(fs, 'readFileSync', (file, ...args) => file === 'key-path' ? key + '\n' : read(file, ...args));
  const clean = await runLive([...live, '--key-file', 'key-path'], { WAYIN_STEP1_URL: endpoint }, async (url, init) => {
    assert.ok(new Headers(init.headers).get('authorization') === ['Bearer', key].join(' '));
    return String(url) === endpoint ? challenge() : Response.json(second.response);
  });
  assert.equal(clean.score, 82);
});

test('invalid configuration, missing or conflicting credentials never reach transport', async () => {
  let calls = 0;
  const send = () => { calls++; throw Error('unexpected fetch'); };
  const env = { WAYIN_STEP1_URL: endpoint, WAYIN_KEY: randomUUID() };
  for (const url of ['', 'bad', 'http://api.invalid', 'https://user@api.invalid', endpoint + '#x']) {
    await assert.rejects(runLive(live, { ...env, WAYIN_STEP1_URL: url }, send), /WAYIN_STEP1_URL/);
  }
  for (const key of [undefined, '', '  ', 'a\nb']) {
    await assert.rejects(runLive(live, { ...env, WAYIN_KEY: key }, send), /key/i);
  }
  const args = [...live, '--key-file', path.join(scratch, 'no-key-file')];
  await assert.rejects(runLive(args, env, send), /both|one|conflict/i);
  await assert.rejects(runLive(args, { WAYIN_STEP1_URL: endpoint }, send), /key file/i);
  assert.equal(calls, 0);
});

test('invalid, insecure or cross-origin answer instructions stop after one POST', async () => {
  const env = { WAYIN_STEP1_URL: endpoint, WAYIN_KEY: randomUUID() };
  for (const response of [
    Response.json({}), challenge(next, 'GET'), challenge('bad'), challenge('http://api.invalid/path'),
    challenge('https://api.invalid.other.invalid'), challenge('https://api.invalid:8443'),
    challenge('https://user@api.invalid/path'), challenge(next + '#fragment'),
  ]) {
    let calls = 0;
    await assert.rejects(runLive(live, env, async () => { calls++; return response; }), /answer|step 2/i);
    assert.equal(calls, 1);
  }
});

test('both steps contain network, redirect, HTTP, JSON and response errors without exposing secrets', async () => {
  const key = randomUUID();
  for (const step of [1, 2]) {
    for (const fail of [
      () => { throw Error(key); },
      () => Response.redirect(next), () => new Response(key, { status: 403 }),
      () => new Response(key), () => Response.json(null), () => Response.json({ error: key }),
    ]) {
      let calls = 0;
      await assert.rejects(runLive(live, { WAYIN_STEP1_URL: endpoint, WAYIN_KEY: key }, async () => {
        return ++calls === step ? fail() : challenge();
      }), (error) => !error.message.includes(key) && /step|answer/i.test(error.message));
      assert.equal(calls, step);
    }
  }
});
