import assert from 'node:assert/strict';

export async function testBudget(browser, base) {
  const ctx=await browser.newContext({serviceWorkers:'block'});
  const page=await ctx.newPage();
  page.setDefaultTimeout(4500);
  const errors=[];
  page.on('pageerror', e=>errors.push(e.message));
  await ctx.route('**/*', r=>{
    const u=new URL(r.request().url());
    if (u.origin===new URL(base).origin) return r.continue();
    if (u.pathname.endsWith('/rpc/smv_public_venues')) return r.fulfill({json:[{venue:{
      id:'abcdef98-1234-1234-1234-123456abcdef',city:'Gurgaon',venue_name:'Example hall',event_types:['Wedding'],
      capacity_min:80,capacity_max:220,price_min_per_person:1250
    }}]});
    if(r.request().resourceType()==='script')return r.fulfill({body:'',contentType:'application/javascript'});
    return r.fulfill({json:{items:[]}});
  });
  try {
    await page.goto(base+'/event-budget.html?utm_source=facebook');
    await page.waitForFunction(()=>document.querySelector('#rate').textContent==='₹1,400');
    const checkWidth=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    for(const w of [320,375,412,768,1024,1366]) {
      await page.setViewportSize({width:w,height:900});
      await checkWidth();
    }
    assert.equal(await page.textContent('#available'),'₹2,10,000');
    await page.locator('#scenarios button').first().click();
    assert.equal(await page.inputValue('[name=guests]'),'135');
    assert.equal(await page.textContent('#rate'),'₹1,555');
    await page.fill('[name=guests]','0');
    assert(await page.isDisabled('#whatsapp'));
    await page.fill('[name=guests]','150');
    await page.fill('[name=decor]','300000');
    assert(await page.isHidden('#matches'));
    assert.equal(await page.textContent('#rate'),'₹60,000 over budget');
    await page.fill('[name=decor]','30000');
    await page.selectOption('[name=event]','Birthday');
    await page.evaluate(()=>{window.open=url=>{window.shared=url}});
    await page.click('#whatsapp');
    const link=await page.evaluate(()=>new URL(window.shared).searchParams.get('text').split('\n').pop());
    assert(link.includes('utm_source=whatsapp') && link.includes('event=Birthday'));
    assert(!link.includes('facebook'));
    await page.goto('about:blank');
    await page.goto(link);
    assert.equal(await page.inputValue('[name=event]'),'Birthday');
    assert.equal(await page.textContent('#rate'),'₹1,400');
    await page.click('#decorQuote');
    await page.waitForSelector('dialog[open]');
    for (const [key,v] of Object.entries({category:'Balloon decoration',event:'Birthday',city:'Gurgaon'})) {
      assert.equal(await page.inputValue('dialog [name='+key+']'),v);
    }
    assert.equal(await page.inputValue('dialog [name=budget]'),'30000');
    assert.equal(await page.inputValue('dialog [name=guests]'),'150');
    await page.goto(base+'/event-budget.html#total=99&city=invalid');
    assert.match(await page.textContent('#origin'),/incomplete/);
    await page.click('#matches');
    await page.waitForSelector('#matches:not([hidden])');
    assert.equal(await page.inputValue('#per-head'),'1400');
    assert.equal(await page.inputValue('#group-size'),'150');
    assert.equal(await page.inputValue('#city'),'Gurgaon');
    assert.equal(await page.locator('#picks article').count(),1);
    await page.goto(base+'/vendor-plans.html');
    assert.match(await page.getAttribute('#inviteVendor','href'),/wa.me/);
    await page.click('#yearly');
    assert.match(await page.textContent('#tiers'),/4,999/);
    await page.setViewportSize({width:320,height:760});
    await checkWidth();
    await page.goto(base+'/event-budget.html?smv_app=customer');
    assert.equal(await page.locator('a[href*="vendor-plans"]:visible').count(),0);
    assert.deepEqual(errors,[]);
  } finally { await ctx.close(); }
}
