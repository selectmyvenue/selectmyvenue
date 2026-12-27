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

// Organic vendor landing pages: canonical, meaningful content and crawlable filter links.
const vendorGuides = ["event-vendors-in-gurgaon.html","event-vendors-in-delhi.html","event-vendors-in-noida.html","wedding-photographers-delhi-ncr.html","event-decorators-delhi-ncr.html","event-caterers-cakes-delhi-ncr.html","bridal-makeup-mehendi-delhi-ncr.html","dj-live-entertainment-delhi-ncr.html","event-planners-delhi-ncr.html","wedding-vendors-delhi-ncr.html","birthday-party-vendors-delhi-ncr.html","corporate-event-vendors-delhi-ncr.html"];
const vendorSitemap = await readFile(path.join(root,'sitemap.xml'),'utf8');
for(const filename of vendorGuides){
  const html=await readFile(path.join(root,filename),'utf8');
  assert(html.includes('https://selectmyvenue.com/'+filename),filename+': canonical missing');
  assert(vendorSitemap.includes('<loc>https://selectmyvenue.com/'+filename+'</loc>'),filename+': sitemap entry missing');
  assert(html.includes('class="vs-search-guide"'),filename+': quote guide missing');
  assert((html.match(/<details>/g)||[]).length>=2,filename+': missing customer questions');
  assert(html.includes('/vendors.html?city='),filename+': missing direct city/category search');
}
console.log('PASS vendor organic SEO: '+vendorGuides.length+' unique guides, canonical/sitemap and search links');
const assetFailures = [];
const linkFailures = [];
for (const file of htmlFiles) {
  const html = await readFile(file, 'utf8');
  const relativePage = path.relative(root, file).split(path.sep).join('/');
  assert(/<title[^>]*>\s*[^<]+<\/title>/i.test(html), `${relativePage}: missing page title`);
  assert(/<meta[^>]+name=["']viewport["']/i.test(html), `${relativePage}: missing responsive viewport metadata`);
  assert(/<h1\b[^>]*>/i.test(html), `${relativePage}: missing primary heading`);
  assert(/<meta[^>]+name=["']description["']/i.test(html), `${relativePage}: missing meta description`);
  // Ignore script/template literals: check only navigable document anchors.
  const staticHtml=html.replace(/<script\b[\s\S]*?<\/script>/gi,'');
  for(const match of staticHtml.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)){
    let url;
    try{url=new URL(match[1].replaceAll('&amp;','&'),'https://selectmyvenue.com/'+relativePage);}catch{linkFailures.push(relativePage+' -> '+match[1]);continue}
    if(!['selectmyvenue.com','www.selectmyvenue.com'].includes(url.hostname)||!['https:','http:'].includes(url.protocol))continue;
    let target=path.join(root,decodeURIComponent(url.pathname).replace(/^\/+/,'')); 
    try{const info=await stat(target);if(info.isDirectory())target=path.join(target,'index.html');if(!(await stat(target)).isFile())throw Error('not a page');}
    catch{linkFailures.push(relativePage+' -> '+match[1]);}
  }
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

assert.deepEqual(linkFailures,[],`Missing internal page links:\n${linkFailures.join('\n')}`);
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
      // The shared trust guide must be reachable on all standard public pages.
      if(relativePage==='trust-booking-guide.html'){
        await page.locator('h1').waitFor();
        assert.equal(await page.locator('a[href="/smart-match.html"]').count()>0,true);
        assert.equal(await page.locator('a[href="/privacy.html"]').count()>0,true);
      }
      if(!relativePage.startsWith('venue-pages/')&&relativePage!=='trust-booking-guide.html'&& await page.locator('script[src*="public-header.js"]').count() && await page.locator('footer').count()){
        await page.locator('footer a[href="/trust-booking-guide.html"]').first().waitFor({state:'attached',timeout:8000});
      }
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
  const organicPage = await browser.newPage({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true });
  try{
    await organicPage.goto(base+'/vendors.html?city=Gurgaon&category=Wedding%20photography&utm_source=facebook&utm_medium=organic_social&utm_campaign=smv_customer_vendor_discovery&utm_content=qa', {waitUntil:'domcontentloaded',timeout:30000});
    await organicPage.locator('#filters select[name=city]').waitFor({timeout:10000});
    await organicPage.locator('#clear').click();
    let current=new URL(organicPage.url());
    assert.equal(current.searchParams.get('utm_source'),'facebook');
    assert.equal(current.searchParams.get('utm_medium'),'organic_social');
    assert.equal(current.searchParams.get('utm_campaign'),'smv_customer_vendor_discovery');
    assert.equal(current.searchParams.get('utm_content'),'qa');
    assert.equal(current.searchParams.has('category'),false);
    await organicPage.locator('#filters select[name=city]').selectOption('Delhi');
    current=new URL(organicPage.url());
    assert.equal(current.searchParams.get('city'),'Delhi');
    assert.equal(current.searchParams.get('utm_source'),'facebook');
    assert.equal(current.searchParams.get('utm_content'),'qa');
    console.log('PASS organic vendor campaign attribution across filter reset and city change');
  } catch(error){ failures.push('organic attribution: '+error.message); } finally { await organicPage.close(); }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`PASS public-page quality audit: ${htmlFiles.length} HTML pages, headings/descriptions, internal navigation, local CSS/JS references, trust links and 390px mobile layout`);
}

