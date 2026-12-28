import { testBudget } from './event-budget.mjs';
import { testVendors } from './vendor-browser.mjs';
import { testApp } from "./install-and-match.mjs";
import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
const base = (process.env.SMV_SITE_BASE_URL || 'https://selectmyvenue.com').replace(/\/$/, '');
const paths = [
  '/',
  '/venues.html',
  '/venues-in-delhi.html',
  '/venues-in-gurgaon.html',
  '/venues-in-noida.html',
  '/venues-in-faridabad.html',
  '/banquet-halls-in-delhi.html',
  '/banquet-halls-in-gurgaon.html',
  '/wedding-venues-delhi-ncr.html',
  '/wedding-venues-in-delhi.html',
  '/wedding-venues-in-gurgaon.html',
  '/wedding-venues-in-noida.html',
  '/list-your-venue.html',
  '/venue.html',
  '/venue.html?id=072729f0-3813-4fc0-9dd9-12b93a772235',
];

const browser = await chromium.launch({ headless: true });
const failures = [];
async function testQuickEnquiryMock() {
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.route('**/googletagmanager.com/**', route => route.abort());
    await page.setContent(`<!doctype html><html><head><title>Mock enquiry test</title></head><body>
      <form data-smv-quick-enquiry data-source="Website - Mock E2E">
        <input name="customer_name" value="SMV QA Customer">
        <input name="mobile" value="+91 98765 43210">
        <select name="occasion"><option value="Wedding" selected>Wedding</option></select>
        <select name="location"><option value="Delhi" selected>Delhi</option></select>
        <input name="event_date" type="date" required>
        <input name="guests" type="number" value="250">
        <input name="budget_per_person" type="number" value="1500">
        <textarea name="requirements">Mock-only QA. Do not create a real enquiry.</textarea>
        <button type="submit">Submit mock enquiry</button>
        <p data-quick-message aria-live="polite"></p>
      </form>
    </body></html>`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      window.__smvGoogleAdsTagInstalled = true;
      window.gtag = () => {};
      window.supabase = {
        createClient: () => ({
          from: table => ({
            insert: async payload => {
              window.__smvMockInsertCalls.push({ table, payload });
              return { error: null };
            },
          }),
        }),
      };
      window.__smvMockInsertCalls = [];
    });
    await page.addScriptTag({ path: 'quick-enquiry.js' });
    await page.addScriptTag({ path: 'vendors/enquiry-pitch.js' });
    assert.equal(await page.locator('.smv-vendor-after-enquiry').count(),0,'no vendor offer before successful enquiry');
    await page.evaluate(() => document.dispatchEvent(new Event('DOMContentLoaded')));
    assert.equal(await page.locator('form[data-source="Website - Mock E2E"] [name="event_date"]').getAttribute('required'), null, 'event date must not be required');
    await page.locator('form[data-source="Website - Mock E2E"] [name="event_date_not_decided"]').check();
    await page.locator('form[data-source="Website - Mock E2E"] button[type="submit"]').click();
    await page.waitForFunction(() => document.querySelector('[data-quick-message]')?.classList.contains('success'));
    await page.locator('.smv-vendor-after-enquiry').waitFor();
    assert.match(await page.locator('.smv-vendor-after-enquiry a').first().getAttribute('href'),/utm_source=smv_venue_enquiry/);
    assert.equal(await page.locator('.smv-vendor-after-enquiry').count(),1);
    const calls = await page.evaluate(() => window.__smvMockInsertCalls);
    assert.equal(calls.length, 1, 'one mocked insert should be issued');
    assert.equal(calls[0].table, 'customer_enquiries');
    const payload = calls[0].payload;
    assert.equal(payload.customer_name, 'SMV QA Customer');
    assert.equal(payload.mobile, '9876543210');
    assert.equal(payload.location, 'Delhi');
    assert.equal(payload.occasion, 'Wedding');
    assert.equal(payload.event_date, null, 'event date must remain optional');
    assert(payload.requirements.includes('Event date: not decided'));
    assert.equal(payload.guests, 250);
    assert.equal(payload.budget_per_person, 1500);
    assert.equal(payload.source, 'Website - Mock E2E');
    assert.equal(payload.status, 'new');
    assert.equal(payload.assigned_to, null);
    assert.equal(payload.follow_up_at, null);
    assert.equal(payload.last_contacted_at, null);
    assert(payload.requirements.includes('Mock-only QA. Do not create a real enquiry.'));
    assert(payload.requirements.includes('Submitted page:'));
    assert.equal(typeof payload.contact_remark, 'string');
    assert(payload.contact_remark.includes('Landing page:'));
    assert.deepEqual(Object.keys(payload).sort(), [
      'assigned_to','budget_per_person','contact_remark','email','event_date','food_preference','follow_up_at',
      'guests','last_contacted_at','location','mobile','occasion','requirements','source',
      'status','customer_name'
    ].sort(), 'payload must use the existing customer_enquiries fields only');
    console.log('PASS mocked quick-enquiry submission: optional date, Date not decided, payload mapping and existing CRM fields; no real insert');
  } finally {
    await context.close();
  }
}

