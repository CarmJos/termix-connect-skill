import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

const ops = new Set(['ls', 'cat', 'get', 'put', 'mkdir', 'rm']);
const textLimit = 64 * 1024;
const print = value => console.log(JSON.stringify(value));

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

function checkedPath(value, field) {
  requireValue(typeof value === 'string' && value.length && !/[\p{Cc}\p{Cf}]/u.test(value),
    `Specify a literal ${field} path without control characters.`);
  return value;
}

export function localPath(value) {
  const input = checkedPath(value, 'local');
  const resolved = path.resolve(input);
  if (process.platform === 'win32') {
    const root = path.parse(input).root;
    const parts = input.slice(root.length).split(/[\\/]/u);
    requireValue(!/^[\\/]{2}/.test(input) && !/^[A-Za-z]:(?![\\/])/.test(input) && /^[A-Za-z]:\\/.test(resolved) &&
      parts.every(part => !/[<>:"|?*]/.test(part) && !/^(?:CON(?:IN\$|OUT\$)?|PRN|AUX|NUL|(?:COM|LPT)[1-9¹²³]) *(?:\.|$)/i.test(part) &&
        (part === '.' || part === '..' || !/[. ]$/.test(part))), 'Use a local drive path or a regular relative path.');
    // Probe components from the drive outward so an earlier junction cannot
    // redirect the next lookup to an unreviewed location or a network share.
    let prefix = path.parse(resolved).root;
    for (const part of resolved.slice(prefix.length).split('\\').filter(Boolean)) {
      prefix = path.join(prefix, part);
      requireValue(!fs.lstatSync(prefix, { throwIfNoEntry: false })?.isSymbolicLink(),
        'Use the real path in a trusted local directory, outside junctions and symlinks.');
    }
  }
  return resolved;
}

function directoryIdentity(parent) {
  const st = fs.statSync(parent, { bigint: true });
  return `${st.dev}:${st.ino}`;
}

// Hash exactly the bytes copied to the private upload snapshot. No filename is
// reopened by the CLI between validating the reviewed bytes and sending them.
function readUpload(source, snapshot) {
  const c = fs.constants;
  const fd = fs.openSync(source, c.O_RDONLY | (c.O_NOFOLLOW ?? 0) | (c.O_NONBLOCK ?? 0));
  try {
    requireValue(fs.fstatSync(fd).isFile(), 'Upload source must be a regular file.');
    const hash = createHash('sha256');
    const block = Buffer.allocUnsafe(64 * 1024);
    let bytes = 0;
    for (let count; (count = fs.readSync(fd, block, 0, block.length)) > 0;) {
      const chunk = block.subarray(0, count);
      hash.update(chunk);
      if (snapshot !== undefined) fs.writeFileSync(snapshot, chunk);
      bytes += count;
    }
    return { bytes, sha256: hash.digest('hex') };
  } finally {
    fs.closeSync(fd);
  }
}

export function filePlan(hostId, request) {
  requireValue(Number.isSafeInteger(hostId) && hostId > 0, 'Invalid files host ID.');
  requireValue(request && typeof request === 'object' && !Array.isArray(request) && ops.has(request.op),
    'Expected files op ls, cat, get, put, mkdir or rm.');
  const { op } = request;
  const allowed = ['op', 'remote'];
  if (op === 'get' || op === 'put') allowed.push('local');
  if (op === 'rm') allowed.push('recursive', 'trash');
  requireValue(Object.keys(request).every(key => allowed.includes(key)), 'Unexpected files request field.');
  const remote = checkedPath(request.remote, 'remote');
  requireValue(remote.startsWith('/') && !remote.includes('\\') && !remote.split('/').some(part => part === '.' || part === '..'),
    'Use an absolute POSIX remote path without . or .. components.');
  const cleaned = path.posix.normalize(remote).replace(/\/$/, '') || '/';
  requireValue(op === 'ls' || cleaned !== '/', 'Only a directory listing may target the remote root.');
  const target = `${hostId}:${cleaned}`;
  const args = ['files', op, target];
  if (op === 'ls') return { args, purpose: `List directory entries at ${target}.`, routine: true };
  if (op === 'mkdir') return { args, purpose: `Create directory ${target}.`, routine: false };
  if (op === 'rm') {
    for (const key of ['recursive', 'trash']) {
      requireValue(!(key in request) || typeof request[key] === 'boolean', `${key} must be a boolean.`);
    }
    if (request.recursive) args.push('--recursive');
    if (request.trash) args.push('--trash');
    const object = request.recursive ? `directory ${target} and its contents` : `file ${target}`;
    return { args, purpose: request.trash ? `Move ${object} to trash.` : `Permanently delete ${object}.`, routine: false };
  }
  if (op === 'cat') {
    return { args, purpose: `Read ${target} and display its text locally.`, routine: false, fileTransfer: { op, remote: target } };
  }
  const defaultName = path.posix.basename(cleaned);
  let local = localPath(op === 'get' && request.local === undefined ? defaultName : request.local);
  if (op === 'get' && fs.lstatSync(local, { throwIfNoEntry: false })?.isDirectory()) {
    local = localPath(path.join(local, defaultName));
  }
  const parent = fs.realpathSync(path.dirname(local));
  local = path.join(parent, path.basename(local));
  const entry = fs.lstatSync(local, { throwIfNoEntry: false });
  if (op === 'put') {
    requireValue(entry?.isFile(), 'Specify an existing regular local file for upload.');
    const fileTransfer = { op, local, ...readUpload(local) };
    return { args: ['files', 'put', local, target], purpose: `Upload ${local} to ${target}, possibly replacing existing remote content.`,
      routine: false, fileTransfer };
  }
  requireValue(!entry, 'Download destination already exists. Choose a new local filename.');
  return { args: [...args, local], purpose: `Download ${target} to a new local file at ${local}.`, routine: false,
    fileTransfer: { op, local, parentId: directoryIdentity(parent) } };
}

// Report returned arguments at dispatch. Finalize only on CLI success.
export function prepareFileTransfer(plan) {
  const { op, local, remote, parentId, sha256, bytes } = plan.fileTransfer;
  if (local !== undefined) localPath(local);
  const parent = op === 'get' ? path.dirname(local) : localPath(os.tmpdir());
  if (op === 'get') requireValue(directoryIdentity(parent) === parentId, 'Download destination directory changed.');
  const dir = fs.mkdtempSync(path.join(parent, '.termix-transfer-'));
  const stage = path.join(dir, 'payload');
  let output;
  const cleanup = () => {
    if (output !== undefined) { fs.closeSync(output); output = undefined; }
    fs.rmSync(stage, { force: true });
    fs.rmdirSync(dir);
  };
  try {
    const args = plan.args.slice();
    if (op === 'put') {
      const fd = fs.openSync(stage, 'wx', 0o600);
      try {
        requireValue(readUpload(local, fd).sha256 === sha256, 'Upload source changed. Preview the new content.');
      } finally { fs.closeSync(fd); }
      args[2] = stage;
    } else if (op === 'get') {
      args[3] = stage;
    } else {
      output = fs.openSync(stage, 'wx', 0o600);
    }
    return {
      args, stdout: output ?? 'ignore', cleanup,
      finish() {
        if (op === 'put') return print({ uploaded: args[3], source: local, bytes, sha256 });
        if (op === 'get') {
          localPath(local);
          requireValue(directoryIdentity(parent) === parentId, 'Download destination directory changed.');
          fs.chmodSync(stage, 0o600);
          // Reserve the destination exclusively even if it appeared after approval.
          // Prefer atomic publication on filesystems supporting hard links.
          try { fs.linkSync(stage, local); }
          catch (error) {
            if (!['ENOTSUP', 'EOPNOTSUPP', 'EPERM', 'EISDIR', 'EXDEV', 'ENOSYS'].includes(error.code)) throw error;
            fs.copyFileSync(stage, local, fs.constants.COPYFILE_EXCL);
          }
          return print({ downloaded: args[2], destination: local, bytes: fs.statSync(stage).size });
        }
        requireValue(fs.statSync(stage).size <= textLimit, 'Text exceeds the 64 KiB display limit. Use get to save the file.');
        const text = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(stage));
        requireValue(!/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(text),
          'File contains binary or control characters. Use get to save it.');
        print({ remote, text });
      },
    };
  } catch (error) {
    cleanup();
    throw error;
  }
}
