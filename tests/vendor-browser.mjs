import assert from 'node:assert/strict';

// All writes are handled by this isolated fixture. This test never sends a real lead.
export async function testVendors(browser,base){
 const p=await browser.newPage({viewport:{width:375,height:820},serviceWorkers:'block'});
 const v={id:'aa3bf0da-6ae0-49b6-94b2-e280de606b77',name:'Test flowers',city:'Delhi',
   category:'Wedding decoration',area:'Saket',about:'Sample only',events:['Wedding'],
   packages:[{name:'Stage',price:30000,info:'Stage decor'}],photos:['/assets/hero/sangeet-engagement.webp'],phone:''};
 let callback;
 await p.route('**/functions/v1/smv-vendors*',route=>{
   const req=route.request(),action=new URL(req.url()).searchParams.get('action');
   if(action==='request')callback=req.postDataJSON();
   const data={login:{session:'b'.repeat(64)},desk:{handle:'qa-user'},list:{items:[v]},profile:{items:[v]},discover:{category:v.category,city:v.city,event:'Wedding',budget:40000,ai:true},request:{ok:true}};
   return route.fulfill({json:data[action]||{}});
 });
 try{
   await p.goto(base+'/join/index.html?phone=6000000000#private');
   assert.equal(await p.getAttribute('[data-track=join_venue]','href'),'/list-your-venue.html#applyTitle');
   assert.equal(await p.getAttribute('[data-track=join_vendor]','href'),'/vendor-register.html?plan=free');
   for(const [who,path] of Object.entries({both:'/join/',venue:'/list-your-venue.html',vendor:'/vendor-plans.html'})){
     await p.selectOption('#forWho',who);
     const target=new URL(await p.getAttribute('#send','href'));
     assert.equal(target.origin,'https://wa.me');
     const message=target.searchParams.get('text');
     assert.doesNotMatch(message,/6000000000|private/);
     const dest=new URL(message.split('\n').pop());
     assert.equal(dest.origin,'https://selectmyvenue.com');
     assert.equal(dest.pathname,path);
     assert.equal(dest.searchParams.get('utm_source'),'whatsapp');
   }
   await p.click('#lang');
   assert.match(await p.innerText('#preview'),/प्रोफ़ाइल/);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.goto(base+'/vendors.html');
   // Customers should be able to reach vendors without opening the phone menu.
   const header=p.locator('#smvSiteHeader');
   const vendors=header.locator('a.smv-vendor-link:visible');
   const partner=header.locator('details.smv-partners');
   for(const width of [320,1200,375]){
     await p.setViewportSize({width,height:820});
     await vendors.first().waitFor();
     assert.equal(await vendors.count(),1);
     assert.equal(await vendors.getAttribute('href'),'vendors.html');
     await partner.locator('summary').click();
     for(const page of ['list-your-venue.html','vendor-plans.html','vendor-account.html']){
       const link=partner.locator('a[href="'+page+'"]');
       const rect=await link.boundingBox();
       assert(rect && rect.x>=0 && rect.x+rect.width<=width+1 && rect.height>=40);
     }
     await p.keyboard.press('Escape');
     assert(await partner.locator('a').first().isHidden());
   }
   await p.fill('#ask input','Delhi wedding decor 40k');
   await p.click('#ask button');
   await p.waitForFunction(()=>document.querySelector('#filters [name=budget]').value==='40000');
   await p.click('.vcard');
   await p.waitForSelector('#quote');
   assert.equal(await p.locator('#tel,#wa').count(),0,'Free listings use quote requests only');
   assert.equal(await p.locator('link[rel="canonical"]').getAttribute('href'),'https://selectmyvenue.com/vendor.html?id='+v.id);
   assert.equal(JSON.parse(await p.locator('script[type="application/ld+json"]').first().textContent())['@graph'][0].serviceType,v.category);
   await p.goto(base+'/vendors.html?category=Bridal+makeup&city=Delhi#request');
   assert.equal(await p.locator('dialog [name=category]').inputValue(),'Bridal makeup');
   for(const [f,s] of Object.entries({name:'Test',phone:'6000000000',locality:'Saket',brief:'Bridal makeup in Saket'}))await p.fill('dialog [name='+f+']',s);
   await p.check('dialog input[name=consent]');await p.click('dialog form button');
   await p.waitForSelector('dialog h2:text("Requirement received")');
   assert.equal(callback.share,false);assert.equal(callback.kind,'match');assert.equal(callback.locality,'Saket');assert.equal(callback.city,'Delhi');assert.equal(callback.consent,true);
   await p.goto(base+'/vendor-plans.html?utm_source=whatsapp&utm_medium=referral&utm_campaign=vendor_invite');
   await p.waitForSelector('#tiers article');
   assert.equal(await p.locator('#tiers article').count(),4);
   assert.match(await p.locator('.vendor-demand-benefit').innerText(),/venue enquiry/);
   assert(await p.locator('#listing-plans').evaluate(el=>Boolean(el.compareDocumentPosition(document.getElementById('journey'))&Node.DOCUMENT_POSITION_FOLLOWING)));
   assert.match(await p.locator('#tiers .basic h2').innerText(),/299/);
   assert.match(await p.locator('#tiers .premium h2').innerText(),/499/);
   await p.locator('.plan-comparison summary').click();
   assert.equal(await p.locator('#comparePlans tbody tr').count(),7);
   assert.match(await p.locator('#tiers .free').innerText(),/Phone and WhatsApp hidden/);
   assert.equal(await p.locator('#comparePlans tbody tr').nth(1).locator('td').first().innerText(),'Hidden');
   for(const width of [320,375,768,1440]){
     await p.setViewportSize({width,height:820});
     assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),'vendor plan comparison horizontal overflow at '+width);
   }
   await p.setViewportSize({width:375,height:820});
   await p.locator('.plan-comparison summary').click();
   assert.match(decodeURIComponent(await p.locator('#inviteVendor').getAttribute('href')),/utm_campaign=vendor_invite/);
   await p.click('#yearly');
   assert.equal(await p.locator('.premium h2').innerText(),'₹4,999');
   await p.click('[data-plan="Premium"]');
   for(const [f,s] of Object.entries({name:'Test',phone:'6000000000',brief:'Delhi wedding decor'}))await p.fill('dialog [name='+f+']',s);
   await p.check('dialog input[name=consent]');await p.click('dialog form button');
   await p.waitForSelector('dialog strong');assert.equal(callback.kind,'callback');
   assert.match(callback.brief,/Premium · yearly/);
   await p.click('dialog .close');await p.click('.premium .btn');
   await p.waitForSelector('#credentials');assert.match(await p.locator('.auth .vendor-hero').innerText(),/after website venue enquiries/);await p.click('#switch');
   await p.fill('#credentials [name=handle]','qa-user');await p.fill('#credentials [name=password]','qa-user-only-login');
   await p.click('#credentials button');await p.waitForSelector('#signup');
   assert.equal(await p.locator('#signup optgroup option').count(),48);
   assert.match(await p.locator('.vendor-demand-benefit').innerText(),/not automatically a vendor lead/);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   for(const k of ['street','addressCity','pin'])assert(await p.locator('#signup [name='+k+']').evaluate(x=>x.required));
   assert.match(await p.locator('#signup .private-address').innerText(),/Only you and SMV/);
   // The active vendor may create a private proposal and withdraw it.
   const card={id:v.id,business:v.name,owner:'QA owner',phone:'6000000000',category:v.category,city:v.city,plan:'free',term:'monthly',price:0,review:'approved',payment:'free',active:true,paid:false,pro:false,top:false,revision:0,photo_count:1,profile:{area:v.area,about:'This is a sufficiently long QA business introduction.',events:v.events,packages:[{name:'Stage',price:30000,unit:'event',info:'Stage decor'}]},notification_preferences:{}};
   let submitted=false,withdrawn=false,prefs=false,upgraded=false,cancelled=false;
   await p.unroute('**/functions/v1/smv-vendors*');
   await p.route('**/functions/v1/smv-vendors*',route=>{
     const req=route.request(),action=new URL(req.url()).searchParams.get('action');
     if(action==='portfolio-submit'){
       assert.match(req.postData(),/QA updated business/);assert.match(req.postData(),/photo/);
       card.portfolio_state='pending';card.revision++;submitted=true;
     }
     if(action==='portfolio-withdraw'){card.portfolio_state='withdrawn';card.revision++;withdrawn=true}
     if(action==='notification-prefs'){card.notification_preferences=req.postDataJSON();prefs=true}
     if(action==='subscribe'){
       const b=req.postDataJSON();assert.equal(b.plan,'premium');assert.equal(b.term,'monthly');assert.equal(b.publish,true);
       card.purchase={plan:'premium',term:'monthly',price:499};card.ready=true;card.upi={};upgraded=true;
     }
     if(action==='cancel-plan-request'){assert.equal(req.postDataJSON().notPaid,true);card.purchase=null;card.ready=false;cancelled=true}

     return route.fulfill({json:action==='desk'?{handle:'qa-user',card,receipts:[],blocks:[],leads:[],metrics:{}}:action==='list'?{items:[v]}:{ok:true}});
   });
   await p.goto(base+'/vendor-account.html');
   await p.locator('.vendor-demand-benefit').waitFor();assert.match(await p.locator('.vendor-demand-benefit').innerText(),/venue enquiries are not automatically shared/);
   await p.getByRole('button',{name:'Compare paid plans',exact:true}).click();
   assert.equal(await p.locator('.upgrade-card').count(),3);
   await p.getByRole('button',{name:'Profile',exact:true}).click();
   const publicInvite=decodeURIComponent(await p.locator('.profile-summary a[href^="https://wa.me/"]').getAttribute('href'));
   assert(publicInvite.endsWith('https://selectmyvenue.com/vendor.html?id='+v.id));
   assert.doesNotMatch(publicInvite,/6000000000|QA owner|qa-user/);
   await p.getByText('Edit full business profile & portfolio for review').click();
   await p.fill('#portfolio-form [name=business]','QA updated business');
   await p.locator('#portfolio-photos').setInputFiles('assets/hero/sangeet-engagement.webp');
   await p.getByRole('button',{name:'Cover selected'}).waitFor();
   await p.check('#portfolio-form [name=consent]');
   await p.click('#portfolio-submit');
   await p.getByText('Portfolio review pending').waitFor();assert(submitted);
   assert.equal(await p.locator('#portfolio-form').count(),0);
   p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Withdraw review'}).click();
   await p.getByText('Edit full business profile & portfolio for review').waitFor();assert(withdrawn);
   await p.getByRole('button',{name:'Notifications',exact:true}).click();
   await p.check('[name=emailEnabled]');await p.fill('[name=email]','qa@example.invalid');await p.check('[name=whatsapp]');
   await p.getByRole('button',{name:'Save preferences'}).click();await p.getByText('Saved.',{exact:true}).waitFor();assert(prefs);
   await p.getByRole('button',{name:'Plan & payment',exact:true}).click();
   assert.equal(await p.locator('.upgrade-card').count(),3);
   assert.equal(await p.locator('.upgrade-featured h3').innerText(),'Premium');
   for(const width of [320,375,1200]){await p.setViewportSize({width,height:820});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Plan screen horizontal overflow at '+width)}
   await p.setViewportSize({width:375,height:820});
   p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Choose ₹499 / month',exact:true}).click();
   await p.getByText('Your current Free listing stays active until the upgrade is verified.').waitFor();assert(upgraded);
   await p.getByText('UPI instructions are not active yet.',{exact:false}).waitFor();
   assert.equal(await p.locator('a[href^="upi:"]').count(),0);
   p.once('dialog',d=>d.accept());await p.getByRole('button',{name:'Cancel unpaid plan request'}).click();
   await p.locator('.upgrade-featured').waitFor();assert(cancelled);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.goto(base+'/vendors.html?smv_app=customer');
   await p.waitForSelector('.vcard');
   assert.equal(await partner.count(),0);
   assert.equal(await vendors.count(),1);
   assert.equal(await p.locator('[data-owner]:visible').count(),0,'Keep the installed app customer-only');
 }finally{await p.close()}
}