async function testHomepageSearchVenueProfileLinks() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await context.newPage();
  const venueId = '072729f0-3813-4fc0-9dd9-12b93a772235';
  try {
    let responseBody = {
      success: true,
      crmLeadCreated: true,
      venues: [{
        id: venueId,
        venue_name: 'SMV Mock Banquet',
        venue_type: 'Banquet Hall',
        area: 'Dwarka',
        city: 'Delhi',
        capacity_max: 400,
        price_min_per_person: 1400,
        cover_image_url: 'https://example.com/mock-venue.webp',
        matchReasons: ['City matches', 'Capacity fits'],
        needsConfirmation: ['Event date availability to confirm'],
      }],
    };
    let previewCalls = 0;
    let enquiryCalls = 0;
    const installMockFetch = async (venues, previewFails = false) => page.evaluate(({ venueList, failPreview }) => {
      window.__smvPreviewResponse = { success: true, venues: venueList };
      window.__smvEnquiryResponse = { success: true, crmLeadCreated: true, venues: venueList };
      window.__smvPreviewFails = failPreview;
      window.__smvPreviewCalls = 0;
      window.__smvEnquiryCalls = 0;
      window.fetch = async url => {
        const target = String(url);
        if (target.endsWith('/functions/v1/smv-homepage-venue-preview')) {
          window.__smvPreviewCalls += 1;
          if (window.__smvPreviewFails) return { ok: false, status: 503, json: async () => ({ error: 'Preview temporarily unavailable' }) };
          return { ok: true, status: 200, json: async () => window.__smvPreviewResponse };
        }
        if (target.endsWith('/functions/v1/smv-homepage-search')) {
          window.__smvEnquiryCalls += 1;
          return { ok: true, status: 200, json: async () => window.__smvEnquiryResponse };
        }
        throw new Error('Unexpected fetch in homepage smoke test: ' + target);
      };
    }, { venueList: venues, failPreview: previewFails });
    await page.setContent('<!doctype html><html><head><title>Homepage search test</title></head><body><main><section class="hero"></section></main></body></html>');
    await installMockFetch(responseBody.venues);
    await page.evaluate(venues => {
      window.__smvPreviewResponse = { success: true, venues };
      window.__smvEnquiryResponse = { success: true, crmLeadCreated: true, venues };
    }, responseBody.venues);
    await page.addScriptTag({ path: 'homepage-search-first.js' });
    await page.addScriptTag({ path: 'vendors/enquiry-pitch.js' });
    const form = page.locator('#smvHomepageSearchForm');
    await form.locator('[data-preset-field="guests"][data-preset-value="250"]').click();
    assert.equal(await form.locator('[name="guests"]').inputValue(), '250');
    await form.locator('[data-preset-field="budgetPerPerson"][data-preset-value="1500"]').click();
    assert.equal(await form.locator('[name="budgetPerPerson"]').inputValue(), '1500');
    assert.match(await form.locator('#smvBudgetHint').innerText(), /3,75,000/);
    assert.match(await form.locator('.smv-search-submit').innerText(), /Get My Smart Venue Shortlist/);
    await form.locator('[name="guests"]').fill('100');
    await form.locator('[name="budgetPerPerson"]').fill('1500');
    assert.match(await form.locator('#smvBudgetHint').innerText(), /1,50,000/);
    await form.locator('[name="guests"]').fill('');
    await form.locator('[name="budgetPerPerson"]').fill('');
    assert.equal(await form.locator('#smvBudgetHint').isVisible(), false);
    await form.locator('[name="eventDateNotDecided"]').check();
    assert.equal(await form.locator('[name="eventDate"]').isDisabled(), true);
    await form.locator('[name="eventDateNotDecided"]').uncheck();
    assert.equal(await form.locator('[name="eventDate"]').isEnabled(), true);
    await form.locator('[name="eventType"]').selectOption({ label: 'Wedding' });
    await form.locator('[name="city"]').selectOption({ label: 'Delhi' });
    await form.locator('button[type="submit"]').click();
    await page.locator('#smvHomepageSearchResults').waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => window.__smvPreviewCalls), 1, 'first search must request read-only venue preview');
    assert.equal(await page.evaluate(() => window.__smvEnquiryCalls || 0), 0, 'browsing venue results must not create a CRM enquiry');
    assert.equal(await page.locator('.smv-vendor-after-enquiry').count(),0,'preview alone is not a saved enquiry');
    assert.equal(await page.locator('#smvSearchContact').isVisible(), true, 'contact details may appear only after preview results');
    await form.locator('[name="customerName"]').fill('SMV QA Customer');
    await form.locator('[name="mobile"]').fill('9876543210');
    await form.locator('[name="contactConsent"]').check();
    await form.locator('button[type="submit"]').click();
    await page.locator('#smvHomepageSearchResults').waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => window.__smvEnquiryCalls), 1, 'explicit contact submission should call the existing CRM enquiry endpoint once');
    await page.locator('#smvHomepageSearchResults .smv-vendor-after-enquiry').waitFor();
    const profileLink = page.locator('#smvHomepageSearchGrid a[href^="venue.html?id="]').first();
    assert.equal(await profileLink.getAttribute('href'), 'venue.html?id=' + venueId, 'homepage result must link to its exact venue profile');
    assert.equal(await page.locator('#smvHomepageSearchGrid a').filter({ hasText: 'Check Availability' }).getAttribute('href'), 'venue.html?id=' + venueId + '&quote=1');
    assert(await page.locator('#smvHomepageSearchGrid').getByText('Matching details').isVisible());
    assert(await page.locator('#smvHomepageSearchGrid').getByText(/Confirm with venue:/).isVisible());
    console.log('PASS homepage search result: venue profile link, availability enquiry link and separate match/confirmation notes');

    responseBody = { success: true, crmLeadCreated: true, venues: [] };
    await page.evaluate(venues => {
      window.__smvPreviewResponse = { success: true, venues };
      window.__smvEnquiryResponse = { success: true, crmLeadCreated: true, venues };
    }, responseBody.venues);
    await page.setContent('<!doctype html><html><head><title>Homepage search empty-state test</title></head><body><main><section class="hero"></section></main></body></html>');
    await installMockFetch(responseBody.venues);
    await page.evaluate(venues => {
      window.__smvPreviewResponse = { success: true, venues };
      window.__smvEnquiryResponse = { success: true, crmLeadCreated: true, venues };
    }, responseBody.venues);
    await page.addScriptTag({ path: 'homepage-search-first.js' });
    const emptyForm = page.locator('#smvHomepageSearchForm');
    await emptyForm.locator('[name="eventType"]').selectOption({ label: 'Wedding' });
    await emptyForm.locator('[name="city"]').selectOption({ label: 'Delhi' });
    await emptyForm.locator('button[type="submit"]').click();
    await page.locator('#smvHomepageSearchResults').waitFor({ state: 'visible' });
    await page.locator('#smvSearchContact').waitFor({ state: 'visible' });
    await emptyForm.locator('[name="customerName"]').fill('SMV QA Customer');
    await emptyForm.locator('[name="mobile"]').fill('9876543210');
    await emptyForm.locator('[name="contactConsent"]').check();
    await emptyForm.locator('button[type="submit"]').click();
    await page.locator('#smvHomepageSearchResults').waitFor({ state: 'visible' });
    assert(await page.locator('#smvHomepageSearchGrid a[href="venues.html"]').isVisible(), 'empty match state must offer browse-all fallback');
    console.log('PASS homepage search empty state: customer is directed to browse all venues');

    await page.setContent('<!doctype html><html><head><title>Homepage preview failure fallback test</title></head><body><main><section class="hero"></section></main></body></html>');
    await installMockFetch([], true);
    await page.addScriptTag({ path: 'homepage-search-first.js' });
    const fallbackForm = page.locator('#smvHomepageSearchForm');
    await fallbackForm.locator('[name="eventType"]').selectOption({ label: 'Wedding' });
    await fallbackForm.locator('[name="city"]').selectOption({ label: 'Delhi' });
    await fallbackForm.locator('button[type="submit"]').click();
    await page.locator('#smvSearchContact').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#smvHomepageSearchResults').isVisible(), false, 'failed preview should not display fabricated results');
    assert.match(await page.locator('#smvHomepageSearchStatus').textContent(), /preview is temporarily unavailable/i);
    await fallbackForm.locator('[name="customerName"]').fill('SMV QA Customer');
    await fallbackForm.locator('[name="mobile"]').fill('9876543210');
    await fallbackForm.locator('[name="contactConsent"]').check();
    await fallbackForm.locator('button[type="submit"]').click();
    await page.locator('#smvHomepageSearchResults').waitFor({ state: 'visible' });
    assert.equal(await page.evaluate(() => window.__smvEnquiryCalls), 1, 'existing CRM enquiry endpoint must remain available when preview fails');
    console.log('PASS homepage preview failure fallback: customer can still submit an enquiry through the existing CRM endpoint');
  } finally {
    await context.close();
  }
}

