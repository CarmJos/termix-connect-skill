#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';

const configDir = path.join(os.homedir(), '.termix-connect-skill');
let policyFile = path.join(configDir, 'policy.json');
const approval = { mode: 'approval-required' };
const minute = 60_000;
const hostKeys = ['url', 'host', 'ip', 'port', 'user'];
const targetKeys = [...hostKeys, 'action', 'resource'];
const options = {
  mode: ['task-id'], disarm: ['scope-id', 'task-id'], arm: [...targetKeys, 'minutes', 'max-runs'],
  automatic: [...hostKeys, 'task-id'],
  'full-access': [...hostKeys, 'command-file', 'lifetime', 'task-id'],
  preview: [...targetKeys, 'command-file', 'purpose', 'scope-id', 'task-id', 'require-approval'],
  run: [...targetKeys, 'command-file', 'purpose', 'approved', 'scope-id', 'task-id'],
};
const actions = new Set(['uptime', 'disk-usage', 'service-status', 'service-restart',
  'docker-list', 'docker-status', 'docker-restart', 'custom']);
const restarts = new Set(['service-restart', 'docker-restart']);
const routineActions = new Set(['uptime', 'disk-usage', 'service-status', 'docker-list', 'docker-status']);
const routineShellCommands = new Set(['uptime', 'df -h', 'df -i', 'df -hT', 'free -h', 'uname -r',
  'uname -s', 'uname -a', 'hostname', 'id -u', 'whoami', 'date', 'date -u']);
const digestPattern = /^[a-f0-9]{64}$/;
const uuidPattern = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const print = value => console.log(JSON.stringify(value, null, 2));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function check(condition, message) { if (!condition) throw new Error(message); }

function parse(method, args) {
  check(Object.hasOwn(options, method), 'Expected mode, disarm, arm, automatic, full-access, preview or run.');
  const flags = Object.create(null);
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i].slice(2);
    const list = method === 'full-access' && key === 'command-file';
    check(args[i].startsWith('--') && options[method].includes(key) && (list || !(key in flags)),
      'Unknown or repeated option.');
    check(args[i + 1] && !args[i + 1].startsWith('--'), 'Missing option value.');
    if (list) (flags[key] ??= []).push(args[i + 1]);
    else flags[key] = args[i + 1];
  }
  return flags;
}

function endpoint(value) {
  check(typeof value === 'string' && /^https:\/\//i.test(value) && !/[\\\s]/.test(value),
    'Expected an absolute HTTPS Termix URL.');
  let url;
  try { url = new URL(value); } catch { throw new Error('Expected an absolute HTTPS Termix URL.'); }
  check(url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash,
    'Use an HTTPS Termix URL without credentials, query or fragment.');
  return url.href.replace(/\/+$/, '');
}
function number(value, max, field) {
  check(/^[1-9]\d*$/.test(String(value)) && Number(value) <= max, 'Invalid ' + field + '.');
  return Number(value);
}
function hostScope(flags) {
  const { ip, user } = flags;
  check(typeof ip === 'string' && /^[a-zA-Z0-9:.%_\[\]-]+$/.test(ip), 'Invalid SSH address.');
  check(typeof user === 'string' && user.length > 0 && !/[\x00-\x1f\x7f]/.test(user),
    'Invalid SSH username.');
  return { url: endpoint(flags.url), host: number(flags.host, Number.MAX_SAFE_INTEGER, 'host ID'),
    ip, port: number(flags.port, 65535, 'SSH port'), user };
}
function target(flags) {
  const { action, resource } = flags;
  check(actions.has(action), 'Unknown action.');
  const scope = { ...hostScope(flags), action };
  if (action.startsWith('service-')) {
    check(typeof resource === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.@:-]{0,245}\.service$/.test(resource),
      'Specify one literal systemd .service unit.');
  } else if (action === 'docker-status' || action === 'docker-restart') {
    check(typeof resource === 'string' && digestPattern.test(resource), 'Specify the full lowercase container ID.');
  } else {
    check(resource === undefined, 'Unexpected --resource for this action.');
  }
  if (resource !== undefined) scope.resource = resource;
  return scope;
}

function readCommand(file) {
  const bytes = fs.readFileSync(file);
  check(bytes.length <= 24_000, 'Custom command exceeds 24 KB.');
  const command = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  check(command.trim() && !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(command),
    'Custom command must be readable UTF-8 text.');
  return command;
}

