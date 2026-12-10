import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const base = (process.env.SMV_SITE_BASE_URL || 'http://127.0.0.1:4173').replace(/\/$/, '');
const htmlFiles = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full);
    else if (entry.isFile() && entry.name.endsWith('.html')) htmlFiles.push(full);
  }
}
await walk(root);
assert(htmlFiles.length >= 40, `Expected broad public-page coverage, found only ${htmlFiles.length} HTML files`);

const assetFailures = [];
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const relativePage = path.relative(root, file).split(path.sep).join('/');
  assert(/<title[^>]*>\s*[^<]+<\/title>/i.test(html), `${relativePage}: missing page title`);
  assert(/<meta[^>]+name=["']viewport["']/i.test(html), `${relativePage}: missing responsive viewport metadata`);
  const refs = [
    ...[...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi)].map(m => m[1]),
    ...[...html.matchAll(/<link\b(?=[^>]*\brel=["'][^"']*stylesheet)[^>]*\bhref=["']([^"']+)["']/gi)].map(m => m[1]),
  ];
  for (const ref of refs) {
    if (/^(?:https?:)?\/\//i.test(ref) || /^(?:data:|blob:|javascript:|mailto:|tel:)/i.test(ref)) continue;
    const clean = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
    if (!clean) continue;
    const target = clean.startsWith('/') ? path.join(root, clean.slice(1)) : path.resolve(path.dirname(file), clean);
    try {
      if (!(await stat(target)).isFile()) throw new Error('not a file');
    } catch {
      assetFailures.push(`${relativePage} -> ${ref}`);
    }
  }
}
assert.deepEqual(assetFailures, [], `Missing local CSS/JS assets:\n${assetFailures.join('\n')}`);

const browser = await chromium.launch({ headless: true });
const failures = [];
try {
  for (const file of htmlFiles) {
    const relativePage = path.relative(root, file).split(path.sep).join('/');
    const urlPath = '/' + relativePage;
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      // Generated venue aliases use the production canonical URL. On a local
      // run, follow that same path against this checkout to exercise the PR.
      if (new URL(base).hostname === '127.0.0.1' || new URL(base).hostname === 'localhost') {
        await page.route('https://selectmyvenue.com/venue.html?*', route => {
          const target = new URL(route.request().url());
          return route.fulfill({ status: 302, headers: { location: base + target.pathname + target.search } });
        });
      }
      const response = await page.goto(base + urlPath, { waitUntil: 'domcontentloaded', timeout: 30000 });
      assert(response && response.status() < 400, `HTTP ${response?.status()} at ${urlPath}`);
      const metrics = await page.evaluate(() => ({
        width: document.documentElement.clientWidth,
        scrollWidth: document.documentElement.scrollWidth,
        title: document.title.trim(),
      }));
      assert(metrics.title, `Empty title at ${urlPath}`);
      assert(metrics.scrollWidth <= metrics.width + 2, `Mobile horizontal overflow at ${urlPath}: ${JSON.stringify(metrics)}`);
      console.log(`PASS mobile ${urlPath}`);
    } catch (error) {
      failures.push(`${urlPath}: ${error.message}`);
      console.error(`FAIL mobile ${urlPath}: ${error.message}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`PASS public-page quality audit: ${htmlFiles.length} HTML pages, local CSS/JS references and 390px mobile layout`);
}
