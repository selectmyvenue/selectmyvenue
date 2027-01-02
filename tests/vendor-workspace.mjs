// Standalone, in-memory integration checks. No calls to the production project.
import './vendor-integrations.mjs';
import './vendor-schema.mjs';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import * as catalog from '../vendors/catalog.js';
import {choicesFor} from '../supabase/functions/smv-vendors/plan-choice.js';
import {channels} from '../supabase/functions/smv-vendors/channels.js';
import {checkout} from '../supabase/functions/smv-vendors/checkout.js';
import {workspace} from '../supabase/functions/smv-vendors/workspace.js';
export async function fixture(opts={}){
 const source=(await readFile(new URL('../supabase/functions/smv-vendors/index.js',import.meta.url),'utf8')).replace('err?.code||err?.name','err.stack').replace(/^import .*$/gm,'');
 const tables={smv_vendor_login_codes:[],smv_vendor_message_limits:[{kind:'otp',daily_cap:20}],smv_vendor_accounts:[],smv_vendors:[],smv_vendor_calendar:[],smv_vendor_inbox:[],smv_vendor_settings:[],smv_vendor_requests:[],smv_vendor_payments:[],smv_vendor_events:[],staff_profiles:[{user_id:'admin',role:'admin',is_active:true}]};
 const db={auth:{getUser:async t=>({data:{user:t==='admin'?{id:t}:null}})},rpc:async n=>({data:n!=='smv_vendor_reserve_message'||!opts.cap}),storage:{from:()=>({upload:async()=>({}),remove:async()=>({}),createSignedUrls:async paths=>({data:paths.map(()=>({signedUrl:'/logo.png'}))})})},from(name){
   const table=tables[name];assert(table,name);let rows=table,change;
   const get=(x,k)=>k.split('.').reduce((o,i)=>o[i],x);
   function finish(single){if(change)rows.forEach(change);return {data:single?rows[0]:rows,count:rows.length}}
   return {select(){return this},eq(k,v){rows=rows.filter(x=>get(x,k)===v);return this},lt(k,v){rows=rows.filter(x=>get(x,k)<v);return this},gte(k,v){rows=rows.filter(x=>get(x,k)>=v);return this},gt(k,v){rows=rows.filter(x=>get(x,k)>v);return this},in(k,v){rows=rows.filter(x=>v.includes(get(x,k)));return this},
    order(){return this},limit(){return this},update(p){change=x=>Object.assign(x,p);return this},
    insert(p){const row={id:crypto.randomUUID(),revision:0,review:'pending',created_at:new Date().toISOString(),...p};table.push(row);rows=[row];return this},
    upsert(p){const old=p.target_hash&&rows.find(x=>x.target_hash===p.target_hash);if(old){Object.assign(old,p);return this}return this.insert(p)},delete(){change=x=>table.splice(table.indexOf(x),1);return this},
    single(){return finish(true)},maybeSingle(){return finish(true)},then(resolve){return resolve(finish(false))}};
 }};
 let handler;
 const deno={env:{get:k=>({OPENAI_API_KEY:opts.writer?'fixture':null,SMV_VENDOR_WHATSAPP:opts.wa?'on':'off',SMV_VENDOR_ALERT_TEMPLATE:'smv_vendor_new_quote_v1'})[k]??(k==='OPENAI_API_KEY'?null:'local')},serve:f=>handler=f};
 const stub=async(url,options)=>{
   if(url.startsWith('https://graph.facebook.com/')){opts.code=JSON.parse(options.body).template.components[0].parameters[0].text;return Response.json({messages:[{id:'test'}]})}
   if(url.startsWith('https://api.openai.com/')){opts.input=JSON.parse(options.body).input;return Response.json({output:[{content:[{type:'output_text',text:JSON.stringify(opts.writer)}]}]})}
   throw Error('Network disabled');
 };
 new Function('fetch','Deno','createClient','workspace','choicesFor','channels','checkout',...Object.keys(catalog),source)(stub,deno,()=>db,workspace,choicesFor,params=>channels({...params,request:stub}),checkout,...Object.values(catalog));
 async function call(action,b,admin=false){
  const r=await handler(new Request(catalog.apiURL+'?action='+action,{method:'POST',headers:{origin:admin?'https://crm.selectmyvenue.com':'https://selectmyvenue.com',apikey:catalog.publicKey,authorization:admin?'Bearer admin':''},body:b instanceof FormData?b:JSON.stringify(b)}));
  return {status:r.status,json:await r.json()};
 }
 return {call,tables};
}
assert.deepEqual(catalog.matchLocal('GGN shaadi ka khana 100 mehmaan 1.5 lac'),{category:'Event catering',event:'Wedding',city:'Gurgaon',guests:100,budget:150000});
assert.equal(catalog.matchLocal('Dilli DJ 20,000 tak').budget,20000);
const {call,tables}=await fixture();
const creds={handle:'test-account',password:crypto.randomUUID(),agreed:true};
const {session,recovery}=(await call('signup',creds)).json;
assert.equal(session.length,64);
assert.equal((await call('login',{...creds,password:'wrong password here'})).status,400);
assert.equal((await call('queue',{session})).status,400);
assert.equal((await call('desk',{session})).json.handle,creds.handle);
const newly=(await call('recover',{...creds,recovery,password:crypto.randomUUID()})).json;
assert.equal((await call('desk',{session})).status,400);
assert.equal((await call('recover',{...creds,recovery})).status,400);
const token=newly.session;
const f=new FormData();
const data={session:token,consent:true,owner:'Test owner',phone:'6000000000',business:'Sample business',area:'Saket',about:'Test portfolio for our local integration check only.',access:'a'.repeat(64),plan:'free',term:'monthly',events:['Wedding'],city:'Delhi',category:'Event catering',packages:[{name:'Sample',price:500,unit:'guest',info:'Lunch'}]};
f.set('data',JSON.stringify(data));f.set('photo',new Blob([new Uint8Array([255,216,255,...Array(210).fill(0),255,217])],{type:'image/jpeg'}),'photo.jpg');
assert.equal((await call('apply',f)).status,400,'address required');
const address={street:'Shop 36, Saket Main Road',addressCity:'Delhi',pin:'110017'};
for(const patch of [{pin:'000000'},{street:'1234567890'},{about:'Photography in the area. Call us at 9000000000 now'},{area:address.street}]){
 f.set('data',JSON.stringify({...data,...address,...patch}));assert.equal((await call('apply',f)).status,400);
}
f.set('data',JSON.stringify({...data,...address}));
const {id}=(await call('apply',f)).json;assert(id);
const v=tables.smv_vendors[0],owner=(action,b={})=>call(action,{...b,session:token});
assert.equal((await owner('block',{day:'2099-02-14',slot:'full'})).status,400);
assert.equal(v.verification_address.line,address.street);
assert(!JSON.stringify(v.profile).includes(address.street));
assert.equal((await owner('desk')).json.card.address.pin,address.pin);
const verify=()=>({id,revision:v.revision,checked:true,...address});
assert.equal((await call('verify-address',verify())).status,400);
assert.equal((await call('verify-address',{...verify(),checked:false},true)).status,400);
assert.equal((await call('verify-address',verify(),true)).status,200);
assert.equal((await call('review',{id},true)).json.card.verification_address.verified_by,'admin');
assert.equal((await owner('desk')).json.card.address.verified_by,undefined);
assert((await owner('desk')).json.card.address.verified_at);
assert.equal((await owner('business-address',{...address,revision:v.revision-1})).status,400);
assert.equal((await owner('business-address',{...address,street:'Shop 5, Alternate Road',verified_at:'yesterday',revision:v.revision})).status,200);
assert.equal(v.verification_address.verified_at,undefined);
assert.equal(v.review,'pending');
for(const [action,body] of [['decide',{decision:'approve'}],['admin-plan',{plan:'free',step:'publish'}]]){
 const blocked=await call(action,{id,revision:v.revision,checked:true,...body},true);
 assert.equal(blocked.status,400);assert.match(blocked.json.error,/private business address/);
}
const cater={price:1500,unit:'guest',info:'Minimum 100 guests'};
assert.equal(catalog.packageEstimate(cater,50),null);
assert.equal(catalog.packageEstimate(cater,100),150000);
assert.equal(catalog.packageEstimate({...cater,minGuests:120},100),null);
assert.equal(catalog.minimumGuests({...cater,info:'Served 100 guests last time'}),0);
assert.equal(catalog.minimumGuests({...cater,unit:'event'}),0);
for(const query of ['GGN shaadi ka khana 100 log ₹1500 per plate','Gurgaon catering 100 guests 1.5k/plate','गुरुग्राम शादी का खाना १०० लोग ₹१५०० per plate']){
 const m=catalog.matchLocal(query);
 assert.equal(m.category,'Event catering');assert.equal(m.city,'Gurgaon');assert.equal(m.guests,100);assert.equal(m.budget,150000);
}
assert.equal(catalog.matchLocal('catering at ₹1500 per plate').budget,0);
v.review='approved';v.activated_at=new Date().toISOString();
for(const action of ['list','profile','suggest']){
 const item=(await call(action,{id,city:v.city})).json.items[0];
 assert.equal(item.phone,'');assert.equal(item.verification_address,undefined);assert(!JSON.stringify(item).includes('Alternate Road'));
}
assert.equal((await owner('profile-details',{area:'Delhi',about:'Enquire about our event services at 90000 00000 now'})).status,400);
assert.equal((await owner('profile-details',{area:'Greater Kailash',about:'Short'})).status,400);
assert.equal((await owner('profile-details',{area:'Greater Kailash',about:'Our professional wedding and event services cover Delhi NCR.'})).status,200);
assert.equal(v.profile.area,'Greater Kailash');
assert.match(v.profile.about,/professional wedding/);
assert.equal((await call('profile-details',{session:'invalid',area:'Noida',about:'A'.repeat(50)})).status,400);
assert.equal((await owner('desk')).json.card.profile.area,'Greater Kailash');
assert.equal((await owner('block',{day:'2099-02-14',slot:'full'})).status,200);
// Owner can stage only their own listing; draft is not publicly visible.
const portfolio=(patch={},photos=[])=>{
 const form=new FormData();
 form.set('data',JSON.stringify({...data,session:token,revision:v.revision,business:'Reviewed business',about:'New service details are only visible after an administrator approves.',...patch}));
 for(const photo of photos)form.append('photo',photo,'portfolio.jpg');
 return form;
};
const samplePhoto=new Blob([new Uint8Array([255,216,255,...Array(210).fill(0),255,217])],{type:'image/jpeg'});
assert.equal((await call('portfolio-submit',portfolio({session:'invalid'}))).status,400);
assert.equal((await call('portfolio-submit',portfolio({consent:false}))).status,400);
assert.equal((await call('portfolio-submit',portfolio({},[new Blob(['bad'],{type:'image/jpeg'})]))).status,400);
assert.equal((await call('portfolio-submit',portfolio({},[samplePhoto,samplePhoto,samplePhoto,samplePhoto]))).status,400);
assert.equal((await call('portfolio-submit',portfolio({},[samplePhoto]))).status,200);
assert.equal(v.business,'Sample business');assert.equal(v.portfolio_state,'pending');
assert.equal((await call('list',{})).json.items[0].name,'Sample business');
assert.equal((await call('list',{})).json.items[0].portfolio_draft,undefined);
assert.equal((await owner('prices',{prices:[700]})).status,400);
assert.equal((await call('portfolio-submit',portfolio())).status,400);
assert.equal((await call('portfolio-decision',{id,revision:v.revision,decision:'approve',checked:true})).status,400);
assert.equal((await call('portfolio-decision',{id,revision:v.revision-1,decision:'approve',checked:true},true)).status,400);
assert.equal((await call('portfolio-decision',{id,revision:v.revision,decision:'approve',checked:false},true)).status,400);
const proposedPath=v.portfolio_draft.photo_paths[0];
assert.equal((await call('portfolio-decision',{id,revision:v.revision,decision:'approve',checked:true},true)).status,200);
assert.equal(v.business,'Reviewed business');assert.equal(v.photo_paths[0],proposedPath);assert.equal(v.portfolio_draft,null);
assert.equal((await call('list',{})).json.items[0].name,'Reviewed business');
assert.equal((await call('portfolio-submit',portfolio({business:'Rejected proposal'}))).status,200);
assert.equal((await call('portfolio-decision',{id,revision:v.revision,decision:'decline',note:'Photo rights not verified'},true)).status,200);
assert.equal(v.business,'Reviewed business');assert.equal(v.portfolio_state,'declined');
assert.equal((await call('portfolio-submit',portfolio())).status,200);
assert.equal((await owner('portfolio-withdraw',{revision:v.revision})).status,200);
assert.equal(v.portfolio_state,'withdrawn');assert.equal(v.portfolio_draft,null);
assert.equal((await owner('notification-prefs',{emailEnabled:true,email:'invalid',whatsapp:true})).status,400);
assert.equal((await owner('notification-prefs',{emailEnabled:true,email:'qa@example.invalid',whatsapp:true})).status,200);
assert.equal((await owner('desk')).json.card.notification_preferences.email,'qa@example.invalid');
assert.equal((await call('list',{})).json.items[0].notification_preferences,undefined);
assert.equal((await owner('notification-prefs',{emailEnabled:false,email:'qa@example.invalid',whatsapp:false})).status,200);
assert.equal(v.notification_preferences.email,'');
const lead={name:'Customer',phone:'6000000000',kind:'match',consent:true,share:true,category:v.category,city:v.city,brief:'Test event',locality:'Saket',locationForm:'1',guests:200,budget:100000,ticket:'e'.repeat(64)};
assert.equal((await call('request',{...lead,locality:' '})).status,400);
assert.equal((await call('request',lead)).json.tracked,true);
const r=tables.smv_vendor_requests[0];
assert.equal(r.share_with,'matches');assert.notEqual(r.tracking_hash,lead.ticket);
tables.smv_vendor_inbox.push({vendor_id:id,request_id:r.id,stage:'new',created_at:r.created_at,smv_vendor_requests:r,smv_vendors:v});
const quote={id:r.id,amount:100000,stage:'quoted',offer:'Test price',until:'2099-03-01'};
assert.equal((await owner('lead',quote)).status,400);
assert.equal((await owner('lead',{id:r.id,stage:'contacted',note:'paid'})).status,400);
assert.equal((await owner('subscribe',{plan:'basic',term:'yearly',price:1,publish:true})).status,200);
assert.equal(v.next_plan.price,2999);assert.equal(v.plan,'free');
const held=(await owner('desk')).json.card;
assert.equal(held.addressHold,true);assert.equal(held.ready,false);assert.equal(held.upi,null);
assert.match((await owner('checkout')).json.error,/business address/);
assert.equal((await owner('cancel-plan-request',{notPaid:false})).status,400);
assert.equal((await call('cancel-plan-request',{session:'invalid',notPaid:true})).status,400);
assert.equal((await owner('cancel-plan-request',{notPaid:true})).status,200);
assert.equal(v.next_plan,null);assert.equal(v.plan,'free');
assert.equal((await owner('subscribe',{plan:'premium',term:'monthly',price:1,publish:true})).status,200);
assert.equal(v.next_plan.price,499);
assert.equal((await owner('utr',{reference:'SAMPLE123'})).status,200);
assert.equal((await owner('cancel-plan-request',{notPaid:true})).status,400);
assert.equal((await owner('desk')).json.card.pro,false);
assert.equal((await owner('desk')).json.leads.length,1);
const other=(await call('signup',{...creds,handle:'another-account'})).json;
assert.equal((await call('desk',other)).json.card,undefined);
assert.equal((await call('lead',{session:other.session,...quote})).status,400);
Object.assign(v,{plan:'premium',price:499,payment:'verified',expires_at:'2099-01-01'});
assert.equal((await owner('lead',{...quote,id:crypto.randomUUID()})).status,400);
assert.equal((await owner('lead',quote)).status,200);
const replies=(await call('track',lead)).json.replies;assert.equal(replies[0].amount,100000);assert.equal(replies[0].phone,undefined);
await call('withdraw',lead);assert.equal((await owner('desk')).json.leads.length,0);
v.next_plan=null;
assert.equal((await owner('subscribe',{plan:'platinum',term:'monthly',publish:true})).status,400);
v.expires_at='2001-01-01';assert.equal((await owner('desk')).json.card.pro,false);
assert.equal((await owner('subscribe',{plan:'platinum',term:'monthly',publish:true})).status,200);
assert.equal(v.next_plan.price,999);
assert.equal((await owner('cancel-plan-request',{notPaid:true})).status,200);
const oldPaths=v.photo_paths;v.photo_paths=Array(11).fill('fixture.jpg');
assert.equal((await owner('subscribe',{plan:'basic',term:'monthly',publish:true})).status,400);
v.photo_paths=oldPaths;

