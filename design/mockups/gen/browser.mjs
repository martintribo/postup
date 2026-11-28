// Shared headless-browser setup for the gen/*.mjs scripts. No machine paths assumed.
// Playwright: $PLAYWRIGHT_DIR (a dir whose node_modules has playwright-core or playwright),
//   else the repo's own node_modules (resolved upward from this file), else the old Grok-box tools dir.
// Chrome: $CHROME_PATH, else Playwright's own downloaded Chromium, else google-chrome/chromium on PATH.
// Scratch files go in os.tmpdir().
import { createRequire } from 'module'; import fs from 'fs'; import os from 'os'; import path from 'path'; import { execFileSync } from 'child_process';

function loadPlaywright() {
  const bases = [process.env.PLAYWRIGHT_DIR && path.resolve(process.env.PLAYWRIGHT_DIR) + '/', import.meta.url, '/workspace/postup-pm/videos/tools/'].filter(Boolean);
  for (const base of bases) for (const name of ['playwright-core', 'playwright']) {
    try { return createRequire(base)(name); } catch {}
  }
  throw new Error('gen/browser.mjs: playwright not found. Run `npm i` at the repo root (it has playwright) or set PLAYWRIGHT_DIR.');
}
export const { chromium } = loadPlaywright();

function which(cmd) { try { return execFileSync('sh', ['-c', `command -v ${cmd}`], { encoding: 'utf8' }).trim() || null; } catch { return null; } }
export function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  try { const p = chromium.executablePath(); if (p && fs.existsSync(p)) return undefined; } catch {} // Playwright's bundled browser
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) { const p = which(c); if (p) return p; }
  throw new Error('gen/browser.mjs: no Chrome found. Run `npx playwright install chromium` or set CHROME_PATH.');
}
export function launch(opts = {}) { return chromium.launch({ executablePath: chromePath(), ...opts }); }
export function tmpDir(prefix) { return fs.mkdtempSync(path.join(os.tmpdir(), prefix)); }
