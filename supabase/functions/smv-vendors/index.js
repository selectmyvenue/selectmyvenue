import {validBankReference} from './bank-reference.js';
import { createClient } from 'npm:@supabase/supabase-js@2.57.4';
import { categories, cities, events, planFor, publicKey, live, matchLocal, minimumGuests, plateBudget } from '../../../vendors/catalog.js';

import {choicesFor,savePlan} from './plan-choice.js';
import {channels} from './channels.js';
import {checkout} from './checkout.js';
import {workspace} from './workspace.js';
const env = key => Deno.env.get(key);
const service = env('SUPABASE_SERVICE_ROLE_KEY');
const db = createClient(env('SUPABASE_URL'), service,{auth:{persistSession:false,autoRefreshToken:false}});
const bucket = db.storage.from('smv-vendor-photos');
const vendors = () => db.from('smv_vendors');
const crm = 'https://crm.selectmyvenue.com';
const origins = new Set([crm,'https://selectmyvenue.com','https://www.selectmyvenue.com']);
const clean=(s,max=200)=>typeof s==='string'?s.trim().replace(/\s+/g,' ').slice(0,max):'';
class InputError extends Error {}
function check(ok,msg='Please review all required fields.') {if(!ok) throw new InputError(msg)}
function result({data,error}) {if(error)throw error;return data}
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))).map(x=>x.toString(16).padStart(2,'0')).join('');
const phone=s=>/^[6-9]\d{9}$/.test(s);
const validId=id=>/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
function url(raw,suffixes){
  if(!raw)return '';
  let u; try{u=new URL(raw)}catch{}
  check(u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&suffixes.some(s=>u.hostname===s||u.hostname==='www.'+s),'Use a valid Instagram or YouTube link.');
  return u.href;
}
async function limit(req,action,max,extra=''){
  const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'shared';
  const scope=await digest(action+':'+extra+':'+ip+':'+service.slice(-20));
  check(result(await db.rpc('smv_vendor_limit',{p_scope:scope,p_max:max})),'Too many attempts. Please try again later.');
}
async function admin(req){
  const token=(req.headers.get('authorization')||'').replace(/^Bearer /i,'');
  check(token && req.headers.get('origin')===crm,'Please sign in to Master CRM.');
  const {data:{user},error}=await db.auth.getUser(token);
  check(user&&!error,'Please sign in to Master CRM.');
  const staff=result(await db.from('staff_profiles').select('user_id').eq('user_id',user.id).eq('role','admin').eq('is_active',true).maybeSingle());
  check(staff,'Active admin access required.');
  return user.id;
}
async function signed(paths){
  if(!paths.length)return [];
  const urls=result(await bucket.createSignedUrls(paths,1800));
  return urls.map(u=>u.signedUrl||'');
}
async function find(id){
  check(validId(id),'Invalid application ID.');
  const v=result(await vendors().select('*').eq('id',id).maybeSingle());
  check(v,'Profile unavailable.');
  return v;
}
const messaging=channels({db,env,check,result,limit,live,digest});
const payments=checkout({db,env,check,result,planFor});
const features={...messaging.features,razor:payments.enabled};
const displayFeatures=async()=>({...await messaging.publicFeatures(),razor:payments.enabled});
const portal=workspace({db,messaging,payments,features,check,clean,digest,limit,result,vendors,planFor,live,validId,signed,removePhotos:paths=>bucket.remove(paths)});
function packageMinimum(p,info){
 if(p.unit!=='guest')return {};
 if(p.minGuests!=null)check(Number.isSafeInteger(p.minGuests)&&p.minGuests>0&&p.minGuests<=100000,'Minimum guests must be a whole number from 1 to 100,000.');
 const legacy=minimumGuests({unit:'guest',info});
 check(!legacy||!p.minGuests||p.minGuests===legacy,'Check the minimum guest count against your package description.');
 const n=p.minGuests||legacy;
 return n?{minGuests:n}:{};
}
async function apply(form){
  const b=JSON.parse(form.get('data')||'{}');
  check(!b.website&&b.consent===true&&phone(b.phone)&&clean(b.owner,70).length>=2);
  check(/^[a-f0-9]{64}$/.test(b.access),'Invalid application key.');
  const owner=await portal.account(b.session);
  const requested=planFor(b.plan);
  const staged=b.startFree===true;
  check(!staged||(requested?.monthly>0&&!b.instagram&&!b.video&&b.publishContact===true),'Confirm the upgrade and keep social links off the Free listing.');
  const plan=staged?planFor('free'):requested;
  check(plan&&['monthly','yearly'].includes(b.term)&&categories.includes(b.category)&&cities.includes(b.city));
  const business=clean(b.business,100),area=clean(b.area,90),about=clean(b.about,1800);
  check(business.length>=2&&area.length>=2&&about.length>=30,'Add your business, area and a short introduction.');
  check(Array.isArray(b.events)&&b.events.length&&b.events.every(x=>events.includes(x)));
  check(Array.isArray(b.packages)&&b.packages.length>0&&b.packages.length<=plan.packages,'Check your package count.');
  const packages=b.packages.map(p=>{
    const name=clean(p.name,70),info=clean(p.info,400);
    check(name.length>=2&&Number.isSafeInteger(p.price)&&p.price>0&&p.price<=100000000&&info.length>=3,'Enter the name, price and inclusions of each package.');
    check(['guest','event','day'].includes(p.unit),'Select a pricing unit.');return {name,price:p.price,info,unit:p.unit,...packageMinimum(p,info)}
  });
  const verification_address=portal.address(b);
  check(!owner.login_mobile||owner.login_mobile===b.phone,'Use the number verified at sign-in.');
  const phoneProof=owner.login_mobile?{phone_verified_at:new Date().toISOString()}:features.sms||features.whatsapp?{phone_verified_at:await messaging.mobileProof(b.session,b.phone,owner.id,!features.sms)}:{};
  portal.publicCopy(plan.id,[business,area,about,...packages.flatMap(p=>[p.name,p.info])],verification_address.line);
  const price=plan[b.term],method=price?'callback':'free';
  const profile={area,about,packages,events:[...new Set(b.events)],instagram:price?url(clean(b.instagram,250),['instagram.com']):'',
    video:plan.photos>=25?url(clean(b.video,250),['youtube.com','youtu.be']):''};
  const photos=form.getAll('photo');
  check(photos.length>0&&photos.length<=plan.photos,'Choose a cover photo and stay within your plan limit.');
  check(photos.reduce((n,f)=>n+f.size,0)<=10500000,'Please select fewer or smaller images.');
  for(const f of photos){
    check(f instanceof File&&f.type==='image/jpeg'&&f.size<=1200000&&f.size>150,'Invalid image.');
    const x=new Uint8Array(await f.slice(0,3).arrayBuffer());
    const y=new Uint8Array(await f.slice(-2).arrayBuffer());
    check(x[0]===255&&x[1]===216&&x[2]===255&&y[0]===255&&y[1]===217,'Invalid photo. Please choose a new one.');
  }
  const id=crypto.randomUUID(),paths=photos.map((_,i)=>id+'/'+i+'.jpg');
  const access_hash=await digest(b.access);
  const prior=result(await vendors().select('id').eq('access_hash',access_hash).maybeSingle());
  if(prior)return prior;
  const v={id,account_id:owner.id,...phoneProof,verification_address,business,category:b.category,city:b.city,owner_name:clean(b.owner,70),phone:b.phone,plan:plan.id,
    term:price?b.term:'monthly',price,method,profile,payment:price?'pending':'free',photo_paths:paths,access_hash};
  if(staged)v.launch_plan={plan:requested.id,term:b.term,price:requested[b.term],consented_at:new Date().toISOString()};
  for(let i=0;i<photos.length;i+=5) {
    const batch=await Promise.allSettled(photos.slice(i,i+5).map(async(f,j)=>bucket.upload(paths[i+j],await f.arrayBuffer(),{contentType:'image/jpeg',upsert:false})));
    if(batch.some(r=>r.status==='rejected'||r.value.error)){
      await bucket.remove(paths);throw new InputError('Upload interrupted. Recheck your photos and try again.');
    }
  }
  const {error}=await vendors().insert(v);
  if(error){
    const saved=result(await vendors().select('id').eq('access_hash',access_hash).maybeSingle());
    if(saved?.id!==id)await bucket.remove(paths);
    if(saved)return saved;
    check(error.code!=='23505','A listing for this service is already on file. Call SMV to update it.');
    throw error;
  }
  return {id};
}
// Separate staged uploads from the live portfolio. Public queries only select approved columns.
async function portfolioSubmit(req,form){
  const b=JSON.parse(form.get('data')||'{}');
  const account=await portal.account(b.session);
  await limit(req,'portfolio-edit',4,account.id);
  const v=result(await vendors().select('*').eq('account_id',account.id).maybeSingle());
  check(v&&live(v),'A live listing is required.');
  check(v.portfolio_state!=='pending'&&b.revision===v.revision,'Refresh your listing or withdraw the existing review first.');
  check(b.consent===true,'Confirm rights to publish the portfolio and service details.');
  const plan=planFor(v.plan);
  const business=clean(b.business,100),owner=clean(b.owner,70),area=clean(b.area,90),about=clean(b.about,1800);
  check(business.length>=2&&owner.length>=2&&typeof b.phone==='string'&&phone(b.phone)&&area.length>=2&&about.length>=30);
  check(categories.includes(b.category)&&cities.includes(b.city));
  check(Array.isArray(b.events)&&b.events.length&&b.events.every(x=>events.includes(x)));
  check(Array.isArray(b.packages)&&b.packages.length&&b.packages.length<=plan.packages);
  const packages=b.packages.map(p=>{
    const name=clean(p.name,70),info=clean(p.info,400);
    check(name.length>=2&&info.length>=3&&Number.isSafeInteger(p.price)&&p.price>0&&p.price<=100000000&&['guest','event','day'].includes(p.unit),'Check each package.');
    return {name,info,price:p.price,unit:p.unit,...packageMinimum(p,info)};
  });
  portal.publicCopy(v.plan,[business,area,about,...packages.flatMap(p=>[p.name,p.info])],v.verification_address?.line);
  const photos=form.getAll('photo');
  check(photos.length<=plan.photos&&photos.reduce((sum,f)=>sum+f.size,0)<=10500000,'Choose photos within your plan limit.');
  for(const f of photos){
    check(f instanceof File&&f.type==='image/jpeg'&&f.size>150&&f.size<=1200000,'Invalid image.');
    const x=new Uint8Array(await f.slice(0,3).arrayBuffer()),y=new Uint8Array(await f.slice(-2).arrayBuffer());
    check(x[0]===255&&x[1]===216&&x[2]===255&&y[0]===255&&y[1]===217,'Invalid photo.');
  }
  const submission=crypto.randomUUID(),paths=photos.map((_,i)=>v.id+'/review/'+submission+'/'+i+'.jpg');
  const existing=v.photo_paths||[];
  check(paths.length||existing.length,'Choose at least one portfolio photo.');
  check(!account.login_mobile||account.login_mobile===b.phone,'Contact SMV before changing a mobile sign-in number.');
  const changedProof=(features.sms||features.whatsapp)&&b.phone!==v.phone?{phone_verified_at:await messaging.mobileProof(b.session,b.phone,account.id,!features.sms)}:{};
  const draft={...changedProof,submission,business,owner_name:owner,phone:b.phone,category:b.category,city:b.city,
    profile:{area,about,events:[...new Set(b.events)],packages,instagram:v.price?url(clean(b.instagram,250),['instagram.com']):'',
      video:plan.photos>=25?url(clean(b.video,250),['youtube.com','youtu.be']):''},
    photo_paths:paths.length?paths:existing,new_paths:paths,submitted_at:new Date().toISOString(),plan:v.plan};
  for(let i=0;i<photos.length;i+=5){
    const batch=await Promise.allSettled(photos.slice(i,i+5).map(async(f,j)=>bucket.upload(paths[i+j],await f.arrayBuffer(),{contentType:'image/jpeg',upsert:false})));
    if(batch.some(x=>x.status==='rejected'||x.value.error)){
      await bucket.remove(paths);throw new InputError('Upload interrupted. Try again.');
    }
  }
  // CAS protects against simultaneous edits and admin decisions. On ambiguous transport failure preserve staged files.
  const saved=await vendors().update({portfolio_draft:draft,portfolio_state:'pending',portfolio_note:null,portfolio_reviewed_by:null,portfolio_reviewed_at:null,revision:v.revision+1})
      .eq('id',v.id).eq('revision',v.revision).select('id').maybeSingle();
  if(saved.error)throw saved.error;
  if(!saved.data){if(paths.length)await bucket.remove(paths);check(false,'Listing changed. Refresh and try again.');}
  return {ok:true};
}
async function portfolioDecision(v,actor,b){
  const d=v.portfolio_draft;
  check(d&&v.portfolio_state==='pending'&&b.revision===v.revision,'Refresh the portfolio review.');
  const approve=b.decision==='approve',note=clean(b.note,400);
  check(approve?b.checked===true&&live(v)&&d.plan===v.plan:b.decision==='decline'&&note.length>=3,'Verify the listing and photo rights, or provide a rejection reason.');
  const patch={portfolio_state:approve?'approved':'declined',portfolio_draft:null,portfolio_note:note||null,portfolio_reviewed_by:actor,portfolio_reviewed_at:new Date().toISOString(),revision:v.revision+1};
  if(approve){
    Object.assign(patch,{business:d.business,owner_name:d.owner_name,phone:d.phone,category:d.category,city:d.city,profile:d.profile,photo_paths:d.photo_paths});
    // A new number requires its own verification and alert consent.
    if(d.phone!==v.phone&&(features.sms||d.phone_verified_at)){
      check(d.phone_verified_at,'Return these changes and ask the vendor to verify their new number.');
      patch.phone_verified_at=d.phone_verified_at;
    }
    if(d.phone!==v.phone)patch.notification_preferences={...v.notification_preferences,whatsapp:false};
  }
  const saved=await vendors().update(patch).eq('id',v.id).eq('revision',v.revision).select('id').maybeSingle();
  check(!saved.error&&saved.data,saved.error?.code==='23505'?'A listing for this number and category already exists.':'Refresh the portfolio review.');
  if(!approve&&d.new_paths.length)await bucket.remove(d.new_paths).catch(()=>{});
  return {ok:true};
}
async function interpret(query){
 const raw=clean(query,220).replace(/[\d+][\d\s-]{8,}\d/g,'').replace(/\S+@\S+/g,'');
 check(raw.length>=2,'Describe a service or select a category.');
 const fallback={...matchLocal(raw),ai:false};
 if(!env('OPENAI_API_KEY'))return fallback;
 try{
  const r=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(8500),
   headers:{Authorization:'Bearer '+env('OPENAI_API_KEY'),'Content-Type':'application/json'},
   body:JSON.stringify({model:'gpt-4.1-mini',store:false,max_output_tokens:480,
    instructions:'Extract a single event vendor request in English or Hinglish. Output JSON fields city, category, event, guests (explicit number of people only) and budget (maximum total INR integer, never guest count. Multiply per-plate rates by the explicit guest count, or use zero for an unknown headcount). Missing = empty string or zero. Never invent a match. Gurugram or GGN means Gurgaon. Categories: '+categories.join(', ')+'. Cities: '+cities.join(', ')+'. Events: '+events.join(', '),
    input:'Extract JSON for this search: '+raw,text:{format:{type:'json_object'}}})});
  if(!r.ok){console.log('Vendor search provider',r.status,(await r.json()).error?.code);return fallback;}
  const x=JSON.parse((await r.json()).output.flatMap(i=>i.content||[]).find(a=>a.type==='output_text').text);
  const guests=fallback.guests||(Number.isSafeInteger(x.guests)&&x.guests>0&&x.guests<=100000?x.guests:0);
  const plate=plateBudget(raw,guests);
  return {ai:true,guests,...(plate?{plateRate:plate.rate}:{}),city:cities.includes(x.city)?x.city:fallback.city,category:categories.includes(x.category)?x.category:fallback.category,
   event:events.includes(x.event)?x.event:fallback.event,budget:plate?plate.budget:Number.isSafeInteger(x.budget)&&x.budget>0&&x.budget<=100000000?x.budget:fallback.budget};
 }catch{return fallback}
}

