// Stub all network I/O. Synthetic identifiers and test-only session values.
import assert from 'node:assert/strict';
import {createHash,createHmac} from 'node:crypto';
import {channels} from '../supabase/functions/smv-vendors/channels.js';
import {checkout} from '../supabase/functions/smv-vendors/checkout.js';
import {live,planFor} from '../vendors/catalog.js';
const now=new Date().toISOString(),account={id:'vendor-account'},session='local-session';
const v={id:'vendor',account_id:account.id,phone:'6000000000',revision:1,review:'approved',payment:'free',
 notification_preferences:{email:'team@example.invalid',emailEnabled:true,whatsapp:true,consent_at:now}};
const enquiry={id:'request',share_with:'selected',created_at:now,phone:'7999999999',name:'Private customer'};
const out=[],gateway=[],proofs=[],sent=[];
const tables={smv_vendor_message_limits:[{kind:'otp',daily_cap:20},{kind:'enquiry',daily_cap:20}],smv_vendors:[v],smv_vendor_challenges:proofs,smv_vendor_notification_outbox:out,
 smv_vendor_requests:[enquiry],smv_vendor_inbox:[{request_id:enquiry.id,vendor_id:v.id,stage:'new'}],smv_vendor_gateway:gateway};
let identity="916000000000",ticket,activations=0,charged=false,limited=false;
const db={from(key){
 let rows=tables[key],data;
 assert(rows,key);
 const where=test=>{rows=rows.filter(test);return q};
 function finish(single){if(data)rows.forEach(r=>Object.assign(r,data));return {data:single?rows[0]:rows}}
 const q={select(){return q},eq:(k,x)=>where(r=>r[k]===x),gt:(k,x)=>where(r=>r[k]>x),is:(k,x)=>where(r=>r[k]===x),
  update(d){data=d;return q},upsert(d){const old=rows.find(r=>r.channel===d.channel&&r.account_id===d.account_id);if(old)Object.assign(old,d);else rows.push(d);return {data:d}},
  maybeSingle:()=>finish(true),then:resolve=>resolve(finish(false))};
 return q;
},rpc(name,p){
 switch(name){
  case 'smv_vendor_reserve_message':return {data:tables.smv_vendor_message_limits.find(x=>x.kind===p.p_kind).daily_cap>0};
  case 'smv_vendor_limit':return {data:!limited};
  case 'smv_claim_vendor_alerts':
   if(p.p_ticket!==ticket)return {data:[]};
   ticket=null;return {data:out.filter(r=>r.state==='sending')};
  case 'smv_gateway_open':
   gateway.push({id:p.p_link,reference_id:p.p_ref,price:p.p_price,vendor_id:v.id,state:'open',expires_at:p.p_expires});return {data:true};
  case 'smv_gateway_result':
   gateway[0].state=p.p_state;if(p.p_state==='paid')activations++;return {data:p.p_state};
  default:throw Error(name);
 }
}};
const config={SMV_VENDOR_SMS:'on',TWILIO_ACCOUNT_SID:'local',TWILIO_AUTH_TOKEN:'local',TWILIO_VERIFY_SERVICE_SID:'local',
 SMV_VENDOR_EMAIL:'on',SMV_ALERT_FROM:'alerts@example.invalid',RESEND_API_KEY:'local',SMV_EMAIL_OTP_SECRET:crypto.randomUUID(),
 SMV_VENDOR_WHATSAPP:'on',WHATSAPP_PHONE_NUMBER_ID:'local',WHATSAPP_ACCESS_TOKEN:'local',SMV_VENDOR_ALERT_LANGUAGE:'en_US',SMV_VENDOR_ALERT_TEMPLATE:'smv_vendor_new_quote_v1',
 SMV_RAZORPAY_LIVE:'on',RAZORPAY_KEY_ID:'rzp_live_fixture',RAZORPAY_KEY_SECRET:'fixture',RAZORPAY_WEBHOOK_SECRET:crypto.randomUUID()};
