// Run from the site root with Node 22+. No customer data or listing inventory is written.
import {readFileSync,writeFileSync} from 'node:fs';
import {guides,occasions,areas} from './vendor-guides.mjs';
import {groups,plans,money} from '../vendors/catalog.js';
const site='https://selectmyvenue.com',read=f=>readFileSync(f,'utf8'),write=(f,s)=>writeFileSync(f,s);
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const listing=(values={},hash='')=>'/vendors.html?'+esc(new URLSearchParams(Object.entries(values).filter(([k,v])=>v)))+hash;
const titleCard=(i,label,desc,link)=>'<a class="vs-tile" href="/'+link+'.html"><span class="vs-art pic'+i+'"></span><span class="vs-text"><b>'+esc(label)+'</b><span>'+esc(desc)+' →</span></span></a>';
const topicCards=guides.map(([slug,label],i)=>titleCard(i,label,['Photography & film','Flowers & balloons','Makeup & mehendi','Menus & gifting','DJs & live acts','Planners & transport'][i],slug)).join('\n');
const cities=areas.map(([slug,label])=>'<a href="/event-vendors-in-'+slug+'.html">'+label+' vendors</a>').join('');
const events=occasions.map(([slug,event])=>'<a href="/'+slug+'.html">'+event+' vendors</a>').join('');
const guideLinks=guides.map(([slug,label])=>'<a href="/'+slug+'.html">'+esc(label)+'</a>').join('');
const browse='<nav class="vs-links" aria-label="Vendors by city and event">'+cities+events+'</nav>';
const join='<aside class="vs-join" data-owner><div><small>FOR EVENT PROFESSIONALS</small><h2>Bring your work to the next celebration.</h2><p>Show your photos, packages and prices. No booking commission.</p></div><div><a class="vs-primary" href="/vendor-register.html?plan=free">List my business free →</a><a href="/vendor-plans.html">Compare plans</a></div></aside>';
const home='<section class="vs-block" id="homeServices"><div class="vs-width"><div class="vs-heading"><div><small>EVENT SERVICES &nbsp; / &nbsp; DELHI NCR</small><h2>Find your event vendors</h2></div><div><a href="/event-budget.html">Free budget calculator →</a><a href="/vendors.html">Explore all 48 services →</a><a data-owner class="vs-primary" href="/vendor-plans.html">List your business free</a></div></div><div class="vs-tiles">'+topicCards+'</div>'+browse+'</div></section>';
const crumbs=(title,path)=>({"@context":"https://schema.org","@type":"BreadcrumbList",itemListElement:[['Home','/'],['Event vendors','/vendors.html'],...(path==='/vendors.html'?[]:[[title,path]])].map(([name,url],i)=>({"@type":"ListItem",position:i+1,name,item:site+url}))});
function meta(path,title,description,schema){
 return '<meta name="robots" content="index,follow,max-image-preview:large">\n<meta property="og:type" content="website"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+site+path+'"><meta property="og:image" content="'+site+'/assets/hero/hero-bright-engagement-v2.webp">\n<meta name="twitter:card" content="summary_large_image">\n<script type="application/ld+json">'+JSON.stringify([crumbs(title,path),schema]).replaceAll('<','\\u003c')+'</script>\n<link rel="stylesheet" href="/vendors/showcase.css?v=23">';
}
const header=read('vendors.html').match(/<header\b.*?<\/header>/s)[0], footer=read('vendors.html').match(/<footer\b.*?<\/footer>/s)[0];
const pages=guides.map(([slug,label,title,description,intro,a,b,c,question],i)=>({slug,label,title,description,intro,parts:[a,b,c],question,i,services:Object.values(groups)[i]}));
for(const [slug,event,i,venues,title,description,intro,a,b,c,services] of occasions)pages.push({slug,event,i,venues,title,description,intro,parts:[a,b,c],services});
for(const [area,city,i,title,description,intro,a,b,c] of areas)pages.push({slug:'event-vendors-in-'+area,city,i,title,description,intro,parts:[a,b,c],venues:'venues-in-'+area,services:['Wedding photography','Event catering','Bridal makeup','Wedding decoration','DJ & sound','Birthday party planners','Balloon decoration']});
for(const p of pages){
 const {slug,title,description,i,city,event,venues,parts,question,intro,services}=p;
 const path='/'+slug+'.html',opts={city,event},filter=city||event?opts:{group:String(i)};
 const body=parts.map(([label,copy,location],index)=>'<article><small>0'+(index+1)+'</small><h2>'+esc(label)+'</h2><p>'+esc(copy)+'</p>'+(location?'<a href="'+(location.startsWith('/')?location:'/venues-in-'+location+'.html')+'">Related venues →</a>':'')+'</article>').join('');
 const links=services.map(category=>'<a href="'+listing({...opts,category})+'">'+esc(category)+' →</a>').join('');
 const schema={"@context":"https://schema.org","@type":"WebPage",name:title,description,url:site+path,inLanguage:"en-IN",about:services.map(name=>({"@type":"Thing",name}))};
 write(slug+'.html','<!doctype html>\n<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>'+esc(title)+' | Select My Venue</title>\n<meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+site+path+'">\n'+meta(path,title,description,schema)+
 '\n<link rel="icon" href="/favicon.png"><link rel="manifest" href="/manifest.webmanifest"><link rel="stylesheet" href="/app/entry.css?v=23"><script defer src="/app/install.js"></script><script defer src="/public-header.js?v=23"></script></head><body class="vs-page">'+header+
 '\n<main class="vs-block vs-guide"><div class="vs-width"><nav class="vs-top"><a href="/vendors.html">← Event vendors</a><a data-owner href="/vendor-plans.html">List your business →</a></nav>'+
 '\n<div class="vs-intro"><div><small>SELECT MY VENUE &nbsp; / &nbsp; PLANNING GUIDE</small><h1>'+esc(title)+'</h1><p>'+esc(intro)+'</p><div class="vs-ctas"><a class="vs-primary" href="'+listing(filter)+'">Find vendors →</a><a href="'+listing(filter,'#request')+'">Tell us what you need</a></div></div><div class="vs-art pic'+i+'"></div></div>'+
 '\n<h2>Choose a service</h2><nav class="vs-links">'+links+'</nav><div class="vs-reading">'+body+'</div>'+
 (question?'<div class="vs-brief"><small>MESSAGE TO SEND WITH YOUR DATE AND VENUE</small><p>“'+esc(question)+'”</p></div>':'')+
 '<p class="vs-tip">Confirm outside vendor permissions and extra fees with your venue before booking. <a href="/'+(venues||'venues')+'.html">Explore venues →</a></p>'+
 join+'<h2>More ways to plan</h2>'+browse+'<nav class="vs-links">'+guideLinks+'</nav></div></main>'+footer+'</body></html>\n');
}
function insert(f,id,body,anchor,after=false){
 const start='<!-- '+id+' -->',end='<!-- /'+id+' -->';
 let s=read(f),block=start+'\n'+body+'\n'+end;
 if(s.includes(start))s=s.slice(0,s.indexOf(start))+block+s.slice(s.indexOf(end)+end.length);
 else {if(!s.includes(anchor))throw Error(f+' missing '+anchor);s=s.replace(anchor,after?anchor+'\n'+block:block+'\n'+anchor)}
 write(f,s);
}
insert('index.html','service-showcase',home,'<section class="trust-strip">');
const directory='<section class="vs-block vs-directory"><div class="vs-width"><h2>Vendor guides for Delhi NCR</h2><p>Explore 48 services, compare what a package includes and prepare a brief for your event.</p>'+browse+'<nav class="vs-links">'+guideLinks+'</nav>'+join+'</div></section>';
insert('vendors.html','directory-guides',directory,'<footer');
for(const plan of [false,true]){
 const f=plan?'vendor-plans.html':'vendors.html',path='/'+f;
 const title=plan?'List your event business free in Delhi NCR':'Wedding & event vendors in Delhi NCR';
 const description=plan?'Register as a photographer, caterer, decorator, makeup artist, DJ or planner. Compare free and paid listings with no booking commission.':'Search wedding, birthday and corporate vendors in Delhi, Gurgaon and Noida. Explore photography, catering, decor, makeup, DJs and event planners.';
 const schema=plan?{"@context":"https://schema.org","@type":"Service",name:'Event vendor listing',url:site+path,provider:{"@type":"Organization",name:'Select My Venue'},offers:plans.flatMap(p=>(p.monthly?['monthly','yearly']:['monthly']).map(term=>({"@type":"Offer",price:p[term],priceCurrency:'INR',name:p.title+(p.monthly?' '+term:''),url:site+path})))}:{"@context":"https://schema.org","@type":"CollectionPage",url:site+path,name:title,description,hasPart:pages.map(p=>({"@type":"WebPage",url:site+'/'+p.slug+'.html',name:p.title}))};
 let s=read(f).replace(/<title>.*?<\/title>/,'<title>'+esc(title)+' | Select My Venue</title>').replace(/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+esc(description)+'">');
 let initial='<h1>'+esc(title)+'</h1><p>'+esc(description)+'</p>'+(plan?plans.map(p=>'<article class="box"><h2>'+p.title+'</h2><p>'+(p.monthly?money(p.monthly)+' monthly or '+money(p.yearly)+' yearly':'Free with no expiry')+' · '+p.photos+' photos · '+p.packages+' service package(s)</p><a href="/vendor-register.html?plan='+p.id+'">Choose '+p.title+'</a></article>').join(''):'<div class="vs-block vs-tiles">'+topicCards+'</div>')+'<noscript>Call <a href="tel:+918368322256">+91 83683 22256</a> or enable JavaScript to continue.</noscript>';
 write(f,s.replace(/<main id="vendorApp" class="vd">[\s\S]*?<\/main>/,'<main id="vendorApp" class="vd">'+initial+'</main>'));
 insert(f,'directory-search',meta(path,title,description,schema),'</head>');
}
const sm='sitemap.xml';
let xml=read(sm);
for(const filename of ['','vendors.html','vendor-plans.html','venues.html','smart-match.html',...pages.map(p=>p.slug+'.html')]){
 const loc='<loc>'+site+'/'+filename+'</loc>';
 const entry='<url>'+loc+'<lastmod>2026-12-23</lastmod></url>';
 if(!xml.includes(loc))xml=xml.replace('</urlset>',entry+'\n</urlset>');
 else{
  const pos=xml.indexOf(loc);
  xml=xml.slice(0,xml.lastIndexOf('<url>',pos))+entry+xml.slice(xml.indexOf('</url>',pos)+6);
 }
}
write(sm,xml);