// Never send the application, address, user-supplied text, lead or photo to the writer.
// Only approved catalogue values cross the provider boundary, on a user click.
async function writer(req,b){
 const a=await portal.account(b.session);
 await limit(req,'vendor-copy',8,a.id);
 const {city,category}=b;
 check(cities.includes(city)&&categories.includes(category)&&['profile','reply'].includes(b.kind),'Choose your service and city first.');
 const profile=b.kind==='profile',occasion=events.includes(b.occasion)?b.occasion:'';
 if(!profile){
   const v=result(await vendors().select('review,payment,expires_at,city,category').eq('account_id',a.id).maybeSingle());
   check(v&&live(v)&&v.city===city&&v.category===category,'Refresh your published profile first.');
 }
 const basic={ai:false};
 if(!env('OPENAI_API_KEY'))return basic;
 try{
   const task=profile?'Write JSON keys about (2 sentences, 60 to 230 characters, first person plural about this service in this city, invite the reader to share the event date and requirements), title (short descriptive service package name), info (short conservative service description), events (1 to 3 sensible suggestions only from '+events.join(', ')+').':
     'Write JSON key reply. In one or two short sentences thank the customer for their event service enquiry, then ask for one useful service-specific detail before finalising a quote. No placeholders, greetings by name, availability claims, prices, dates or commitments.';
   const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(6500),
     headers:{Authorization:'Bearer '+env('OPENAI_API_KEY'),'Content-Type':'application/json'},
     body:JSON.stringify({model:'gpt-4.1-mini',store:false,max_output_tokens:340,
       instructions:task+' Use plain Indian English. No markdown, contacts, links, discounts, awards, numbers, guarantees, unverified products, extras, quality claims or invented facts.',
       input:JSON.stringify({category,city,occasion}),text:{format:{type:'json_object'}}})});
   if(!response.ok)return basic;
   const x=JSON.parse((await response.json()).output.flatMap(i=>i.content||[]).find(a=>a.type==='output_text').text);
   const safe=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\d₹@<>]|https?:|www\.|\.com\b|\b(best|guarantee\w*|award\w*|certified|trusted|verified|free)\b/i.test(s);
   if(!profile&&safe(x.reply,15,380))return {ai:true,reply:x.reply.trim()};
   if(profile&&safe(x.about,30,350)&&safe(x.title,2,65)&&safe(x.info,3,250)&&Array.isArray(x.events))
     return {ai:true,about:x.about.trim(),title:x.title.trim(),info:x.info.trim(),events:events.filter(y=>x.events.includes(y)).slice(0,3)};
 }catch{}
 return basic;
}

