import {cities,events} from './catalog.js';
import {esc} from './ui.js';

const main=document.querySelector('main.organic-page,main.search-landing-main,main.venue-directory-main,main#match');
const panel=document.getElementById('vendorSuggestions')||document.createElement('aside');
if(!panel.id){
 panel.id='vendorSuggestions';
 const near=main.querySelector(':scope > .smv-dir,:scope > .search-landing-hero');
 if(near)near.after(panel);else main.append(panel);
}
panel.setAttribute('aria-label','Event vendor suggestions');
const path=location.pathname.replace(/[-.]/g,' ').replace(/delhi ncr|delhi chandigarh/g,'');
let defaults={};
try{defaults=JSON.parse(main.querySelector('[data-directory]')?.dataset.directory||'{}')}catch{}
const party=['Birthday photography','Balloon decoration','Birthday cakes','Kids activities & games'];
const corporate=['Corporate event planners','LED screens & projectors','Event catering','Anchors & hosts'];
const wedding=['Wedding photography','Bridal makeup','Wedding decoration','Wedding planners'];
const suggestions={
 Birthday:party,Corporate:corporate,Wedding:wedding,Reception:wedding,Engagement:wedding,Roka:wedding,
 'Baby shower':['Balloon decoration','Baby welcome decor','Return gifts','Home catering'],
 Anniversary:['Flowers & floral design','Live singers & music','Candlelight dinners','Event catering'],
 'House party':['Home catering','DJ & sound','Balloon decoration','Home party planners'],
 Haldi:['Flowers & floral design','Dhol & bands','Wedding photography','Party makeup & hair'],
 Mehendi:['Mehendi artists','Bridal makeup','Wedding photography','Dhol & bands'],
 Sangeet:['Dance & choreography','DJ & sound','Stage & lighting','Video & cinematography']
};
function render(context={}){
 const place=String(context.city||defaults.city||path).toLowerCase().replace('gurugram','gurgaon');
 const city=[...cities].sort((a,b)=>b.length-a.length).find(c=>place.includes(c.toLowerCase()))||'';
 const occasion=String(context.event||defaults.event||path).toLowerCase();
 const event=(/conference|corporate|meeting|office/.test(occasion)?'Corporate':
   /reception/.test(occasion)?'Reception':events.find(e=>occasion.includes(e.toLowerCase())))||'';
 const choices=suggestions[event]||['Wedding photography','Balloon decoration','Event catering','DJ & sound'];
 const href=(category='')=>{
   const p=new URLSearchParams();
   if(city)p.set('city',city);
   if(event)p.set('event',event);
   if(category)p.set('category',category);
   return '/vendors.html'+(p.size?'?'+esc(p.toString()):'');
 };
 const local=['Delhi','Gurgaon','Noida'].includes(city)?'/event-vendors-in-'+city.toLowerCase()+'.html':'';
 const guide=choices===party?'/birthday-party-vendors-delhi-ncr.html':choices===corporate?'/corporate-event-vendors-delhi-ncr.html':choices===wedding?'/wedding-vendors-delhi-ncr.html':local;
 const top=document.getElementById('findLocalVendors');
 if(top)top.href=href();
 panel.innerHTML='<div class="vs-caption"><strong>'+(event&&event!=='Other'?event:'Event')+' vendors'+(city?' in '+city:'')+'</strong>'+
 '<a href="'+href()+'">Find vendors →</a></div><div class="vs-options">'+choices.map(s=>'<a href="'+href(s)+'">'+esc(s)+'</a>').join('')+
 '</div><div class="vs-caption"><a href="'+href()+'#request">Tell us what you need →</a>'+
 '<a href="/event-budget.html?'+esc(new URLSearchParams({city,event:event==='Corporate'?'Corporate Event':event==='Baby shower'?'Baby Shower':event}).toString())+'">Plan your budget</a>'+
 (guide?'<a href="'+guide+'">Vendor planning guide</a>':'')+
 '<a data-owner href="/vendor-plans.html">List your business free</a></div>';
}
render(window.SMVVendorContext);
window.addEventListener('smv:vendor-context',()=>render(window.SMVVendorContext));
