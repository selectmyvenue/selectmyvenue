import {indianNumber} from './quick.js?v=20270102-quick';
import {profileHelper,photoHint,reviewPlan} from './starter.js?v=20270102-quick';
import {verifyContact} from './verification.js?v=20261231-notify';
import {contactNotice,addressFields} from './business.js?v=20261229-verify-2';
import {cities,events,planFor,money} from './catalog.js?v=20270101-fit';
import {app,$,args,esc as e,call,services,options,phone,trap,consent,api,profileURL} from './ui.js?v=20270102-quick';
const plan=planFor(args.get('plan'))||planFor('free');
const term=plan.monthly&&args.get('term')==='yearly'?'yearly':'monthly';
const fee=plan[term],label=plan.title+' · '+money(fee)+(fee?' / '+term:'');
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const block='<div class="package stack"><div class="row"><b>Service package</b><button type="button" class="link remove">Remove</button></div><div class="pair"><label>Package name<input required minlength="2" maxlength="70" name="package" placeholder="Classic setup"></label><label>Price (₹)<input name="price" type="number" required min="1" max="100000000"></label></div><label>Price applies to<select name="unit" required><option value="event">Per event</option><option value="guest">Per guest</option><option value="day">Per day</option></select></label><label>Inclusions<textarea maxlength="400" minlength="3" name="info" required rows="2" placeholder="Specify hours, team size, inclusions, travel and any extra charges."></textarea></label><label hidden>Minimum guests (optional)<input type="number" name="minGuests" min="1" max="100000" step="1" placeholder="e.g. 100" disabled></label></div>';
const readPackages=()=>[...app.querySelectorAll('.package')].map(p=>{
 const [a,b,c]=p.querySelectorAll('input,textarea');return {name:a.value,price:+b.value,info:c.value,unit:p.querySelector('select').value,...(p.querySelector('[name=minGuests]:enabled')?.value?{minGuests:+p.querySelector('[name=minGuests]').value}:{})};
});
async function jpeg(file){
 if(file.size>24000000||!/^image\/(jpeg|png|webp)$/.test(file.type))throw Error('Use JPG, PNG or WebP files up to 24 MB each.');
 const src=await createImageBitmap(file);
 try{
  const canvas=document.createElement('canvas');
  for(let max=1600;max>=640;max-=240){
    const ratio=Math.min(1,max/Math.max(src.width,src.height));
    canvas.width=Math.max(1,src.width*ratio);canvas.height=Math.max(1,src.height*ratio);
    const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(src,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));
    if(blob&&blob.size<Math.min(1190000,10200000/plan.photos))return blob;
  }
  throw Error('Please use a smaller photo.');
 }finally{src.close()}
}
function register(features={},handle,loginMobile){
 const access=key(),photos=[];
 app.innerHTML='<div class="narrow"><div class="row over"><a href="/vendor-plans.html">← Change plan</a>'+call+'</div>'+
 '<div class="box wizard"><small>'+label+'</small><h1>List your business</h1><div class="steps"><b>1 &nbsp; Business</b><b>2 &nbsp; Price & photo</b><b>3 &nbsp; Review</b></div>'+
 '<aside class="vendor-demand-benefit">Zero booking commission. A venue enquiry is not automatically a vendor lead. Customers choose who to contact.</aside><form id="signup" novalidate>'+trap+'<section class="stack">'+
 '<label>Business name<input required minlength="2" maxlength="100" name="business" autocomplete="organization"></label>'+
 '<div class="pair"><label>Contact person<input required minlength="2" maxlength="70" name="owner" autocomplete="name"></label>'+phone+'</div><div id="reg-verify" hidden></div>'+
 '<label>Primary service<select name="category" required>'+services('Choose your service')+'</select></label>'+
 '<div class="pair"><label>City<select name="city" required>'+options(cities,'Select city')+'</select></label><label>Public service area<input name="area" required minlength="2" maxlength="90" placeholder="Sector 67, Gurgaon"></label></div>'+
 '<div class="stack quick-box"><strong>Need help writing your profile?</strong><p>Only your service and city go to the AI assistant. You choose what gets published.</p><button type="button" class="alt" id="draftHelp">Suggest profile & first package →</button><span role="status" id="suggestionNote"></span></div>'+
 addressFields()+
 '<label>About your business<textarea required minlength="30" rows="3" maxlength="1800" name="about" placeholder="Use the writing assistant above or introduce your work in 30 characters or more."></textarea></label>'+
 '<b>Events you cover</b><div class="actions">'+events.map(x=>'<label class="chip"><input type="checkbox" name="events" value="'+x+'"> '+x+'</label>').join('')+'</div></section>'+
 '<section class="stack" hidden><div id="packs">'+block+'</div><button type="button" id="add" class="alt">+ Add package</button>'+
 '<label class="upload">Add portfolio photos · 1 to '+plan.photos+'<input type="file" id="images" accept="image/jpeg,image/png,image/webp" multiple><span>Choose your best photo as the cover. JPG, PNG or WebP.</span></label><div id="photos"></div><p id="photoAdvice" role="status"></p>'+
 (fee?'<label>Instagram link (optional)<input type="url" name="instagram" placeholder="https://www.instagram.com/…"></label>':'')+
 (plan.photos>=25?'<label>YouTube portfolio (optional)<input type="url" name="video" placeholder="https://youtu.be/…"></label>':'')+'</section>'+
 '<section class="stack" hidden><div id="preview"></div><div class="stack" id="submitPlan"><label>Choose your plan<select id="choosePlan"></select></label><p id="planDetail"></p>'+
 '<label class="agree" id="launchOption" hidden><input type="checkbox" id="startFree"><span><b>Publish on Free while I arrange payment</b><br>After SMV review, show my profile on Free and request <b id="chosenUpgrade"></b>. Hide my number until activation.</span></label>'+
 '<p id="launchReason" hidden>To go live on Free before paying, keep up to 3 photos, 1 package and no social links. You can add more after upgrading.</p></div>'+
 consent('I can publish this work and all photos. SMV may call me and publish my service details after review. <span id="visibility"></span>')+'</section>'+
 '<p id="error" role="alert"></p><div class="row"><button type="button" class="link" id="back">← Back</button><button id="next">Continue →</button></div></form></div></div>';
 const form=$('signup'),panels=[...form.querySelectorAll('section')],next=$('next'),err=$('error');let step=0;
 profileHelper(form);
 const chooser=reviewPlan(form,plan,term,photos,readPackages);
 if(loginMobile){form.elements.phone.value=loginMobile;form.elements.phone.readOnly=true;
   const label=form.elements.phone.parentElement;
   label.firstChild.textContent='✓ Verified via WhatsApp';
   label.classList.add('verified-number');
 }
 else form.elements.phone.onchange=()=>{form.elements.phone.value=indianNumber(form.elements.phone.value)};
 const verified=!loginMobile&&(features.sms||features.whatsappOtp)?verifyContact($('reg-verify'),features.sms?'mobile':'whatsapp',form.elements.phone,(action,b)=>api(action,{...b,session:sessionStorage.getItem('smvVendor')})):()=>true;
 form.elements.city.onchange=()=>{
   const input=form.elements.addressCity;
   if(!input.value||input.value===input.dataset.suggested)input.value=input.dataset.suggested=form.elements.city.value;
 };
 function go(n){
   app.querySelector('.vendor-demand-benefit').hidden=n!==0;
   step=n;err.textContent='';panels.forEach((p,i)=>p.hidden=i!==step);
   app.querySelectorAll('.steps b').forEach((b,i)=>b.classList.toggle('on',i<=step));
   $('back').hidden=!step;next.textContent=step===0?'Add price & photo →':step===1?'Review & choose plan →':'Submit for SMV review';
   if(step===2){
     const v=data();
     $('preview').innerHTML='<img class="cover" alt="Cover preview" src="'+photos[0].url+'"><h2>'+e(v.business)+'</h2><strong>'+e(v.category)+' · '+e(v.area)+', '+e(v.city)+'</strong><p>'+e(v.about)+'</p><p>'+e(v.events.join(' · '))+'</p>'+
     v.packages.map(p=>'<p><b>'+e(p.name)+' · '+money(p.price)+' / '+p.unit+(p.minGuests?' · minimum '+p.minGuests+' guests':'')+'</b><br>'+e(p.info)+'</p>').join('')+'<p>'+photos.length+(photos.length===1?' photo':' photos')+' · Contact '+e(v.phone)+' · <span id="phoneScope"></span></p><div class="private-address"><b>Private · For SMV verification</b><p>'+e(v.owner)+' · '+e(v.street)+', '+e(v.addressCity)+' – '+e(v.pin)+'</p></div>';
     chooser.build();
   }
   scrollTo(0,0);
 }
 function data(){
   const d=new FormData(form);
   return {...Object.fromEntries(d),packages:readPackages(),events:d.getAll('events'),plan:plan.id,term,access,session:sessionStorage.getItem('smvVendor'),consent:d.has('consent')};
 }
 const packages=()=>{
   const all=app.querySelectorAll('.package');
   $('add').hidden=all.length>=plan.packages;
   all.forEach(p=>p.querySelector('button').hidden=all.length===1);
 };
 $('packs').onchange=ev=>{
   if(ev.target.name!=='unit')return;
   const m=ev.target.closest('.package').querySelector('[name=minGuests]');
   m.disabled=m.parentElement.hidden=ev.target.value!=='guest';
 };
 $('add').onclick=()=>{if(readPackages().length<plan.packages)$('packs').insertAdjacentHTML('beforeend',block);packages()};
 $('packs').onclick=ev=>{if(ev.target.classList.contains('remove')){ev.target.closest('.package').remove();packages()}};
 function thumbs(){
   const best=photos.reduce((best,p,i)=>p.quality.score>photos[best].quality.score?i:best,0);
   $('photoAdvice').textContent=photos.length?[(photos.length>1?'Suggested cover · Photo '+(best+1)+' based on lighting and detail. ':''),
     ...photos.map((p,i)=>p.quality.tip?'Photo '+(i+1)+' · '+p.quality.tip:'')].filter(Boolean).join(' '):'';
  $('photos').innerHTML=photos.map((p,i)=>'<div><img src="'+p.url+'" alt="Portfolio '+(i+1)+'"><button type="button" data-cover="'+i+'">'+(i?'Set cover':'✓ Cover')+'</button><button class="link" type="button" data-drop="'+i+'">Remove</button></div>').join('');
 }
 $('photos').onclick=ev=>{
   const {cover,drop}=ev.target.dataset;
   if(drop!==undefined)URL.revokeObjectURL(photos.splice(+drop,1)[0].url);
   if(cover!==undefined)photos.unshift(...photos.splice(+cover,1));thumbs();
 };
 $('images').onchange=async ev=>{
   const input=ev.target,files=Array.from(input.files);input.value='';
   if(files.length+photos.length>plan.photos){err.textContent='Choose up to '+plan.photos+' photos in total.';return}
   next.disabled=input.disabled=$('back').disabled=true;
   try{
     for(const file of files){err.textContent='Preparing photo '+(photos.length+1)+'…';const blob=await jpeg(file);photos.push({blob,url:URL.createObjectURL(blob),quality:await photoHint(blob).catch(()=>({score:0,tip:''}))});thumbs()}
     err.textContent='';
   }catch(ex){err.textContent=ex.message}
   finally{next.disabled=input.disabled=$('back').disabled=false}
 };
 $('back').onclick=()=>go(step-1);
 form.onsubmit=async ev=>{
   ev.preventDefault();if(next.disabled)return;
   for(const x of panels[step].querySelectorAll('input,textarea,select'))if(!x.reportValidity())return;
   const b=data();
   if(step===2){
     Object.assign(b,chooser.selection());
     if((b.plan==='free'||b.startFree)&&[b.business,b.area,b.about,...b.packages.flatMap(p=>[p.name,p.info])].some(t=>/(?:\d[\s().-]*){10}|(?:https?:\/\/|www\.|wa\.me\/|instagram\.com\/)|[\w.+-]+@[\w.-]+\.\w+/i.test(t))){
       err.textContent='Remove contact details from your public text to publish on Free.';return;
     }
   }
   if(!step&&(!/\p{L}/u.test(b.street)||b.street.trim().split(/\s+/).length<2||!/\p{L}/u.test(b.addressCity)||b.street.trim().length<10)){
     err.textContent='Check your full business address and city.';form.elements.street.focus();return;
   }
   if(!loginMobile&&features.sms&&!verified()){if(step)go(0);err.textContent='Verify your mobile number to continue.';return}
   if(!step&&!b.events.length){err.textContent='Select an event you cover.';return}
   if(step===1&&!photos.length){err.textContent='Choose at least one photo.';return}
   if(step<2){go(step+1);return}
   const payload=new FormData();payload.append('data',JSON.stringify(b));photos.forEach(p=>payload.append('photo',p.blob,'portfolio.jpg'));
   const controls=[...form.querySelectorAll('input,textarea,button,select')].filter(el=>!el.disabled);
   controls.forEach(el=>el.disabled=true);err.textContent='Uploading your application…';
   try{
     const {id}=await api('apply',payload);
     if(id)forgetDraft();
     if(id)window.smvAnalytics?.track('vendor_registered');
     photos.forEach(p=>URL.revokeObjectURL(p.url));
     location.replace('/vendor-account.html');
   }catch(err2){err.textContent=err2.message;controls.forEach(el=>el.disabled=false)}
 };
 // Only restore public listing fields for this account and tier in this tab.
 const draftKey='smvListingDraft:'+handle+':'+plan.id;
 const names=['business','category','city','area','about','instagram','video'];
 const packNames=['package','price','unit','info','minGuests'];
 const getFields=(root,keys)=>Object.fromEntries(keys.map(k=>[k,root.querySelector('[name="'+k+'"]')?.value||'']));
 function restore(root,keys,values){
   for(const k of keys){
     const input=root.querySelector('[name="'+k+'"]');
     if(input&&typeof values?.[k]==='string'){
       input.value=values[k].slice(0,input.maxLength>0?input.maxLength:1800);
       if(k==='unit')input.dispatchEvent(new Event('change',{bubbles:true}));
     }
   }
 }
 form.insertAdjacentHTML('beforeend','<div class="draft-bar" hidden><p id="draftNote"></p><button id="forgetDraft" type="button" class="link">Remove draft</button></div>');
 const note=$('draftNote'),bar=note.parentElement;
 let saveDraft=true;
 function forgetDraft(){
   saveDraft=false;
   try{sessionStorage.removeItem(draftKey);bar.hidden=true}catch{note.textContent='Storage unavailable. Close this tab to clear the draft.'}
 }
 $('forgetDraft').onclick=()=>{forgetDraft();if(bar.hidden){bar.hidden=false;note.textContent='Draft removed. Auto-save is off until you reload.';$('forgetDraft').hidden=true}};
 try{
   const d=JSON.parse(sessionStorage.getItem(draftKey));
   if(d&&Array.isArray(d.packs)&&Array.isArray(d.events)){
     restore(form,names,d.fields);
     form.elements.city.onchange();
     form.querySelectorAll('[name=events]').forEach(x=>x.checked=d.events.includes(x.value));
     d.packs.slice(0,plan.packages).forEach((p,i)=>{
       if(i)$('packs').insertAdjacentHTML('beforeend',block);
       restore($('packs').children[i],packNames,p);
     });
     bar.hidden=false;note.textContent='Public details restored. Enter contact and address details again and reselect your photos.';
   }
 }catch{try{sessionStorage.removeItem(draftKey)}catch{saveDraft=false}}
 function save(ev){
   if(!saveDraft||!(names.includes(ev.target.name)||packNames.includes(ev.target.name)||ev.target.name==='events'||ev.target.classList.contains('remove')))return;
   const d={fields:getFields(form,names),events:Array.from(form.querySelectorAll('[name=events]:checked'),x=>x.value),
     packs:Array.from($('packs').children,p=>getFields(p,packNames))};
   try{
     sessionStorage.setItem(draftKey,JSON.stringify(d));
     if(bar.hidden){bar.hidden=false;note.textContent='Public draft saved in this tab.'}
   }catch{forgetDraft();bar.hidden=false;note.textContent='Auto-save unavailable. Keep this tab open until you submit.';$('forgetDraft').hidden=true}
 }
 form.addEventListener('input',save);
 form.addEventListener('change',save);
 $('packs').addEventListener('click',ev=>{if(ev.target.classList.contains('remove'))save(ev)});
 packages();go(0);
}
async function status(access,id){
 app.innerHTML='<div class="narrow"><section class="box stack" id="status"><small>PRIVATE APPLICATION</small><h2>'+(id?'Application received':'Checking status…')+'</h2><p>'+e(id)+'</p></section></div>';
 try{
  const v=await api('status',{access}),pending=v.review==='pending',m=v.metrics;
  const state=v.live?'Published':pending?'Awaiting review':v.review==='approved'?'Plan expired':v.review;
  $('status').innerHTML='<small>PRIVATE APPLICATION &nbsp; / &nbsp; '+e(state)+'</small><h2>'+e(v.business)+'</h2><span>Application ID &nbsp; '+e(v.id)+'</span><strong>'+e(planFor(v.plan).title)+' · '+money(v.price)+(v.price?' / '+e(v.term):'')+'</strong>'+
   contactNotice(v.plan!=='free',v.live)+
   (pending?'<p>We will call you to verify your listing.'+(v.price?' Use the payment instructions in your dashboard or contact SMV. Your profile goes live after our team checks payment and approves the listing.':'')+'</p>':'')+
   (v.live?'<a class="btn" href="'+profileURL(v.id)+'">Open published profile ↗</a>':'')+
   (v.expires?'<p>Plan end date · '+new Date(v.expires).toLocaleDateString('en-IN')+'. Call us to renew.</p>':'')+
   (m.view!=null?'<p>'+m.view+' views · '+m.call+' call clicks · '+m.whatsapp+' WhatsApp clicks</p>':'')+
   (pending&&v.price?(v.payment==='reported'?'<b>Reference submitted for payment verification</b>':'<form class="stack"><label>Already paid? Enter your bank reference<input name="ref" required pattern="(?![0_\\-]+$)[A-Za-z0-9_\\-]{6,64}" title="Enter 6 to 64 letters, numbers, underscores or hyphens from the bank receipt. Placeholder zeros are invalid." minlength="6" maxlength="64" autocomplete="off"></label><button>Submit reference</button><span role="alert"></span></form>'):'')+
   '<div class="notice">Bookmark this private page to check your status. Do not share its link.</div><div class="actions"><button id="reload">Refresh status</button>'+call+'</div>';
  $('reload').onclick=()=>status(access);
  const f=$('status').querySelector('form');
  if(f)f.onsubmit=async ev=>{
   ev.preventDefault();f.querySelector('button').disabled=true;
   try{await api('report',{access,reference:f.elements.ref.value});await status(access)}
   catch(ex){f.querySelector('span').textContent=ex.message;f.querySelector('button').disabled=false}
  };
 }catch(err){$('status').insertAdjacentHTML('beforeend','<p>'+e(err.message)+'</p><a href="">Retry</a>'+call)}
}
async function start(){
 if(/^#[a-f0-9]{64}$/.test(location.hash))return status(location.hash.slice(1));
 const session=sessionStorage.getItem('smvVendor');
 const signIn=()=>location.replace('/vendor-account.html?join=1&plan='+plan.id+'&term='+term);
 if(!session)return signIn();
 try{
   const x=await api('desk',{session});
   if(x.card)return location.replace('/vendor-account.html?plan='+plan.id+'&term='+term);
   register(x.features,x.handle,x.loginMobile);

 }catch(err){
    if(/sign in|session expired/i.test(err.message)){sessionStorage.removeItem('smvVendor');return signIn()}
    app.innerHTML='<section class="box"><h2>Could not load your application</h2><p>Your account is unchanged. Please retry.</p><button id="retry">Try again</button></section>';
    $('retry').onclick=start;
 }
}
start();