async function testShareableDirectorySearch() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const venues = [
    { id: "98982415-4cc3-4432-a729-340b42cb0a35", venue_name: "Garden fixture", city: "Gurgaon", area: "Sohna Road", event_types: ["Wedding"] },
    { id: "afa8411a-426d-43a3-b15b-1953bc612543", venue_name: "City fixture", city: "Delhi", area: "Lajpat Nagar", event_types: ["Birthday"] },
  ];
  try {
    // The directory also preloads this RPC before the SDK runs. Keep both paths on the same fixture.
    await page.route('**/rest/v1/rpc/smv_public_venues*', route => route.fulfill({json: venues}));
    await page.route("**/npm/@supabase/supabase-js@2*", route => route.fulfill({
      contentType: "text/javascript",
      body: `window.supabase = { createClient: () => ({ rpc: async () => ({ data: ${JSON.stringify(venues)}, error: null }) }) };`,
    }));
    await page.goto(base + "/");
    await page.locator("#smvTopCity").selectOption("Gurgaon");
    await page.locator(".occasion-finder [name=occasion]").selectOption("Wedding");
    await page.locator("#smvTopSearch").fill("Sohna");
    await page.locator("#smvTopFind").click();
    await page.locator(".venue-card").first().waitFor();
    assert.equal(await page.locator(".venue-card").count(), 1);
    assert.match(await page.locator(".venue-card").innerText(), /Garden fixture/);
    await page.locator("#smvBrowseSort").selectOption("name");
    assert.equal(new URL(page.url()).searchParams.get("sort"), "name");
    await page.reload();
    await page.locator(".venue-card").first().waitFor();
    assert.equal(await page.locator("#smvBrowseSort").inputValue(), "name");
    await page.locator(".smv-result-bar .smv-clear").click();
    assert.equal(new URL(page.url()).searchParams.size, 0);
    assert.equal(await page.locator(".venue-card").count(), 2);
    console.log("PASS mobile occasion finder, shareable filters, sort and reset");
  } finally {
    await page.close();
  }
}