function makePlan(scope, file, purpose) {
  const { host, action, resource } = scope;
  const id = String(host);
  check((action === 'custom') === Boolean(file), 'Only custom requires --command-file.');
  if (action === 'custom') check(purpose, 'Describe what the custom command does with --purpose.');
  if (purpose !== undefined) {
    check(action === 'custom' && purpose.trim() && !/[\p{Cc}\p{Cf}]/u.test(purpose),
      '--purpose must be a single readable description for a custom action.');
  }
  let args;
  if (action.startsWith('docker-')) {
    args = action === 'docker-restart' ? ['docker', 'restart', id, resource] : ['docker', 'ps', id];
  } else {
    const commands = { uptime: 'uptime', 'disk-usage': 'df -h',
      'service-restart': 'systemctl restart -- ' + resource, 'service-status': 'systemctl is-active -- ' + resource };
    const command = action === 'custom' ? readCommand(file) : commands[action];
    args = ['exec', id, '--', command];
  }
  return purpose === undefined ? { scope, args } : { scope, args, purpose };
}

function commandsFor(plan, url = plan.scope.url) {
  const { host, action, resource } = plan.scope;
  const purposes = {
    uptime: 'Read the host uptime.', 'disk-usage': 'Read mounted filesystem usage.',
    'service-status': 'Check the active state of ' + resource + '.',
    'service-restart': 'Restart ' + resource + '.',
    'docker-list': 'List containers on the host.',
    'docker-status': 'List containers and select the state of ' + resource + ' locally.',
    'docker-restart': 'Restart container ' + resource + '.',
    custom: plan.purpose,
  };
  const prefix = ['termix', '--url', url, '--json'];
  return [
    { argv: [...prefix, 'hosts', 'get', String(host)], purpose: 'Verify the registered SSH identity before dispatch.' },
    { argv: [...prefix, ...plan.args], purpose: purposes[action] },
  ];
}

