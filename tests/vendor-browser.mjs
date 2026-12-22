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
   const data={list:{items:[v]},profile:{items:[v]},discover:{category:v.category,city:v.city,event:'Wedding',budget:40000,ai:true},request:{ok:true}};
   return route.fulfill({json:data[action]||{}});
 });
 try{
   await p.goto(base+'/vendors.html');
   await p.fill('#ask input','Delhi wedding decor 40k');
   await p.click('#ask button');
   await p.waitForFunction(()=>document.querySelector('#filters [name=budget]').value==='40000');
   await p.click('.vcard');
   await p.waitForSelector('#quote');
   assert.equal(await p.locator('#tel,#wa').count(),0,'Free listings use quote requests only');
   await p.goto(base+'/vendor-plans.html');
   assert.equal(await p.locator('#tiers article').count(),4);
   await p.click('#yearly');
   assert.equal(await p.locator('.premium h2').innerText(),'₹4,999');
   await p.click('[data-plan="Premium"]');
   for(const [f,s] of Object.entries({name:'Test',phone:'6000000000',brief:'Delhi wedding decor'}))await p.fill('dialog [name='+f+']',s);
   await p.check('dialog input[type=checkbox]');await p.click('dialog form button');
   await p.waitForSelector('dialog strong');assert.equal(callback.kind,'callback');
   assert.match(callback.brief,/Premium · yearly/);
   await p.click('dialog .close');await p.click('.premium .btn');await p.waitForSelector('#signup');
   assert.equal(await p.locator('#signup optgroup option').count(),48);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await p.goto(base+'/vendors.html?smv_app=customer');
   await p.waitForSelector('.vcard');
   assert.equal(await p.locator('[data-owner]:visible').count(),0,'Keep the installed app customer-only');
 }finally{await p.close()}
}