async function testVenueDecisions() {
  const listings = [
    {id:'98982415-4cc3-4432-a729-340b42cb0a35',venue_name:'Garden fixture',city:'Gurgaon',area:'Sector 66',venue_type:'Farmhouse',event_types:['Wedding'],capacity_min:80,capacity_max:200,price_min_per_person:1200,price_max_per_person:1800,parking_available:true},
    {id:'afa8411a-426d-43a3-b15b-1953bc612543',venue_name:'Hotel fixture',city:'Delhi',area:'Lajpat Nagar',event_types:['Wedding'],venue_type:'Hotel',food_veg:true},
    {id:'dabdf6af-49b5-4f25-8693-cdc049e4bd2b',venue_name:'Noida fixture',city:'Noida',area:'Sector 18',venue_type:'Hotel'}
  ];
  const homeListings = [...listings, ...['A', 'B'].map(suffix => ({
    id: 'extra-' + suffix, venue_name: 'Hotel ' + suffix, city: 'Delhi', venue_type: 'Hotel'
  }))];
  for (const width of [390, 1280]) {
    const page = await browser.newPage({viewport:{width,height:860}});
    const calls = [];
    try {
      await page.route('**/rest/v1/rpc/smv_public_venues*', route =>
        route.fulfill({json: new URL(page.url()).pathname === '/' ? homeListings : listings}));
      await page.route('**/npm/@supabase/supabase-js@2*', route => route.fulfill({
        contentType:'text/javascript',body:`window.supabase = {createClient: () => ({
          rpc: async () => ({data:location.pathname === '/' ? ${JSON.stringify(homeListings)} : ${JSON.stringify(listings)},error:null}),
          storage:{from:()=>({list:async path=>{if(path.endsWith('/gallery')) throw new Error('Fixture gallery offline');return {data:[],error:null};}})}
        })};`
      }));
      await page.route('**/functions/v1/smv-ai-assistant', route => {
        calls.push(route.request().postDataJSON());
        return route.fulfill({json:{reply:'Ask the venue to confirm availability and final pricing.'}});
      });
      await page.goto(base + '/');
      const farmhouse = page.locator('#venue-type-links a').filter({hasText:'Farmhouse'});
      await farmhouse.waitFor();
      const announcement = page.locator('#smvCommissionStrip');
      await announcement.waitFor({state:'visible'});
      assert.match(await announcement.locator('.smv-strip-copy').first().innerText(), /Zero booking commission for venue partners/);
      assert(await page.evaluate(() => document.getElementById('smvSiteHeader').nextElementSibling?.id === 'smvCommissionStrip'), 'Announcement must sit directly below header');
      const stripBox = await announcement.boundingBox();
      assert(stripBox.width <= width + 1, 'Announcement must not overflow the viewport');
      await page.getByRole('button', {name:'Pause announcement'}).click();
      assert.equal(await announcement.getAttribute('data-paused'), 'true');
      await page.getByRole('button', {name:'Resume announcement'}).click();
      assert.equal(await announcement.getAttribute('data-paused'), 'false');
      assert.match(await farmhouse.innerText(), /1 venue/);
      const cards = page.locator('#homeVenueGrid .home-venue-card:visible');
      assert.equal(await cards.count(), 3);
      // Discovery is the first experience; the generic inventory follows the planning tools.
      await page.locator('#smvHomepageSearchForm').waitFor({state:'visible'});
      const orderedSections = ['#home', '.trust-strip', '.smv-match-promise', '.smv-home-search', '#how', '#occasion-collections', '.smv-locations-section', '#aiPlanner', '#enquiry', '#featuredVenues', '#about', '#contact'];
      const positions = await page.evaluate(selectors => selectors.map(selector => {
        const element = document.querySelector(selector);
        if (!element) throw new Error('Missing homepage section: ' + selector);
        return {selector, top:element.getBoundingClientRect().top, height:element.getBoundingClientRect().height};
      }), orderedSections);
      for (let i = 1; i < positions.length; i++) {
        assert(positions[i].height > 0, positions[i].selector + ' should remain visible');
        assert(positions[i].top >= positions[i-1].top + positions[i-1].height - 2, positions[i].selector + ' must follow ' + positions[i-1].selector);
      }
      const resultOrder = await page.evaluate(() => {
        const search = document.querySelector('.smv-home-search');
        return search.nextElementSibling?.id === 'smvHomepageSearchResults' && search.nextElementSibling?.nextElementSibling?.id === 'smvVenueCompare';
      });
      assert(resultOrder, 'Search results and comparison must stay directly after the matching form');
      await page.getByRole('button', {name:'Show more venues'}).click();
      assert.equal(await cards.count(), 4);
      const filter = page.locator('#featuredVenues .smv-home-market-filter-toggle');
      await filter.click();
      await page.locator('#featuredVenues [data-category="type"][data-value="Farmhouse"]').click();
      assert.equal(await cards.count(), 1);
      await page.locator('#featuredVenues .smv-home-clear-all').click();
      assert.equal(await cards.count(), 3);
      await filter.click();
      const homeSave = page.locator('.home-save-venue').first();
      const homeId = await homeSave.getAttribute('data-save-venue');
      await homeSave.click();
      assert.equal(await homeSave.getAttribute('aria-pressed'), 'true');
      await farmhouse.click();
      await page.locator('#venueGrid .venue-card').first().waitFor();
      assert.equal(await page.locator('#venueGrid .venue-card').count(), 1);
      await page.goto(base + '/venue.html?id=' + homeId);
      const profileSave = page.locator('#profile-save');
      await profileSave.waitFor();
      assert.equal(await profileSave.getAttribute('aria-pressed'), 'true');
      await profileSave.click();
      assert.equal(await profileSave.getAttribute('aria-pressed'), 'false');
      const brief = new URL(await page.locator('#profile-share-brief').getAttribute('href'));
      assert.equal(brief.hostname, 'wa.me');
      assert.match(brief.searchParams.get('text'), /Guest capacity:/);
      assert(brief.searchParams.get('text').includes('venue.html?id=' + homeId));
      await page.goto(base + '/venues.html?q=sec-66+ggn');
      await page.locator('.venue-card').first().waitFor();
      assert.equal(await page.locator('.venue-card').count(),1);
      await page.locator('.smv-result-bar .smv-clear').click();
      // Clearing returns to All locations, including Noida. The homepage keeps its focus cities.
      const expectAllLocations = async () => {
        assert.equal(await page.locator('#smvBrowseCity').inputValue(), '');
        assert.equal(await page.locator('#venueGrid .venue-card').count(), listings.length);
        for (const v of listings) {
          assert.equal(await page.locator('#venueGrid .venue-card').filter({hasText:v.venue_name}).count(),1);
        }
      };
      await expectAllLocations();
      await page.locator('#smvBrowseCity').selectOption('Noida');
      assert.match(await page.locator('#venueGrid').innerText(),/Noida fixture/);
      await page.locator('[data-shortlist]').click();
      await page.locator('#smvBrowseCity').selectOption('Faridabad');
      assert.equal(await page.locator('.venue-card').count(),0);
      await page.locator('.smv-result-bar .smv-clear').click();
      await page.locator('[data-shortlist]').first().click();
      assert.match(await page.locator('.smv-share-shortlist').getAttribute('href'),/wa.me/);
      await page.locator('[data-compare]').first().click();
      assert(await page.locator('#smvCompareBtn').isDisabled());
      await page.locator('[data-compare]').nth(1).click();
      await page.locator('#smvCompareBtn').click();
      assert.equal(await page.locator('dialog[open] .compare-venues article').count(),2);
      await page.keyboard.press('Escape');
      await page.locator('#smvCompareBtn').click();
      await page.locator('[data-compare-advice]').click();
      await page.waitForFunction(()=>document.querySelector('#smvFinalAIConversation')?.innerText.includes('final pricing'));
      assert.deepEqual(calls.at(-1).context.visibleVenueCandidates.map(v=>v.name).sort(),['Garden fixture','Hotel fixture']);
      await page.goto(base + '/venue.html?id=' + listings[0].id);
      await page.locator('#estimate-guests').fill('150');
      assert.match(await page.locator('#estimate-total').innerText(),/1,80,000.*2,70,000/);
      await page.locator('#estimate-guests').fill('201');
      assert.match(await page.locator('#estimate-fit').innerText(),/Above the listed capacity/);
      await page.locator('[data-profile-advice]').click();
      await page.waitForFunction(()=>document.querySelector('#smvFinalAIConversation')?.innerText.includes('final pricing'));
      assert.equal(calls.at(-1).context.currentVenue.name,'Garden fixture');
      await page.goto(base + '/venue.html?id=' + listings[1].id);
      await page.locator('#venueProfile').waitFor();
      assert.equal(await page.locator('#venueProfileName').innerText(), 'Hotel fixture');
      assert(await page.locator('#venue-estimate').isHidden(), 'A profile without published prices must hide the estimator');
      assert(await page.locator('a[href="#venue-estimate"]').isHidden(), 'Hide the empty estimate tab too');
      const callLink = page.locator('#smvSiteHeader .header-contact');
      assert(await callLink.isVisible());
      assert.equal(await callLink.getAttribute('href'), 'tel:+918368322256');
      assert.match(await callLink.innerText(), /83683 22256$/);
      const menu = page.locator('#menuToggle');
      if (await menu.isVisible()) await menu.click();
      const saved = page.locator('#mainNav [data-nav-saved]');
      assert.equal(await saved.getAttribute('aria-label'), 'Shortlist, 2 saved venues');
      await saved.click();
      await page.locator('#venueGrid .venue-card').first().waitFor();
      assert.equal(await page.locator('#venueGrid .venue-card').count(), 2);
      assert.match(await page.locator('#venueGrid').innerText(), /Noida fixture/);
      assert.equal(await saved.getAttribute('aria-current'), 'page');
      await page.locator('[data-shortlist]').first().click();
      assert.equal(await saved.getAttribute('aria-label'), 'Shortlist, 1 saved venue');
      await page.locator('[data-shortlist]').click();
      assert(await page.getByRole('heading', {name:'Your shortlist is empty'}).isVisible());
      await page.locator('.smv-empty a').click();
      await page.waitForSelector('#venueGrid .venue-card');
      await expectAllLocations();
      console.log('PASS venue decisions at '+width+'px: regional inventory, shortlist, keyboard comparison, AI context and estimates');
    } finally { await page.close(); }
  }
}