// Each task has its own grant, approval ticket and lock. Older calls use policy.json.
// Serialise short read/modify/write sections. Never keep the lock while waiting for a server.
function locked(fn) {
  fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
  const lock = policyFile.replace(/\.json$/, '.lock');
  try { fs.mkdirSync(lock, { mode: 0o700 }); }
  catch (error) {
    if (error.code === 'EEXIST') throw new Error('Policy is locked. Retry after the other guard exits.');
    throw error;
  }
  try { return fn(); } finally { fs.rmdirSync(lock); }
}
function writePolicy(policy) {
  const tmp = path.join(configDir, randomUUID() + '.tmp');
  try {
    fs.writeFileSync(tmp, JSON.stringify(policy) + '\n', { mode: 0o600, flag: 'wx' });
    fs.renameSync(tmp, policyFile);
  } finally { fs.rmSync(tmp, { force: true }); }
}
function duration(start, end, limit) {
  const from = Date.parse(start), to = Date.parse(end);
  return Number.isFinite(from) && Number.isFinite(to) && from <= Date.now() && to > from && to - from <= limit;
}
function readPolicy() {
  let raw;
  try { raw = fs.readFileSync(policyFile, 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return approval; throw error; }
  try {
    const p = JSON.parse(raw);
    if (p.ticket !== undefined) {
      check(digestPattern.test(p.ticket.digest) && digestPattern.test(p.ticket.planHash) &&
        duration(p.ticket.createdAt, p.ticket.expiresAt, 10 * minute), 'ticket');
    }
    if (p.mode === 'full-access' || p.mode === 'automatic') {
      check(uuidPattern.test(p.scopeId) && JSON.stringify(p.scope) === JSON.stringify(hostScope(p.scope)),
        'invalid host grant');
      const digests = p.mode === 'automatic' ? p.reviewRequired : p.commands;
      check(Array.isArray(digests) && digests.every(digest => typeof digest === 'string' && digestPattern.test(digest)),
        'invalid command digests');
      check(p.mode === 'automatic' ? p.lifetime === 'task' : [undefined, 'persistent', 'task'].includes(p.lifetime),
        'invalid grant lifetime');
    } else if (p.mode === 'full-auto') {
      check(uuidPattern.test(p.scopeId) &&
        duration(p.createdAt, p.expiresAt, 60 * minute), 'grant');
      const canonical = target(p.scope);
      check(canonical.action !== 'custom' && JSON.stringify(p.scope) === JSON.stringify(canonical), 'scope');
      if (restarts.has(canonical.action)) {
        check(Number.isInteger(p.maxRuns) && p.maxRuns >= 1 && p.maxRuns <= 10 &&
          Number.isInteger(p.remainingRuns) && p.remainingRuns >= 0 && p.remainingRuns <= p.maxRuns,
          'restart budget');
      } else {
        check(p.maxRuns === undefined && p.remainingRuns === undefined, 'unexpected restart budget');
      }
      if (Date.parse(p.expiresAt) <= Date.now()) return approval;
    } else check(p.mode === 'approval-required', 'mode');
    return p;
  } catch { throw new Error('Invalid policy. Use disarm to restore approval-required mode.'); }
}

function withoutTicket(p) {
  const { ticket, ...grant } = p;
  return grant;
}
function sameHost(p, plan) {
  return hostKeys.every(key => p.scope[key] === plan.scope[key]);
}
function shellPayload(plan) {
  return plan.args.at(-1).replace(/\r?\n$/, '');
}
function operationHash(plan) {
  // The same shell payload may be reached through a built-in action or a custom file.
  const operation = plan.args[0] === 'exec'
    ? ['exec', shellPayload(plan)]
    : [plan.scope.action, plan.scope.resource];
  return hash([hostScope(plan.scope), operation]);
}
function automaticReviewReason(p, plan) {
  if (p.reviewRequired.includes(operationHash(plan))) return 'This operation was flagged for review in this task.';
  if (routineActions.has(plan.scope.action)) return;
  if (plan.scope.action === 'custom') {
    if (routineShellCommands.has(shellPayload(plan))) return;
    return 'The effects of this custom shell payload have not been verified as routine.';
  }
  return 'This operation can interrupt a running service or workload.';
}
function hostGrantCovers(p, plan) {
  if (!sameHost(p, plan)) return false;
  if (p.mode === 'automatic') return !automaticReviewReason(p, plan);
  return plan.scope.action !== 'custom' || p.commands.includes(hash(plan.args.at(-1)));
}
function authorize(p, flags, plan) {
  if (flags.approved !== undefined) {
    const ticket = p.ticket;
    check(!flags['scope-id'] && p.mode !== 'full-auto' && ticket &&
      ticket.digest === flags.approved && ticket.planHash === hash(plan) && Date.now() < Date.parse(ticket.expiresAt),
      'No valid approval for this exact preview.');
    return;
  }
  check(p.mode !== 'approval-required' && p.scopeId === flags['scope-id'], 'An approval or matching live scope ID is required.');
  if (p.mode === 'full-access' || p.mode === 'automatic') {
    check(hostGrantCovers(p, plan), 'Operation requires a one-time approval. Preview it before dispatch.');
    return;
  }
  const requested = plan.scope.action;
  const allowed = p.scope.action === requested ||
    (p.scope.action === 'service-restart' && requested === 'service-status') ||
    (p.scope.action === 'docker-restart' && requested === 'docker-status');
  check(allowed && JSON.stringify({ ...plan.scope, action: p.scope.action }) === JSON.stringify(p.scope),
    'Operation is outside the active full-auto scope.');
  if (restarts.has(requested)) check(p.remainingRuns > 0, 'Full-auto restart budget exhausted.');
}

function termixProgram() {
  for (const dir of (process.env.PATH || '').split(path.delimiter)) {
    if (!path.isAbsolute(dir) || path.resolve(dir) === process.cwd()) continue;
    const binary = path.join(dir, process.platform === 'win32' ? 'termix.exe' : 'termix');
    if (fs.statSync(binary, { throwIfNoEntry: false })?.isFile()) return [binary];
    if (process.platform === 'win32' && fs.existsSync(path.join(dir, 'termix.cmd'))) {
      const entry = path.join(dir, 'node_modules', '@termix-ssh', 'cli', 'dist', 'index.js');
      if (fs.statSync(entry, { throwIfNoEntry: false })?.isFile()) return [process.execPath, entry];
    }
  }
  throw new Error('Termix CLI not found on PATH.');
}
function storedSession() {
  const home = os.homedir();
  const base = process.env.XDG_CONFIG_HOME?.trim() || (process.platform === 'win32'
    ? process.env.APPDATA || path.join(home, 'AppData', 'Roaming')
    : process.platform === 'darwin' ? path.join(home, 'Library', 'Application Support') : path.join(home, '.config'));
  try { return JSON.parse(fs.readFileSync(path.join(base, 'termix', 'config.json'), 'utf8')); }
  catch { throw new Error('Cannot identify the logged-in endpoint. Run termix login or provide a paired credential and TERMIX_URL.'); }
}
function credentialEnv(url, temporaryDirs) {
  const env = { ...process.env };
  check(env.TERMIX_INSECURE_TLS !== 'true' && env.NODE_TLS_REJECT_UNAUTHORIZED !== '0',
    'TLS verification must be enabled.');
  if (env.TERMIX_API_KEY || env.TERMIX_TOKEN) {
    check(env.TERMIX_URL && endpoint(env.TERMIX_URL) === url, 'Credential endpoint mismatch.');
  } else {
    const session = storedSession();
    check(endpoint(session.url) === url && (!env.TERMIX_URL || endpoint(env.TERMIX_URL) === url),
      'Saved login endpoint mismatch.');
    env.TERMIX_URL = session.url.replace(/\/+$/, '');
    // Bind a file-backed token to the URL in the same snapshot. Keychain entries are keyed by URL.
    if (session.token) {
      env.TERMIX_TOKEN = session.token;
    } else {
      // Let the CLI fetch its own keychain entry. Another concurrent login could
      // otherwise replace the normal config with a file-backed token for a different URL.
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'termix-guard-'));
      temporaryDirs.push(dir);
      fs.mkdirSync(path.join(dir, 'termix'), { mode: 0o700 });
      fs.writeFileSync(path.join(dir, 'termix', 'config.json'),
        JSON.stringify({ url: env.TERMIX_URL }), { mode: 0o600 });
      env.XDG_CONFIG_HOME = dir;
    }
  }
  return env;
}