assert.equal((await owner('logout')).status,200);assert.equal((await owner('desk')).status,400);
assert.equal(catalog.matchLocal('Delhi mein 200 logon ke liye wedding decorator').guests,200);
console.log('PASS registration, recovery, isolation, portfolio moderation, private notification preferences, pricing, safe plan selection/cancellation, expiry switching, quote limits, private replies, withdrawal, expiry and logout');



// Quick registration uses a separate WhatsApp challenge and a Free listing
// with explicit upgrade consent. Never send a real OTP in this test.
{
 const opts={wa:true,cap:true,writer:{about:'We provide event catering in Delhi. Tell us about your needs.',title:'Event catering',info:'Menu to be agreed',events:['Wedding','Unknown']}};
 const {call,tables}=await fixture(opts);
 const login={phone:'9000000001',agreed:true};
 assert.equal((await call('login-options',{})).json.whatsapp,true);
 assert.equal((await call('login-send',login)).status,400);
 assert(!opts.code);
 opts.cap=false;
 assert.equal((await call('login-send',{...login,agreed:false})).status,400);
 const {challenge}=(await call('login-send',login)).json;
 const verify={...login,challenge,code:opts.code};
 assert.equal((await call('login-check',{...verify,code:'000000'})).status,400);
 assert.equal((await call('login-check',{...verify,phone:'9000000002'})).status,400);
 assert.equal(tables.smv_vendor_accounts.length,0);
 const {session}=(await call('login-check',verify)).json;
 assert.equal(session.length,64);
 assert.equal((await call('login-check',verify)).status,400);
 assert.equal((await call('desk',{session})).json.loginMobile,login.phone);
 const listing={...data,...address,phone:login.phone,session,plan:'platinum',term:'yearly',startFree:true,publishContact:true,price:1};
 const draft=await call('suggest-copy',{...listing,kind:'profile'});
 assert(draft.json.ai);assert.deepEqual(draft.json.events,['Wedding']);
 assert.deepEqual(JSON.parse(opts.input),{city:'Delhi',category:'Event catering',occasion:''});
 opts.writer.title='999% free';assert.equal((await call('suggest-copy',{...listing,kind:'profile'})).json.ai,false);
 for(const patch of [{publishContact:false},{phone:'9000000002'},{instagram:'https://instagram.com/test'},{about:'Call me about catering in Delhi 9999999999'},{packages:[...data.packages,...data.packages]}]){
   f.set('data',JSON.stringify({...listing,...patch}));assert.equal((await call('apply',f)).status,400);
 }
 f.set('data',JSON.stringify(listing));
 const {id}=(await call('apply',f)).json;assert(id);
 const row=tables.smv_vendors[0];
 assert.equal(row.review,'pending');assert.equal(row.plan,'free');assert.equal(row.launch_plan.price,9999);assert(row.phone_verified_at);
 assert.equal((await call('profile',{id})).json.items.length,0);
 assert.equal((await call('desk',{session})).json.card.ready,false);
 assert.equal((await call('utr',{session,reference:'SAMPLE123'})).status,400);
 const req={id,revision:0,checked:true,confirmAddress:true,plan:'platinum',price:9999,term:'yearly'};
 assert.equal((await call('launch',req)).status,400);
 for(const patch of [{revision:2},{price:0},{checked:false},{confirmAddress:false},{term:'monthly'}])
   assert.equal((await call('launch',{...req,...patch},true)).status,400);
 assert.equal((await call('launch',req,true)).status,200);
 assert.equal((await call('launch',req,true)).status,400);
 assert(row.verification_address.verified_at);assert.equal(row.payment,'free');
 assert.equal(row.next_plan.price,9999);
 const publicCard=(await call('profile',{id})).json.items[0];
 assert.equal(publicCard.phone,'');assert.equal(publicCard.sponsored,false);assert(!publicCard.verification_address);
 assert.equal((await call('desk',{session})).json.card.ready,true);
 assert.equal((await call('utr',{session,reference:'000000000'})).status,400);
 assert.equal((await call('utr',{session,reference:'SAMPLE123'})).status,200);
 assert.equal(row.next_plan.reported,'SAMPLE123');assert.equal(row.plan,'free');
 assert.equal((await call('decide',{...req,revision:row.revision,decision:'activate',received:false},true)).status,400);
 const next=(await call('login-send',login)).json;
 const back=await call('login-check',{...login,challenge:next.challenge,code:opts.code});
 assert.equal((await call('desk',back.json)).json.card.id,id);
 assert.equal((await call('desk',{session})).status,400);
 assert.equal(tables.smv_vendor_accounts.length,1);
 tables.smv_vendors.push({id:crypto.randomUUID(),phone:'9000000003',account_id:'legacy'});
 const legacy={phone:'9000000003',agreed:true};
 const challenge2=(await call('login-send',legacy)).json.challenge;
 assert.equal((await call('login-check',{...legacy,challenge:challenge2,code:opts.code})).status,400);
 assert.equal(tables.smv_vendor_accounts.length,1);
 assert.equal((await call('login-check',{...legacy,challenge:challenge2,code:opts.code})).status,400);
 console.log('PASS OTP-only accounts, caps, private drafts, correct consent and totals, atomic Free approval, gated contact and payment');
}
