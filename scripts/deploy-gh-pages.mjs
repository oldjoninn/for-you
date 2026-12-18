import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

function run(cmd, args, cwd = rootDir, stdio = 'inherit') {
  return execFileSync(cmd, args, {
    cwd,
    stdio,
    encoding: 'utf8',
  });
}

function readGitConfig(key) {
  try {
    return run('git', ['config', '--get', key], rootDir, 'pipe').trim();
  } catch {
    return '';
  }
}

function main() {
  const originUrl = readGitConfig('remote.origin.url');
  if (!originUrl) {
    throw new Error('Could not resolve git remote "origin".');
  }

  console.log('Building production bundle...');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  run(npmCmd, ['run', 'build'], rootDir, 'inherit');

  if (!fs.existsSync(distDir) || !fs.existsSync(path.join(distDir, 'index.html'))) {
    throw new Error('dist/index.html is missing after vite build.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'for-you-gh-pages-'));
  try {
    fs.cpSync(distDir, tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, '.nojekyll'), '');

    run('git', ['init', '-b', 'gh-pages'], tmpDir, 'pipe');

    const userName = readGitConfig('user.name');
    const userEmail = readGitConfig('user.email');
    if (userName) {
      run('git', ['config', 'user.name', userName], tmpDir, 'pipe');
    }
    if (userEmail) {
      run('git', ['config', 'user.email', userEmail], tmpDir, 'pipe');
    }

    run('git', ['add', '-A'], tmpDir, 'pipe');
    run('git', ['commit', '-m', 'Deploy blooming bouquet to gh-pages'], tmpDir, 'inherit');

    console.log(`Publishing dist/ to ${originUrl} (gh-pages)...`);
    run('git', ['push', '--force', originUrl, 'gh-pages:gh-pages'], tmpDir, 'inherit');
    console.log('Done! GitHub Pages will serve the updated gh-pages branch shortly.');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main();
