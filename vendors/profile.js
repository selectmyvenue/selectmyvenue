import {money,minimumGuests} from './catalog.js?v=20270101-fit';
import {app,$,args,api,esc as e,request,tag,modal,minPrice,listURL} from './ui.js?v=20270102-quick';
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
 const photos=v.photos.filter(Boolean);
 const track=metric=>api('event',{id:v.id,metric}).catch(()=>{});
 document.title=v.name+' · '+v.category+' in '+v.city+' | Select My Venue';
 publishMetadata(v);
 const links=[['Instagram',v.instagram],['Watch portfolio',v.video]].filter(x=>x[1]).map(([s,url])=>'<a href="'+e(url)+'" target="_blank" rel="noopener noreferrer">'+s+' →</a>').join('');
 app.innerHTML='<div class="row over"><a href="'+e(listURL(v.city,v.category))+'">← '+e(v.category)+'</a><button class="link" id="share">Share →</button></div>'+
 (photos.length?'<section class="gallery" data-count="'+Math.min(3,photos.length)+'">'+photos.slice(0,3).map((s,i)=>'<button data-i="'+i+'"><img '+(!i?'fetchpriority="high" ':'')+'src="'+e(s)+'" alt="'+e(v.name)+' portfolio photo '+(i+1)+'">'+(!i?'<span>'+(photos.length===1?'View full photo':'View all '+photos.length+' photos')+'</span>':'')+'</button>').join('')+'</section>':'')+
 '<section class="columns profile-layout"><div class="profile-title"><small>✓ &nbsp; SMV REVIEWED &nbsp; '+tag(v)+'</small><h1>'+e(v.name)+'</h1><p>'+e(v.category)+' &nbsp; · &nbsp; '+e([v.area,v.city].filter(Boolean).join(', '))+'</p>'+
 '<div class="actions">'+v.events.map(s=>'<span class="chip">'+e(s)+'</span>').join('')+'</div></div>'+
 '<div class="profile-about">'+(v.about?'<h2>About</h2><p>'+e(v.about)+'</p>':'')+(links?'<div class="actions">'+links+'</div>':'')+'</div>'+
 '<aside class="box stack profile-quote"><small>PACKAGES FROM</small><h2>'+minPrice(v)+'</h2><button id="quote">Request a quote →</button>'+
 (v.phone?'<a id="tel" href="tel:+91'+e(v.phone)+'" class="btn alt">Call +91 '+e(v.phone)+'</a><a class="btn alt" id="wa" target="_blank" rel="noopener" href="https://wa.me/91'+e(v.phone)+'?text='+encodeURIComponent('Hi, I found '+v.name+' on Select My Venue. Can you share availability and package details?')+'">WhatsApp vendor →</a>':'<span>Send a quote request here. The vendor can contact you using the number you share.</span>')+'<span>Confirm availability and final pricing with the vendor.</span></aside></section>'+
 '<section class="profile-packages"><small>PRICING &amp; INCLUSIONS</small><h2>Service packages</h2><div class="cards">'+v.packages.map((p,i)=>'<article class="box"><h3>'+e(p.name)+'</h3><strong>'+money(p.price)+(p.unit?' / '+e(p.unit):'')+'</strong>'+(minimumGuests(p)?'<p class="fit-line">From '+minimumGuests(p)+' guests · '+money(p.price*minimumGuests(p))+' minimum</p>':'')+(p.info?'<p>'+e(p.info)+'</p>':'')+'<button type="button" class="alt" data-package="'+i+'">Enquire about this package →</button></article>').join('')+'</div></section>';
 app.querySelectorAll('[data-package]').forEach(button=>button.onclick=()=>{
   const pack=v.packages[Number(button.dataset.package)];
   request('quote',v.name+' · '+pack.name,v.id,v.city,[pack]);
   const brief=document.querySelector('dialog[open] textarea[name=brief]');
   if(brief)brief.value='Interested in '+pack.name+'. ';
 });
 const shareURL='https://selectmyvenue.com/vendor.html?id='+encodeURIComponent(v.id);
 $('share').onclick=async()=>{
   if(navigator.share){
     try{await navigator.share({title:v.name,url:shareURL});return}
     catch(error){if(error.name==='AbortError')return}
   }
   try{await navigator.clipboard.writeText(shareURL);$('share').textContent='Copied ✓'}
   catch{
     if(!$('profileLink')){
       const field=document.createElement('input');
       field.id='profileLink';field.readOnly=true;field.value=shareURL;
       field.setAttribute('aria-label','Copy public profile link');
       $('share').parentElement.after(field);
     }
     $('profileLink').select();
   }
 };
 $('quote').onclick=()=>request('quote',v.name,v.id,v.city,v.packages);
 if($('tel')){$('tel').onclick=()=>track('call');$('wa').onclick=()=>track('whatsapp')}
 app.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{
   const d=modal('<img class="large" alt="Portfolio">'+(photos.length>1?'<div class="row"><button aria-label="Previous">←</button><b aria-live="polite"></b><button aria-label="Next">→</button></div>':''));
   let i=+b.dataset.i;
   const show=n=>{
     i=(n+photos.length)%photos.length;
     const image=d.querySelector('img');
     image.src=photos[i];image.alt=v.name+' portfolio photo '+(i+1);
     if(photos.length>1)d.querySelector('b').textContent=(i+1)+' / '+photos.length;
   };
   d.onkeydown=ev=>{if(ev.key==='ArrowRight')show(i+1);if(ev.key==='ArrowLeft')show(i-1)};
   d.querySelectorAll('.row button').forEach((btn,k)=>btn.onclick=()=>show(i+(k?1:-1)));show(i);
 });
 app.querySelectorAll('.gallery img').forEach(img=>img.addEventListener('error',()=>{
   const group=img.closest('.gallery');
   const button=img.closest('button');
   if(!group||!button)return;
   button.remove();
   if(!group.children.length)group.remove();
   else group.dataset.count=group.children.length;
 }));
 track('view');
}
start().catch(()=>{
 document.querySelector('meta[name="robots"]').content='noindex,follow';
 app.innerHTML='<h1>Profile unavailable</h1><p>This listing may be paused or expired. Please try again or explore other services.</p><a class="btn" href="/vendors.html">Explore vendors →</a>'});