async function testMobileMenuOptionNavigation() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    const response = await page.goto(base + '/', { waitUntil: 'domcontentloaded', timeout: 45000 });
    assert(response && response.status() < 400, 'homepage should load for menu-option test');
    const menuButton = page.locator('#menuToggle');
    const mainNav = page.locator('#mainNav');
    await menuButton.waitFor({ state: 'visible', timeout: 10000 });
    await menuButton.click();
    await page.waitForFunction(() => document.getElementById('mainNav')?.classList.contains('open'), undefined, { timeout: 5000 });
    const venuesLink = page.locator('#mainNav a[href="venues.html"]');
    assert(await venuesLink.isVisible(), 'Browse Venues menu option should be visible when menu opens');
    await venuesLink.click();
    await page.waitForFunction(() => location.pathname.endsWith('/venues.html'), undefined, { timeout: 5000 });
    assert(!(await mainNav.evaluate(el => el.classList.contains('open'))), 'menu should close after selecting a navigation option');
    console.log('PASS mobile hamburger option: Browse Venues is clickable, navigates, and closes menu');
  } finally {
    await context.close();
  }
}

async function testVendorOpportunityReceipts(){
  const page=await browser.newPage({viewport:{width:320,height:820}});
  try{
    await page.setContent('<main><form><p id="customerEnquiryMessage" class="error">Unable to submit</p></form><div><p id="venueQuoteStatus"></p><p id="venueQuickStatus"></p></div><div class="smv-popup-form-side"></div></main>');
    await page.addScriptTag({path:'vendors/enquiry-pitch.js'});
    assert.equal(await page.locator('.smv-vendor-after-enquiry').count(),0);
    await page.evaluate(()=>{
      document.getElementById('customerEnquiryMessage').className='success';document.getElementById('customerEnquiryMessage').textContent='Requirement received!';
      const q=document.getElementById('venueQuoteStatus');q.className='venue-quote-status success';q.textContent='Site visit request received.';
      const v=document.getElementById('venueQuickStatus');v.className='venue-quick-status success';v.textContent='Requirement received!';
      document.querySelector('.smv-popup-form-side').innerHTML='<div class="smv-popup-success-box"><h3>Requirement Received!</h3><button id="smvSuccessClose">Continue browsing</button></div>';
    });
    await page.waitForFunction(()=>document.querySelectorAll('.smv-vendor-after-enquiry').length===4);
    assert(await page.locator('.smv-popup-success-box .smv-vendor-after-enquiry').isVisible());
    const hrefs=await page.locator('.smv-vendor-after-enquiry a').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
    assert(hrefs.every(h=>h.startsWith('/vendors.html?utm_source=smv_venue_enquiry&utm_medium=referral&utm_campaign=vendor_discovery')));
    assert(hrefs.some(h=>h.endsWith('#request')));
    await page.evaluate(()=>{document.getElementById('customerEnquiryMessage').textContent='Requirement received!';});
    assert.equal(await page.locator('.smv-vendor-after-enquiry').count(),4);
    await page.evaluate(()=>{const q=document.getElementById('venueQuoteStatus');q.className='error';q.textContent='Please try again';});
    await page.waitForFunction(()=>document.querySelectorAll('.smv-vendor-after-enquiry').length===3);
    for(const width of [320,375,768,1440]){await page.setViewportSize({width,height:820});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'offer overflow at '+width)}
    console.log('PASS vendor opportunity: real receipt selectors, no error pitch, no duplicate, fixed non-personal links, responsive.');
  }finally{await page.close()}
}

