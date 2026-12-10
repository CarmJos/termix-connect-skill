import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const guard = fileURLToPath(new URL('../termix-connect/scripts/termix-guard.mjs', import.meta.url));
const url = 'https://termix.test.invalid';
const target = ['--url', url, '--host', '17', '--ip', 'host.test.invalid', '--port', '22', '--user', 'operator'];
const containerId = 'a'.repeat(64);
const mockCli = String.raw`
const fs = require('node:fs');
const args = process.argv.slice(5); // skip node, script and the guard's three global CLI arguments
const env = process.env;
fs.appendFileSync(env.TEST_CALLS, JSON.stringify(args) + '\n');
if (args[0] === 'hosts' && args[1] === 'get') {
  if (env.TEST_REPLACE_SOURCE) fs.writeFileSync(env.TEST_REPLACE_SOURCE, 'changed during lookup');
  console.log(JSON.stringify({ id: Number(args[2]), ip: 'host.test.invalid', port: 22, username: 'operator' }));
} else if (args[0] === 'files' && args[1] === 'put') {
  fs.copyFileSync(args[2], env.TEST_REMOTE_FILE);
} else if (args[0] === 'files' && args[1] === 'get') {
  fs.copyFileSync(env.TEST_REMOTE_FILE, args[3]);
  if (env.TEST_CLAIM_DEST) fs.writeFileSync(env.TEST_CLAIM_DEST, 'another writer', { flag: 'wx' });
  process.exitCode = Number(env.TEST_EXIT || 0);
} else if (args[0] === 'docker' || args[0] === 'ops') {
  console.log('[]');
  process.exitCode = Number(env.TEST_EXIT || 0);
} else {
  throw new Error('Unexpected mock command: ' + JSON.stringify(args));
}
`;