async function run(plan, flags, temporaryDirs) {
  authorize(readPolicy(), flags, plan);
  const { scope } = plan;
  const env = credentialEnv(scope.url, temporaryDirs);
  const [bin, ...base] = termixProgram();
  const [lookup, operation] = commandsFor(plan, env.TERMIX_URL);
  const cliArgs = command => [...base, ...command.argv.slice(1)];
  const report = command => console.error(JSON.stringify({ event: 'cli-started', ...command }));
  const host = spawnSync(bin, cliArgs(lookup), {
    env, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (host.pid > 0) report(lookup);
  check(!host.error && host.status === 0, 'Termix host lookup failed. Verify login, access and host ID.');
  let record;
  try { record = JSON.parse(host.stdout); } catch { throw new Error('Invalid Termix host record.'); }
  check(String(record?.id) === String(scope.host) && record.ip === scope.ip &&
    String(record.port) === String(scope.port) && record.username === scope.user,
    'Termix host record changed or the expected SSH identity is incorrect.');
  const selectContainer = scope.action === 'docker-status';
  const child = locked(() => {
    const p = readPolicy();
    authorize(p, flags, plan);
    if (flags.approved) writePolicy(withoutTicket(p));
    else if (p.mode === 'full-auto' && restarts.has(scope.action)) writePolicy({ ...p, remainingRuns: p.remainingRuns - 1 });
    return spawn(bin, cliArgs(operation), {
      env, windowsHide: true, stdio: ['ignore', selectContainer ? 'pipe' : 'inherit', 'inherit'],
    });
  });
  child.once('spawn', () => report(operation));
  const closed = once(child, 'close');
  let output = '';
  if (selectContainer) {
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      if (output.length < 4_194_304) output += chunk;
      else child.kill();
    });
  }
  const [status] = await closed;
  check(status !== null, 'Action interrupted. Verify remote state before any retry.');
  if (selectContainer && status === 0) {
    check(output.length < 4_194_304, 'Container list exceeds capture limit.');
    let rows;
    try { rows = JSON.parse(output); } catch { throw new Error('Invalid Docker response.'); }
    check(Array.isArray(rows), 'Unexpected Docker response.');
    const matched = rows.filter(row => (row.id ?? row.Id) === scope.resource);
    check(matched.length === 1, 'No unique exact container ID in Docker response.');
    const row = matched[0];
    const state = row.state ?? row.State, detail = row.status ?? row.Status;
    check(state || detail, 'Docker response is missing container state.');
    print({ id: scope.resource, state, status: detail });
  }
  process.exitCode = status;
}

