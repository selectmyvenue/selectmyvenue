import {apiURL,publicKey,groups,support,money} from './catalog.js';
export const $=id=>document.getElementById(id);
export const app=$('vendorApp'),args=new URLSearchParams(location.search);
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const call='<a class="btn alt" href="tel:+'+support+'">Call SMV</a>';
export const options=(list,label)=> (label?'<option value="">'+esc(label)+'</option>':'')+list.map(s=>'<option>'+esc(s)+'</option>').join('');
export const services=label=>'<option value="">'+label+'</option>'+Object.entries(groups).map(([name,list])=>'<optgroup label="'+esc(name)+'">'+options(list)+'</optgroup>').join('');
export const phone='<label>Mobile number<input required name="phone" type="tel" inputmode="numeric" pattern="[6-9][0-9]{9}" maxlength="10" autocomplete="tel-national" placeholder="10-digit Indian mobile"></label>';
export const trap='<input hidden name="website" tabindex="-1" autocomplete="off">';
export const consent=s=>'<label class="agree"><input type="checkbox" required name="consent"><span>'+s+' I agree to the <a href="/terms.html" target="_blank">terms</a> and <a href="/privacy.html" target="_blank">privacy policy</a>.</span></label>';
export const minPrice=v=>money(Math.min(...v.packages.map(x=>x.price)));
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
export function request(kind,context,id){
 const quote=kind==='quote';
 const d=modal('<small>'+(quote?'CUSTOMER ENQUIRY':'VENDOR PLANS')+'</small><h2>'+(quote?'Request a quote':'Request a call')+'</h2><p>'+esc(context)+'</p>'+
  '<form class="stack"><label>Your name<input name="name" autocomplete="name" required minlength="2" maxlength="75"></label>'+phone+trap+
  '<label>'+(quote?'Event, date, area & budget':'Category, city & best time to call')+'<textarea rows="3" name="brief" required minlength="3" maxlength="650"></textarea></label>'+
  consent(quote?'SMV can share my enquiry and contact with this vendor.':'SMV can call me about this listing.')+
  '<p role="alert"></p><button>Send request →</button></form>');
 const f=d.querySelector('form');
 f.onsubmit=async ev=>{
   ev.preventDefault();f.querySelector('button').disabled=true;
   const data=Object.fromEntries(new FormData(f));
   try{
    await api('request',{...data,consent:true,kind,id,brief:(quote?'':context+' · ')+data.brief});
    f.innerHTML='<strong>Request received. The SMV team will follow up.</strong>';d.querySelector('.close').focus();
   }catch(err){f.querySelector('button').disabled=false;f.querySelector('p').textContent=err.message}
 };
}
export const profileURL=id=>'/vendor.html?id='+encodeURIComponent(id);
export const listURL=(city='',category='')=>'/vendors.html?'+new URLSearchParams({city,category});
export const tag=v=>v.sponsored?'<span class="sponsor">Sponsored</span>':'';
export const card=v=>'<a href="'+esc(profileURL(v.id))+'" class="vcard"><div><img loading="lazy" src="'+esc(v.photos[0])+'" alt="'+esc(v.name)+'">'+tag(v)+'</div><div><small>'+esc(v.category)+'</small><h3>'+esc(v.name)+'</h3><p>'+esc(v.area)+', '+esc(v.city)+'</p><div class="row"><b>From '+minPrice(v)+'</b><strong>View profile →</strong></div></div></a>';