function fixture(t) {
  const root = fs.mkdtempSync(path.join(tmpdir(), 'termix-guard-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const bin = path.join(root, 'bin');
  const entry = path.join(bin, 'node_modules', '@termix-ssh', 'cli', 'dist', 'index.js');
  fs.mkdirSync(path.dirname(entry), { recursive: true });
  fs.writeFileSync(entry, mockCli);
  if (process.platform === 'win32') {
    fs.writeFileSync(path.join(bin, 'termix.cmd'), '@exit /b 99\r\n');
  } else {
    fs.writeFileSync(path.join(bin, 'termix'), '#!/bin/sh\nexec "$TEST_NODE" "$TEST_ENTRY" "$@"\n', { mode: 0o700 });
  }
  const calls = path.join(root, 'calls.jsonl');
  const remote = path.join(root, 'remote.bin');
  fs.writeFileSync(calls, '');
  const env = {
    PATH: bin, HOME: root, USERPROFILE: root, TMP: root, TMPDIR: root, TEMP: root, XDG_CONFIG_HOME: root,
    TERMIX_URL: url, TERMIX_API_KEY: 'offline-test', TEST_ENTRY: entry, TEST_NODE: process.execPath,
    TEST_CALLS: calls, TEST_REMOTE_FILE: remote,
  };
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot;
  const task = ['--task-id', randomUUID()];
  function guardCall(method, args, status = 0, extraEnv = {}) {
    const proc = spawnSync(process.execPath, [guard, method, ...task, ...target, ...args], {
      cwd: root, env: { ...env, ...extraEnv }, encoding: 'utf8', timeout: 15_000,
    });
    assert.ifError(proc.error);
    assert.equal(proc.status, status, proc.stderr);
    return proc.stdout ? JSON.parse(proc.stdout) : undefined;
  }
  function request(action, body) {
    const file = path.join(root, randomUUID() + '.json');
    fs.writeFileSync(file, JSON.stringify(body));
    return ['--action', action, '--request-file', file];
  }
  function approved(args) {
    const preview = guardCall('preview', args);
    assert.equal(preview.mode, 'approval-required');
    return [...args, '--approved', preview.digest];
  }
  function invocations() {
    return fs.readFileSync(calls, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  }
  return { root, remote, guardCall, request, approved, invocations };
}

test('put and get preserve exact bytes across more than one upload buffer', t => {
  const { root, remote, guardCall, request, approved } = fixture(t);
  const source = path.join(root, 'source file.bin');
  const destination = path.join(root, 'downloaded file.bin');
  const bytes = Buffer.alloc(100_000);
  for (let i = 0; i < bytes.length; i++) bytes[i] = i % 256;
  fs.writeFileSync(source, bytes);
  const upload = request('files', { op: 'put', remote: '/archive.bin', local: source });
  guardCall('run', approved(upload));
  assert.deepEqual(fs.readFileSync(remote), bytes);
  const download = request('files', { op: 'get', remote: '/archive.bin', local: destination });
  guardCall('run', approved(download));
  assert.deepEqual(fs.readFileSync(destination), bytes);
});

test('replacing an approved upload source during host lookup prevents dispatch', t => {
  const { root, remote, guardCall, request, approved, invocations } = fixture(t);
  const source = path.join(root, 'source');
  fs.writeFileSync(source, 'reviewed bytes');
  const upload = request('files', { op: 'put', remote: '/archive', local: source });
  guardCall('run', approved(upload), 1, { TEST_REPLACE_SOURCE: source });
  assert.deepEqual(invocations(), [['hosts', 'get', '17']]);
  assert.equal(fs.existsSync(remote), false);
});

test('failed downloads leave no final file and successful downloads cannot replace a concurrent writer', t => {
  const { root, remote, guardCall, request, approved } = fixture(t);
  const destination = path.join(root, 'result');
  fs.writeFileSync(remote, 'bytes from server');
  const download = request('files', { op: 'get', remote: '/report', local: destination });
  guardCall('run', approved(download), 8, { TEST_EXIT: '8' });
  assert.equal(fs.existsSync(destination), false);
  guardCall('run', approved(download), 1, { TEST_CLAIM_DEST: destination });
  assert.equal(fs.readFileSync(destination, 'utf8'), 'another writer');
  assert.ok(!fs.readdirSync(root).some(name => name.startsWith('.termix-transfer-')));
});

test('automatic review of the legacy inventory action also covers the structured alias', t => {
  const { guardCall, request, invocations } = fixture(t);
  const scope = ['--scope-id', guardCall('automatic', []).scopeId];
  const listing = request('container', { op: 'ps' });
  guardCall('run', [...listing, ...scope]);
  guardCall('preview', ['--action', 'docker-list', ...scope, '--require-approval', 'true']);
  guardCall('run', [...listing, ...scope], 1);
  assert.deepEqual(invocations(), [['hosts', 'get', '17'], ['docker', 'ps', '17']]);
});

test('a fixed full access grant covers only its enrolled container request', t => {
  const { guardCall, request, invocations } = fixture(t);
  const stop = request('container', { op: 'stop', containerId });
  const scope = ['--scope-id', guardCall('full-access', ['--container-request', stop.at(-1)]).scopeId];
  const other = request('container', { op: 'stop', containerId: 'b'.repeat(64) });
  guardCall('run', [...other, ...scope], 1);
  guardCall('run', [...stop, ...scope]);
  assert.deepEqual(invocations(), [['hosts', 'get', '17'], ['docker', 'stop', '17', containerId]]);
});

test('plugin mutations need their own ticket and consume it even after exit 9', t => {
  const { guardCall, request, invocations } = fixture(t);
  const scope = ['--scope-id', guardCall('automatic', []).scopeId];
  const body = { id: 'docker.remove-container', target: containerId };
  const dry = request('plugin-op', { ...body, dryRun: true });
  const change = request('plugin-op', { ...body, confirmDestructive: true });
  guardCall('run', [...dry, ...scope]);
  guardCall('run', [...change, ...scope], 1);
  const preview = guardCall('preview', [...change, ...scope]);
  assert.equal(preview.mode, 'approval-required');
  const dispatch = [...change, '--approved', preview.digest];
  guardCall('run', dispatch, 9, { TEST_EXIT: '9' });
  guardCall('run', dispatch, 1);
  const args = ['ops', 'run', body.id, '--host', '17', '--target', containerId];
  assert.deepEqual(invocations().filter(call => call[0] === 'ops'), [[...args, '--dry-run'], [...args, '--yes']]);
});
