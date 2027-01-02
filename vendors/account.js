import {mobileSignIn,setupReplies,replyBox} from './quick.js?v=20270102-quick';
import {verifyContact} from './verification.js?v=20261231-notify';
import {contactNotice,addressFields} from './business.js?v=20261229-verify-2';
import {planFor,plans,money,cities,events,groups,minimumGuests,packageEstimate} from './catalog.js?v=20270101-fit';
import {app,$,args,esc as e,api,call,profileURL,request} from './ui.js?v=20270102-quick';
const key='smvVendor',session=()=>sessionStorage.getItem(key);
const rpc=(action,b={})=>api(action,{...b,session:session()});
const selected=planFor(args.get('plan')),term=args.get('term')==='yearly'?'yearly':'monthly';
const start='/vendor-register.html?plan='+(selected?.id||'free')+'&term='+term;
const date=d=>d?new Date(d.length===10?d+'T00:00+05:30':d).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}):'';
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const actionLink=(url,label)=>'<a class="btn" href="'+e(url)+'">'+e(label)+' →</a>';
const plansLink='<a href="/vendor-plans.html">Compare all plans →</a>';
const fields=f=>Object.fromEntries(new FormData(f));
let current,tab='',timer,stageFilter='',lastLoad=0,watching=false;
function auth(mode='login',message='',passwordFirst=false){
 clearInterval(timer);
 const join=mode==='signup',recover=mode==='recover';
 app.innerHTML='<div class="row over">'+plansLink+call+'</div><section class="auth"><div class="vendor-hero"><small>SELECT MY VENUE &nbsp; / &nbsp; VENDORS</small><h1>Your work.<br><em>Your enquiries.</em></h1><p>SMV introduces event vendor discovery after website venue enquiries. Manage your dates, enquiries and prices together. Customers choose whether to request a quote and book directly with you, with zero booking commission.</p></div>'+
 '<div class="box stack"><small>'+(selected?selected.title+' · '+money(selected[term])+(selected.monthly?' / '+term:''):'VENDOR ACCOUNT')+'</small><h2>'+(join?'Create your account':recover?'Recover your account':'Vendor login')+'</h2>'+
 (recover||!selected&&!join?'':contactNotice(!!selected?.monthly))+
 (selected?'<p>'+selected.photos+' photos · '+selected.packages+(selected.packages>1?' packages · ':' package · ')+selected.benefits.join(' · ')+'</p>':'')+
 '<form class="stack" id="credentials"><label>Vendor username<input required name="handle" autocomplete="username" autocapitalize="none" minlength="4" maxlength="40" pattern="[A-Za-z][A-Za-z0-9._\\-]{3,39}" placeholder="e.g. saketflowers"></label>'+
 (recover?'<label>Private recovery code<input required autocomplete="off" name="recovery" minlength="64" maxlength="64"></label>':'')+
 '<label>'+(recover?'New password':'Password')+'<input type="password" name="password" autocomplete="'+(join||recover?'new':'current')+'-password" minlength="12" maxlength="128" required placeholder="At least 12 characters"></label>'+
 (join?'<label class="agree"><input type="checkbox" name="agreed" required><span>I agree to the <a href="/terms.html" target="_blank" rel="noopener">terms</a> and <a href="/privacy.html" target="_blank" rel="noopener">privacy policy</a>. One business per account.</span></label>':'')+
 '<span role="alert">'+e(message)+'</span><button>'+(join?'Create vendor login':recover?'Reset password':'Sign in')+' →</button></form>'+
 '<div class="row"><button class="link" id="switch">'+(join||recover?'Already registered? Sign in':'New vendor? Create account')+'</button>'+(!join&&!recover?'<button id="forgot" class="link">Forgot password?</button>':'')+'</div></div></section>';
 if(!recover)mobileSignIn($('credentials'),join,async token=>{
   sessionStorage.setItem(key,token);
   await load(true);
 },passwordFirst);
 $('switch').onclick=()=>auth(join||recover?'login':'signup','',join||recover);
 if($('forgot'))$('forgot').onclick=()=>auth('recover');
 $('credentials').onsubmit=async ev=>{
   ev.preventDefault();const f=ev.target,btn=f.querySelector('button'),b=fields(f);
   btn.disabled=true;
   try{
    const x=await api(mode,{...b,agreed:!!b.agreed});
    sessionStorage.setItem(key,x.session);
    if(!x.recovery)return load(true);
    app.innerHTML='<section class="box narrow stack" style="margin:40px auto"><small>KEEP THIS PRIVATE</small><h2>Save your recovery code</h2><p>Username: <b>'+e(b.handle.toLowerCase())+'</b>. Use this code to reset your password. It is shown once. Keep it in your password manager and never share it, even with SMV.</p><label>Recovery code<input readonly value="'+e(x.recovery)+'"></label><button id="copy" class="alt">Copy recovery code</button><button id="proceed">I saved it · Continue →</button></section>';
    $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(x.recovery);$('copy').textContent='Copied'}catch{app.querySelector('input').select()}};
    $('proceed').onclick=()=>load(true);
   }catch(err){f.querySelector('[role=alert]').textContent=err.message;btn.disabled=false}
 };
}
const fmtPlan=p=>planFor(p.plan).title+' · '+money(p.price)+(p.price?' / '+p.term:' · No expiry');
const tally=list=>'<div class="totals">'+list.map(([title,n])=>'<div><small>'+e(title)+'</small><strong>'+e(n)+'</strong></div>').join('')+'</div>';
const status=v=>v.active?'Published':v.review==='approved'?'Plan expired':v.review==='pending'?v.ready?paymentStage(v.purchase):'Business review':v.review;
const renewal=(v,p,t)=>'<button type="button" data-pick="'+p.id+'" data-term="'+t+'" class="'+(p.id==='premium'&&t==='monthly'?'':'alt')+'">'+(v.plan===p.id?'Renew ':'Choose ')+money(p[t])+' / '+(t==='monthly'?'month':'year')+'</button>';
const planSummary={basic:'Make it easy for customers to contact you directly.',premium:'Share detailed quotes and grow your professional portfolio.',platinum:'Unlock labelled priority visibility and booking insights.'};
function upgradeCards(v){
 const available=plans.filter(p=>p.monthly);
 return '<div class="upgrade-intro"><h3>'+(v.price?'Compare paid plans':'Grow with a paid plan')+'</h3><p>'+(v.price?'Renew your current plan or talk to SMV about switching while your paid term is active.':'On Free, your phone and WhatsApp are hidden. Every paid plan adds direct customer contact, more portfolio space and follow-ups.')+'</p></div>'+
 '<div class="upgrade-grid">'+available.map(p=>{
 const current=p.id===v.plan,allowed=(current||v.plan==='free'||!v.active)&&(v.photo_count||0)<=p.photos&&v.profile.packages.length<=p.packages;
 return '<article class="upgrade-card '+(p.id==='premium'?'upgrade-featured':'')+'"><div class="upgrade-heading"><h3>'+e(p.title)+'</h3>'+(current?'<span class="upgrade-label">Current plan</span>':p.id==='premium'?'<span class="upgrade-label">Quote tools + analytics</span>':'')+'</div>'+
 '<p class="upgrade-summary">'+e(planSummary[p.id])+'</p><div class="upgrade-price">'+money(p.monthly)+'<span> / month</span></div><p class="upgrade-yearly">'+money(p.yearly)+' / year · Save '+money(p.monthly*12-p.yearly)+'</p>'+
 '<ul>'+[p.photos+' portfolio photos',p.packages+' service packages',...p.benefits].map(x=>'<li>'+e(x)+'</li>').join('')+'</ul>'+
 '<div class="upgrade-buttons">'+(allowed?renewal(v,p,'monthly')+renewal(v,p,'yearly'):'<button type="button" class="alt" data-plan-help="'+p.id+'">Talk to SMV about '+e(p.title)+'</button>')+'</div></article>';
 }).join('')+'</div>';
}
function paymentStage(p){
 if(!p.reported)return 'Payment required';
 if(/^[0_-]+$/.test(p.reported))return 'Reference needs attention';
 return 'Awaiting SMV bank verification';
}
function currentTerm(v){
 return v.plan==='free'?'Your current Free listing stays active until the upgrade is verified.':
  'Your current plan stays live until '+(v.expires_at?date(v.expires_at):'expiry')+'.';
}
function paymentNotice(v){
 const p=v.purchase;
 if(!p)return '';
 if(v.addressHold)return '<div class="free-plan-callout payment-notice"><div><strong>Address review before payment</strong><p>'+e(fmtPlan(p))+' · Your current listing is unchanged. Wait for SMV verification before paying.</p></div><button type="button" data-plan-jump class="alt">View request</button></div>';
 const invalid=/^[0_-]+$/.test(p.reported||'');
 const message=invalid?'Contact SMV to correct the reference. Please do not pay again.':
   p.reported?'SMV will check your bank reference. Please do not pay twice.':'Open the request for payment instructions.';
 return '<div class="free-plan-callout payment-notice"><div><small>'+e(fmtPlan(p))+'</small><strong>'+paymentStage(p)+'</strong><p>'+currentTerm(v)+' '+message+'</p></div><button type="button" data-plan-jump class="alt">View request</button></div>';
}
function subscription(v){
 let html='<section class="box stack subscription"><div class="current-plan"><div><small>'+(v.active?'YOUR PLAN':v.review==='pending'?'REQUESTED PLAN':'LISTING PLAN')+'</small><h2>'+fmtPlan(v)+'</h2><p>'+e(planFor(v.plan).benefits.join(' · '))+'</p></div><span class="current-plan-badge">'+e(status(v))+'</span></div>'+
 (v.expires_at?'<b>Term ends '+date(v.expires_at)+'</b>':'')+
 (v.review==='pending'&&v.launchPlan?'<div class="quick-box"><b>Business review → Free listing → '+e(fmtPlan(v.launchPlan))+'</b><p>SMV checks your business once. After approval you can receive quote requests on Free while you pay for your upgrade. Return here for payment. Your phone stays hidden until payment is verified.</p></div>':v.review==='pending'&&!v.ready?'<div class="notice">Your application is with SMV. We check your business, contact details and portfolio before publication.'+(v.price?' Wait for approval here before making any payment.':' No payment is required.')+'</div>':'')+
 (v.review==='paused'||v.review==='declined'?'<p>Contact SMV to review the next steps.</p>':'');
 const p=v.purchase;
 if(v.portfolio_state==='pending'&&!v.active)html+='<div class="notice stack"><p>Portfolio review is pending. Renew your plan for approval or withdraw the request.</p><button data-withdraw-portfolio class="alt">Withdraw review</button></div>';
 if(p&&v.addressHold){
   html+='<div class="uppay stack"><b>'+e(fmtPlan(p))+'</b><p>'+(v.address?'SMV will verify your private business address.':'Add your private business address so SMV can verify your listing.')+' Please wait for payment instructions. If you have already paid, call SMV with the reference. Do not pay again.</p><button type="button" class="alt" data-address-jump>Review business address</button>'+
     (v.review==='approved'?'<button type="button" class="link" data-cancel-plan>Cancel unpaid plan request</button>':'')+'</div>';
 }else if(p&&v.ready){
   const upi=v.upi;
   html+='<div class="uppay stack"><small>'+paymentStage(p)+'</small><h3>'+fmtPlan(p)+'</h3>'+(v.active?'<p>'+currentTerm(v)+'</p>':'');
   if(p.reported){
     html+='<strong>Reference received · '+e(p.reported)+'</strong>'+
       (/^[0_-]+$/.test(p.reported)?'<p>We need the transaction reference from your bank. Contact SMV to correct this entry or close an unpaid request. Please do not pay again.</p>':'<p>SMV will check the credit against the bank statement. Please do not pay twice.</p>');
   }
   else if(v.checkoutOpen||v.features?.razor){
     html+='<p>Already paid? Refresh to check confirmation. Do not pay twice or submit a UTR for a Razorpay payment.</p>'+
       (v.features?.razor?'<button id="startCheckout">'+(v.checkoutOpen?'Resume checkout':'Pay '+money(p.price)+' with Razorpay')+'</button>':'<p>Checkout pending. Please contact SMV.</p>')+
       '<p id="checkoutStatus" role="status"></p>';
     if(!v.checkoutOpen)html+='<details><summary>Already paid SMV by direct UPI?</summary><form class="stack" data-form="utr"><label>Bank reference<input name="reference" required maxlength="64" minlength="6"></label><button>Submit for verification</button><span role="alert"></span></form></details>';
   }
   else{
     if(upi?.upi&&upi.payee){
       const pay='upi://pay?'+new URLSearchParams({pa:upi.upi,pn:upi.payee,am:p.price+'.00',cu:'INR',tn:'SMV '+p.plan+' '+p.term,tr:'SMV'+crypto.randomUUID().replaceAll('-','')}).toString().replaceAll('+','%20');
       html+='<div><b>1. Pay once in your UPI app</b><p>Open your UPI app on this phone or copy the UPI ID. Check the name and amount before paying. Stop if either differs.</p></div>'+
         '<div class="payee-row"><div><strong>'+e(upi.payee)+' · '+money(p.price)+'</strong><br><span id="payeeId">'+e(upi.upi)+'</span></div><button type="button" class="alt" id="copyUpi">Copy UPI ID</button></div>'+
         actionLink(pay,'Pay '+money(p.price)+' by UPI')+
         '<div><b>2. Return here with the UTR</b><p>Open the successful payment receipt in your UPI app. Copy its UTR or bank reference below. If debited, do not pay again.</p></div>';
     }else html+='<p>UPI instructions are not active yet. Call SMV on +91 83683 22256 for verified payment instructions. Enter your bank reference only after paying.</p>';
     html+='<form data-form="utr" class="stack"><label>Already paid? Enter your bank UTR or transaction reference<input name="reference" required pattern="(?![0_\\-]+$)[A-Za-z0-9_\\-]{6,64}" title="Enter 6 to 64 letters, numbers, underscores or hyphens from the bank receipt. Placeholder zeros are invalid." autocomplete="off" maxlength="64"></label><p>Never enter a PIN or OTP here. SMV checks the bank credit manually before activation. Renewals extend from the later of expiry or verification.</p><button>Submit for verification</button><span role="alert"></span></form>';
   }
   html+=(v.review==='approved'&&!p.reported&&!v.checkoutOpen?'<button class="link" data-cancel-plan type="button">Cancel unpaid plan request</button>':'')+'</div>';
 }else if(!p&&v.review==='approved'){
   html+=upgradeCards(v);
 }
 return html+'<div class="actions">'+plansLink+call+'<button class="link" id="callback">Request a call</button></div><p>No automatic debit. Plans do not guarantee leads or sales.</p></section>'+
 (current.receipts.length?'<section class="box stack"><h3>Confirmed payments</h3>'+current.receipts.map(x=>'<p>'+date(x.confirmed_at)+' · '+money(x.price)+' · '+e(x.reference)+'</p>').join('')+'</section>':'');
}
const slots='<option value="full">Full day</option><option value="morning">Morning</option><option value="evening">Evening</option>';
function dates(){
 return '<section class="box stack"><small>AVAILABILITY</small><h2>Block a busy date</h2><p>New requests for this slot will skip your listing. Block offline bookings here too. A full-day request needs both slots open.</p><form data-form="block" class="stack"><div class="pair"><label>Date<input type="date" name="day" required min="'+today()+'"></label><label>Slot<select name="slot">'+slots+'</select></label></div><button>Block availability</button><span role="alert"></span></form>'+
 current.blocks.map(x=>'<div class="row"><b>'+date(x.day)+' · '+e(x.slot)+'</b><button class="alt" data-open="'+x.day+'" data-slot="'+x.slot+'">Reopen</button></div>').join('')+'</section>';
}
const selectOptions=(values,value)=>values.map(x=>'<option'+(x===value?' selected':'')+'>'+e(x)+'</option>').join('');
function packageFields(k={}){
 return '<div class="box stack portfolio-package"><div class="row"><b>Service package</b><button type="button" class="link portfolio-remove">Remove</button></div>'+
 '<label>Name<input required name="package" minlength="2" maxlength="70" value="'+e(k.name)+'"></label><div class="pair"><label>Price ₹<input required type="number" name="price" min="1" max="100000000" value="'+e(k.price)+'"></label>'+
 '<label>Pricing unit<select name="unit">'+selectOptions(['event','guest','day'],k.unit)+'</select></label></div><label>Inclusions<textarea required name="info" minlength="3" maxlength="400">'+e(k.info)+'</textarea></label><label'+(k.unit==='guest'?'':' hidden')+'>Minimum guests (optional)<input type="number" min="1" max="100000" step="1" name="minGuests" value="'+(minimumGuests(k)||'')+'"'+(k.unit==='guest'?'':' disabled')+'></label></div>';
}
function portfolioForm(v,p){
 if(v.portfolio_state==='pending')return '<div class="notice stack"><h3>Portfolio review pending</h3><p>Your existing public profile remains unchanged while SMV verifies your proposal.</p><button data-withdraw-portfolio class="alt">Withdraw review</button></div>';
 return (v.portfolio_state==='declined'?'<div class="notice">Review returned: '+e(v.portfolio_note||'Review your details and submit again.')+'</div>':v.portfolio_state==='approved'?'<div class="notice">Your latest reviewed changes are published.</div>':'')+
 '<details><summary>Edit full business profile & portfolio for review</summary><form id="portfolio-form" class="stack"><p>Only approved changes appear publicly. If you choose replacement photos, the first becomes the cover; otherwise the current '+v.photo_count+' photos are retained.</p>'+
 '<label>Business name<input required name="business" minlength="2" maxlength="100" value="'+e(v.business)+'"></label>'+
 '<div class="pair"><label>Contact person<input required name="owner" minlength="2" maxlength="70" value="'+e(v.owner)+'"></label><label>Business mobile<input required name="phone" type="tel" pattern="[6-9][0-9]{9}" maxlength="10" value="'+e(v.phone)+'"></label></div><div id="new-phone" hidden></div>'+
 '<label>Service<select name="category">'+Object.entries(groups).map(([name,list])=>'<optgroup label="'+e(name)+'">'+selectOptions(list,v.category)+'</optgroup>').join('')+'</select></label>'+
 '<div class="pair"><label>City<select name="city">'+selectOptions(cities,v.city)+'</select></label><label>Service area<input required name="area" minlength="2" maxlength="90" value="'+e(v.profile.area)+'"></label></div>'+
 '<label>About your service<textarea required name="about" minlength="30" maxlength="1800">'+e(v.profile.about)+'</textarea></label>'+
 '<b>Events covered</b><div class="actions">'+events.map(x=>'<label class="chip"><input type="checkbox" name="events" value="'+e(x)+'"'+(v.profile.events.includes(x)?' checked':'')+'> '+e(x)+'</label>').join('')+'</div>'+
 '<div id="portfolio-packages" class="stack">'+v.profile.packages.map(packageFields).join('')+'</div><button type="button" id="portfolio-add" class="alt">+ Add package</button>'+
 '<label>Replace portfolio photos (optional, max '+p.photos+')<input id="portfolio-photos" type="file" multiple accept="image/jpeg,image/png,image/webp"></label><div id="portfolio-preview" class="stack"></div>'+
 (v.price?'<label>Instagram (optional)<input type="url" name="instagram" value="'+e(v.profile.instagram)+'"></label>':'')+
 (p.photos>=25?'<label>YouTube video (optional)<input type="url" name="video" value="'+e(v.profile.video)+'"></label>':'')+
 '<label class="agree"><input required type="checkbox" name="consent"> I have permission to publish these details and photos after review.</label><button id="portfolio-submit">Submit for CRM review</button><span role="alert"></span></form></details>';
}
async function jpeg(file,limit){
 if(file.size>24000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Use JPG, PNG or WebP files up to 24 MB each.');
 const src=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  for(let max=1600;max>=640;max-=240){
   const scale=Math.min(1,max/Math.max(src.width,src.height));canvas.width=Math.max(1,src.width*scale);canvas.height=Math.max(1,src.height*scale);
   const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(src,0,0,canvas.width,canvas.height);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
   if(blob&&blob.size<Math.min(1190000,10200000/limit))return blob;
  }
  throw Error('Please use a smaller photo.');
 }finally{src.close()}
}
function bindPortfolio(v){
 const f=$('portfolio-form');
 if(!f)return;
 const verified=v.features?.sms||v.features?.whatsappOtp?verifyContact($('new-phone'),v.features.sms?'mobile':'whatsapp',f.elements.phone,rpc,null,v.phone):()=>true;
 const p=planFor(v.plan),photos=[],input=$('portfolio-photos'),preview=$('portfolio-preview'),alert=f.querySelector('[role=alert]'),btn=$('portfolio-submit'),add=$('portfolio-add'),packages=$('portfolio-packages');
 const packageControls=()=>{add.hidden=packages.children.length>=p.packages;packages.querySelectorAll('button').forEach(x=>x.hidden=packages.children.length===1)};
 packageControls();
 add.onclick=()=>{if(packages.children.length<p.packages)packages.insertAdjacentHTML('beforeend',packageFields());packageControls()};
 packages.onchange=ev=>{
   if(ev.target.name!=='unit')return;
   const m=ev.target.closest('.portfolio-package').querySelector('[name=minGuests]');
   m.disabled=m.parentElement.hidden=ev.target.value!=='guest';
 };
 packages.onclick=ev=>{if(ev.target.classList.contains('portfolio-remove')&&packages.children.length>1){ev.target.closest('.portfolio-package').remove();packageControls()}};
 const thumbs=()=>{preview.innerHTML=photos.map((x,i)=>'<div class="row"><img style="width:100px;height:75px;object-fit:cover" alt="Replacement photo '+(i+1)+'" src="'+e(x.url)+'"><button type="button" data-cover="'+i+'" class="alt">'+(i?'Set cover':'Cover selected')+'</button><button type="button" data-remove="'+i+'" class="link">Remove</button></div>').join('')};
 preview.onclick=ev=>{const {cover,remove}=ev.target.dataset;if(cover!==undefined)photos.unshift(...photos.splice(+cover,1));if(remove!==undefined)URL.revokeObjectURL(photos.splice(+remove,1)[0].url);thumbs()};
 input.onchange=async()=>{
   const files=Array.from(input.files);input.value='';
   if(files.length+photos.length>p.photos){alert.textContent='Choose up to '+p.photos+' replacement photos.';return}
   input.disabled=btn.disabled=true;
   try{for(const file of files){alert.textContent='Preparing photo '+(photos.length+1)+'…';const blob=await jpeg(file,p.photos);photos.push({blob,url:URL.createObjectURL(blob)});thumbs()}alert.textContent=''}
   catch(err){alert.textContent=err.message}finally{input.disabled=btn.disabled=false}
 };
 f.onsubmit=async ev=>{
   ev.preventDefault();if(btn.disabled)return;
   if(v.features?.sms&&!verified()){alert.textContent='Verify your new mobile number before submitting.';return}
   const d=new FormData(f),payload={...Object.fromEntries(d),events:d.getAll('events'),consent:d.has('consent'),session:session(),revision:v.revision,
     packages:[...packages.children].map(x=>({name:x.querySelector('[name=package]').value,price:+x.querySelector('[name=price]').value,unit:x.querySelector('[name=unit]').value,info:x.querySelector('[name=info]').value,...(x.querySelector('[name=minGuests]:enabled')?.value?{minGuests:+x.querySelector('[name=minGuests]').value}:{})}))};
   if(!payload.events.length){alert.textContent='Select at least one event.';return}
   const body=new FormData();body.set('data',JSON.stringify(payload));photos.forEach(x=>body.append('photo',x.blob,'portfolio.jpg'));
   btn.disabled=input.disabled=true;alert.textContent='Submitting for review…';
   try{await api('portfolio-submit',body);photos.forEach(x=>URL.revokeObjectURL(x.url));await load();if($('hint'))$('hint').textContent='Submitted for verification.'}
   catch(err){alert.textContent=err.message;btn.disabled=input.disabled=false}
 };
}
function notifications(v){
 const n=v.notification_preferences||{},c=v.features||{};
 const state=(available,opt,verified)=>!available?'Off':!opt?'Not opted in':!verified?'Verification needed':v.active?'On':'After publication';
 return '<section class="box stack"><h2>Enquiry notifications</h2><div class="profile-tips"><strong>Dashboard inbox · '+(v.active?'Active':'Available after publication')+'</strong><p>New enquiries appear in your inbox. Enable browser alerts while the dashboard tab is open.</p></div><h3>Email and WhatsApp preferences</h3><p>'+(c.email||c.whatsapp||c.whatsappPending?'Email · '+state(c.email,n.emailEnabled,v.emailVerified)+' / WhatsApp · '+(c.whatsappPending?'Waiting for template confirmation':state(c.whatsapp,n.whatsapp,v.phoneVerified)):'Delivery is off. You can save your preferences for future verification.')+'</p>'+
 '<p>These alert preferences are separate from the customer-facing WhatsApp button on paid profiles.</p><form class="stack" data-form="notification-prefs"><label class="agree"><input type="checkbox" name="emailEnabled"'+(n.emailEnabled?' checked':'')+'> I want enquiry emails</label><label>Email address<input type="email" name="email" maxlength="254" value="'+e(n.email)+'"></label>'+
 '<label class="agree"><input type="checkbox" name="whatsapp"'+(n.whatsapp?' checked':'')+'> I want enquiry WhatsApp alerts at +91 '+e(v.phone)+'</label><p>Save your preferences and verify the contact details below when available. Alerts link to your private inbox. No marketing messages.</p><button>Save preferences</button><span role="alert"></span></form>'+
 (c.email&&n.emailEnabled&&!v.emailVerified?'<div id="verify-email"></div>':'')+
 (c.sms||c.whatsappOtp?v.phoneVerified?'<b>Mobile number verified</b>':'<div id="verify-mobile"></div>':'')+'</section>';
}
function alertPrompt(v){
 const n=v.notification_preferences||{},ch=v.features||{};
 if((ch.email&&n.emailEnabled&&v.emailVerified)||(ch.whatsapp&&n.whatsapp&&v.phoneVerified))return '';
 const available=[ch.email&&'email',ch.whatsapp&&'WhatsApp'].filter(Boolean);
 if(!available.length)return '';
 return '<div class="alert-prompt"><div><strong>Get alerts even when this tab is closed</strong><p>Choose '+available.join(' or ')+' and verify your contact. Alerts start after publication. Customer details stay in your inbox.</p></div><button class="alt" type="button" data-alert-jump>Set up alerts →</button></div>';
}
function listingTips(v,p){
 const tips=[],packs=v.profile.packages,n=v.photo_count||0;
 if(n<Math.min(3,p.photos))tips.push('Show a complete setup and a close-up. Select all the photos you want to keep when replacing your portfolio.');
 if(!/[^0-9\s.,-]/.test(v.profile.area||''))tips.push('Write your full service area, such as Sector 67, so customers can recognise the location.');
 if((v.profile.about||'').replace(/[.\s]/g,'').length<70)tips.push('Introduce your team, specialities and the events you cover.');
 if(packs.some(x=>(x.info||'').trim().length<28))tips.push('List package inclusions, hours, team size and any extra charges.');
 return '<div class="profile-summary"><small>'+e(p.title)+' · Published profile</small><h2>'+e(v.business)+'</h2><p>'+e(v.category)+' · '+e(v.profile.area)+', '+e(v.city)+'</p>'+
   '<div class="profile-progress"><b>Profile completeness · '+(100-20*tips.length)+'%</b><progress max="5" value="'+(5-tips.length)+'" aria-label="Profile completeness"></progress><span>Published listing, photos, service area, introduction and package details</span></div>'+
   '<div class="actions"><span class="chip">'+n+' / '+p.photos+' photos</span><span class="chip">'+packs.length+' / '+p.packages+' packages</span></div>'+
   '<div class="actions">'+actionLink(profileURL(v.id),'View public profile')+
   '<a class="btn alt" href="https://wa.me/?text='+encodeURIComponent('See our photos and packages on Select My Venue and request a quote here. https://selectmyvenue.com'+profileURL(v.id))+'" target="_blank" rel="noopener noreferrer">Share profile on WhatsApp</a></div></div>'+
   (tips.length?'<aside class="profile-tips"><strong>Help customers choose your business</strong><ul>'+tips.map(t=>'<li>'+e(t)+'</li>').join('')+'</ul></aside>':'');
}
function profile(v){
 const p=planFor(v.plan);
 return '<section class="box stack">'+listingTips(v,p)+portfolioForm(v,p)+
 (v.portfolio_state==='pending'?'':'<form data-form="profile-details" class="stack"><h3>Edit your public introduction</h3><label>Service area<input name="area" required minlength="2" maxlength="90" value="'+e(v.profile.area||'')+'"></label><label>About your service<textarea name="about" required minlength="30" maxlength="1800">'+e(v.profile.about||'')+'</textarea></label><button>Save introduction</button><span role="alert"></span></form>'+ 
 '<form data-form="prices" class="stack"><h3>Update published prices</h3>'+v.profile.packages.map(x=>'<label>'+e(x.name)+' · ₹ per '+e(x.unit||'package')+'<input type="number" name="price" min="1" max="100000000" value="'+x.price+'" required></label>').join('')+'<button>Save prices</button><span role="alert"></span></form><p>Business identity and portfolio changes require review.</p>')+'</section>';
}
const open=r=>!['booked','lost','declined'].includes(r.stage);
const due=r=>r.follow_up&&r.follow_up<=today()&&open(r);
function lead(x,v){
 const r=x.smv_vendor_requests;
 const summary=[r.occasion,[r.locality,r.city].filter(Boolean).join(', ')||'Confirm event area',date(r.event_day),r.event_day&&r.slot,r.guests&&r.guests+' guests',r.budget&&money(r.budget)].filter(Boolean).join(' · ');
 const stages=['contacted','quoted',...(v.paid?['follow-up']:[]),'booked','lost','declined'];
 const price=p=>packageEstimate(p,r.guests);
 const fits=v.profile.packages.filter(p=>price(p)&&(!r.budget||price(p)<=r.budget)).sort((a,b)=>price(a)-price(b));
 const tip=!r.event_day?'Confirm the date and slot first.':!r.guests?'Check guest count before quoting.':v.profile.packages.every(p=>minimumGuests(p)>r.guests)?'Below your package minimum. Discuss a custom quote before quoting.':!fits.length?'Clarify the budget and inclusions.':'Check availability before committing.';
 return '<article class="box stack lead"><div class="row"><small>'+date(x.created_at)+' · '+(r.kind==='quote'?'Profile request':'Matched enquiry')+'</small><span class="stage '+(x.stage==='new'?'new':'')+'">'+e(x.stage)+'</span></div><div><h3>'+e(r.name)+'</h3><p>'+e(summary)+'</p><p>'+e(r.brief)+'</p></div>'+
 '<div class="actions"><a class="mobile-link" href="tel:+91'+e(r.phone)+'">+91 '+e(r.phone)+'</a>'+(v.paid?'<a class="btn alt" rel="noopener noreferrer" target="_blank" href="https://wa.me/91'+e(r.phone)+'">WhatsApp</a>':'')+'</div>'+
 (open(x)?'<div class="tally"><b>Suggested next step</b><p>'+e(tip)+' '+(fits.length?'Check '+e(fits[0].name)+' from '+money(price(fits[0]))+' for this request.':'')+'</p></div>':'')+
 (open(x)?replyBox(r,fits[0]):'')+
 (x.follow_up&&open(x)?'<strong>Follow up '+date(x.follow_up)+(due(x)?' · Due':'')+'</strong>':'')+
 (x.quote_amount?'<p>Last quote · '+money(x.quote_amount)+' through '+date(x.valid_to)+'<br>'+e(x.offer)+'</p>':'')+
 '<details><summary>Update enquiry'+(v.pro?' or send quote':'')+'</summary><form class="stack" data-form="lead"><input type="hidden" name="id" value="'+x.request_id+'"><label>Stage<select name="stage">'+stages.map(s=>'<option '+(s===x.stage?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
 (v.paid?'<label>Private notes<textarea name="note" maxlength="800">'+e(x.note)+'</textarea></label><label>Next follow-up<input type="date" name="follow" value="'+e(x.follow_up)+'"></label>':'')+
 (v.pro?'<label class="agree"><input name="publish" type="checkbox"> Share a new written quote on the customer’s private link</label><fieldset hidden disabled class="stack"><p>Review the suggested package, taxes and travel costs before sharing.</p><label>Total ₹<input required name="amount" type="number" min="1" max="100000000"></label><label>Inclusions, exclusions and terms<textarea required name="offer" minlength="5" maxlength="1000"></textarea></label><label>Valid through<input required name="until" type="date" min="'+today()+'"></label></fieldset>':'')+
 '<button>Save update</button><span role="alert"></span></form></details></article>';
}
function inbox(v){
 const all=current.leads,list=all.filter(x=>!stageFilter||(stageFilter==='due'?due(x):x.stage===stageFilter));
 return (v.purchase?paymentNotice(v):!v.paid?'<div class="free-plan-callout"><div><strong>Your Free listing is live</strong><p>Customers can request quotes. Your phone and WhatsApp are hidden. Unlock direct contact from '+money(planFor('basic').monthly)+' / month.</p></div><button type="button" data-plan-jump class="alt">Compare paid plans</button></div>':'')+tally([['Enquiries',all.length],['New',all.filter(x=>x.stage==='new').length],['Booked',all.filter(x=>x.stage==='booked').length]])+
 '<div class="row"><h3>Enquiries</h3><select id="filter" aria-label="Filter enquiries" style="width:auto">'+['','new','contacted','quoted',...(v.paid?['follow-up','due']:[]),'booked','lost','declined'].map(s=>'<option value="'+s+'" '+(s===stageFilter?'selected':'')+'>'+(s||'All stages')+'</option>').join('')+'</select></div><p>Latest 500 requests in 90 days · refreshes while open. Contact customers only about their request.</p>'+
 (list.length?list.map(x=>lead(x,v)).join(''):'<div class="box"><h3>'+(all.length?'No enquiries in this stage':'Ready for enquiries')+'</h3><p>Customers can ask for a quote on your profile. Matching requests also appear here with customer consent. Keep prices and busy slots up to date.</p></div>');
}
function insights(v){
 const m=current.metrics,p=current.pipeline;
 return '<section class="box"><h2>Profile activity</h2>'+tally([['Views',m.view],['Call clicks',m.call],['WhatsApp',m.whatsapp]])+'<p>Lifetime views and clicks, including repeat visits. A click does not confirm a conversation.</p></section>'+
 (v.top?'<section class="box"><h3>Booking performance</h3>'+tally([['Written quotes',p.quoted],['Booked',p.won],['Quoted on wins',money(p.value)]])+'<p>Based on your current inbox and self-reported stages. Quoted amounts are estimates, not payments received.</p></section>':'');
}
function addressPanel(v){
 const a=v.address;
 return '<section class="box stack"><small>BUSINESS VERIFICATION</small><h2>'+(a?.verified_at?'Address checked by SMV':a?'Address awaiting review':'Add your business address')+'</h2>'+
 (a?.verified_at?'<p>Checked on '+date(a.verified_at)+'. Changes will need a new address check.</p>':'')+
 '<form data-form="business-address" class="stack">'+addressFields(a||{city:v.city})+'<button>Save private address</button><span role="alert"></span></form></section>';
}
function draw(){
 const v=current.card;
 const nav='<div class="row over"><span>Signed in as <b>'+e(v?.mobileLogin?'•••• '+v.phone.slice(-4):current.handle)+'</b></span><div class="actions"><button class="link" id="refresh">Refresh</button><button class="alt" id="exit">Sign out</button></div></div>';
 if(!v)app.innerHTML=nav+'<div class="vendor-hero"><small>YOUR VENDOR ACCOUNT</small><h1>Introduce <em>your business.</em></h1><p>On Free, your phone and WhatsApp are hidden. Paid plans add direct contact from ₹299/month.</p><p>Choose a plan, add your prices and portfolio, then send your business to SMV for review. Approved listings can be discovered by customers exploring vendors after a venue enquiry.</p><div class="actions">'+actionLink('/vendor-plans.html','Choose a plan')+'</div></div>';
 else{
   const tabs=v.active?{'Inbox':inbox,'Calendar':dates,'Profile':profile,...v.pro?{'Insights':insights}:{},'Notifications':notifications,'Plan & payment':subscription}:{'Plan & payment':subscription,'Notifications':notifications};
   if(v.review!=='declined')tabs['Business address']=addressPanel;
   if(!Object.hasOwn(tabs,tab))tab=Object.keys(tabs)[0];
   app.innerHTML='<div class="workspace">'+nav+'<div class="example tabhead"><small>'+e(planFor(v.plan).title)+' &nbsp; / &nbsp; '+e(status(v))+'</small><strong>'+e(v.business)+'</strong><p>'+e(v.category)+' · '+e(v.city)+'</p></div>'+
    '<aside class="vendor-demand-benefit">'+contactNotice(v.plan!=='free',v.active)+'<p>Customers choose who receives a quote request. Their venue enquiries are not automatically shared with vendors. <a href="/vendors.html" target="_blank" rel="noopener">View directory →</a></p></aside>'+
    (!v.address&&v.review!=='declined'&&tab!=='Business address'?'<div class="address-reminder"><b>SMV needs your private business address for verification.</b><button type="button" data-tab="Business address" class="link">Add address →</button></div>':'')+
    '<div class="tabs">'+Object.keys(tabs).map(s=>'<button data-tab="'+e(s)+'" class="'+(tab===s?'':'alt')+'">'+e(s)+'</button>').join('')+'</div><div id="hint" role="status"></div>'+(tab==='Inbox'||(v.review==='pending'&&tab==='Plan & payment')?alertPrompt(v):'')+tabs[tab](v)+'</div>';
   if(v.active&&'Notification' in window&&Notification.permission!=='denied'&&!watching){
     $('hint').insertAdjacentHTML('beforebegin','<button class="link" id="alerts">Get new enquiry alerts while this tab is open</button>');
     $('alerts').onclick=async ev=>{
       const btn=ev.target;
       try{watching=(await Notification.requestPermission())==='granted'}catch{}
       if(watching){btn.remove();$('hint').textContent='Alerts on for this tab.'}
       else btn.textContent='Alerts unavailable. Check your inbox for updates.';
     };
   }
   if((v.active&&tab==='Profile')||(v.review==='pending'&&tab==='Plan & payment')){
     app.querySelector('.workspace').insertAdjacentHTML('beforeend',
       '<aside class="alert-prompt"><div><strong>Work with other venues or vendors?</strong><p>Share a registration link in English or Hindi. No account details are included.</p></div>'+
       '<a class="btn alt" href="/join/#invite" target="_blank" rel="noopener noreferrer">Invite a business →</a></aside>');
   }
   if(tab==='Plan & payment'&&v.purchase&&!v.purchase.reported&&v.ready){
     const promo=app.querySelector('.vendor-demand-benefit');
     if(promo)promo.hidden=true;
     const payment=app.querySelector('.uppay');
     if(payment)payment.parentElement.prepend(payment);
   }
   setupReplies(app,v,rpc);
   bindPortfolio(v);
   const mobileField=$('portfolio-form')?.elements.phone;
   if(mobileField&&v.mobileLogin){mobileField.readOnly=true;mobileField.parentElement.append('Verified sign-in number. Contact SMV for changes.')}
   verifyContact($('verify-email'),'email',v.notification_preferences?.email,rpc,()=>load());
   verifyContact($('verify-mobile'),v.features?.sms?'mobile':'whatsapp',v.phone,rpc,()=>load());
   const utr=app.querySelector('[data-form="utr"] input[name="reference"]');
   if(utr){
     utr.inputMode='text';utr.autocomplete='off';utr.placeholder='Paste the UTR from your receipt';
     utr.addEventListener('paste',ev=>{
       const raw=ev.clipboardData?.getData('text')||'';
       if(!raw)return;
       ev.preventDefault();
       const ref=raw.trim().replace(/^(?:UTR(?: number| no\.?)?|UPI (?:ref(?:erence)?(?: no\.?)?|transaction (?:id|number))|RRN)\s*[:#-]?\s*/i,'').trim();
       if(/^[a-z0-9_-]{6,64}$/i.test(ref)){utr.value=ref;utr.setCustomValidity('')}
       else{utr.value='';utr.setCustomValidity('Copy only the bank reference, without any receipt details.');utr.reportValidity()}
     });
     utr.oninput=()=>utr.setCustomValidity('');
   }
   if($('copyUpi'))$('copyUpi').onclick=async ev=>{
     const btn=ev.currentTarget,upi=$('payeeId');
     try{await navigator.clipboard.writeText(upi.textContent);btn.textContent='Copied ✓'}
     catch{const r=document.createRange();r.selectNodeContents(upi);const s=getSelection();s.removeAllRanges();s.addRange(r);btn.textContent='Copy selected ID'}
   };
   if($('startCheckout'))$('startCheckout').onclick=async ev=>{
     const button=ev.currentTarget,msg=$('checkoutStatus');
     button.disabled=true;msg.textContent='Opening secure checkout…';
     try{
       const x=await rpc('checkout',{revision:v.revision});
       if(!/^https:\/\/rzp\.io\/[A-Za-z0-9_/-]+$/.test(x.url))throw Error('Checkout unavailable. Please refresh.');
       location.assign(x.url);
     }catch(err){msg.textContent=err.message;button.disabled=false}
   };
   app.querySelector('[data-withdraw-portfolio]')?.addEventListener('click',ev=>{if(confirm('Withdraw your pending portfolio changes? Your live profile stays unchanged.'))save('portfolio-withdraw',{revision:v.revision},ev.target)});
   if($('filter'))$('filter').onchange=ev=>{stageFilter=ev.target.value;draw()};
   if($('callback'))$('callback').onclick=()=>request('callback',v.business+' · '+fmtPlan(v.purchase||v));
   app.querySelectorAll('[data-tab]').forEach(x=>x.onclick=()=>{tab=x.dataset.tab;draw()});
   app.querySelector('[data-address-jump]')?.addEventListener('click',()=>{tab='Business address';draw()});
   app.querySelector('[data-alert-jump]')?.addEventListener('click',()=>{tab='Notifications';draw()});
   app.querySelector('[data-plan-jump]')?.addEventListener('click',()=>{tab='Plan & payment';draw()});
   app.querySelectorAll('[data-open]').forEach(x=>x.onclick=()=>save('block',{remove:true,day:x.dataset.open,slot:x.dataset.slot},x));
   app.querySelectorAll('[data-plan-help]').forEach(x=>x.onclick=()=>request('callback',v.business+' · change to '+planFor(x.dataset.planHelp).title));
   app.querySelector('[data-cancel-plan]')?.addEventListener('click',ev=>{if(confirm('Cancel this unpaid request? Only proceed if you have not sent any payment. If you have paid, contact SMV.'))save('cancel-plan-request',{notPaid:true,revision:v.revision},ev.target)});
   app.querySelectorAll('[data-pick]').forEach(x=>x.onclick=()=>{
     const {pick:plan,term}=x.dataset,p=planFor(plan);
     if(confirm('Request '+p.title+' for '+money(p[term])+' / '+term+'? Your phone and WhatsApp will be public after payment verification. No automatic charge.'))save('subscribe',{plan,term,publish:true},x);
   });
   app.querySelectorAll('[data-form]').forEach(f=>{
     const publish=f.elements.publish;
     if(publish)publish.onchange=()=>{
       const box=f.querySelector('fieldset');box.hidden=box.disabled=!publish.checked;
       f.querySelector('button').textContent=publish.checked?'Share quote & save':'Save update';
       if(publish.checked){
         f.elements.stage.value='quoted';
         const r=current.leads.find(x=>x.request_id===f.elements.id.value)?.smv_vendor_requests;
         const choices=v.profile.packages.map(p=>({...p,total:packageEstimate(p,r?.guests)})).filter(p=>p.total>0&&(!r?.budget||p.total<=r.budget)).sort((a,b)=>a.total-b.total);
         const pick=choices[0];
         if(pick&&!f.elements.offer.value&&!f.elements.amount.value){
           f.elements.amount.value=pick.total;
           f.elements.offer.value=pick.name+' · '+pick.info+(pick.unit==='guest'?' ('+r.guests+' guests)':'');
         }
       }
     };
     f.onsubmit=ev=>{
       ev.preventDefault();const b=fields(f),action=f.dataset.form;
       if(action==='utr'||action==='business-address')b.revision=v.revision;
       if(action==='notification-prefs'){b.emailEnabled=!!b.emailEnabled;b.whatsapp=!!b.whatsapp}
       if(action==='prices')b.prices=new FormData(f).getAll('price').map(Number);
       if(b.publish){b.stage='quoted';b.amount=Number(b.amount)}
       save(action,b,f.querySelector('button'));
     };
   });
 }
 $('exit').onclick=async()=>{clearInterval(timer);const token=session();sessionStorage.removeItem(key);
   for(const k of Object.keys(sessionStorage))if(k.startsWith('smvListingDraft:'))sessionStorage.removeItem(k);
   current=null;watching=false;auth();await api('logout',{session:token}).catch(()=>{})};
 $('refresh').onclick=()=>load();
}
async function save(action,b,button){
 button.disabled=true;
 try{await rpc(action,b);await load();if($('hint'))$('hint').textContent='Saved.'}
 catch(err){button.disabled=false;(button.closest('form')?.querySelector('[role=alert]')||$('hint')).textContent=err.message}
}
async function load(first=false,quiet=false){
 const token=session(),requestId=++lastLoad;
 if(!token)return auth(args.has('join')?'signup':'login');
 try{
   const x=await rpc('desk');
   if(requestId!==lastLoad||token!==session())return;
   if(first&&!x.card&&(selected||x.loginMobile))return location.replace(start);
   if(first&&x.card&&(selected||x.card.purchase?.consented_at&&!x.card.purchase.reported))tab='Plan & payment';
   if(!current?.card?.active&&x.card?.active&&!first)tab=x.card.purchase?'Plan & payment':'Inbox';
   if(quiet&&watching&&current?.card?.id===x.card?.id&&x.leads?.some(r=>r.stage==='new'&&!current.leads.some(prior=>prior.request_id===r.request_id))){
     try{const n=new Notification('Select My Venue',{body:'A new enquiry is in your vendor inbox.',tag:'smv-vendor'});n.onclick=()=>window.focus()}catch{}
   }
   if(quiet&&(app.querySelector('.reply-box textarea:not([hidden])')||app.querySelector('details[open]')||app.querySelector('form:focus-within')||['Profile','Calendar','Notifications','Business address'].includes(tab))&&x.card?.active===current.card?.active&&x.card?.plan===current.card?.plan&&x.leads?.length>=current.leads?.length){
     if($('hint')&&JSON.stringify(x)!==JSON.stringify(current))$('hint').textContent='Updates available. Refresh after saving your changes.';
     return;
   }
   if(quiet&&JSON.stringify(x)===JSON.stringify(current))return;
   current=x;draw();clearInterval(timer);
   timer=setInterval(()=>{if(!document.hidden||watching)load(false,true)},60000);
 }catch(err){
   if(session()!==token)return;
   if(quiet&&!/sign in|session/i.test(err.message))return;
   if(/sign in|session/i.test(err.message))sessionStorage.removeItem(key);
   auth('login',err.message);
 }
}
window.addEventListener('pageshow',ev=>{if(ev.persisted)load()});
load(true);


