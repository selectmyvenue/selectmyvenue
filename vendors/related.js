import {cities} from './catalog.js';
import {api,esc,profileURL,listURL,minPrice} from './ui.js';
const root=document.getElementById('eventServices');
function link(v){
 return '<a class="ev-mini" href="'+profileURL(v.id)+'"><img loading="lazy" width="68" height="60" src="'+esc(v.photos[0])+'" alt=""><span><small>'+(v.sponsored?'Sponsored • ':'')+esc(v.category)+'</small><b>'+esc(v.name)+'</b>'+esc(v.city)+' · From '+minPrice(v)+'</span></a>';
}
function lazy(fn){
 // Only public deployments have the live directory. Local previews retain category links.
 if(!['https://selectmyvenue.com','https://www.selectmyvenue.com'].includes(location.origin))return;
 if(!window.IntersectionObserver){fn();return}
 const obs=new IntersectionObserver(rows=>{if(rows.some(r=>r.isIntersecting)){obs.disconnect();fn()}},{rootMargin:'450px'});
 obs.observe(root);
}
function render(venue){
 const raw=(venue.city+' '+venue.area).toLowerCase().replace(/gurugram/,'gurgaon');
 const city=[...cities].sort((a,b)=>b.length-a.length).find(s=>raw.includes(s.toLowerCase()))||'';
 const popular=['Wedding photography','Bridal makeup','Balloon decoration','DJ & sound'];
 root.innerHTML='<div><strong>Find event vendors'+(city?' in '+esc(city):'')+'</strong><a href="'+esc(listURL(city))+'">All vendors →</a></div><div class="ev-links">'+popular.map(s=>'<a href="'+esc(listURL(city,s))+'">'+esc(s)+'</a>').join('')+'</div><div class="ev-list"></div><div><a href="'+esc(listURL(city))+'#request">Get help finding a vendor →</a><a href="/event-budget.html'+(city?'?city='+encodeURIComponent(city):'')+'">Calculate my event budget →</a></div><small>Independent vendors. Check outside service policies with your venue.</small>';
 lazy(async()=>{
  if(!city)return;
  try{
   const {items}=await api('suggest',{city});
   root.querySelector('.ev-list').innerHTML=items.map(link).join('');
  }catch{}
 });
}
if(root?.dataset.home){
 lazy(async()=>{
  try{
    const {items}=await api('spotlight');
    if(items.length)root.innerHTML='<div><strong>Vendor spotlight</strong><a href="/vendors.html">Explore vendors →</a></div>'+link(items[0]);
  }catch{}
 });
}else if(root){
 if(window.SMVCurrentVenue)render(window.SMVCurrentVenue);
 else window.addEventListener('smv:venue-ready',e=>render(e.detail.venue),{once:true});
}
