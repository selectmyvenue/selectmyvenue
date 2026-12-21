import assert from 'node:assert/strict';

export async function testApp(browser, base) {
  const page = await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,
    userAgent:'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36'});
  const listings = [950,1100,1200,1550,680].map((price,i) => ({
    venue: {id:'98982415-4cc3-4432-a729-340b42cb0a3'+i,venue_name:'Garden '+i,
      city:'Gurugram',area:'Sector 95',capacity_min:50,capacity_max:200,
      price_min_per_person:price,public_listing_enabled:i !== 4, event_types:['Wedding']}
  }));
  let advice;
  try {
    await page.route('**/rest/v1/rpc/smv_public_venues*', route => route.fulfill({json:listings}));
    await page.route('**/functions/v1/smv-ai-assistant', route => {
      advice = route.request().postDataJSON();
      return route.fulfill({json:{reply:'Confirm prices and dates.'}});
    });
    await page.goto(base+'/app/');
    assert.equal(await page.locator('link[rel="manifest"]').getAttribute('href'),'/manifest.webmanifest');
    const manifest = await (await page.request.get(base+'/manifest.webmanifest')).json();
    assert.equal(manifest.start_url,'/?smv_app=customer');
    assert.equal(manifest.display,'standalone');
    for (const icon of manifest.icons) assert.ok((await page.request.get(base+icon.src)).ok());
    assert.ok(await page.locator('#android-steps').evaluate(node=>node.open));
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.getRegistration())?.active);
    await page.evaluate(()=>{
      const event = new Event('beforeinstallprompt',{cancelable:true});
      event.prompt = ()=>{window.wasPrompted=true};
      event.userChoice=Promise.resolve({outcome:'dismissed'});
      window.dispatchEvent(event);
    });
    await page.locator('main [data-smv-install]').click();
    assert.ok(await page.evaluate(()=>window.wasPrompted));
    assert.match(await page.getByRole('status').innerText(),/cancelled/);
    await page.getByText('Try Smart Match').click();
    await page.locator('#match-form').waitFor();
    assert.equal(await page.locator('#mainNav a[href*="list-your-venue"]').count(),0);
    await page.locator('#match-query').fill('GGN mein shaadi 150 log 1.5k per plate 9876543210');
    await page.locator('#match-form [type=submit]').click();
    assert.equal(await page.locator('.pick').count(),3);
    assert.match(await page.locator('.estimate').first().innerText(),/1,42,500/);
    await page.locator('.save').first().click();
    assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('smv_venue_shortlist_v2'))),[listings[0].venue.id]);
    assert.equal(advice,undefined);
    await page.waitForFunction(()=>document.documentElement.dataset.venueAdvisorReady==='true');
    await page.locator('#ai-compare').click();
    await page.getByText('Confirm prices and dates.').waitFor();
    assert.doesNotMatch(JSON.stringify(advice),/9876543210/);
    assert.equal(advice.context.guests,'150');
    assert.equal(advice.context.budgetPerPerson,'1500');
    assert.deepEqual(advice.context.visibleVenueCandidates.map(v=>v.name),['Garden 0','Garden 1','Garden 2']);
    await page.locator('#smvFinalAIClose').click();
    await page.locator('#match-query').fill('Delhi 400 guests');
    await page.locator('#match-form [type=submit]').click();
    assert.equal(await page.locator('.pick').count(),0);
    assert.ok(await page.locator('#ai-compare').isHidden());
    await page.goto(base+manifest.start_url);
    const checkCustomerOnly = async () => {
      await page.waitForSelector('html.smv-customer');
      assert.equal(await page.locator('a[href*="partner.selectmyvenue"], a[href*="crm.selectmyvenue"], a[href*="list-your-venue"], .smv-owner-showcase, .smv-search-owner, .smv-enquiry-offer').count(),0);
      assert.doesNotMatch(await page.locator('body').innerText(),/Partner Login|Master CRM|Partner CRM|List Your Venue/i);
    };
    await checkCustomerOnly();
    assert.equal(await page.locator('#customerEnquiryForm').count(),1);
    await page.locator('#menuToggle').click();
    await page.locator('#mainNav a[href="venues.html"]').click();
    await page.waitForLoadState('load');
    await checkCustomerOnly();
    const install = page.locator('#directory-intro a[data-smv-install]');
    await install.click();
    await page.waitForURL(base+'/app/');
    await page.goto(base+'/venue.html?id='+listings[0].venue.id);
    await page.locator('.venue-profile-main a[data-smv-install]').waitFor();
    await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));
    assert.equal(await page.locator('[data-smv-install]:visible').count(),0);
    console.log('PASS customer-only navigation and preserved enquiry form');
    console.log('PASS app install entry, guest and price matching, public listing gates, saved venues and opt-in AI comparison');
  } finally { await page.close(); }
}
