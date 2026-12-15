import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(__dirname, 'screenshots');
const BASE = 'http://localhost:3000';
const LOGIN_EMAIL = 'demo-screens-2026@example.com';
const LOGIN_PASSWORD = 'HiraDemo2026Secure!';

/** @type {{ file: string; url: string; auth?: boolean; prepare?: (page: import('playwright').Page) => Promise<void> }[]} */
const SHOTS = [
  { file: 'ui-01-chat-empty.png', url: '/chat' },
  { file: 'ui-02-library.png', url: '/library' },
  { file: 'ui-03-favorites-empty.png', url: '/favorites' },
  {
    file: 'ui-04-login.png',
    url: '/login',
    prepare: async (page) => {
      await page.getByLabel('Email').fill('');
      await page.getByLabel('Password').fill('');
    },
  },
  { file: 'ui-05-register.png', url: '/register' },
  { file: 'ui-06-settings-appearance.png', url: '/settings/appearance', auth: true },
  { file: 'ui-07-settings-profile.png', url: '/settings/profile', auth: true },
  { file: 'ui-08-settings-memory.png', url: '/settings/memory', auth: true },
  { file: 'ui-09-settings-billing.png', url: '/settings/billing', auth: true },
  { file: 'ui-10-call.png', url: '/call', auth: true },
];

function assertDimensions(filePath) {
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', filePath], { encoding: 'utf8' });
  const w = Number(out.match(/pixelWidth: (\d+)/)?.[1]);
  const h = Number(out.match(/pixelHeight: (\d+)/)?.[1]);
  const ratio = w / h;
  const target = 16 / 9;
  if (!w || !h || Math.abs(ratio - target) > 0.02) {
    throw new Error(`Bad aspect ${w}x${h} (${ratio.toFixed(3)}) for ${filePath}`);
  }
  if (w < 3000) {
    throw new Error(`Low width ${w} for ${filePath}`);
  }
  console.log(`ok ${path.basename(filePath)} ${w}x${h}`);
}

async function signIn(context, page) {
  const login = await fetch('http://localhost:4000/api/v1/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
  });
  if (!login.ok) throw new Error(`login failed: ${login.status}`);
  const setCookie = login.headers.getSetCookie?.() ?? [];
  const cookies = setCookie.map((line) => {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    return {
      name: pair.slice(0, eq),
      value: pair.slice(eq + 1),
      url: BASE,
      httpOnly: line.toLowerCase().includes('httponly'),
      sameSite: 'Strict',
    };
  });
  await context.addCookies(cookies);
  await page.goto(`${BASE}/chat`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
}

async function shot(page, item) {
  await page.goto(`${BASE}${item.url}`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  if (item.prepare) await item.prepare(page);
  const filePath = path.join(OUT, item.file);
  await page.screenshot({ path: filePath, type: 'png', fullPage: false });
  assertDimensions(filePath);
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 2,
    locale: 'ru-RU',
  });
  const page = await context.newPage();

  for (const item of SHOTS.filter((s) => !s.auth)) {
    await shot(page, item);
  }

  await signIn(context, page);
  for (const item of SHOTS.filter((s) => s.auth)) {
    await shot(page, item);
  }

  await browser.close();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});