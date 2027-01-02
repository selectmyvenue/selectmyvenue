import {cities,events} from './catalog.js?v=20270101-fit';
import {api,modal,eventFields,ticket,receipt,consent,trap,phone,services,options} from './ui.js?v=20270102-quick';

export function askForVendor(filters={},choices=[]){
 const d=modal('<small>CUSTOMER REQUEST</small><h2>Find a vendor</h2><p>Choose who may receive your request. Leave the sharing box unticked for help from SMV only.</p>'+
  '<form class="stack"><div class="pair"><label>Your name<input required name="name" minlength="2" maxlength="75" autocomplete="name"></label>'+phone+'</div>'+
  '<label>Service<select required name="category">'+services('Choose a service')+'</select></label>'+
  '<div class="pair"><label>City<select name="city" required>'+options(cities,'Choose a city')+'</select></label><label>Event<select name="event">'+options(events,'Any event')+'</select></label></div>'+
  eventFields()+'<label>What do you need?<textarea required name="brief" rows="3" minlength="3" maxlength="600" placeholder="e.g. Flowers and a pastel stage"></textarea></label>'+trap+
  consent('SMV may contact me about this requirement.')+
  '<label class="agree"><input type="checkbox" name="share"><span><b>Optional · Match me automatically.</b> Share my name, phone and request with up to three matching vendors so they can contact me. Without a match, the request stays with SMV.</span></label>'+
  '<p role="alert"></p><button>Send my requirement →</button></form>');
 const f=d.querySelector('form');
 f.elements.budget.oninput=()=>f.elements.guests.required=!!f.elements.budget.value&&/catering/i.test(f.elements.category.value);
 f.elements.category.onchange=()=>f.elements.budget.oninput();
 for(const k of ['city','category','event'])f.elements[k].value=filters[k]||'';
 if(filters.description&&filters.description.length>=3&&!/[\d+][\d\s().-]{8,}\d|@|https?:/i.test(filters.description)){
   f.elements.brief.value=filters.description.slice(0,600);
 }else if(filters.category){
   f.elements.brief.value='Please share availability and pricing for '+filters.category.toLowerCase()+'.';
 }
 if(choices.length){
   const group=document.createElement('optgroup');group.label='From your selected group';
   group.innerHTML=options(choices);f.elements.category.options[0].after(group);
 }
 for(const k of ['guests','budget'])if(+filters[k]>0)f.elements[k].value=filters[k];
 f.elements.budget.oninput();
 f.onsubmit=async ev=>{
   ev.preventDefault();if(f.querySelector('button').disabled)return;
   f.querySelector('button').disabled=true;
   try{
     const key=ticket(),x=await api('request',{...Object.fromEntries(new FormData(f)),kind:'match',consent:true,share:f.elements.share.checked,ticket:key});
     window.smvAnalytics?.track('vendor_match');
     d.querySelector('h2').textContent='Requirement received';
     d.querySelector('p').outerHTML=receipt(x,key);d.scrollTop=0;
     f.remove();d.querySelector('.close').focus();
   }catch(err){f.querySelector('button').disabled=false;f.querySelector('p').textContent=err.message}
 };
}