async function main() {
  const [method, ...args] = process.argv.slice(2);
  const flags = parse(method, args);
  const taskId = flags['task-id'];
  if (taskId !== undefined) {
    check(uuidPattern.test(taskId), 'Expected a lowercase UUID for --task-id.');
    policyFile = path.join(configDir, 'task-' + taskId + '.json');
  }
  if (method === 'mode') {
    const grant = withoutTicket(readPolicy());
    if (grant.lifetime === 'task') delete grant.scopeId;
    return print(grant);
  }
  if (method === 'disarm') return locked(() => {
    if (flags['scope-id']) check(readPolicy().scopeId === flags['scope-id'], 'Scope ID changed or expired.');
    if (taskId) fs.rmSync(policyFile, { force: true });
    else writePolicy(approval);
    print(approval);
  });
  if (method === 'full-access' || method === 'automatic') {
    const scope = hostScope(flags);
    if (method === 'automatic') check(taskId, 'Automatic approval requires --task-id.');
    const lifetime = flags.lifetime ?? (taskId ? 'task' : 'persistent');
    check(['persistent', 'task'].includes(lifetime), 'Expected --lifetime persistent or task.');
    check(!taskId || lifetime === 'task', 'A task policy requires a task lifetime.');
    const restrictions = method === 'automatic'
      ? { reviewRequired: [] }
      : { commands: [...new Set((flags['command-file'] ?? []).map(file => hash(readCommand(file))))] };
    return locked(() => {
      check(readPolicy().mode === 'approval-required', 'Disarm the existing grant first.');
      const grant = { mode: method, scopeId: randomUUID(), scope, ...restrictions, lifetime };
      writePolicy(grant);
      print(grant);
    });
  }
  const scope = target(flags);
  if (method === 'arm') return locked(() => {
    check(readPolicy().mode === 'approval-required', 'Disarm the existing grant first.');
    check(scope.action !== 'custom', 'A custom command requires approval.');
    const now = Date.now(), ttl = number(flags.minutes, 60, 'minutes') * minute;
    const p = { mode: 'full-auto', scopeId: randomUUID(), scope,
      createdAt: new Date(now).toISOString(), expiresAt: new Date(now + ttl).toISOString() };
    if (restarts.has(scope.action)) {
      p.maxRuns = number(flags['max-runs'] ?? 1, 10, 'restart limit');
      p.remainingRuns = p.maxRuns;
    } else {
      check(flags['max-runs'] === undefined, '--max-runs applies only to restart actions.');
    }
    writePolicy(p);
    print(p);
  });
  const plan = makePlan(scope, flags['command-file'], flags.purpose);
  if (method === 'preview') return locked(() => {
    const p = readPolicy();
    const commands = commandsFor(plan);
    if (flags['scope-id']) check(flags['scope-id'] === p.scopeId, 'Scope ID changed or expired.');
    const canUseGrant = p.lifetime !== 'task' || flags['scope-id'] === p.scopeId;
    if (flags['require-approval'] !== undefined) {
      check(flags['require-approval'] === 'true' && p.mode === 'automatic' && canUseGrant && sameHost(p, plan),
        'Use --require-approval true with the active automatic scope for this host.');
      const digest = operationHash(plan);
      if (!p.reviewRequired.includes(digest)) p.reviewRequired.push(digest);
    }
    const hostGrant = p.mode === 'full-access' || p.mode === 'automatic';
    if (p.mode === 'full-auto' || (hostGrant && canUseGrant && hostGrantCovers(p, plan))) {
      return print({ mode: p.mode, plan, commands });
    }
    const now = Date.now();
    const ticket = { digest: hash([plan, randomUUID()]), planHash: hash(plan),
      createdAt: new Date(now).toISOString(), expiresAt: new Date(now + 10 * minute).toISOString() };
    writePolicy({ ...p, ticket });
    const reason = p.mode === 'automatic' && sameHost(p, plan) ? automaticReviewReason(p, plan) : undefined;
    print({ mode: approval.mode, plan, commands, reason, digest: ticket.digest, expiresAt: ticket.expiresAt });
  });
  const temporaryDirs = [];
  try { await run(plan, flags, temporaryDirs); }
  finally {
    for (const dir of temporaryDirs) {
      fs.rmSync(path.join(dir, 'termix', 'config.json'), { force: true });
      const subdir = path.join(dir, 'termix');
      if (fs.existsSync(subdir)) fs.rmdirSync(subdir);
      fs.rmdirSync(dir);
    }
  }
}
try { await main(); } catch (error) {
  console.error('termix-guard: ' + error.message);
  process.exitCode = 1;
}