try {
  await testApp(browser,base);
  await testVendors(browser,base);
  await testBudget(browser,base);
  await testQuickEnquiryMock();
  await testVendorOpportunityReceipts();
  await testShareableDirectorySearch();
  await testVenueDecisions();
  await testHomepageSearchVenueProfileLinks();
  await testMobileMenuOptionNavigation();
  for (const path of paths) {
    for (const viewport of [
      { name: 'mobile-320', viewport: { width: 320, height: 780 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
      { name: 'mobile-360', viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
      { name: 'mobile-390', viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
      { name: 'mobile-430', viewport: { width: 430, height: 932 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
      { name: 'tablet', viewport: { width: 768, height: 1024 }, deviceScaleFactor: 1, isMobile: false, hasTouch: true },
      { name: 'desktop', viewport: { width: 1365, height: 900 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
    ]) {
      const context = await browser.newContext({
        viewport: viewport.viewport,
        deviceScaleFactor: viewport.deviceScaleFactor || 1,
        isMobile: Boolean(viewport.isMobile),
        hasTouch: Boolean(viewport.hasTouch),
      });
      const page = await context.newPage();
      const pageErrors = [];
      await page.addInitScript(() => {
        window.addEventListener('error', event => {
          if (event.message) window.__smvBrowserErrors = [...(window.__smvBrowserErrors || []), `${event.message} at ${event.filename || 'inline'}:${event.lineno || 0}:${event.colno || 0}`];
        });
      });
      page.on('pageerror', error => pageErrors.push(`${error.message} | ${error.stack || ''}`));
      if (path === '/' && viewport.name.startsWith('mobile-')) {
        // Stub the read-only public venue RPC so the current marketplace filter
        // UI is tested deterministically without relying on production venue data.
        await page.route('**/rest/v1/rpc/smv_public_venues*', route => route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: '[]',
        }));

      }
      try {
        const response = await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 45000 });
        assert(response && response.status() < 400, `HTTP status for ${path}: ${response?.status()}`);
        await page.locator('body').waitFor({ state: 'visible' });
        assert((await page.title()).trim().length > 0, `missing document title at ${path}`);
        if (path !== '/list-your-venue.html') {
          const installLink = page.locator('main [data-smv-install]').first();
          await installLink.waitFor({state:'visible', timeout:10000});
          assert.equal(await installLink.getAttribute('href'), '/app/');
          assert.equal(await page.locator('footer [data-smv-install]').getAttribute('href'), '/app/');
          assert.ok(await installLink.evaluate(el => {
            const box = el.getBoundingClientRect();
            return box.y >= 0 && box.bottom <= innerHeight && box.left >= 0 && box.right <= innerWidth &&
              el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
          }), 'Download App should be in view and tappable on ' + path);
        }
        if (path === '/') {
          assert.equal(await page.locator('#customerEnquiryForm').count(), 1, 'homepage should keep one main enquiry form');
          assert.equal(await page.locator('#smvHomepageSearchForm').count(), 1, 'homepage should show the restored short venue search form');
          assert.equal(await page.locator('#smvHeroFinder').count(), 0, 'homepage should not render a competing legacy hero search form');
          assert(await page.locator('#smvHomepageSearchForm').isVisible(), 'hero venue search form should be visible');
          assert.equal(await page.locator('#smvHomepageSearchForm > .smv-search-grid > .smv-search-field:not([aria-hidden="true"])').count(), 6, 'homepage search should keep six core fields');
          assert.equal(await page.locator('#smvHomepageSearchForm .smv-search-advanced .smv-search-field').count(), 2, 'venue type and food should remain optional advanced filters');
          assert.equal(await page.locator('#smvHomepageSearchForm .smv-search-advanced').evaluate(el => el.open), false, 'advanced filters should start collapsed');
          assert.equal(await page.locator('#customerEventDate').getAttribute('required'), null, 'homepage event date must be optional');
          assert.equal(await page.locator('#customerDateFlexible').count(), 1, 'homepage should offer Date not decided');
          const optionalFilters = page.locator('#smvHomepageSearchForm .smv-search-advanced');
          assert.equal(await optionalFilters.count(), 1, 'optional venue filters should be expandable');
          assert.equal(await optionalFilters.evaluate(el => el.open), false, 'optional venue filters should start collapsed');
          await optionalFilters.locator('summary').click();
          assert.equal(await optionalFilters.evaluate(el => el.open), true, 'optional venue filters should expand on click');
          await optionalFilters.locator('summary').click();
          assert.equal(await optionalFilters.evaluate(el => el.open), false, 'optional venue filters should collapse on second click');
        }
        if (viewport.name.startsWith('mobile-')) {
          await page.waitForSelector('#menuToggle', { state: 'visible', timeout: 10000 });
          const menuButton = page.locator('#menuToggle');
          const mainNav = page.locator('#mainNav');
          assert.equal(await menuButton.count(), 1, `exactly one mobile menu button should exist at ${path}`);
          assert.equal(await mainNav.count(), 1, `exactly one main navigation should exist at ${path}`);
          await menuButton.click();
          await page.waitForFunction(() => document.getElementById('menuToggle')?.getAttribute('aria-expanded') === 'true' && document.getElementById('mainNav')?.classList.contains('open'), undefined, { timeout: 5000 }).catch(error => { throw new Error('MENU OPEN: ' + error.message); });
          assert(await mainNav.isVisible(), `mobile menu should open at ${path}`);
          await menuButton.click();
          await page.waitForFunction(() => document.getElementById('menuToggle')?.getAttribute('aria-expanded') === 'false' && !document.getElementById('mainNav')?.classList.contains('open'), undefined, { timeout: 5000 }).catch(error => { throw new Error('MENU CLOSE: ' + error.message); });
          if (path === '/') {
            // The live venue network may legitimately return zero eligible public listings.
            // In that case the loader shows its empty state and does not render marketplace filters.
            // When cards exist, exercise the mobile filter toggle and panel end-to-end.
            await page.waitForFunction(() => {
              const grid = document.getElementById('homeVenueGrid');
              return !!grid && (grid.querySelector('.home-venue-card') || grid.querySelector('.smv-venue-load-note'));
            }, undefined, { timeout: 20000 });
            const hasVenueCards = await page.locator('#homeVenueGrid .home-venue-card').count() > 0;
            if (hasVenueCards) {
              await page.waitForSelector('#featuredVenues .smv-home-market-filter-toggle', { state: 'visible', timeout: 15000 });
              const filterToggle = page.locator('#featuredVenues .smv-home-market-filter-toggle');
              const filterPanel = page.locator('#featuredVenues .smv-home-filter-panel');
              await filterToggle.click();
              await page.waitForFunction(() => {
                const panel = document.querySelector('#featuredVenues .smv-home-filter-panel');
                return !!panel && panel.classList.contains('open') && getComputedStyle(panel).display !== 'none' && panel.getBoundingClientRect().height > 0;
              }, undefined, { timeout: 3000 }).catch(error => { throw new Error('HOMEPAGE FILTER OPEN: ' + error.message); });
              assert(await page.locator('#featuredVenues .smv-filter-choice').first().isVisible(), 'current marketplace filter choices must be visible after tapping Filter Venues');
              await filterToggle.click();
              await page.waitForFunction(() => {
                const panel = document.querySelector('#featuredVenues .smv-home-filter-panel');
                return !!panel && !panel.classList.contains('open') && getComputedStyle(panel).display === 'none';
              }, undefined, { timeout: 3000 }).catch(error => { throw new Error('HOMEPAGE FILTER CLOSE: ' + error.message); });
            } else {
              assert(await page.locator('#homeVenueGrid .smv-venue-load-note').isVisible(), 'homepage should show a clear venue loading/empty state when no public listings are eligible');
            }

            await page.waitForSelector('.smv-home-enquiry-edge', { state: 'visible', timeout: 10000 });
            const edge = page.locator('.smv-home-enquiry-edge');
            const tab = page.locator('#smvHomeEnquiryTab');
            const drawer = page.locator('#smvHomeEnquiryDrawer');
            assert.equal(await tab.count(), 1, 'exactly one Get Matched tab must exist on mobile homepage');
            const before = await edge.evaluate(el => el.getBoundingClientRect().top);
            const rect = await edge.boundingBox();
            assert(rect, 'Get Matched banner must have a hit area');
            assert(rect.x <= 2, `Get Matched banner must stay attached to the left edge on mobile (x=${rect.x})`);
            await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
            await page.mouse.down();
            await page.mouse.move(rect.x + rect.width / 2, Math.min(page.viewportSize().height - 12, rect.y + rect.height / 2 + 70), { steps: 8 });
            await page.mouse.up();
            await page.waitForTimeout(100);
            const after = await edge.evaluate(el => el.getBoundingClientRect().top);
            assert(Math.abs(after - before) > 25, 'Get Matched banner must move vertically after drag');
            assert(!(await drawer.evaluate(el => el.classList.contains('is-open'))), 'Dragging must not open the enquiry drawer');

            // Exercise the actual touch path as well as mouse input. Reset the
            // tab to a known central position first so the second drag has room
            // to move even after the mouse-drag test above.
            await edge.evaluate(el => {
              el.style.setProperty('top', '44%', 'important');
              el.style.setProperty('transform', 'translateY(-50%)', 'important');
            });
            await page.waitForTimeout(50);
            const touchSession = await context.newCDPSession(page);
            const touchStartBox = await edge.boundingBox();
            assert(touchStartBox, 'Get Matched banner must have a touch hit area');
            const touchX = Math.min(page.viewportSize().width - 8, touchStartBox.x + 28);
            const touchStartY = touchStartBox.y + touchStartBox.height / 2;
            const touchPoints = (y) => [{ id: 1, x: touchX, y }];
            const touchBefore = await edge.evaluate(el => el.getBoundingClientRect().top);
            await touchSession.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoints(touchStartY) });
            for (let i = 1; i <= 8; i++) {
              await touchSession.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoints(touchStartY + 56 * i / 8) });
            }
            await touchSession.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await page.waitForTimeout(100);
            const touchAfter = await edge.evaluate(el => el.getBoundingClientRect().top);
            assert(Math.abs(touchAfter - touchBefore) > 25, 'Get Matched banner must move vertically on a real touch drag');
            assert(!(await drawer.evaluate(el => el.classList.contains('is-open'))), 'Touch-dragging must not open the enquiry drawer');

            await page.waitForTimeout(550);
            // Verify a genuine touchscreen tap after the drag gesture.
            await tab.tap();
            await page.waitForFunction(() => document.getElementById('smvHomeEnquiryDrawer')?.classList.contains('is-open'), undefined, { timeout: 1500 }).catch(error => { throw new Error('GET MATCHED OPEN: ' + error.message); });
            assert(await drawer.isVisible(), 'Tapping Get Matched must open the enquiry drawer');
            await page.locator('#smvHomeEnquiryClose').click();
            await page.waitForFunction(() => !document.getElementById('smvHomeEnquiryDrawer')?.classList.contains('is-open'), undefined, { timeout: 5000 }).catch(error => { throw new Error('DRAWER CLOSE: ' + error.message); });
          }
        }
        if (path === '/') {
          assert(await page.locator('.smv-search-story').isVisible(), 'Editorial photo panel should be visible');
          assert.equal(await page.locator('.smv-journey-step').count(), 3);
          assert.equal(await page.locator('.smv-journey-score').count(), 3);
          assert(await page.locator('.smv-journey-note').isVisible());
        }
        if (path === '/list-your-venue.html') {
          assert(await page.locator('#applyTitle').isVisible(), 'Partner form title must be visible');
          const titleStyle = await page.locator('#applyTitle').evaluate(el => ({color:getComputedStyle(el).color, background:getComputedStyle(el.closest('.smv-partner-form-heading')).backgroundColor}));
          assert.equal(titleStyle.color, 'rgb(255, 248, 233)', 'Partner heading must use high contrast ivory');
          assert.equal(titleStyle.background, 'rgb(23, 63, 52)', 'Partner form heading must use emerald backdrop');
        }
        const metrics = await page.evaluate(() => ({
          viewport: document.documentElement.clientWidth,
          documentWidth: document.documentElement.scrollWidth,
          bodyWidth: document.body.scrollWidth,
          h1Count: document.querySelectorAll('h1').length,
          formCount: document.querySelectorAll('form').length,
          overflowElements: [...document.querySelectorAll('body *')]
            .map(el => ({tag: el.tagName, id: el.id, className: typeof el.className === 'string' ? el.className.slice(0, 120) : '', width: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right), text: (el.innerText || '').trim().slice(0, 70)}))
            .filter(el => el.width > document.documentElement.clientWidth + 2 || el.right > document.documentElement.clientWidth + 2)
            .slice(0, 12),
        }));
        if (metrics.bodyWidth > metrics.viewport + 2 && metrics.documentWidth <= metrics.viewport + 2) {
          console.warn(`DIAGNOSTIC body-only overflow (often off-canvas fixed panels): ${path} (${viewport.name}) ${JSON.stringify(metrics.overflowElements)}`);
        }
        assert(
          metrics.documentWidth <= metrics.viewport + 2,
          `document horizontal overflow at ${path} (${viewport.name}): ${JSON.stringify(metrics)}`,
        );
        if (path !== '/venue.html') {
          assert(metrics.h1Count >= 1, `missing H1 at ${path}`);
        }
        const windowErrors = await page.evaluate(() => window.__smvBrowserErrors || []);
        assert.deepEqual([...pageErrors, ...windowErrors], [], `JavaScript runtime errors at ${path}: ${[...pageErrors, ...windowErrors].join('; ')}`);
        console.log(`PASS ${path} ${viewport.name} title="${(await page.title()).trim()}" forms=${metrics.formCount}`);
      } catch (error) {
        failures.push(`${path} ${viewport.name}: ${error.message}`);
        console.error(`FAIL ${path} ${viewport.name}: ${error.message}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
}
