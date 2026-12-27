import {money} from './catalog.js?v=vendor2412c';
import {app,$,args,api,esc as e,request,tag,modal,minPrice,listURL} from './ui.js?v=20261227-ga4';
function publishMetadata(v){
 const url='https://selectmyvenue.com/vendor.html?id='+encodeURIComponent(v.id);
 const description=(v.name+' offers '+v.category+' in '+[v.area,v.city].filter(Boolean).join(', ')+
   ' from '+minPrice(v)+'. '+v.about).replace(/\s+/g,' ').slice(0,158);
 document.querySelector('meta[name="description"]').content=description;
 const link=document.createElement('link');
 link.rel='canonical';link.href=url;
 const schema=document.createElement('script');
 schema.type='application/ld+json';
 schema.textContent=JSON.stringify({'@context':'https://schema.org','@graph':[
  {'@type':'Service',name:v.name+' · '+v.category,url,description,serviceType:v.category,
   provider:{'@type':'Organization',name:v.name},areaServed:v.city,
   offers:v.packages.map(p=>({'@type':'Offer',priceCurrency:'INR',price:p.price,name:p.name,description:p.info,url}))},
  {'@type':'BreadcrumbList',itemListElement:[['Home','https://selectmyvenue.com/'],['Event vendors','https://selectmyvenue.com/vendors.html'],[v.name,url]]
    .map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))}
 ]});
 document.head.append(link,schema);
}
async function start(){
 const v=(await api('profile',{id:args.get('id')})).items[0];
 if(!v)throw Error();
 const track=metric=>api('event',{id:v.id,metric}).catch(()=>{});
 document.title=v.name+' · '+v.category+' in '+v.city+' | Select My Venue';
 publishMetadata(v);
 const links=[['Instagram',v.instagram],['Watch portfolio',v.video]].filter(x=>x[1]).map(([s,url])=>'<a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+s+' →</a>').join('');
 app.innerHTML='<div class="row over"><a href="'+e(listURL(v.city,v.category))+'">← '+e(v.category)+'</a><button class="link" id="share">Share →</button></div>'+
 '<section class="gallery" data-count="'+Math.min(3,v.photos.length)+'">'+v.photos.slice(0,3).map((s,i)=>'<button data-i="'+i+'"><img src="'+e(s)+'" alt="'+e(v.name)+' portfolio photo '+(i+1)+'">'+(!i?'<span>View photos · '+v.photos.length+'</span>':'')+'</button>').join('')+'</section>'+
 '<section class="columns"><div><small>✓ &nbsp; SMV REVIEWED &nbsp; '+tag(v)+'</small><h1>'+e(v.name)+'</h1><p>'+e(v.category)+' &nbsp; · &nbsp; '+e(v.area)+', '+e(v.city)+'</p>'+
 '<div class="actions">'+v.events.map(s=>'<span class="chip">'+e(s)+'</span>').join('')+'</div><h2>About</h2><p>'+e(v.about)+'</p><div class="actions">'+links+'</div></div>'+
 '<aside class="box stack"><small>PACKAGES FROM</small><h2>'+minPrice(v)+'</h2><button id="quote">Request a quote →</button>'+
 (v.phone?'<a id="tel" href="tel:+91'+e(v.phone)+'" class="btn alt">Call +91 '+e(v.phone)+'</a><a class="btn alt" id="wa" target="_blank" rel="noopener" href="https://wa.me/91'+e(v.phone)+'?text='+encodeURIComponent('Hi, I found '+v.name+' on Select My Venue. Can you share availability and package details?')+'">WhatsApp vendor →</a>':'')+'<span>Confirm availability and final pricing with the vendor.</span></aside></section>'+
 '<h2>Service packages</h2><div class="cards">'+v.packages.map(p=>'<article class="box"><h3>'+e(p.name)+'</h3><strong>'+money(p.price)+(p.unit?' / '+e(p.unit):'')+'</strong><p>'+e(p.info)+'</p></article>').join('')+'</div>';
 $('share').onclick=async()=>{try{if(navigator.share)await navigator.share({title:v.name,url:location.href});else{await navigator.clipboard.writeText(location.href);$('share').textContent='Copied ✓'}}catch{}};
 $('quote').onclick=()=>request('quote',v.name,v.id);
 if($('tel')){$('tel').onclick=()=>track('call');$('wa').onclick=()=>track('whatsapp')}
 app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
   const d=modal('<img class="large" alt="Portfolio"><div class="row"><button aria-label="Previous">←</button><b></b><button aria-label="Next">→</button></div>');
   let i=+b.dataset.i;
   const show=n=>{i=(n+v.photos.length)%v.photos.length;d.querySelector('img').src=v.photos[i];d.querySelector('b').textContent=(i+1)+' / '+v.photos.length};
   d.querySelectorAll('.row button').forEach((btn,k)=>btn.onclick=()=>show(i+(k?1:-1)));show(i);
 });
 track('view');
}
start().catch(()=>{
 document.querySelector('meta[name="robots"]').content='noindex,follow';
 app.innerHTML='<h1>Profile unavailable</h1><p>This listing may be paused or expired. Please try again or explore other services.</p><a class="btn" href="/vendors.html">Explore vendors →</a>'});
