import {cities,events,matchLocal,groups} from './catalog.js';
import {app,$,args,esc,api,services,options,card,call} from './ui.js';
const art=['M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0','M12 15C0 12 4 2 12 2s12 10 0 13Zm0 0-2 3h4zM12 18q-4 3 1 4','M5 19h14l2-13-5 6-4-9-4 9-5-6zM6 22h12','M3 17a9 9 0 1 1 18 0H3Zm-1 3h20M12 8V4m-2 0h4','M9 17V5l11-2v12M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0','M3 5h18v16H3zM7 3v5m10-5v5M3 11h18M8 15l3 3 5-5'];
const labels=['Photography','Decor','Beauty & wear','Food & gifts','Entertainment','Planning'];
app.innerHTML='<div class="row over"><a href="/">Home &nbsp; / &nbsp; <b>Event vendors</b></a><a data-owner href="/vendor-plans.html">List your business →</a></div>'+
 '<section class="vendor-hero"><small>✦ &nbsp; AI DISCOVERY &nbsp; / &nbsp; DELHI NCR</small><h1>Find your <em>event team.</em></h1>'+
 '<p>From the first balloon to the last dance.</p><form id="ask"><input aria-label="Describe the service in English or Hinglish" maxlength="220" required minlength="2" placeholder="Birthday decor in Gurgaon, ₹10k"><button>Search</button></form>'+
 '<div class="hint">English or Hinglish · Leave out personal details</div></section>'+
 '<div class="tiles">'+labels.map((s,i)=>'<button data-tile="'+i+'" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+art[i]+'"/></svg>'+s+'</button>').join('')+'</div>'+
 '<div id="sub" class="actions"></div><div class="row"><h2>Explore services</h2><button id="clear" class="link">Reset all</button></div>'+
 '<form id="filters"><select name="category" aria-label="Service">'+services('All services')+'</select><select name="city" aria-label="City">'+options(cities,'All cities')+'</select><select name="event" aria-label="Event">'+options(events,'All events')+'</select>'+
 '<input name="budget" aria-label="Maximum package price" type="number" min="1" placeholder="Max price ₹"></form><p id="message" role="status"></p>'+
 '<div id="results" aria-live="polite">Loading verified profiles…</div>'+
 '<aside class="join row" data-owner><div><small>FOR SERVICE PROVIDERS</small><h2>Work in events?</h2><p>Show your packages and portfolio. Start for free.</p></div><a class="btn" href="/vendor-plans.html">Explore listing plans →</a></aside>';
const fields=$('filters').elements,search=$('ask').querySelector('input'),tiles=[...app.querySelectorAll('[data-tile]')];
let group=[],items,issue=false,keyword='',seq=0;
for(const key of ['category','event','city','budget'])if(args.get(key))fields[key].value=args.get(key);
function filters(){return Object.fromEntries(new FormData($('filters')))}
function render(){
 const current=filters(),{city,event,budget,category}=current;
 const url=new URLSearchParams(Object.entries(current).filter(x=>x[1]));
 history.replaceState(null,'',location.pathname+(url.size?'?'+url:''));
 if(!items)return;
 const found=items.filter(v=>(!city||city===v.city)&&(!category||v.category===category)&&(!group.length||group.includes(v.category))&&
 (!event||v.events.includes(event))&&(!budget||v.packages.some(p=>p.price<=+budget))&&(!keyword||[v.name,v.category,v.area,v.city,v.about].join(' ').toLowerCase().includes(keyword)));
 const featured=found.filter(v=>v.sponsored);
 const first=featured[Math.floor(Date.now()/3600000)%featured.length];
 if(first)found.unshift(...found.splice(found.indexOf(first),1));
 $('results').innerHTML=found.length?'<div class="cards">'+found.map(card).join('')+'</div>':
 '<div class="box empty"><h3>'+(issue?'Profiles are temporarily unavailable':items.length?'No services match these filters yet':'No published vendors yet')+'</h3><p>'+(issue?'Try refreshing, or contact our team.':items.length?'Try a different budget, city or service.':'Profiles will appear after approval. Planning an event? Call our team for help.')+'</p><div class="actions">'+call+'<a class="btn" href="/venues.html">Explore venues →</a></div></div>';
}
function selectGroup(index){
 group=Object.values(groups)[index]||[];
 tiles.forEach((b,i)=>b.setAttribute('aria-pressed',i===index?'true':'false'));
 $('sub').innerHTML=group.map(s=>'<button class="chip">'+esc(s)+'</button>').join('');
}
function manual(){
 seq++;keyword='';$('message').textContent='';search.value='';$('ask').querySelector('button').disabled=false;
}
tiles.forEach((b,i)=>b.onclick=()=>{
 manual();selectGroup(b.getAttribute('aria-pressed')==='true'?-1:i);fields.category.value='';render();
});
$('sub').onclick=e=>{if(e.target.tagName==='BUTTON'){manual();fields.category.value=e.target.textContent;selectGroup(-1);render()}};
$('filters').oninput=e=>{manual();if(e.target.name==='category')selectGroup(-1);render()};
$('filters').onsubmit=e=>e.preventDefault();
$('clear').onclick=()=>{manual();selectGroup(-1);$('filters').reset();render()};
$('ask').onsubmit=async e=>{
 e.preventDefault();const query=search.value.trim(),ticket=++seq,btn=$('ask').querySelector('button');btn.disabled=true;
 $('message').textContent='Finding relevant filters…';
 const x=await api('discover',{query}).catch(()=>matchLocal(query));if(ticket!==seq)return;
 btn.disabled=false;selectGroup(-1);keyword='';
 for(const k of ['city','category','event','budget'])fields[k].value=x[k]||'';
 if(!Object.values(filters()).some(Boolean))keyword=query.toLowerCase();
 $('message').textContent=keyword?'Searching by name or keyword':(x.ai?'AI matched':'Matched')+' · '+Object.values(filters()).filter(Boolean).join(' · ')+'. Adjust any filter above.';
 render();
};
api('list').then(x=>items=x.items).catch(()=>{items=[];issue=true}).finally(render);
