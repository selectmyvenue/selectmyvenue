import {cities,events} from './catalog.js';
import {api,modal,consent,trap,phone,services,options} from './ui.js';

export function askForVendor(filters={},choices=[]){
 const d=modal('<small>CUSTOMER REQUEST</small><h2>Find a vendor</h2><p>Tell our team what you need. We’ll check for a suitable option and contact you.</p>'+
  '<form class="stack"><div class="pair"><label>Your name<input required name="name" minlength="2" maxlength="75" autocomplete="name"></label>'+phone+'</div>'+
  '<label>Service<select required name="category">'+services('Choose a service')+'</select></label>'+
  '<div class="pair"><label>City<select name="city" required>'+options(cities,'Choose a city')+'</select></label><label>Event<select name="event">'+options(events,'Any event')+'</select></label></div>'+
  '<label>Preferred area, date and budget<textarea required name="brief" rows="3" minlength="3" maxlength="600" placeholder="Sector 67, 18 February, up to ₹15,000"></textarea></label>'+trap+
  consent('SMV may contact me about this requirement. Please ask me before sharing my details with a vendor.')+
  '<p role="alert"></p><button>Send my requirement →</button></form>');
 const f=d.querySelector('form');
 for(const k of ['city','category','event'])f.elements[k].value=filters[k]||'';
 if(choices.length){
   const group=document.createElement('optgroup');group.label='From your selected group';
   group.innerHTML=options(choices);f.elements.category.options[0].after(group);
 }
 if(+filters.budget>0)f.elements.brief.value='Budget up to ₹'+Number(filters.budget).toLocaleString('en-IN')+'. ';
 f.onsubmit=async ev=>{
   ev.preventDefault();
   f.querySelector('button').disabled=true;
   try{
     await api('request',{...Object.fromEntries(new FormData(f)),kind:'match',consent:true});
     d.querySelector('h2').textContent='Requirement received';
     d.querySelector('p').textContent='Our team will contact you. Your details are private and no booking has been made.';
     f.remove();d.querySelector('.close').focus();
   }catch(err){f.querySelector('button').disabled=false;f.querySelector('p').textContent=err.message}
 };
}
