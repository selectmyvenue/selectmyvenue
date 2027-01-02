import {apiURL,publicKey,groups,support,money,cities,events,minimumGuests,packageEstimate} from './catalog.js?v=20270101-fit';
export const $=id=>document.getElementById(id);
export const app=$('vendorApp'),args=new URLSearchParams(location.search);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const call='<a class="btn alt" href="tel:+'+support+'">Call SMV</a>';
export const options=(list,label)=> (label?'<option value="">'+esc(label)+'</option>':'')+list.map(s=>'<option>'+esc(s)+'</option>').join('');
export const services=label=>'<option value="">'+label+'</option>'+Object.entries(groups).map(([name,list])=>'<optgroup label="'+esc(name)+'">'+options(list)+'</optgroup>').join('');
export const phone='<label>Mobile number<input required name="phone" type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="22" autocomplete="tel" placeholder="10-digit Indian mobile"></label>';
// Let mobile autofill and clipboard include the Indian country code.
document.addEventListener('input',event=>{
 const el=event.target;
 if(el.name!=='phone'||el.type!=='tel')return;
 const value=el.value.replace(/[\s()-]/g,'').replace(/^(?:\+?91|0)(?=[6-9]\d{9}$)/,'');
 if(/^[6-9]\d{9}$/.test(value))el.value=value;
},true);
export const trap='<input hidden name="website" tabindex="-1" autocomplete="off">';
export const consent=s=>'<label class="agree"><input type="checkbox" required name="consent"><span>'+s+' I agree to the <a href="/terms.html" target="_blank">terms</a> and <a href="/privacy.html" target="_blank">privacy policy</a>.</span></label>';
export const minPrice=v=>{const p=v.packages.reduce((a,b)=>a.price<=b.price?a:b);return money(p.price)+(p.unit?' / '+esc(p.unit):'')};
export async function api(action,body={}){
 // Development and test checkouts use a same-origin fixture. Never submit preview leads to the production service.
 const endpoint=['https://selectmyvenue.com','https://www.selectmyvenue.com'].includes(location.origin)?apiURL:'/functions/v1/smv-vendors';
 const multi=body instanceof FormData;
 const r=await fetch(endpoint+'?action='+action,{method:'POST',headers:{apikey:publicKey,...multi?{}:{'Content-Type':'application/json'}},
   body:multi?body:JSON.stringify(body),signal:AbortSignal.timeout(multi?115000:16000),referrerPolicy:'origin',keepalive:action==='event'});
 const x=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(x.error||'Please try again or call SMV.');
 return x;
}
export function modal(html){
 const d=document.createElement('dialog');d.className='vd';d.innerHTML='<button type="button" class="close" aria-label="Close">×</button>'+html;
 document.body.append(d);d.querySelector('.close').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();return d;
}
export const eventFields=()=>'<div class="pair"><label>Event date<input type="date" min="'+new Date(Date.now()+19800000).toISOString().slice(0,10)+'" name="day"></label><label>Slot<select name="slot"><option value="full">Full day</option><option value="morning">Morning</option><option value="evening">Evening</option></select></label></div>'+
 '<div class="pair"><label>Guests<input name="guests" type="number" min="1" max="100000"></label><label>Total budget ₹<input name="budget" type="number" min="1" max="100000000"></label></div><label>Event area or preferred locality<input name="locality" required minlength="2" maxlength="75" placeholder="e.g. Sector 67"></label><input type="hidden" name="locationForm" value="1"><span>Area only. Leave out house numbers and personal addresses. Add a date, guest count and budget if known.</span>';
