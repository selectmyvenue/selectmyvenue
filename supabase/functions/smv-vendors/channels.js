// Vendor-only integrations. Provider credentials never enter the browser.
const iso=()=>new Date().toISOString();
const dashboard='https://selectmyvenue.com/vendor-account.html';
export function channels({env,db,check,result,digest,limit,live,request=fetch}){
 const val=k=>(env(k)||'').trim(),ready=(feature,...keys)=>val(feature)==='on'&&keys.every(k=>val(k));
 const msg91=val('SMV_VENDOR_SMS_PROVIDER')==='msg91'&&ready('SMV_VENDOR_SMS','MSG91_WIDGET_ID','MSG91_AUTH_KEY');
 const sms=msg91||['','twilio'].includes(val('SMV_VENDOR_SMS_PROVIDER'))&&ready('SMV_VENDOR_SMS','TWILIO_ACCOUNT_SID','TWILIO_AUTH_TOKEN','TWILIO_VERIFY_SERVICE_SID');
 const email=ready('SMV_VENDOR_EMAIL','RESEND_API_KEY','SMV_ALERT_FROM','SMV_EMAIL_OTP_SECRET')&&val('SMV_EMAIL_OTP_SECRET').length>=32;
 const official=val('SUPABASE_URL')==='https://uajqwyoqbbswkfiwosyw.supabase.co';
 const whatsapp=!!(val('WHATSAPP_ACCESS_TOKEN')&&val('WHATSAPP_PHONE_NUMBER_ID')&&
   (official?val('WHATSAPP_PHONE_NUMBER_ID')==='1363213136867195'&&val('SMV_VENDOR_WHATSAPP')!=='off':
   val('SMV_VENDOR_WHATSAPP')==='on'&&val('SMV_VENDOR_ALERT_TEMPLATE')==='smv_vendor_new_quote_v1'));
 const features={sms,email,whatsapp};
 // No alerts while Meta is reviewing the template. Cache approval only briefly.
 let lastCheck;
 async function templateReady(){
   if(!official)return true;
   if(lastCheck&&lastCheck.until>Date.now())return lastCheck.ready;
   let ready=false;
   try{
     const r=await request('https://graph.facebook.com/v27.0/1601760301596196/message_templates?name=smv_vendor_new_quote_v1&fields=name,status,language,category,components',
       {redirect:'error',signal:AbortSignal.timeout(3000),headers:{Authorization:'Bearer '+val('WHATSAPP_ACCESS_TOKEN')}});
     if(r.ok)ready=(await r.json()).data?.some(t=>t.name==='smv_vendor_new_quote_v1'&&t.language==='en_US'&&t.status==='APPROVED'&&
       t.category==='UTILITY'&&t.components?.length===2&&t.components.some(x=>x.type==='BODY'&&x.text==='You have a new enquiry in your Select My Venue vendor inbox. Sign in to view the request and check availability. You can turn off these alerts in Notifications.')&&
       t.components.some(x=>x.type==='BUTTONS'&&x.buttons?.length===1&&x.buttons[0].type==='URL'&&x.buttons[0].url===dashboard))===true;
   }catch{}
   lastCheck={ready,until:Date.now()+120000};
   return ready;
 }
 async function publicFeatures(){
   if(!whatsapp)return {...features,whatsappOtp:false};
   try{
     const caps=result(await table('message_limits').select('kind,daily_cap'));
     const enabled=kind=>caps.some(c=>c.kind===kind&&c.daily_cap>0);
     const active=enabled('enquiry')&&await templateReady();
     return {...features,whatsapp:active,whatsappPending:enabled('enquiry')&&!active,whatsappOtp:enabled('otp')};
   }catch{return {...features,whatsapp:false,whatsappOtp:false}}
 }
 const reserve=async kind=>whatsapp&&result(await db.rpc('smv_vendor_reserve_message',{p_kind:kind}))===true;
 const table=name=>db.from('smv_vendor_'+name);
 async function send(url,options){
   const r=await request(url,{...options,method:'POST',redirect:'error',signal:AbortSignal.timeout(8500)});
   const data=await r.json().catch(()=>({}));
   return {ok:r.ok,status:r.status,data};
 }
 const json=(token,body,headers={})=>({headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
 async function mail(to,subject,text,key){
   return send('https://api.resend.com/emails',json(val('RESEND_API_KEY'),{from:val('SMV_ALERT_FROM'),to:[to],subject,text},{'Idempotency-Key':key}));
 }
 async function twilio(path,values){
   return send('https://verify.twilio.com/v2/Services/'+encodeURIComponent(val('TWILIO_VERIFY_SERVICE_SID'))+'/'+path,{
     headers:{Authorization:'Basic '+btoa(val('TWILIO_ACCOUNT_SID')+':'+val('TWILIO_AUTH_TOKEN')),'Content-Type':'application/x-www-form-urlencoded'},
     body:new URLSearchParams(values).toString()});
 }
 async function widget(path,values){
   return send('https://api.msg91.com/api/v5/widget/'+path,{
     headers:{authkey:val('MSG91_AUTH_KEY'),'Content-Type':'application/json'},
     body:JSON.stringify(values)});
 }
 async function meta(target,name,components){
   return send('https://graph.facebook.com/v27.0/'+encodeURIComponent(val('WHATSAPP_PHONE_NUMBER_ID'))+'/messages',
     json(val('WHATSAPP_ACCESS_TOKEN'),{messaging_product:'whatsapp',to:'91'+target,type:'template',template:{name,language:{code:'en_US'},...(components?{components}:{})}}));
 }
 const whatsappHash=(id,code)=>digest('wa:'+id+':'+code+':'+val('SUPABASE_SERVICE_ROLE_KEY'));
 async function quota(key,max){
   check(result(await db.rpc('smv_vendor_limit',{p_scope:await digest('vendor-contact:'+key),p_max:max})),'Verification limit reached. Try again later.');
 }
 const hashTarget=(channel,value)=>digest(channel+':'+value+':'+val('SUPABASE_SERVICE_ROLE_KEY'));
 async function mobileProof(session,target,accountId,optional=false){
   const item=result(await table('challenges').select('verified_at').eq('account_id',accountId).eq('session_hash',await digest(session))
     .eq('channel','mobile').eq('target_hash',await hashTarget(optional?'whatsapp':'mobile',target)).gt('expires_at',iso()).maybeSingle());
   if(optional)return item?.verified_at||null;
   check(item?.verified_at,'Verify your current mobile number before submitting.');
   return item.verified_at;
 }
 // Login and contact verification have independent proofs and storage.
 // Returning the random challenge id binds redemption to the requesting flow.
 async function loginCode(req,action,b){
   const target=String(b.phone||'').trim();
   check(whatsapp&&/^[6-9]\d{9}$/.test(target)&&target!=='8368322256'&&b.agreed===true,
     'Check your WhatsApp number and consent, or use the password option.');
   await limit(req,'vendor-mobile-login',24);
   const target_hash=await hashTarget('sign-in',target);
   const codes=()=>table('login_codes');
   if(action==='login-send'){
     const recipient=await hashTarget('whatsapp',target);
     await quota('send:'+recipient,4);
     await quota('burst:'+recipient+':'+Math.floor(Date.now()/60000),1);
     check(await reserve('otp'),'WhatsApp limit reached. Use your password or try tomorrow.');
     const id=crypto.randomUUID(),code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
     const proof=await whatsappHash('login:'+id,code);
     const expires_at=new Date(Date.now()+600000).toISOString();
     result(await codes().delete().lt('expires_at',iso()));
     result(await codes().upsert({target_hash,id,proof,expires_at},{onConflict:'target_hash'}));
     const parameters=[{type:'text',text:code}];
     const r=await meta(target,'smv_vendor_contact_code_v1',[{type:'body',parameters},{type:'button',sub_type:'url',index:'0',parameters}]);
     check(r.ok&&r.data.messages?.[0]?.id,'Could not send a WhatsApp code. Check the number or use your password.');
     return {challenge:id};
   }
   const invalid='Use the latest six-digit code for this number or request another.';
   check(action==='login-check'&&typeof b.challenge==='string'&&/^[a-f0-9-]{36}$/.test(b.challenge)&&/^\d{6}$/.test(b.code),invalid);
   const current=result(await codes().select('id').eq('target_hash',target_hash).gt('expires_at',iso()).maybeSingle());
   check(current?.id===b.challenge,invalid);
   await quota('login-check:'+current.id,5);
   const proof=await whatsappHash('login:'+current.id,b.code);
   const consumed=result(await codes().delete().eq('id',current.id).eq('target_hash',target_hash)
     .eq('proof',proof).gt('expires_at',iso()).select('id').maybeSingle());
   check(consumed,invalid);
   return target;
 }
 // A code only attests to this contact in this signed-in session. It never logs anyone in.
 async function verify(req,action,b,account,v){
   const wa=b.channel==='whatsapp',channel=wa?'mobile':b.channel,mobile=channel==='mobile',target=String(b.target||'').trim().toLowerCase();
   check(mobile?(wa?whatsapp&&target!=='8368322256':sms)&&/^[6-9]\d{9}$/.test(target):channel==='email'&&email&&v?.notification_preferences?.emailEnabled===true&&
     target===v.notification_preferences.email&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target),'Check verification availability and save the destination first.');
   await limit(req,'verify-contact',32);
   const target_hash=await hashTarget(b.channel,target),session_hash=await digest(b.session),account_id=account.id;
   if(action==='send-code'){
     await quota('send:'+account_id,6);await quota('send:'+target_hash,4);
     await quota('burst:'+target_hash+':'+Math.floor(Date.now()/60000),1);await quota('all:'+channel,100);
     const id=crypto.randomUUID(),expires_at=new Date(Date.now()+600000).toISOString();
     let proof;
     if(wa){
       check(await reserve('otp'),'WhatsApp codes are unavailable or the daily limit has been reached. Try again tomorrow.');
       const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
       proof=await whatsappHash(id,code);
       const parameters=[{type:'text',text:code}];
       const r=await meta(target,'smv_vendor_contact_code_v1',[{type:'body',parameters},{type:'button',sub_type:'url',index:'0',parameters}]);
       check(r.ok&&r.data.messages?.[0]?.id,'WhatsApp code could not be sent. Please check this number.');
     }else if(mobile&&msg91){
       const r=await widget('sendOtp',{widgetId:val('MSG91_WIDGET_ID'),identifier:'91'+target});
       check(r.ok&&r.data.type==='success'&&typeof r.data.message==='string'&&r.data.message.length>0,'SMS unavailable. Please contact SMV.');
       proof='msg91:'+r.data.message;
     }else if(mobile){
       const r=await twilio('Verifications',{To:'+91'+target,Channel:'sms'});
       check(r.ok&&r.data.status==='pending'&&r.data.sid,'SMS could not be sent. Check the number or contact SMV.');
       proof=r.data.sid;
     }else{
       const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
       proof=await digest(val('SMV_EMAIL_OTP_SECRET')+':'+id+':'+code);
       const r=await mail(target,'Verify your Select My Venue email','Your email verification code is '+code+'. It expires in 10 minutes. Do not share this code. If you did not request this, ignore this email.','verify-'+id);
       check(r.ok&&r.data.id,'Verification email could not be sent. Check the address or contact SMV.');
     }
     result(await table('challenges').upsert({account_id,channel,id,session_hash,target_hash,proof,expires_at,verified_at:null},{onConflict:'account_id,channel'}));
     return {sent:true};
   }
   const code=String(b.code||'').trim();
   check(/^\d{4,10}$/.test(code),'Enter the verification code.');
   const row=result(await table('challenges').select('id,proof,verified_at').eq('account_id',account_id).eq('channel',channel)
     .eq('session_hash',session_hash).eq('target_hash',target_hash).gt('expires_at',iso()).maybeSingle());
   check(row?.proof&&!row.verified_at,'Request a new code for this contact.');
   await quota('attempt:'+row.id,5);await quota('attempts:'+account_id,15);
   let approved=false;
   if(wa)approved=(await whatsappHash(row.id,code))===row.proof;
   else if(mobile&&msg91){
     check(row.proof.startsWith('msg91:'),'Request a new SMS code.');
     const r=await widget('verifyOtp',{widgetId:val('MSG91_WIDGET_ID'),reqId:row.proof.slice(6),otp:code});
     if(r.ok&&r.data.type==='success'&&r.data.message){
       const verified=await widget('verifyAccessToken',{'access-token':r.data.message});
       approved=verified.ok&&verified.data.type==='success'&&String(verified.data.message)==='91'+target;
     }
   }else if(mobile){
     check(!row.proof.startsWith('msg91:'),'Request a new SMS code.');
     const r=await twilio('VerificationCheck',{VerificationSid:row.proof,Code:code});
     approved=r.ok&&r.data.status==='approved'&&r.data.sid===row.proof&&r.data.to==='+91'+target;
   }else approved=(await digest(val('SMV_EMAIL_OTP_SECRET')+':'+row.id+':'+code))===row.proof;
   check(approved,'Code invalid or expired.');
   const verified_at=iso();
   check(result(await table('challenges').update({verified_at,proof:null,expires_at:new Date(Date.now()+1200000).toISOString()})
     .eq('id',row.id).is('verified_at',null).gt('expires_at',verified_at).select('id').maybeSingle()),'Request a new code.');
   if(v&&(!mobile||target===v.phone)){
     const patch=mobile?{phone_verified_at:verified_at}:{email_verified_at:verified_at};
     check(result(await db.from('smv_vendors').update({...patch,revision:v.revision+1}).eq('id',v.id).eq('account_id',account_id)
       .eq('revision',v.revision).select('id').maybeSingle()),'Listing changed. Refresh before verifying again.');
   }
   return {verified:true};
 }
 async function deliver(job){
   const update=async(state,extra={})=>result(await table('notification_outbox').update({state,updated_at:iso(),...extra})
    .eq('id',job.id).eq('state','sending'));
   if(!['whatsapp','email'].includes(job.channel))return update('cancelled');
   const wa=job.channel==='whatsapp';
   if(!(wa?whatsapp:email))return update('held',{last_error:'Channel disabled'});
   const [v,r,i]=await Promise.all([
     db.from('smv_vendors').select('review,payment,expires_at,phone,phone_verified_at,email_verified_at,notification_preferences').eq('id',job.vendor_id).maybeSingle(),
     table('requests').select('share_with,created_at').eq('id',job.request_id).maybeSingle(),
     table('inbox').select('stage').eq('request_id',job.request_id).eq('vendor_id',job.vendor_id).maybeSingle()
   ].map(q=>Promise.resolve(q).then(result)));
   const n=v?.notification_preferences;
   if(!v||!live(v)||i?.stage!=='new'||!['matches','selected'].includes(r?.share_with)||!(Date.parse(r.created_at)>Date.now()-86400000)||
     !job.consent_stamp||n?.consent_at!==job.consent_stamp||
     !(wa?n.whatsapp===true&&v.phone_verified_at:n.emailEnabled===true&&n.email&&v.email_verified_at))return update('cancelled');
   // Send no customer data. Only signed-in vendors can view the current request.
   if(wa&&!await templateReady())return update('held',{last_error:'Template not confirmed'});
   if(wa&&!(await reserve('enquiry')))return update('held',{last_error:'WhatsApp disabled or daily cap reached'});
   const reply=wa?await meta(v.phone,'smv_vendor_new_quote_v1'):
      await mail(n.email,'New enquiry in your Select My Venue inbox','You have a new event enquiry. Sign in to review the request and availability: '+dashboard+
       '\nTurn off these alerts under Notifications in your vendor dashboard.','enquiry-'+job.id);
   const provider_message_id=wa?reply.data.messages?.[0]?.id:reply.data.id;
   if(reply.ok&&provider_message_id)return update('sent',{sent_at:iso(),provider_message_id,last_error:null});
   if((reply.status===429||!wa&&reply.status>=500)&&job.attempts<4)
     return update('queued',{next_attempt_at:new Date(Date.now()+60000*2**job.attempts).toISOString(),last_error:'Retry '+reply.status});
   return update('failed',{last_error:'Provider '+reply.status});
 }
 async function worker(ticket){
   if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(ticket||''))return new Response('Denied',{status:403});
   const jobs=result(await db.rpc('smv_claim_vendor_alerts',{p_ticket:ticket}));
   await Promise.allSettled(jobs.map(deliver));
   return new Response('OK');
 }
 return {features,publicFeatures,verify,mobileProof,worker,loginCode};
}