const charge={id:'pay_demo',order_id:'order_fixture',amount:99900,currency:'INR',amount_refunded:0};
async function request(url,opts){
 sent.push({url,body:opts.body});
 if(url.endsWith('/sendOtp'))return Response.json({type:'success',message:'widget-request'});
 if(url.endsWith('/verifyOtp'))return Response.json({type:'success',message:'widget-token'});
 if(url.endsWith('/verifyAccessToken'))return Response.json({type:'success',message:identity});
 if(url.endsWith('/Verifications'))return Response.json({sid:'local',status:'pending'});
 if(url.endsWith('/VerificationCheck'))return Response.json({sid:'local',to:'+91'+v.phone,status:new URLSearchParams(opts.body).get('Code')==='123456'?'approved':'pending'});
 if(url.endsWith('/emails'))return Response.json({id:'mail-id'});
 if(url.endsWith('/messages'))return Response.json({messages:[{id:'wa-id'}]});
 if(url.endsWith('/payment_links')){
   const x=JSON.parse(opts.body);assert.equal(x.amount,99900);assert.equal(x.accept_partial,false);assert(!x.notify.sms&&!x.notify.email);
   return Response.json({...x,status:'created',short_url:'https://rzp.io/i/fixture',id:'plink_fixture'});
 }
 if(url.endsWith('/payments/pay_demo'))return Response.json({...charge,status:charged?'captured':'authorized',captured:charged});
 throw Error('Unexpected provider');
}
const setup={check:assert.ok,result:r=>r.data,env:k=>config[k],db,digest:async s=>createHash('sha256').update(s).digest('hex'),live,planFor,request,limit:async()=>{}};
const off={...setup,env:k=>k.startsWith('SMV_')?'on':undefined};
assert(!checkout(off).enabled);
const simulator=project=>checkout({...setup,env:k=>({RAZORPAY_KEY_ID:'rzp_test_fixture',SMV_RAZORPAY_LIVE:'test',SMV_RAZORPAY_TEST_PROJECT:project,SUPABASE_URL:'https://'+project+'.supabase.co'})[k]||config[k]});
assert(!simulator('uajqwyoqbbswkfiwosyw').enabled);
assert(simulator('a'.repeat(20)).enabled);
const drain=checkout({...setup,env:k=>k==='SMV_RAZORPAY_LIVE'?'drain':config[k]});
assert(drain.configured&&!drain.enabled);
assert.deepEqual(channels(off).features,{sms:false,email:false,whatsapp:false});
const verify=(service,action,b,card=v)=>service.verify({},action,b,account,card);
const mobile={session,channel:'mobile',target:v.phone},mail={session,channel:'email',target:v.notification_preferences.email};
await assert.rejects(verify(channels(off),'send-code',mobile));
assert.equal((await checkout(off).webhook({})).status,503);
assert.equal(sent.length,0);
const ch=channels(setup);
limited=true;
await assert.rejects(verify(ch,'send-code',mobile),/limit reached/);
limited=false;
await assert.rejects(ch.mobileProof(session,v.phone,account.id));
await verify(ch,'send-code',mobile,null);
await assert.rejects(verify(ch,'check-code',{...mobile,code:'999999'},null));
await verify(ch,'check-code',{...mobile,code:'123456'},null);
assert(await ch.mobileProof(session,v.phone,account.id));
await assert.rejects(ch.mobileProof(session,v.phone,'different'));
await assert.rejects(ch.mobileProof('another',v.phone,account.id));
await assert.rejects(ch.mobileProof(session,'6000000001',account.id));
await assert.rejects(verify(ch,'check-code',{...mobile,code:'123456'}));
proofs[0].expires_at='2000-01-01';
await assert.rejects(ch.mobileProof(session,v.phone,account.id));
await verify(ch,'send-code',mobile);
await verify(ch,'check-code',{...mobile,code:'123456'});
assert(v.phone_verified_at);
await assert.rejects(verify(ch,'send-code',{...mail,target:'other@example.invalid'}));
await verify(ch,'send-code',mail);
const code=JSON.parse(sent.at(-1).body).text.match(/\d{6}/)[0];
assert(!JSON.stringify(proofs).includes('"'+code+'"'));
await assert.rejects(verify(ch,'check-code',{...mail,code:'000000'}));
await verify(ch,'check-code',{...mail,code});assert(v.email_verified_at);
const alert=channel=>({id:crypto.randomUUID(),vendor_id:v.id,request_id:enquiry.id,channel,consent_stamp:now,state:'sending',attempts:1});
async function run(...jobs){
 out.push(...jobs);
 const key=ticket=crypto.randomUUID();const start=sent.length;
 await ch.worker(key);await ch.worker(key);
 return sent.slice(start);
}
assert.equal((await ch.worker('invalid')).status,403);
const withConfig=values=>channels({...setup,env:k=>values[k]??config[k]});
const waService=withConfig({SMV_VENDOR_SMS:'off',SUPABASE_SERVICE_ROLE_KEY:'test-only'});
assert((await waService.publicFeatures()).whatsappOtp);
const waRequest={...mobile,channel:'whatsapp'};
const requestWa=()=>verify(waService,'send-code',waRequest,null);
tables.smv_vendor_message_limits[0].daily_cap=0;
const before=sent.length;
await assert.rejects(requestWa(),/daily limit/);assert.equal(sent.length,before);
tables.smv_vendor_message_limits[0].daily_cap=20;
await requestWa();
const message=JSON.parse(sent.at(-1).body);
assert.equal(message.to,'91'+mobile.target);
assert.equal(message.template.name,'smv_vendor_contact_code_v1');
const waCode=message.template.components[0].parameters[0].text;
assert.equal(waCode,message.template.components[1].parameters[0].text);
assert.match(waCode,/^[0-9]{6}$/);
await assert.rejects(verify(waService,'check-code',{...waRequest,code:'000000'},null));
await verify(waService,'check-code',{...waRequest,code:waCode},null);
await assert.rejects(waService.mobileProof(session,v.phone,account.id));
assert(await waService.mobileProof(session,v.phone,account.id,true));
assert.equal(await waService.mobileProof(session,'6000000001',account.id,true),null);
const cheap=withConfig({SMV_VENDOR_SMS_PROVIDER:'msg91',MSG91_WIDGET_ID:'local',MSG91_AUTH_KEY:'local'});
await verify(cheap,'send-code',mobile);
identity='916000000001';await assert.rejects(verify(cheap,'check-code',{...mobile,code:'123456'}));
identity='91'+v.phone;await verify(cheap,'check-code',{...mobile,code:'123456'});
const alerts=await run(alert('email'),alert('whatsapp'));
assert.equal(alerts.length,2);assert.deepEqual(out.map(r=>r.provider_message_id),['mail-id','wa-id']);
assert(!JSON.stringify(alerts).includes(enquiry.name)&&!JSON.stringify(alerts).includes(enquiry.phone));
tables.smv_vendor_message_limits[1].daily_cap=0;
assert.equal((await run(alert('whatsapp'))).length,0);assert.equal(out.pop().state,'held');
tables.smv_vendor_message_limits[1].daily_cap=20;
enquiry.share_with='withdrawn';assert.equal((await run(alert('email'))).length,0);
enquiry.share_with='matches';v.notification_preferences.emailEnabled=false;v.phone_verified_at=null;
assert.equal((await run(alert('whatsapp'),alert('email'))).length,0);
assert(out.slice(2).every(j=>j.state==='cancelled'));
const g=checkout(setup),purchase={plan:'platinum',term:'monthly',price:999},args={revision:v.revision};
await assert.rejects(g.create(v,args,purchase));
v.next_plan=purchase;
await assert.rejects(g.create(v,args,{...purchase,price:1}));
await assert.rejects(g.create(v,args,{...purchase,reported:'manual'}));
const link=await g.create(v,args,purchase);assert.equal(link.url,'https://rzp.io/i/fixture');
v.checkout_id=gateway[0].id;v.checkout_url=link.url;
assert.deepEqual(await g.create(v,args,purchase),link);assert.equal(gateway.length,1);
const entity={id:v.checkout_id,reference_id:gateway[0].reference_id,amount:charge.amount,currency:'INR',order_id:charge.order_id,status:'paid',amount_paid:charge.amount};
async function notify(overrides={},valid=true){
 const body=JSON.stringify({event:'payment_link.paid',payload:{payment_link:{entity:{...entity,...overrides}},payment:{entity:charge}}});
 const signature=createHmac('sha256',valid?config.RAZORPAY_WEBHOOK_SECRET:'other').update(body).digest('hex');
 return (await g.webhook(new Request('https://example.invalid/',{method:'POST',body,headers:{'x-razorpay-signature':signature}}))).status;
}
assert.equal(await notify({},false),401);assert.equal(await notify({amount_paid:1}),409);
assert.equal(await notify({order_id:'other'}),409);assert.equal(await notify(),409);
charged=true;charge.amount_refunded=1;assert.equal(await notify(),409);assert.equal(activations,0);
charge.amount_refunded=0;assert.equal(await notify(),200);assert.equal(await notify(),200);assert.equal(activations,1);
console.log('PASS MSG91, WhatsApp OTP, caps, disabled services, phone and email OTP, consent, withdrawal, alert privacy, hosted checkout, signature, amount, capture and replay');