async function serve(req,action,b){
 if(action==='suggest-copy')return writer(req,b);
 if(action==='login-options'){
   await limit(req,'login-options',120);
   const cap=features.whatsapp&&result(await db.from('smv_vendor_message_limits').select('daily_cap,sent_day,used').eq('kind','otp').maybeSingle());
   const today=new Date(Date.now()+19800000).toISOString().slice(0,10);
   const exhausted=cap?.sent_day===today&&cap.used>=cap.daily_cap;
   return {whatsapp:!!cap?.daily_cap,exhausted};
 }
 if(['signup','login','recover','login-send','login-check'].includes(action))return portal.login(req,action,b);
 if(['desk','logout','send-code','check-code','checkout','business-address','subscribe','block','prices','profile-details','lead','utr','notification-prefs','portfolio-withdraw','cancel-plan-request'].includes(action))return portal.owner(req,action,b);
 if(['track','withdraw'].includes(action))return portal.track(req,action,b);
 if(['list','profile','spotlight','suggest'].includes(action)){
   let q=vendors().select('id,business,category,city,profile,plan,phone,photo_paths,review,payment,expires_at')
     .eq('review','approved').order('activated_at',{ascending:false});
   if(action==='profile'){check(validId(b.id));q=q.eq('id',b.id)}
   if(action==='spotlight')q=q.eq('plan','platinum');
   if(action==='suggest'){check(cities.includes(b.city));q=q.eq('city',b.city)}
   let rows=result(await q.limit(1000)).filter(live);
   if(action==='spotlight'&&rows.length)rows=[rows[Math.floor(Date.now()/3600000)%rows.length]];
   if(action==='suggest'){
     const seen=new Set();
     rows=rows.filter(v=>!seen.has(v.category)&&seen.add(v.category)).slice(0,3);
   }
   const paths=rows.flatMap(v=>action!=='profile'?v.photo_paths.slice(0,1):v.photo_paths);
   const photos=await signed(paths);
   return {items:rows.map((v,i)=>({id:v.id,name:v.business,category:v.category,city:v.city,
     area:v.profile.area,about:v.profile.about,events:v.profile.events,packages:v.profile.packages,
     instagram:v.plan!=='free'?v.profile.instagram:'',video:['premium','platinum'].includes(v.plan)?v.profile.video:'',
     photos:action!=='profile'?[photos[i]]:photos,phone:v.plan==='free'?'':v.phone,sponsored:v.plan==='platinum'}))};
 }
 if(action==='portfolio-submit')return portfolioSubmit(req,b);
 if(action==='apply') {await limit(req,action,10);return apply(b)}
 if(action==='discover') {await limit(req,action,20);return interpret(b.query)}
 if(action==='sitemap'){
   // Page through the public set without signing or transmitting any media.
   const ids=[];
   for(let page=0;;page++){
     const batch=result(await vendors().select('id,review,payment,expires_at').eq('review','approved')
      .order('id').range(page*500,page*500+499));
     ids.push(...batch.filter(live).map(v=>v.id));
     if(batch.length<500)break;
   }
   return {ids};
 }
 if(action==='request'){
   check(!b.website&&b.consent===true&&phone(b.phone)&&clean(b.name).length>=2);
   check(['callback','quote','match'].includes(b.kind)&&clean(b.brief,800).length>=3);
   await limit(req,action,18);
   let details={};
   if(b.kind==='match'){
     check(categories.includes(b.category)&&cities.includes(b.city)&&(!b.event||events.includes(b.event)),'Choose your service and city.');
     details={category:b.category,city:b.city,occasion:b.event||null};
   }
   if(b.kind==='quote'){
     const target=await find(b.id);
     check(live(target),'This listing is unavailable.');
     check((!b.city||cities.includes(b.city))&&(!b.event||events.includes(b.event)),'Choose a valid city and event.');
     details={category:target.category,city:b.city||null,occasion:b.event||null};
   }
   if(b.kind!=='callback'&&(b.locationForm||b.locality))check(clean(b.locality,75).length>=2,'Enter your event area or preferred locality.');
   const routing=await portal.route(b);
   const row=result(await db.from('smv_vendor_requests').insert({...routing,...details,vendor_id:b.kind==='quote'?b.id:null,kind:b.kind,name:clean(b.name,75),phone:b.phone,brief:clean(b.brief,800)}).select('id').single());
   return {ok:true,tracked:Boolean(row&&routing.tracking_hash)};
 }
 if(action==='event'){
   check(['call','view','whatsapp'].includes(b.metric));
   await limit(req,'event',120);
   const v=await find(b.id);
   check(live(v)&&(b.metric==='view'||v.plan!=='free'));
   result(await db.from('smv_vendor_events').insert({vendor_id:v.id,metric:b.metric}));
   return {ok:true};
 }
 if(['status','report'].includes(action)){
   check(/^[a-f0-9]{64}$/.test(b.access));
   await limit(req,'owner',45);
   const v=result(await vendors().select('*').eq('access_hash',await digest(b.access)).maybeSingle());
   check(v,'Application not found. Contact SMV for assistance.');

   if(action==='report'){
      check(!v.account_id,'Use your vendor dashboard to report a payment.');
      check(!v.reported_ref,'A bank reference is already awaiting verification. Contact SMV for changes.');
      const ref=clean(b.reference,70).toUpperCase();
      check(v.price>0&&v.review==='pending'&&validBankReference(ref),'Provide a valid bank transaction reference.');
      result(await vendors().update({reported_ref:ref,payment:'reported',revision:v.revision+1}).eq('revision',v.revision).eq('id',v.id).eq('review','pending').select('id').single());
      return {ok:true};
   }
   const metrics={};
   if(['premium','platinum'].includes(v.plan)&&live(v)){
     for(const metric of ['view','call','whatsapp']){
       const r=await db.from('smv_vendor_events').select('id',{count:'exact',head:true}).eq('vendor_id',v.id).eq('metric',metric);
       metrics[metric]=r.count;
     }
   }
   return {id:v.id,business:v.business,plan:v.plan,term:v.term,method:v.method,review:v.review,price:v.price,payment:v.payment,
     live:live(v),expires:v.expires_at,metrics};
 }
 const actor=await admin(req);
 if(action==='upiSettings')return portal.adminSettings(actor,b);
 if(action==='queue'){
   const rows=result(await vendors().select('id,business,phone,category,city,plan,term,created_at,review,payment,price,method,expires_at,next_plan,launch_plan,cleared_by,reported_ref,checkout_id,portfolio_state,address_submitted:verification_address->>submitted_at,address_checked:verification_address->>verified_at').order('created_at',{ascending:false}).limit(1000));
   const queue=result(await db.from('smv_vendor_requests').select('*,smv_vendor_inbox(vendor_id,stage)').order('created_at',{ascending:false}).limit(1000));
   const requests=queue.map(({tracking_hash,smv_vendor_inbox:assigned,...r})=>{
     const active=assigned.filter(x=>!['declined','lost'].includes(x.stage));
     const waiting=active.length&&active.every(x=>x.stage==='new')&&Date.parse(r.created_at)<Date.now()-86400000;
     return {...r,assigned,auto:!!active.length&&!waiting,waiting:!!waiting};
   });
   return {rows,requests,features:await displayFeatures(),exceptions:await payments.exceptions(),settings:await portal.settings()};
 }
 if(action==='handled'){
   check(validId(b.id));
   result(await db.from('smv_vendor_requests').update({handled:true}).eq('id',b.id).select('id').single());
   return {ok:true};
 }
 const v=await find(b.id);
 if(action==='launch'){
   const a=v.verification_address,l=v.launch_plan;
   check(v.review==='pending'&&v.account_id&&v.revision===b.revision&&a&&b.checked===true&&b.confirmAddress===true&&
     !v.next_plan&&!v.cleared_by&&!v.checkout_id&&!v.confirmed_ref&&!v.reported_ref&&
     (v.price===0?v.plan==='free'&&v.payment==='free':v.payment==='pending'&&!l),'Reopen this application and verify address, business and portfolio.');
   check((l?.plan||v.plan)===b.plan&&(l?.term||v.term)===b.term&&(l?.price??v.price)===b.price&&
     ['monthly','yearly'].includes(b.term)&&planFor(b.plan)?.[b.term]===b.price,'Plan changed. Reopen before approval.');
   const now=new Date().toISOString();
   const patch={verification_address:a.verified_at?a:{...a,verified_at:now,verified_by:actor},revision:v.revision+1};
   if(v.price>0)patch.cleared_by=actor;
   else{
     check(v.photo_paths.length<=planFor('free').photos&&v.profile.packages.length<=1&&!v.profile.instagram&&!v.profile.video);
     portal.publicCopy('free',[v.business,v.profile.area,v.profile.about,...v.profile.packages.flatMap(p=>[p.name,p.info])],a.line);
     Object.assign(patch,{review:'approved',reviewed_at:now,reviewed_by:actor,activated_at:now});
     if(l){
       check(l.consented_at&&l.price>0);
       patch.next_plan={plan:l.plan,price:l.price,term:l.term,submitted:now,consented_at:l.consented_at};
       patch.launch_plan=null;
     }
   }
   check(result(await vendors().update(patch).eq('id',v.id).eq('revision',v.revision).eq('review','pending').select('id').maybeSingle()),
     'This application has changed. Reopen the latest version.');
   return {ok:true,published:v.price===0};
 }
 if(v.launch_plan&&(action==='admin-plan'||(action==='decide'&&b.decision!=='decline')))
   throw new InputError('Use the Free first review to keep the requested plan.');
 if(action==='verify-address'){
   check(b.checked===true&&b.revision===v.revision&&v.review!=='declined','Verify the address and reopen the application if it changed.');
   const next=portal.address(b,actor),old=v.verification_address;
   if(old&&['line','city','pin'].every(k=>old[k]===next[k])){
     next.submitted_at=old.submitted_at;next.source=old.source;
   }
   check(result(await vendors().update({verification_address:next,revision:v.revision+1}).eq('id',v.id).eq('revision',v.revision).select('id').maybeSingle()),'Reopen the latest application before checking the address.');
   return {ok:true};
 }
 if(v.checkout_id&&['admin-plan','decide'].includes(action))check(false,'A checkout is open. Check the gateway payment status first.');
 // Keep cancellation and review available even if an older record has no address.
 if((action==='admin-plan'||(action==='decide'&&['approve','clear','activate','renew'].includes(b.decision)))&&!v.verification_address?.verified_at)
   throw new InputError('Verify the private business address in this application first.');
 if(action==='admin-plan')return savePlan({db,check,clean},actor,v,b);
 if(action==='portfolio-decision')return portfolioDecision(v,actor,b);
 if(action==='review'){
   const photos=await signed(v.photo_paths);
   const peers=result(await vendors().select('id,phone,business,city').eq('category',v.category).limit(1000));
   const normal=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
   const duplicate=peers.some(row=>row.id!==v.id&&(row.phone===v.phone||(row.city===v.city&&normal(row.business)===normal(v.business))));
   const receipts=result(await db.from('smv_vendor_payments').select('reference,price,method,confirmed_at').eq('vendor_id',v.id).order('confirmed_at',{ascending:false}));
   const {access_hash,photo_paths,checkout_url,...card}=v;
   const draft=v.portfolio_draft;
   delete card.portfolio_draft;
   return {card,duplicate,photos,receipts:await payments.history(v.id,receipts),features:await displayFeatures(),choices:v.checkout_id||v.launch_plan?[]:choicesFor(v),portfolio:draft?{...draft,photos:await signed(draft.photo_paths)}:null};
 }
 if(action==='decide'){
   check(b.revision===v.revision,'This record has changed. Reopen the application.');
   if(b.decision==='clear'){
     check(v.account_id&&v.review==='pending'&&v.price>0&&b.checked===true&&!v.cleared_by);
     result(await vendors().update({cleared_by:actor,revision:v.revision+1}).eq('id',v.id).eq('revision',v.revision).select('id').single());
     return {ok:true};
   }
   if(['activate','cancel'].includes(b.decision)){
     const cancel=b.decision==='cancel',ref=cancel?'':clean(b.reference,70).toUpperCase();
     check(v.next_plan&&v.review==='approved'&&(cancel?clean(b.note,400).length>=3:
       b.received===true&&b.checked===true&&Number(b.amount)===v.next_plan.price&&validBankReference(ref)),'Verify this payment first.');
     const saved=await db.rpc('smv_vendor_change_plan',{p_id:v.id,p_actor:actor,p_revision:v.revision,p_price:v.next_plan.price,p_ref:ref,p_note:clean(b.note,400)});
     check(!saved.error,saved.error?.code==='23505'?'This reference has already been used.':'Refresh the application and recheck the payment.');
     return {review:saved.data};
   }
   check(!v.next_plan,'Review the pending subscription first.');
   let ref='';
   if(b.decision==='approve'||b.decision==='renew'){
      check(b.checked===true,'Verify ownership, service details and photo rights first.');
      if(v.price>0&&(v.payment!=='verified'||b.decision==='renew')){
          ref=clean(b.reference,70).toUpperCase();
          check(b.received===true&&Number(b.amount)===v.price&&validBankReference(ref),'Confirm the full amount against the bank statement and enter its reference.');
      }
   }else check(clean(b.note,400).length>=3,'Enter a reason for this decision.');
   const r=await db.rpc('smv_vendor_review',{p_id:v.id,p_revision:v.revision,p_actor:actor,p_action:b.decision,p_ref:ref,p_note:clean(b.note,400)});
   check(!r.error,r.error?.code==='23505'?'Payment reference already used.':'Could not save this decision. Refresh the record and check its status.');
   return {review:r.data};
 }
 throw new InputError('Unknown action.');
}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const headers={'content-type':'application/json','cache-control':'no-store','vary':'Origin',
   'access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'authorization, apikey, content-type, x-client-info',
   ...(origins.has(origin)?{'access-control-allow-origin':origin}:{})};
 const respond=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(req.method==='OPTIONS')return new Response('ok',{headers});
 if(req.method!=='POST')return respond({error:'Access denied.'},403);
 const action=new URL(req.url).searchParams.get('action'),multi=['apply','portfolio-submit'].includes(action);
 if(Number(req.headers.get('content-length'))>(multi?11000000:action==='razorpay-webhook'?262144:32000))return respond({error:'Upload is too large.'},413);
 try{
   // These two server endpoints authenticate independently of site CORS.
   if(action==='razorpay-webhook')return await payments.webhook(req);
   if(action==='deliver-alerts'){
     if(!features.email&&!features.whatsapp)return respond({error:'Off'},403);
     return await messaging.worker((await req.json()).ticket);
   }
   if(!origins.has(origin)||req.headers.get('apikey')!==publicKey)return respond({error:'Access denied.'},403);
   const body=multi?await req.formData():await req.json();
   return respond(await serve(req,action,body));
 }catch(err){
   if(err instanceof InputError)return respond({error:err.message},400);
   console.error('Vendor service',action,err?.code||err?.name);
   return respond({error:'The service is temporarily unavailable. Please retry or call SMV.'},503);
 }
});


