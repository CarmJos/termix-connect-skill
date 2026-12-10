#!/usr/bin/env node
import {
  cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync,
  readdirSync, renameSync, rmSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const skill = 'termix-connect';
const source = fileURLToPath(new URL('../termix-connect/', import.meta.url));
const defaultParent = join(homedir(), '.agents', 'skills');

function matches(sourceDir, targetDir) {
  if (!lstatSync(targetDir, { throwIfNoEntry: false })?.isDirectory()) return false;
  const entries = readdirSync(sourceDir, { withFileTypes: true });
  if (entries.length !== readdirSync(targetDir).length) return false;

  return entries.every(entry => {
    const file = join(sourceDir, entry.name);
    const installed = join(targetDir, entry.name);
    if (entry.isDirectory()) return matches(file, installed);
    return entry.isFile() && lstatSync(installed, { throwIfNoEntry: false })?.isFile()
      && readFileSync(file).equals(readFileSync(installed));
  });
}

function install(parent) {
  const target = join(parent, skill);
  if (lstatSync(target, { throwIfNoEntry: false })) {
    if (matches(source, target)) {
      console.log(`Already installed at ${target}`);
      return;
    }
    throw new Error(`Existing installation differs at ${target}. Move it aside before installing this version.`);
  }

  mkdirSync(parent, { recursive: true });
  const staging = mkdtempSync(join(parent, '.termix-connect-'));
  try {
    cpSync(source, staging, {
      recursive: true,
      filter(file) {
        const info = lstatSync(file);
        if (info.isFile() || info.isDirectory()) return true;
        throw new Error(`Unexpected file type in the skill package: ${file}`);
      },
    });
    renameSync(staging, target);
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
  console.log(`Installed at ${target}`);
}

try {
  const { values } = parseArgs({ options: {
    dir: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  } });
  if (values.help) {
    console.log('Usage: termix-connect [--dir <skills-directory>]');
    console.log('Installs the bundled termix-connect folder. Default directory: ~/.agents/skills');
  } else {
    if (values.dir !== undefined && !values.dir.trim()) throw new Error('--dir needs a directory path.');
    install(resolve(values.dir ?? defaultParent));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
