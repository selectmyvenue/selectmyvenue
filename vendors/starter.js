import {api,$,esc as e} from './ui.js?v=20270102-quick';
import {plans,planFor,money} from './catalog.js?v=20270101-fit';

export function profileHelper(form){
 const controls=form.elements,btn=$('draftHelp'),note=$('suggestionNote');
 const events=[...form.querySelectorAll('[name=events]')];
 btn.onclick=async()=>{
   const category=controls.category.value,city=controls.city.value;
   if(!category||!city){note.textContent='Choose your service and city above first.';return}
   btn.disabled=true;const next=$('next');next.disabled=true;note.textContent='Preparing your introduction and first package…';
   const x=await api('suggest-copy',{kind:'profile',session:sessionStorage.getItem('smvVendor'),category,city}).catch(()=>null);
   btn.disabled=next.disabled=false;
   if(!form.isConnected||category!==controls.category.value||city!==controls.city.value){note.textContent='Service or city changed. Try again.';return}
   const relevant=/wedding|bridal|mehendi|sherwani|leheng/i.test(category)?['Wedding','Engagement']:/birthday|kids|balloon|magic|puppet|mascot/i.test(category)?['Birthday']:/corporate/i.test(category)?['Corporate']:['Wedding','Birthday'];
   const fallback={about:'We offer '+category.toLowerCase()+' in '+city+'. Tell us your event date, venue and requirements so we can suggest a suitable package.',title:category,info:category+' for your event. Ask us to confirm the exact scope and timings.',events:relevant};
   const copy=x?.ai?x:fallback;
   const fill=(name,value)=>{
     const input=form.querySelector('[name="'+name+'"]');
     if(input&&!input.value.trim()){input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}))}
   };
   fill('about',copy.about);fill('package',copy.title);fill('info',copy.info);
   if(!events.some(el=>el.checked))for(const el of events)if((copy.events?.length?copy.events:relevant).includes(el.value)){
     el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}));
   }
   note.textContent=(x?.ai?'AI suggestions ready.':'Starter text ready. AI is unavailable.')+' Check your introduction, events and first package. Only empty fields were filled. Add your own price and exact inclusions.';
   btn.textContent='Fill any remaining blanks';
 };
}
// Rate exposure and edge contrast locally. Keep the chosen cover until the owner clicks.
export async function photoHint(blob){
 const image=await createImageBitmap(blob);
 try{
   const canvas=document.createElement('canvas');canvas.width=80;canvas.height=60;
   const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0,80,60);
   const data=ctx.getImageData(0,0,80,60).data;
   let sum=0,detail=0,prior=0;
   for(let i=0;i<data.length;i+=4){
     const l=(data[i]*.3+data[i+1]*.59+data[i+2]*.11);
     sum+=l;if(i%320)detail+=Math.abs(l-prior);prior=l;
   }
   const light=sum/4800,sharp=detail/4800,size=Math.min(image.width,image.height);
   return {score:Math.min(25,sharp)+Math.min(12,size/70)-Math.abs(light-135)/6,
     tip:light<48?'Try a brighter photo.':light>223?'Try a less washed-out photo.':size<420?'A larger photo may look clearer.':sharp<3?'Check that the subject is in focus.':''};
 }finally{image.close()}
}
export function reviewPlan(form,plan,term,photos,readPackages){
 const pick=$('choosePlan'),launch=$('startFree'),accept=form.elements.consent,details=$('planDetail');
 const selected=()=>{const [id,t]=pick.value.split('/');return {p:planFor(id),t}};
 const canStart=()=>photos.length<=3&&readPackages().length===1&&!form.elements.instagram?.value&&!form.elements.video?.value;
 function show(){
   const {p,t}=selected();
   form.closest('.wizard').querySelector('small').textContent=p.title+' · '+money(p[t])+(p.monthly?' / '+t:'');
   const upgrade=p.monthly>0;
   launch.checked=false;accept.checked=false;
   launch.disabled=!upgrade||!canStart();$('launchOption').hidden=launch.disabled;
   $('launchReason').hidden=!upgrade||canStart();
   $('chosenUpgrade').textContent=p.title+' · '+money(p[t])+' / '+t;
   $('visibility').textContent=upgrade?'My business phone and WhatsApp can appear once the paid plan is active.':'Customers can request quotes. My phone and WhatsApp stay private.';
   $('phoneScope').textContent=upgrade?'Public only after paid activation':'Private on Free';
   details.textContent=upgrade?'SMV reviews your business before payment. Your paid term starts after payment verification. No automatic debit.':'No payment required. SMV reviews your listing before publication.';
 }
 function build(){
   const old=pick.value||plan.id+'/'+(plan.monthly?term:'monthly');
   pick.innerHTML=plans.flatMap(p=>{
     const fits=photos.length<=p.photos&&readPackages().length<=p.packages&&(!form.elements.instagram?.value||p.monthly)&&(!form.elements.video?.value||p.photos>=25);
     return (p.monthly?['monthly','yearly']:['monthly']).map(t=>'<option '+(fits?'':'disabled')+' value="'+p.id+'/'+t+'">'+e(p.title)+' · '+money(p[t])+(p.monthly?' / '+t:' · No expiry')+(fits?'':' · Check limits')+'</option>');
   }).join('');
   pick.value=old;
   if(!pick.selectedOptions.length||pick.selectedOptions[0].disabled)pick.value=plan.id+'/'+(plan.monthly?term:'monthly');
   show();
 }
 pick.onchange=show;
 launch.onchange=()=>{accept.checked=false;details.textContent=launch.checked?'After review, receive quote requests on Free. Upgrade when ready. No automatic debit.':'SMV will review your business first. Your profile goes live only after payment verification.'};
 return {build,selection(){
   const {p,t}=selected();
   return {plan:p.id,term:t,startFree:!launch.disabled&&launch.checked,publishContact:!!p.monthly&&accept.checked};
 }};
}
