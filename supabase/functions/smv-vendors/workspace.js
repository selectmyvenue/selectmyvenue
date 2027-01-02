import {validBankReference} from './bank-reference.js';
// Vendor credentials are independent of CRM authentication. One session per account.
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const encode=s=>new TextEncoder().encode(s);
async function verifier(password,salt){
 const key=await crypto.subtle.importKey('raw',encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt:encode(salt),iterations:600000,hash:'SHA-256'},key,256));
}
const same=(a,b)=>{let delta=a.length^b.length;for(let i=0;i<a.length;i++)delta|=a.charCodeAt(i)^b.charCodeAt(i);return delta===0};
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const validDay=d=>/^20\d\d-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const slots=['morning','evening','full'];
const code=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const old=()=>new Date(Date.now()-90*86400000).toISOString();
export function workspace({db,messaging,payments,features={},check,clean,digest,limit,result,vendors,planFor,live,validId,signed,removePhotos}){
 const accounts=()=>db.from('smv_vendor_accounts');
 const inbox=()=>db.from('smv_vendor_inbox');
 const requests=()=>db.from('smv_vendor_requests');
 const calendar=()=>db.from('smv_vendor_calendar');
 const settings=async()=>result(await db.from('smv_vendor_settings').select('upi,payee').eq('id',1).maybeSingle())||{};
 // Private business premises are never part of the public service profile.
 function address(b,actor){
   const line=clean(b.street,241),city=clean(b.addressCity,81),pin=clean(b.pin,7);
   check(line.length>=10&&line.length<=240&&/\p{L}/u.test(line)&&line.split(/\s+/).length>=2&&
     city.length>=2&&city.length<=80&&/\p{L}/u.test(city)&&/^[1-9]\d{5}$/.test(pin),
     'Enter your building or shop, street and locality, city and 6-digit postal PIN. Use the latest registration page.');
   const now=new Date().toISOString();
   return {line,city,pin,submitted_at:now,source:actor?'staff':'vendor',...(actor?{verified_at:now,verified_by:actor}:{})};
 }
 function ownerAddress(a){
   if(!a)return null;
   const {line,city,pin,verified_at}=a;return {line,city,pin,verified_at};
 }
 function publicCopy(plan,fields,privateLine){
   const fold=x=>String(x||'').toLowerCase().replace(/[\s,.-]/g,'');
   for(const field of fields){
     if(privateLine)check(!fold(field).includes(fold(privateLine)),'Keep your private street address out of the public listing.');
     if(plan==='free')check(!/(?:\d[\s().-]*){10}|(?:https?:\/\/|www\.|wa\.me\/|instagram\.com\/)|[\w.+-]+@[\w.-]+\.\w+/i.test(field),
       'Remove phone numbers, email and contact links from your public text. Customers can request quotes on Free. For Call and WhatsApp, choose a paid plan.');
   }
 }
 async function account(session){
   check(code(session),'Sign in to your vendor account.');
   const a=result(await accounts().select('id,handle,login_mobile').eq('session_hash',await digest(session)).gt('valid_until',new Date().toISOString()).maybeSingle());
   check(a,'Session expired. Please sign in again.');return a;
 }
 async function login(req,action,b){
   await limit(req,'vendor-auth',35);
   if(action==='login-send'||action==='login-check'){
     const mobile=await messaging.loginCode(req,action,b);
     if(action==='login-send')return mobile;
     const session=random(),credentials={session_hash:await digest(session),valid_until:new Date(Date.now()+12*3600000).toISOString()};
     const existing=result(await accounts().select('id').eq('login_mobile',mobile).maybeSingle());
     if(existing){
       check(result(await accounts().update(credentials).eq('id',existing.id).eq('login_mobile',mobile).select('id').maybeSingle()),'Please try again.');
     }else{
       // A legacy listing cannot be claimed or linked by an OTP for its contact.
       const listed=result(await vendors().select('id').eq('phone',mobile).limit(1));
       check(!listed.length,'This number already has a listing. Sign in with your vendor username or contact SMV.');
       const salt=random();
       const {error}=await accounts().insert({handle:'studio-'+random().slice(0,14),login_mobile:mobile,
         salt,verifier:await verifier(random(),salt),recovery_hash:await digest(random()),...credentials});
       check(!error,'Please request a new code and try again.');
     }
     return {session};
   }
   const handle=clean(b.handle,50).toLowerCase();
   check(/^[a-z][a-z0-9._-]{3,39}$/.test(handle),'Use a 4–40 character username starting with a letter.');
   check(typeof b.password==='string'&&b.password.length>=12&&b.password.length<=128,'Use a password with 12–128 characters.');
   const session=random(),current={session_hash:await digest(session),valid_until:new Date(Date.now()+12*3600000).toISOString()};
   const recovery=random(),fail='Check your username and credentials.';
   if(action==='signup'){
     await limit(req,'vendor-join',10);check(b.agreed===true);
     const salt=random();
     const {error}=await accounts().insert({handle,salt,verifier:await verifier(b.password,salt),recovery_hash:await digest(recovery),...current});
     if(error){check(error.code!=='23505','Choose another username or sign in.');throw error}
   }else{
     const a=result(await accounts().select('id,verifier,salt,recovery_hash').eq('handle',handle).maybeSingle());
     if(action==='recover'){
       check(a&&code(b.recovery)&&same(await digest(b.recovery),a.recovery_hash),fail);
       current.salt=random();current.verifier=await verifier(b.password,current.salt);current.recovery_hash=await digest(recovery);
     }else{
       const proof=await verifier(b.password,a?.salt||random());check(a&&same(proof,a.verifier),fail);
     }
     check(result(await accounts().update(current).eq('id',a.id).eq('verifier',a.verifier).select('id').maybeSingle()),fail);
   }
   return {session,recovery:action==='login'?undefined:recovery};
 }
 async function route(b){
   const opt=b.kind==='match'&&b.share===true,chosen=b.kind==='quote'&&b.share===true;
   const data={share_with:opt?'matches':chosen?'selected':'team'};
   if(b.kind==='callback')return data;
   if(b.day){check(validDay(b.day)&&b.day>=today(),'Choose a current or future date.');data.event_day=b.day}
   if(b.slot)check(slots.includes(b.slot));
   data.slot=b.slot||'full';data.locality=clean(b.locality,75)||null;
   for(const k of ['guests','budget'])if(b[k]){
     check(Number.isInteger(+b[k])&&+b[k]>0&&+b[k]<=(k==='guests'?100000:100000000),'Check guests and budget.');
     data[k]=+b[k];
   }
   if(opt||chosen){check(code(b.ticket));data.tracking_hash=await digest(b.ticket)}
   return data;
 }
 async function track(req,action,b){
   await limit(req,'tracker',110);check(code(b.ticket));
   const r=result(await requests().select('id,share_with').eq('tracking_hash',await digest(b.ticket)).gt('created_at',old()).maybeSingle());
   check(r,'This private request is unavailable or older than 90 days.');
   if(action==='withdraw'){
     result(await requests().update({share_with:'withdrawn',handled:true}).eq('id',r.id));return {withdrawn:true};
   }
   if(r.share_with==='withdrawn')return {withdrawn:true};
   const rows=result(await inbox().select('stage,quote_amount,offer,valid_to,smv_vendors!inner(id,business,review,payment,expires_at)').eq('request_id',r.id));
   return {replies:rows.filter(x=>live(x.smv_vendors)).map(x=>({id:x.smv_vendors.id,business:x.smv_vendors.business,stage:x.stage,
     ...(x.quote_amount?{amount:x.quote_amount,offer:x.offer,until:x.valid_to}:{})}))};
 }
 async function adminSettings(actor,b){
   const upi=clean(b.upi,100),payee=clean(b.payee,80);
   check(b.verified===true&&((!upi&&!payee)||(/^[a-zA-Z0-9._-]{2,80}@[a-zA-Z0-9.-]{2,25}$/.test(upi)&&payee.length>=2)),'Check the verified business UPI ID and payee name.');
   result(await db.from('smv_vendor_settings').upsert({id:1,upi:upi||null,payee:payee||null,updated_by:actor,updated_at:new Date().toISOString()}));
   return {ok:true};
 }
 const activeReq='smv_vendor_requests!inner(name,phone,brief,kind,occasion,city,locality,event_day,guests,budget,slot,share_with)';
 const relevant=q=>q.in('smv_vendor_requests.share_with',['selected','matches']).gt('created_at',old());
 async function owner(req,action,b){
   const a=await account(b.session);
   if(action==='logout'){
     result(await accounts().update({session_hash:null,valid_until:null}).eq('id',a.id).eq('session_hash',await digest(b.session)));return {ok:true};
   }
   await limit(req,action==='desk'?'desk':'vendor-action',action==='desk'?360:180,a.id);
   const v=result(await vendors().select('*').eq('account_id',a.id).maybeSingle());
   const visible=action==='desk'&&messaging?.publicFeatures?{...features,...await messaging.publicFeatures()}:features;
   if(action==='desk'&&!v)return {handle:a.handle,features:visible,loginMobile:a.login_mobile||''};
   if(action==='send-code'||action==='check-code')return messaging.verify(req,action,b,a,v);
   check(v,'Finish your listing first.');
   const active=live(v),paid=active&&v.price>0,pro=paid&&['premium','platinum'].includes(v.plan),top=pro&&v.plan==='platinum';
   const purchase=v.next_plan||(v.review==='pending'&&v.price?{plan:v.plan,price:v.price,term:v.term,reported:v.reported_ref}:null);
   const update=async patch=>check(result(await vendors().update({...patch,revision:v.revision+1}).eq('id',v.id).eq('revision',v.revision).select('id').maybeSingle()),'Refresh to see the latest details.');
   if(action==='checkout'){
     check(v.checkout_id||v.verification_address?.verified_at,'Verify the business address with SMV before starting checkout.');
     await limit(req,'vendor-checkout',8,a.id);
     return payments.create(v,b,purchase);
   }
   if(v.checkout_id&&['utr','cancel-plan-request','subscribe'].includes(action))check(false,'Checkout is open. Check payment status and do not pay twice.');
   if(action==='business-address'){
     check(v.review!=='declined'&&b.revision===v.revision,'Refresh your account and check your listing status.');
     const next=address(b);
     check(!v.verification_address||['line','city','pin'].some(k=>v.verification_address[k]!==next[k]),'This address is already saved.');
     await update({verification_address:next});return {ok:true};
   }
   if(action==='subscribe'){
     const plan=planFor(b.plan);
     check(v.review==='approved'&&!v.next_plan&&plan?.monthly&&b.publish===true&&['monthly','yearly'].includes(b.term)&&
       (v.plan===plan.id||v.plan==='free'||!active),'Choose an available plan or contact SMV.');
     check((v.photo_paths?.length||0)<=plan.photos&&(v.profile.packages?.length||0)<=plan.packages,'Your current portfolio exceeds this plan. Contact SMV for assistance.');
     await update({next_plan:{plan:b.plan,term:b.term,price:plan[b.term],submitted:new Date().toISOString()}});return {ok:true};
   }
   if(action==='cancel-plan-request'){
     check(b.revision===undefined||b.revision===v.revision,'This request changed. Refresh and try again.');
     check(v.review==='approved'&&v.next_plan&&!v.next_plan.reported&&b.notPaid===true,'Only an unpaid request without a bank reference can be cancelled. Contact SMV if any funds were sent.');
     await update({next_plan:null});return {ok:true};
   }
   if(action==='utr'){
     const reference=clean(b.reference,65).toUpperCase();
     check(b.revision===undefined||b.revision===v.revision,'This plan changed. Refresh and confirm the plan and amount before reporting payment.');
     check(purchase&&(v.next_plan?v.review==='approved':!!v.cleared_by)&&!purchase.reported&&validBankReference(reference),'Check payment eligibility and enter the transaction reference from your bank. Placeholder zeros are invalid.');
     await update(v.next_plan?{next_plan:{...purchase,reported:reference}}:{payment:'reported',reported_ref:reference});return {ok:true};
   }
   if(action==='desk'){
     const {id,business,category,city,plan,term,price,review,payment,expires_at,profile}=v;
     const addressHold=!!purchase&&!v.verification_address?.verified_at&&!purchase.reported&&!v.checkout_id;
     const ready=Boolean(!addressHold&&purchase&&(v.next_plan?review==='approved':v.cleared_by));
     const out={handle:a.handle,features:visible,card:{features:visible,mobileLogin:!!a.login_mobile,launchPlan:v.launch_plan||null,checkoutOpen:!!v.checkout_id,phoneVerified:!!v.phone_verified_at,emailVerified:!!v.email_verified_at,id,business,category,city,plan,term,price,review,payment,expires_at,profile,active,paid,pro,top,ready,addressHold,purchase,
      address:ownerAddress(v.verification_address),upi:ready&&!purchase.reported&&!v.checkout_id?await settings():null,revision:v.revision,owner:v.owner_name,phone:v.phone,portfolio_state:v.portfolio_state,portfolio_note:v.portfolio_note,photo_count:v.photo_paths?.length||0,notification_preferences:v.notification_preferences||{}},leads:[],blocks:[],metrics:{},
      receipts:result(await db.from('smv_vendor_payments').select('price,reference,confirmed_at').eq('vendor_id',id).order('confirmed_at',{ascending:false}).limit(20))};
     if(payments?.configured)out.receipts=(await payments.history(id,out.receipts)).slice(0,20);
     if(!active)return out;
     out.leads=result(await relevant(inbox().select('request_id,stage,note,follow_up,quote_amount,offer,valid_to,created_at,updated_at,'+activeReq).eq('vendor_id',id)).order('created_at',{ascending:false}).limit(500));
     out.blocks=result(await calendar().select('day,slot').eq('vendor_id',id).gte('day',today()).order('day'));
     if(pro)for(const metric of ['view','call','whatsapp']){
       const r=await db.from('smv_vendor_events').select('id',{count:'exact',head:true}).eq('vendor_id',id).eq('metric',metric);
       result(r);out.metrics[metric]=r.count;
     }
     if(top){
       const won=out.leads.filter(x=>x.stage==='booked');
       out.pipeline={won:won.length,quoted:out.leads.filter(x=>x.quote_amount).length,value:won.reduce((sum,x)=>sum+(x.quote_amount||0),0)};
     }
     return out;
   }
   if(action==='portfolio-withdraw'){
     const d=v.portfolio_draft;
     check(d&&v.portfolio_state==='pending'&&b.revision===v.revision,'Refresh to see the latest review.');
     await update({portfolio_state:'withdrawn',portfolio_draft:null,portfolio_note:null});
     if(d.new_paths.length)await removePhotos(d.new_paths).catch(()=>{});
     return {ok:true};
   }
   if(action==='notification-prefs'){
     const email=clean(b.email,254).toLowerCase();
     check(!b.emailEnabled||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid email address.');
     check(typeof b.emailEnabled==='boolean'&&typeof b.whatsapp==='boolean','Choose your notification preferences.');
     await update({notification_preferences:{email:b.emailEnabled?email:'',emailEnabled:b.emailEnabled,whatsapp:b.whatsapp,consent_at:new Date().toISOString()}});
     // New inbox rows are eligible only after an independent contact check.
     return {ok:true};
   }
   check(active,'A live listing is required.');
   if(action==='block'){
     check(validDay(b.day)&&b.day>=today()&&slots.includes(b.slot),'Choose a valid date and slot.');
     if(b.remove===true)result(await calendar().delete().eq('vendor_id',v.id).eq('day',b.day).eq('slot',b.slot));
     else result(await calendar().upsert({vendor_id:v.id,day:b.day,slot:b.slot}));
     return {ok:true};
   }
   if(action==='profile-details'){
     check(v.portfolio_state!=='pending','Withdraw or wait for the pending portfolio review.');
     const area=clean(b.area,90),about=clean(b.about,1800);
     check(area.length>=2&&about.length>=30,'Enter your area and an introduction of at least 30 characters.');
     publicCopy(v.plan,[area,about],v.verification_address?.line);
     // Non-identity copy only. Business name, contact, category, city and photos remain staff-reviewed.
     await update({profile:{...v.profile,area,about}});
     return {ok:true};
   }
   if(action==='prices'){
     check(v.portfolio_state!=='pending','Withdraw or wait for the pending portfolio review.');
     const items=v.profile.packages;
     check(Array.isArray(b.prices)&&b.prices.length===items.length&&b.prices.every(n=>Number.isInteger(n)&&n>0&&n<=100000000));
     await update({profile:{...v.profile,packages:items.map((p,i)=>({...p,price:b.prices[i]}))}});return {ok:true};
   }
   check(action==='lead'&&validId(b.id));
   const item=result(await relevant(inbox().select('request_id,'+activeReq).eq('vendor_id',v.id).eq('request_id',b.id)).maybeSingle());
   check(item,'Enquiry unavailable.');
   check(['contacted','quoted','follow-up','booked','lost','declined'].includes(b.stage));
   const patch={stage:b.stage,updated_at:new Date().toISOString()};
   if(b.follow||b.note||b.stage==='follow-up')check(paid,'Follow-ups and notes start with Basic.');
   if(paid){
     if(b.follow)check(validDay(b.follow));
     patch.note=clean(b.note,800);patch.follow_up=b.follow||null;
   }
   if(b.amount||b.offer){
     check(pro,'Written quotes start with Premium.');
     check(b.stage==='quoted'&&Number.isInteger(b.amount)&&b.amount>0&&b.amount<=100000000&&clean(b.offer,1000).length>=5&&validDay(b.until)&&b.until>=today(),'Enter the total, inclusions and validity.');
     patch.quote_amount=b.amount;patch.offer=clean(b.offer,1000);patch.valid_to=b.until;
   }
   result(await inbox().update(patch).eq('vendor_id',v.id).eq('request_id',b.id).select('request_id').single());
   return {ok:true};
 }
 return {login,account,address,publicCopy,route,track,adminSettings,settings,owner};
}


