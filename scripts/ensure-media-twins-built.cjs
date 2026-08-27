'use strict';

/**
 * The GitHub package.json "files" field only lists dist/, which is not committed.
 * npm therefore installs metadata without source. Clone the repo, build, copy dist in.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const REPO = 'https://github.com/Grumpy-software/strapi-plugin-media-twins.git';
const pluginDir = path.join(__dirname, '..', 'node_modules', 'strapi-plugin-media-twins');
const builtMarker = path.join(pluginDir, 'dist', 'server', 'index.js');

function run(command, args, cwd, extraEnv) {
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed with code ${result.status}`);
  }
}

if (!fs.existsSync(pluginDir)) {
  console.warn('strapi-plugin-media-twins is not installed; skip build.');
  process.exit(0);
}

if (fs.existsSync(builtMarker)) {
  process.exit(0);
}

console.log('Building strapi-plugin-media-twins from GitHub (dist is not published yet)…');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'media-twins-src-'));

try {
  run('git', ['clone', '--depth', '1', REPO, tmp], process.cwd());
  run('npm', ['install', '--include=dev', '--no-fund', '--no-audit'], tmp, {
    NODE_ENV: 'development',
  });
  run('npm', ['run', 'build'], tmp, { NODE_ENV: 'development' });

  const distSrc = path.join(tmp, 'dist');
  if (!fs.existsSync(path.join(distSrc, 'server', 'index.js'))) {
    throw new Error('Clone build finished but dist/server/index.js is missing');
  }

  fs.cpSync(distSrc, path.join(pluginDir, 'dist'), { recursive: true });
  console.log('strapi-plugin-media-twins is built.');
} catch (error) {
  console.error(error.message || error);
  process.exit(1);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
