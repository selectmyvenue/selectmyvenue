import {askForVendor} from './requirement.js?v=20270102-quick';
import {cities,events,matchLocal,groups,money,minimumGuests,packageEstimate} from './catalog.js?v=20270101-fit';
import {app,$,args,esc,api,services,options,card,call} from './ui.js?v=20270102-quick';
const labels=['Photography','Decoration','Makeup & wear','Catering & cakes','Music & DJs','Event planners'];
app.innerHTML='<div class="row over"><a href="/">Home &nbsp; / &nbsp; <b>Event vendors</b></a><a class="btn alt" data-owner href="/vendor-plans.html">List your business free →</a></div>'+
 '<section class="vendor-hero"><small>✦ &nbsp; AI DISCOVERY &nbsp; / &nbsp; DELHI NCR</small><h1>Find <em>event vendors</em> in Delhi NCR.</h1>'+
 '<p>Search 48 services for weddings, birthdays and corporate events in Delhi, Gurgaon, Noida and nearby cities.</p><form id="ask"><input aria-label="Describe the service in English or Hinglish" maxlength="220" required minlength="2" placeholder="Birthday decor in Gurgaon, ₹10k"><button>Search</button></form>'+
 '<div class="hint">English or Hinglish · Leave out personal details</div><div class="try-search"><button type="button">GGN catering 100 guests ₹1500 per plate</button><button type="button">Delhi shaadi photos 40k</button></div><button id="need" class="link">Get help finding a vendor →</button></section>'+
 '<div class="vs-block vs-tiles v-picks">'+labels.map((s,i)=>'<button class="vs-tile" data-tile="'+i+'" aria-pressed="false"><span class="vs-art pic'+i+'"></span><span class="vs-text"><b>'+s+'</b></span></button>').join('')+'</div>'+
 '<div id="sub" class="actions"></div><div class="row"><h2>Explore services</h2><button id="clear" class="link">Reset all</button></div>'+
 '<form id="filters"><select name="category" aria-label="Service">'+services('All services')+'</select><select name="city" aria-label="City">'+options(cities,'All cities')+'</select><select name="event" aria-label="Event">'+options(events,'All events')+'</select>'+
 '<input name="guests" aria-label="Guest count" type="number" min="1" max="100000" placeholder="Guests"><input name="budget" aria-label="Total budget in rupees" type="number" min="1" max="100000000" placeholder="Budget ₹"></form><p id="message" role="status"></p>'+
 '<div id="costBasis" role="status" hidden></div><div id="results" aria-live="polite">Loading verified profiles…</div>'+
 '<div id="request" class="actions"><button id="post">Send your requirement →</button><a class="btn alt" href="/event-budget.html">Plan my budget</a>'+call+'</div>';
