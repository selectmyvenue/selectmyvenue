import {planFor,plans,money} from './catalog.js?v=vendor2412c';
import {app,$,args,esc as e,api,call,profileURL,request} from './ui.js?v=vendor2412c';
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
function auth(mode='login',message=''){
 clearInterval(timer);
 const join=mode==='signup',recover=mode==='recover';
 app.innerHTML='<div class="row over">'+plansLink+call+'</div><section class="auth"><div class="vendor-hero"><small>SELECT MY VENUE &nbsp; / &nbsp; VENDORS</small><h1>Your work.<br><em>Your enquiries.</em></h1><p>Keep your dates, enquiries and prices together. Customers book directly with you, with zero booking commission.</p></div>'+
 '<div class="box stack"><small>'+(selected?selected.title+' · '+money(selected[term])+(selected.monthly?' / '+term:''):'VENDOR ACCOUNT')+'</small><h2>'+(join?'Create your account':recover?'Recover your account':'Vendor login')+'</h2>'+
 (selected?'<p>'+selected.photos+' photos · '+selected.packages+(selected.packages>1?' packages · ':' package · ')+selected.benefits.join(' · ')+'</p>':'')+
 '<form class="stack" id="credentials"><label>Vendor username<input required name="handle" autocomplete="username" autocapitalize="none" minlength="4" maxlength="40" pattern="[A-Za-z][A-Za-z0-9._\\-]{3,39}" placeholder="e.g. saketflowers"></label>'+
 (recover?'<label>Private recovery code<input required autocomplete="off" name="recovery" minlength="64" maxlength="64"></label>':'')+
 '<label>'+(recover?'New password':'Password')+'<input type="password" name="password" autocomplete="'+(join||recover?'new':'current')+'-password" minlength="12" maxlength="128" required placeholder="At least 12 characters"></label>'+
 (join?'<label class="agree"><input type="checkbox" name="agreed" required><span>I agree to the <a href="/terms.html" target="_blank" rel="noopener">terms</a> and <a href="/privacy.html" target="_blank" rel="noopener">privacy policy</a>. One business per account.</span></label>':'')+
 '<span role="alert">'+e(message)+'</span><button>'+(join?'Create vendor login':recover?'Reset password':'Sign in')+' →</button></form>'+
 '<div class="row"><button class="link" id="switch">'+(join||recover?'Already registered? Sign in':'New vendor? Create account')+'</button>'+(!join&&!recover?'<button id="forgot" class="link">Forgot password?</button>':'')+'</div></div></section>';
 $('switch').onclick=()=>auth(join||recover?'login':'signup');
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
const status=v=>v.active?'Published':v.review==='approved'?'Plan expired':v.review==='pending'?v.ready?'Payment review':'Business review':v.review;
const renewal=(v,p,t)=>'<button type="button" data-pick="'+p.id+'" data-term="'+t+'" class="alt">'+(v.price?'Renew ':'Choose ')+p.title+' · '+money(p[t])+' / '+t+'</button>';
function subscription(v){
 let html='<section class="box stack"><small>YOUR PLAN</small><h2>'+fmtPlan(v)+'</h2><p>'+e(planFor(v.plan).benefits.join(' · '))+'</p>'+
 (v.expires_at?'<b>Term ends '+date(v.expires_at)+'</b>':'')+
 (v.review==='pending'&&!v.ready?'<div class="notice">Your application is with SMV. We check your business, contact details and portfolio before publication.'+(v.price?' Wait for approval here before making any payment.':' No payment is required.')+'</div>':'')+
 (v.review==='paused'||v.review==='declined'?'<p>Contact SMV to review the next steps.</p>':'');
 const p=v.purchase;
 if(p&&v.ready){
   const upi=v.upi;
   html+='<div class="uppay stack"><small>PLAN PAYMENT</small><h3>'+fmtPlan(p)+'</h3>';
   if(p.reported)html+='<strong>Reference received · '+e(p.reported)+'</strong><p>Awaiting SMV bank verification. Please do not pay twice.</p>';
   else{
     if(upi?.upi&&upi.payee){
       const pay='upi://pay?'+new URLSearchParams({pa:upi.upi,pn:upi.payee,am:p.price+'.00',cu:'INR',tn:'SMV '+p.plan+' '+p.term,tr:'SMV'+crypto.randomUUID().replaceAll('-','')}).toString().replaceAll('+','%20');
       html+='<strong>'+e(upi.payee)+' · '+e(upi.upi)+'</strong><p>Check that your UPI app shows this business name and exactly '+money(p.price)+'. Stop if either differs. You can also copy the UPI ID into your app.</p>'+actionLink(pay,'Pay '+money(p.price)+' by UPI');
     }else html+='<p>UPI instructions are not active yet. Call SMV for payment options.</p>';
     html+='<form data-form="utr" class="stack"><label>Already paid? Enter your bank UTR or transaction reference<input name="reference" required pattern="[a-zA-Z0-9_\\-]{6,64}" autocomplete="off" maxlength="64"></label><p>Never enter a PIN or OTP here. Your paid term starts after SMV confirms the credit. Renewals extend from the later of expiry or verification.</p><button>Submit for verification</button><span role="alert"></span></form>';
   }
   html+='</div>';
 }else if(!p&&v.review==='approved'){
   html+='<div class="stack"><h3>'+(v.price?'Renew membership':'Add more tools')+'</h3>'+plans.filter(x=>x.monthly&&(!v.price||x.id===v.plan)).map(x=>'<div><strong>'+x.title+' · '+x.photos+' photos · '+x.packages+' packages</strong><p>'+e(x.benefits.join(' · '))+'</p><div class="actions">'+renewal(v,x,'monthly')+renewal(v,x,'yearly')+'</div></div>').join('')+'</div>';
 }
 return html+'<div class="actions">'+plansLink+call+'<button class="link" id="callback">Request a call</button></div><p>No automatic debit. Plans do not guarantee leads or sales.</p></section>'+
 (current.receipts.length?'<section class="box stack"><h3>Confirmed payments</h3>'+current.receipts.map(x=>'<p>'+date(x.confirmed_at)+' · '+money(x.price)+' · '+e(x.reference)+'</p>').join('')+'</section>':'');
}
const slots='<option value="full">Full day</option><option value="morning">Morning</option><option value="evening">Evening</option>';
function dates(){
 return '<section class="box stack"><small>AVAILABILITY</small><h2>Block a busy date</h2><p>New requests for this slot will skip your listing. Block offline bookings here too. A full-day request needs both slots open.</p><form data-form="block" class="stack"><div class="pair"><label>Date<input type="date" name="day" required min="'+today()+'"></label><label>Slot<select name="slot">'+slots+'</select></label></div><button>Block availability</button><span role="alert"></span></form>'+
 current.blocks.map(x=>'<div class="row"><b>'+date(x.day)+' · '+e(x.slot)+'</b><button class="alt" data-open="'+x.day+'" data-slot="'+x.slot+'">Reopen</button></div>').join('')+'</section>';
}
function profile(v){
 const p=planFor(v.plan);
 return '<section class="box stack"><small>YOUR LISTING · '+p.photos+' PHOTOS MAX · '+p.packages+' PACKAGE(S) MAX</small><h2>'+e(v.business)+'</h2><p>'+e(v.profile.about)+'</p>'+actionLink(profileURL(v.id),'View public profile')+
 '<form data-form="profile-details" class="stack"><h3>Edit your public introduction</h3><label>Service area<input name="area" required minlength="2" maxlength="90" value="'+e(v.profile.area||'')+'"></label><label>About your service<textarea name="about" required minlength="30" maxlength="1800">'+e(v.profile.about||'')+'</textarea></label><button>Save introduction</button><span role="alert"></span></form>'+ 
 '<form data-form="prices" class="stack"><h3>Update published prices</h3>'+v.profile.packages.map(x=>'<label>'+e(x.name)+' · ₹ per '+e(x.unit||'package')+'<input type="number" name="price" min="1" max="100000000" value="'+x.price+'" required></label>').join('')+'<button>Save prices</button><span role="alert"></span></form><p>Business name, contact information, portfolio photos and package descriptions remain staff-reviewed. Contact SMV to request changes.</p>'+call+'</section>';
}
const open=r=>!['booked','lost','declined'].includes(r.stage);
const due=r=>r.follow_up&&r.follow_up<=today()&&open(r);
function lead(x,v){
 const r=x.smv_vendor_requests;
 const summary=[r.occasion,r.locality||v.city,date(r.event_day),r.event_day&&r.slot,r.guests&&r.guests+' guests',r.budget&&money(r.budget)].filter(Boolean).join(' · ');
 const stages=['contacted','quoted',...(v.paid?['follow-up']:[]),'booked','lost','declined'];
 const price=p=>p.unit==='guest'?(r.guests?p.price*r.guests:null):p.price;
 const fits=v.profile.packages.filter(p=>price(p)&&(!r.budget||price(p)<=r.budget)).sort((a,b)=>price(a)-price(b));
 const tip=!r.event_day?'Confirm the date and slot first.':!r.guests?'Check guest count before quoting.':!fits.length?'Clarify the budget and inclusions.':'Check availability before committing.';
 return '<article class="box stack lead"><div class="row"><small>'+date(x.created_at)+' · '+(r.kind==='quote'?'Profile request':'Matched enquiry')+'</small><span class="stage '+(x.stage==='new'?'new':'')+'">'+e(x.stage)+'</span></div><div><h3>'+e(r.name)+'</h3><p>'+e(summary)+'</p><p>'+e(r.brief)+'</p></div>'+
 '<div class="actions"><a class="mobile-link" href="tel:+91'+e(r.phone)+'">+91 '+e(r.phone)+'</a>'+(v.paid?'<a class="btn alt" rel="noopener noreferrer" target="_blank" href="https://wa.me/91'+e(r.phone)+'">WhatsApp</a>':'')+'</div>'+
 (open(x)?'<div class="tally"><b>Suggested next step</b><p>'+e(tip)+' '+(fits.length?'Check '+e(fits[0].name)+' from '+money(price(fits[0]))+' for this request.':'')+'</p></div>':'')+
 (x.follow_up&&open(x)?'<strong>Follow up '+date(x.follow_up)+(due(x)?' · Due':'')+'</strong>':'')+
 (x.quote_amount?'<p>Last quote · '+money(x.quote_amount)+' through '+date(x.valid_to)+'<br>'+e(x.offer)+'</p>':'')+
 '<details><summary>Update enquiry'+(v.pro?' or send quote':'')+'</summary><form class="stack" data-form="lead"><input type="hidden" name="id" value="'+x.request_id+'"><label>Stage<select name="stage">'+stages.map(s=>'<option '+(s===x.stage?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'+
 (v.paid?'<label>Private notes<textarea name="note" maxlength="800">'+e(x.note)+'</textarea></label><label>Next follow-up<input type="date" name="follow" value="'+e(x.follow_up)+'"></label>':'')+
 (v.pro?'<label class="agree"><input name="publish" type="checkbox"> Share a new written quote on the customer’s private link</label><fieldset hidden disabled class="stack"><p>Review the suggested package, taxes and travel costs before sharing.</p><label>Total ₹<input required name="amount" type="number" min="1" max="100000000"></label><label>Inclusions, exclusions and terms<textarea required name="offer" minlength="5" maxlength="1000"></textarea></label><label>Valid through<input required name="until" type="date" min="'+today()+'"></label></fieldset>':'')+
 '<button>Save update</button><span role="alert"></span></form></details></article>';
}
function inbox(v){
 const all=current.leads,list=all.filter(x=>!stageFilter||(stageFilter==='due'?due(x):x.stage===stageFilter));
 return tally([['Enquiries',all.length],['New',all.filter(x=>x.stage==='new').length],['Booked',all.filter(x=>x.stage==='booked').length]])+
 '<div class="row"><h3>Enquiries</h3><select id="filter" aria-label="Filter enquiries" style="width:auto">'+['','new','contacted','quoted',...(v.paid?['follow-up','due']:[]),'booked','lost','declined'].map(s=>'<option value="'+s+'" '+(s===stageFilter?'selected':'')+'>'+(s||'All stages')+'</option>').join('')+'</select></div><p>Latest 500 requests in 90 days · refreshes while open. Contact customers only about their request.</p>'+
 (list.length?list.map(x=>lead(x,v)).join(''):'<div class="box"><h3>'+(all.length?'No enquiries in this stage':'Ready for enquiries')+'</h3><p>Customers can ask for a quote on your profile. Matching requests also appear here with customer consent. Keep prices and busy slots up to date.</p></div>');
}
function insights(v){
 const m=current.metrics,p=current.pipeline;
 return '<section class="box"><h2>Profile activity</h2>'+tally([['Views',m.view],['Call clicks',m.call],['WhatsApp',m.whatsapp]])+'<p>Lifetime views and clicks, including repeat visits. A click does not confirm a conversation.</p></section>'+
 (v.top?'<section class="box"><h3>Booking performance</h3>'+tally([['Written quotes',p.quoted],['Booked',p.won],['Quoted on wins',money(p.value)]])+'<p>Based on your current inbox and self-reported stages. Quoted amounts are estimates, not payments received.</p></section>':'');
}
function draw(){
 const v=current.card;
 const nav='<div class="row over"><span>Signed in as <b>'+e(current.handle)+'</b></span><div class="actions"><button class="link" id="refresh">Refresh</button><button class="alt" id="exit">Sign out</button></div></div>';
 if(!v)app.innerHTML=nav+'<div class="vendor-hero"><small>YOUR VENDOR ACCOUNT</small><h1>Introduce <em>your business.</em></h1><p>Choose a plan, add your prices and portfolio, then send your business to SMV for review.</p><div class="actions">'+actionLink('/vendor-plans.html','Choose a plan')+'</div></div>';
 else{
   const tabs=v.active?{'Inbox':inbox,'Calendar':dates,'Profile':profile,...v.pro?{'Insights':insights}:{},'Plan & payment':subscription}:{'Plan & payment':subscription};
   if(!Object.hasOwn(tabs,tab))tab=Object.keys(tabs)[0];
   app.innerHTML='<div class="workspace">'+nav+'<div class="example tabhead"><small>'+e(planFor(v.plan).title)+' &nbsp; / &nbsp; '+e(status(v))+'</small><strong>'+e(v.business)+'</strong><p>'+e(v.category)+' · '+e(v.city)+'</p></div>'+
    '<div class="tabs">'+Object.keys(tabs).map(s=>'<button data-tab="'+e(s)+'" class="'+(tab===s?'':'alt')+'">'+e(s)+'</button>').join('')+'</div><div id="hint" role="status"></div>'+tabs[tab](v)+'</div>';
   if(v.active&&'Notification' in window&&Notification.permission!=='denied'&&!watching){
     $('hint').insertAdjacentHTML('beforebegin','<button class="link" id="alerts">Get new enquiry alerts while this tab is open</button>');
     $('alerts').onclick=async ev=>{
       const btn=ev.target;
       try{watching=(await Notification.requestPermission())==='granted'}catch{}
       if(watching){btn.remove();$('hint').textContent='Alerts on for this tab.'}
       else btn.textContent='Alerts unavailable. Check your inbox for updates.';
     };
   }
   if($('filter'))$('filter').onchange=ev=>{stageFilter=ev.target.value;draw()};
   if($('callback'))$('callback').onclick=()=>request('callback',v.business+' · '+fmtPlan(v.purchase||v));
   app.querySelectorAll('[data-tab]').forEach(x=>x.onclick=()=>{tab=x.dataset.tab;draw()});
   app.querySelectorAll('[data-open]').forEach(x=>x.onclick=()=>save('block',{remove:true,day:x.dataset.open,slot:x.dataset.slot},x));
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
         const choices=v.profile.packages.map(p=>({...p,total:p.unit==='guest'?p.price*(r?.guests||0):p.price})).filter(p=>p.total>0&&(!r?.budget||p.total<=r.budget)).sort((a,b)=>a.total-b.total);
         const pick=choices[0];
         if(pick&&!f.elements.offer.value&&!f.elements.amount.value){
           f.elements.amount.value=pick.total;
           f.elements.offer.value=pick.name+' · '+pick.info+(pick.unit==='guest'?' ('+r.guests+' guests)':'');
         }
       }
     };
     f.onsubmit=ev=>{
       ev.preventDefault();const b=fields(f),action=f.dataset.form;
       if(action==='prices')b.prices=new FormData(f).getAll('price').map(Number);
       if(b.publish){b.stage='quoted';b.amount=Number(b.amount)}
       save(action,b,f.querySelector('button'));
     };
   });
 }
 $('exit').onclick=async()=>{clearInterval(timer);const token=session();sessionStorage.removeItem(key);current=null;watching=false;auth();await api('logout',{session:token}).catch(()=>{})};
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
   if(first&&!x.card&&selected)return location.replace(start);
   if(first&&selected&&x.card)tab='Plan & payment';
   if(!current?.card?.active&&x.card?.active&&!first)tab='Inbox';
   if(quiet&&watching&&current?.card?.id===x.card?.id&&x.leads?.some(r=>r.stage==='new'&&!current.leads.some(prior=>prior.request_id===r.request_id))){
     try{const n=new Notification('Select My Venue',{body:'A new enquiry is in your vendor inbox.',tag:'smv-vendor'});n.onclick=()=>window.focus()}catch{}
   }
   if(quiet&&(app.querySelector('details[open]')||app.querySelector('form:focus-within')||['Profile','Calendar'].includes(tab))&&x.card?.active===current.card?.active&&x.card?.plan===current.card?.plan&&x.leads?.length>=current.leads?.length){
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