export const ticket=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
export const receipt=(x,key)=>x.tracked?'<p>Check who received your request and save your private link to see replies for 90 days. No booking has been made.</p><a class="btn" href="/vendor-quotes.html#'+key+'">See matches &amp; replies →</a>':'<p>Your request is with the SMV team. No booking has been made.</p>';
export function request(kind,context,id,city,packages=[]){
 const quote=kind==='quote';
 const d=modal('<small>'+(quote?'CUSTOMER ENQUIRY':'VENDOR PLANS')+'</small><h2>'+(quote?'Request a quote':'Request a call')+'</h2><p>'+esc(context)+'</p>'+
  '<form class="stack"><label>Your name<input name="name" autocomplete="name" required minlength="2" maxlength="75"></label>'+phone+trap+
  (quote?'<div class="pair"><label>Event city<select name="city" required>'+options(cities,'Choose city')+'</select></label><label>Occasion<select name="event">'+options(events,'Select if known')+'</select></label></div>'+eventFields():'')+'<label>'+(quote?'Additional requirements (optional)':'Message · add your service, city or preferred time')+'<textarea rows="3" name="brief" required minlength="3" maxlength="650"></textarea></label>'+
  consent(quote?'SMV can share my enquiry and contact with this vendor.':'SMV can call me about this listing.')+
  '<p role="alert"></p><button>Send request →</button></form>');
 const f=d.querySelector('form');
 if(quote&&cities.includes(city))f.elements.city.value=city;
 if(quote){
   f.elements.brief.required=false;f.elements.brief.placeholder='Please share availability, package details and pricing.';
 }
 else f.elements.brief.value='Please call me about this plan.';
 if(quote&&packages.some(p=>p.unit==='guest')){
   const guest=f.elements.guests;
   const note=document.createElement('div');note.className='notice';note.setAttribute('role','status');
   guest.closest('.pair').after(note);
   guest.oninput=()=>{
     const n=Number(guest.value);
     const rates=packages.filter(p=>p.unit==='guest');
     const min=Math.min(...rates.map(minimumGuests));
     const totals=rates.map(p=>packageEstimate(p,n)).filter(Boolean);
     note.textContent=!n||!guest.validity.valid?(min?'Per-guest packages start at '+min+' guests. ':'')+'Enter the guest count for an estimate.':
       totals.length?'Per-guest packages from '+money(Math.min(...totals))+' for '+n+' guests. Confirm taxes and extras.':
       'Below the '+min+'-guest minimum. Ask for a custom quote before booking.';
   };
   guest.oninput();
 }
 f.onsubmit=async ev=>{
   ev.preventDefault();if(f.querySelector('button').disabled)return;f.querySelector('button').disabled=true;
   const data=Object.fromEntries(new FormData(f));
   try{
    const key=ticket();const x=await api('request',{...data,consent:true,kind,id,share:quote,ticket:key,brief:quote?data.brief.trim()||f.elements.brief.placeholder:context+' · '+data.brief});
    window.smvAnalytics?.track(quote?'vendor_quote':'vendor_callback');
    f.innerHTML='<strong>Request received.</strong>'+receipt(x,key);d.querySelector('.close').focus();
   }catch(err){f.querySelector('button').disabled=false;f.querySelector('p').textContent=err.message}
 };
}
export const profileURL=id=>'/vendor.html?id='+encodeURIComponent(id);
export const listURL=(city='',category='')=>'/vendors.html?'+new URLSearchParams({city,category});
export const tag=v=>v.sponsored?'<span class="sponsor">Sponsored</span>':'';
function estimate(v,guests){
 if(!Number.isSafeInteger(guests)||guests<1||guests>100000)return '';
 const rates=v.packages.filter(p=>p.unit==='guest').map(p=>packageEstimate(p,guests)).filter(Boolean);
 return rates.length?'<p><strong>'+money(Math.min(...rates))+'</strong> for '+guests+' guests · starting estimate</p>':'';
}
export const card=(v,guests=0,reason='')=>'<a href="'+esc(profileURL(v.id))+'" class="vcard"><div><img loading="lazy" src="'+esc(v.photos[0])+'" alt="'+esc(v.name)+'">'+tag(v)+'</div><div><small>'+esc(v.category)+'</small><h3>'+esc(v.name)+'</h3><p>'+esc(v.area)+', '+esc(v.city)+'</p><div class="row"><b>From '+minPrice(v)+'</b><strong>View profile →</strong></div>'+estimate(v,guests)+(reason?'<div class="fit-line">'+esc(reason)+'</div>':'')+'</div></a>';