const fields=$('filters').elements,search=$('ask').querySelector('input'),tiles=[...app.querySelectorAll('[data-tile]')];
let rate=0,guests=/^(?:[1-9][0-9]{0,4}|100000)$/.test(args.get('guests'))?Number(args.get('guests')):0,group=[],items,issue=false,keyword='',seq=0;
for(const key of ['category','event','city','budget'])if(args.get(key))fields[key].value=args.get(key);
fields.guests.value=guests||'';
if(!fields.category.value&&/^[0-5]$/.test(args.get('group')))selectGroup(Number(args.get('group')));
$('need').onclick=$('post').onclick=()=>askForVendor({...filters(),guests,description:search.value.trim()},group);
if(location.hash==='#request')$('post').click();
function filters(){return Object.fromEntries(new FormData($('filters')))}
function render(){
 const current=filters(),{city,event,budget,category}=current;
 const url=new URLSearchParams(Object.entries(current).filter(x=>x[1]));
 // Preserve campaign attribution through search, filter changes and reset; never copy arbitrary query data.
 for(const name of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id']){const value=args.get(name);if(value)url.set(name,value.slice(0,160));}
 if(guests)url.set('guests',guests);
 if(group.length)url.set('group',Object.values(groups).indexOf(group));
 if(args.get('smv_app')==='customer')url.set('smv_app','customer');
 history.replaceState(null,'',location.pathname+(url.size?'?'+url:''));
 if(!items)return;
 const scope=items.filter(v=>(!city||city===v.city)&&(!category||v.category===category)&&(!group.length||group.includes(v.category))&&
   (!event||v.events.includes(event))&&(!keyword||[v.name,v.category,v.area,v.city,v.about].join(' ').toLowerCase().includes(keyword)));
 const found=[];
 let below=0,needsCount=false,lowest=Infinity;
 for(const item of scope){
   const eligible=item.packages.filter(p=>!guests||minimumGuests(p)<=guests);
   if(!eligible.length){
     below++;for(const p of item.packages)lowest=Math.min(lowest,minimumGuests(p));
     continue;
   }
   const packages=eligible.filter(p=>{
     if(!budget)return true;
     const total=packageEstimate(p,guests);
     if(total==null){needsCount=true;return false}
     return total<=Number(budget);
   });
   if(packages.length)found.push({...item,packages});
 }
 const priced=found.some(v=>v.packages.some(p=>p.unit==='guest'));
 const tips=[];
 if(below)tips.push('Some packages start at '+lowest+' guests. We excluded listings with no package for '+guests+' guests.');
 if(needsCount)tips.push('Add your guest count to compare per-guest packages with your total budget.');
 else if(priced)tips.push(guests?'Estimates use '+guests+' guests. Confirm taxes and extras with the vendor.':'Enter guests for a per-guest package estimate.');
 $('costBasis').hidden=!tips.length;
 $('costBasis').textContent=tips.join(' ');
 function why(v){
   const minimum=Math.min(...v.packages.map(minimumGuests));
   const reasons=[city,event,minimum?'Min. '+minimum+' guests':'',budget?'Within budget':''].filter(Boolean);
   return reasons.length?'Matches · '+reasons.join(' · '):'';
 }
 const featured=found.filter(v=>v.sponsored);
 const first=featured[Math.floor(Date.now()/3600000)%featured.length];
 if(first)found.unshift(...found.splice(found.indexOf(first),1));
 $('results').innerHTML=found.length?'<div class="cards">'+found.map(v=>card(v,guests,why(v))).join('')+'</div>':
 '<div class="box empty"><h3>'+(issue?'Profiles are temporarily unavailable':category?esc(category)+(city?' in '+esc(city):''):'Looking for a specific vendor?')+'</h3><p>'+(issue?'Refresh the page or call our team.':items.length?(needsCount?'Add a guest count to check package totals.':'No exact match yet. Send your requirement to SMV or adjust the filters.'):'No published profiles yet. Let us know your event date, location and budget so our team can help.')+'</p></div>';
}
function selectGroup(index){
 group=Object.values(groups)[index]||[];
 tiles.forEach((b,i)=>b.setAttribute('aria-pressed',i===index?'true':'false'));
 $('sub').innerHTML=group.map(s=>'<button class="chip">'+esc(s)+'</button>').join('');
}
function manual(){
 seq++;guests=fields.guests.validity.valid?+fields.guests.value:0;keyword='';$('message').textContent='';search.value='';$('ask').querySelector('button').disabled=false;
}
tiles.forEach((b,i)=>b.onclick=()=>{
 manual();selectGroup(b.getAttribute('aria-pressed')==='true'?-1:i);fields.category.value='';render();
});
$('sub').onclick=e=>{if(e.target.tagName==='BUTTON'){manual();fields.category.value=e.target.textContent;selectGroup(-1);render()}};
$('filters').oninput=e=>{
 manual();
 if(e.target.name==='category')selectGroup(-1);
 if(['budget','category'].includes(e.target.name))rate=0;
 if(e.target.name==='guests'&&rate){
   fields.budget.value=guests&&rate*guests<=100000000?rate*guests:'';
   $('message').textContent=money(rate)+' per guest · '+(fields.budget.value?'Budget '+money(fields.budget.value):'Enter guests or set your total budget.');
 }
 render();
};
$('filters').onsubmit=e=>e.preventDefault();
$('clear').onclick=()=>{manual();selectGroup(-1);$('filters').reset();rate=0;guests=0;render()};
app.querySelectorAll('.try-search button').forEach(button=>button.onclick=()=>{
 search.value=button.textContent;search.focus();search.select();
});
$('ask').onsubmit=async e=>{
 e.preventDefault();const query=search.value.trim(),ticket=++seq,btn=$('ask').querySelector('button');btn.disabled=true;
 $('message').textContent='Finding relevant filters…';
 const x=await api('discover',{query}).catch(()=>matchLocal(query));if(ticket!==seq)return;
 btn.disabled=false;rate=x.plateRate||0;guests=x.guests||0;fields.guests.value=guests||'';selectGroup(-1);keyword='';
 for(const k of ['city','category','event','budget'])fields[k].value=x[k]||'';
 if(!Object.values(filters()).some(Boolean))keyword=query.toLowerCase();
 if(!x.category&&!x.event&&!x.budget&&!x.guests&&x.city&&items?.some(v=>query.toLowerCase().includes(v.name.toLowerCase()))){
   keyword=items.find(v=>query.toLowerCase().includes(v.name.toLowerCase())).name.toLowerCase();
 }
 $('message').textContent=keyword?'Searching by name or keyword':(x.ai?'AI matched':'Matched')+' · '+[fields.category.value,fields.city.value,fields.event.value,guests?guests+' guests':'',x.plateRate?money(x.plateRate)+' per guest'+(!guests?' (add a guest count for the total)':''):'',fields.budget.value?'Budget '+money(fields.budget.value):''].filter(Boolean).join(' · ')+'. Adjust any filter above.';
 if(x.category&&x.city){
   const link=document.createElement('button');
   link.type='button';link.className='link';link.textContent='Use this search for my enquiry →';
   link.onclick=()=>$('post').click();
   $('message').append(document.createElement('br'),link);
 }
 render();
 $('filters').scrollIntoView({block:'center',behavior:'smooth'});
};
api('list').then(x=>items=x.items).catch(()=>{items=[];issue=true}).finally(render);
