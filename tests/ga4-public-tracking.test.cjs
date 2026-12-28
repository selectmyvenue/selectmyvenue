const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'smv-analytics.js'),'utf8');
const id='G-SJE2J8N3SF', key='smv_analytics_consent_v1';
function fixture(href,stored=null,referrer='https://www.google.com/search?q=private%20search') {
 const loc=new URL(href),scripts=[],storage=new Map(stored===null?[]:[[key,stored]]),listeners={},buttons=[];
 const node=tag=>({tag,dataset:{},hidden:false,children:[],appendChild(n){this.children.push(n)},setAttribute(k,v){this[k]=v},addEventListener(k,fn){this[k]=fn},querySelectorAll(sel){return sel==='button'?buttons:[]},querySelector(){return buttons[0]},focus(){}});
 const allow=node('button'),deny=node('button');allow.dataset.choice='allow';deny.dataset.choice='deny';buttons.push(allow,deny);
 let panel, pref;
 const doc={referrer,readyState:'complete',cookie:'smv_analytics_ga=test; _ga=untouched',head:{appendChild(n){scripts.push(n)}},body:{appendChild(n){if(n.id==='smvAnalyticsPanel')panel=n;else pref=n}},querySelector(){return null},getElementById(){return null},createElement:node};
 const win={addEventListener(k,fn){listeners[k]=fn},dataLayer:[['existing','Ads']]};
 const context={window:win,document:doc,location:loc,URL,URLSearchParams,Date,localStorage:{getItem(k){return storage.get(k)??null},setItem(k,v){storage.set(k,v)}}};
 vm.runInNewContext(source,context);
 const entries=()=>Array.from(win.smvAnalyticsLayer||[],v=>Array.from(v));
 return {win,scripts,storage,doc,listeners,allow,deny,entries,get panel(){return panel},get pref(){return pref},googleScripts:()=>scripts.filter(x=>x.tag==='script')};
}
test('default off: no network loader or event before consent; existing Ads layer untouched',()=>{
 const f=fixture('https://selectmyvenue.com/?mobile=9876543210#secret');
 assert.equal(f.win['ga-disable-'+id],true);assert.equal(f.googleScripts().length,0);assert.equal(f.panel.hidden,false);
 f.win.smvAnalytics.track('customer_enquiry');assert.equal(f.entries().length,0);
 assert.deepEqual(f.win.dataLayer,[['existing','Ads']]);
});
test('opt-in safely tags page and route, uses isolated layer; only approved campaign labels',()=>{
 const f=fixture('https://selectmyvenue.com/vendors.html?utm_source=instagram&utm_medium=organic_social&utm_campaign=vendor_launch&email=someone%40example.com&utm_term=private#token');
 f.allow.click();
 assert.equal(f.storage.get(key),'allow');assert.equal(f.panel.hidden,true);assert.equal(f.googleScripts().length,1);
 assert.match(f.googleScripts()[0].src,/G-SJE2J8N3SF&l=smvAnalyticsLayer/);assert.equal(f.googleScripts()[0].referrerPolicy,'no-referrer');
 const entries=f.entries(),cfg=entries.find(x=>x[0]==='config'),pv=entries.find(x=>x[0]==='event');
 assert.equal(cfg[2].send_page_view,false);assert.equal(cfg[2].allow_google_signals,false);assert.equal(cfg[2].allow_ad_personalization_signals,false);
 assert.equal(pv[1],'page_view');assert.equal(pv[2].page_location,'https://selectmyvenue.com/vendors.html?utm_source=instagram&utm_medium=organic_social&utm_campaign=vendor_launch');assert.equal(pv[2].page_referrer,'https://www.google.com/');
 f.win.smvAnalytics.track('vendor_registered',{name:'PRIVATE'});f.win.smvAnalytics.track('unknown');
 const events=f.entries().filter(x=>x[0]==='event');
 assert.equal(events.length,2);assert.equal(events[1][1],'vendor_registration');assert.equal(events[1][2].send_to,id);assert.ok(!JSON.stringify(events).includes('PRIVATE'));assert.ok(!JSON.stringify(events).includes('example.com'));assert.ok(!JSON.stringify(events).includes('token'));
});
test('denial, withdrawal and re-enable: events stop; loader is not duplicated',()=>{
 const f=fixture('https://selectmyvenue.com/','allow');
 f.win.smvAnalytics.track('customer_enquiry');const before=f.entries().length;
 f.pref.click();f.deny.click();assert.equal(f.win['ga-disable-'+id],true);assert.equal(f.storage.get(key),'deny');
 f.win.smvAnalytics.track('customer_enquiry');assert.equal(f.entries().length,before);
 f.pref.click();f.allow.click();assert.equal(f.googleScripts().length,1);assert.equal(f.win['ga-disable-'+id],false);
});
test('private pages, private tracking token, non-production origins excluded',()=>{
 for(const u of ['https://selectmyvenue.com/vendor-account.html','https://selectmyvenue.com/vendor-quotes.html#abc','https://selectmyvenue.com/vendor-register.html#'+'a'.repeat(64),'https://crm.selectmyvenue.com/','http://localhost:8080/','https://selectmyvenue.com/private.html']){
 const f=fixture(u,'allow');assert.equal(f.googleScripts().length,0,u);assert.equal(f.win.smvAnalytics,undefined,u);
 }
});
test('arbitrary UTM values, query IDs and private referrer paths never included',()=>{
 const f=fixture('https://selectmyvenue.com/venue.html?id=private-id&utm_source=private&gclid=raw&utm_campaign=privateemail%40example.com','allow','https://selectmyvenue.com/vendor-quotes.html#token');
 const e=f.entries().find(x=>x[0]==='event')[2];assert.equal(e.page_location,'https://selectmyvenue.com/venue.html');assert.equal(e.page_referrer,'https://selectmyvenue.com/');
});
test('all published sitemap paths are supported, private dashboards not included',()=>{
 const xml=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
 for(const [,url] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)){
 const f=fixture(url.replaceAll('&amp;','&'),'allow');assert.equal(f.googleScripts().length,1,url)
 }
});
test('success-only callsites and duplicate protection checked in source',()=>{
 const checks=[
 ['script.js',/if \(error\) \{[\s\S]*?throw error;\s*\}[\s\S]*?window.smvAnalytics\?\.track\("customer_enquiry"\)/],
 ['quick-enquiry.js',/if \(result.error\) throw result.error;\s*window.smvAnalytics\?\.track/],
 ['homepage-search-first.js',/!d.crmLeadCreated\) throw new Error[^;]+;\s*window.smvAnalytics\?\.track/],
 ['list-your-venue.html',/if\(!result.duplicate\)window.smvAnalytics\?\.track/],
 ['vendors/register.js',/await api\('apply',payload\);\s*if\(id\)window.smvAnalytics\?\.track/],
 ['vendors/requirement.js',/await api\('request',[\s\S]+?\);\s*window.smvAnalytics\?\.track\('vendor_match'\)/],
 ['vendors/ui.js',/await api\('request',[\s\S]+?\);\s*window.smvAnalytics\?\.track/],
 ['venue-profile.js',/if\(error\)\{[\s\S]+?return;\s*\}\s*window.smvAnalytics\?\.track\("venue_profile_enquiry"\)/]
 ];
 for(const [file,pattern] of checks)assert.match(fs.readFileSync(path.join(root,file),'utf8'),pattern,file);
});

test('vendor referral attribution and fixed plan-intent events without private data',()=>{
 const f=fixture('https://selectmyvenue.com/vendor-plans.html?utm_source=copied_link&utm_medium=referral&utm_campaign=vendor_invite&email=private%40example.com','allow');
 for(const plan of ['free','basic','premium','platinum'])f.win.smvAnalytics.track('vendor_plan_'+plan,{email:'PRIVATE'});
 f.win.smvAnalytics.track('vendor_plan_unknown');
 const events=f.entries().filter(x=>x[0]==='event');
 assert.equal(events[0][2].page_location,'https://selectmyvenue.com/vendor-plans.html?utm_source=copied_link&utm_medium=referral&utm_campaign=vendor_invite');
 assert.equal(events.length,5);assert.deepEqual(events.slice(1).map(x=>x[1]),Array(4).fill('vendor_plan_selected'));
 assert.deepEqual(events.slice(1).map(x=>x[2].lead_type),['free','basic','premium','platinum']);
 assert.ok(!JSON.stringify(events).includes('PRIVATE'));assert.ok(!JSON.stringify(events).includes('example.com'));
 const no=fixture('https://selectmyvenue.com/vendor-plans.html?utm_source=whatsapp&utm_medium=referral&utm_campaign=vendor_invite','deny');
 no.win.smvAnalytics.track('vendor_plan_basic');assert.equal(no.entries().length,0);
});

test('venue-to-vendor discovery attribution is consent-based and uses fixed source with no enquiry data',()=>{
 const f=fixture('https://selectmyvenue.com/vendors.html?utm_source=smv_venue_enquiry&utm_medium=referral&utm_campaign=vendor_discovery&mobile=9876543210','allow');
 f.win.smvAnalytics.track('vendor_after_enquiry',{mobile:'PRIVATE'});
 const events=f.entries().filter(x=>x[0]==='event');
 assert.equal(events[0][2].page_location,'https://selectmyvenue.com/vendors.html?utm_source=smv_venue_enquiry&utm_medium=referral&utm_campaign=vendor_discovery');
 assert.equal(events[1][1],'vendor_discovery_click');assert.equal(events[1][2].lead_type,'venue_enquiry');assert.ok(!JSON.stringify(events).includes('PRIVATE'));assert.ok(!JSON.stringify(events).includes('9876543210'));
 const no=fixture('https://selectmyvenue.com/vendors.html?utm_source=smv_crm&utm_medium=referral&utm_campaign=vendor_discovery','deny');no.win.smvAnalytics.track('vendor_after_enquiry');assert.equal(no.entries().length,0);
});
