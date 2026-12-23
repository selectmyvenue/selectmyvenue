(function(){
  "use strict";
  const SUPABASE_URL="https://uajqwyoqbbswkfiwosyw.supabase.co";
  const SUPABASE_ANON_KEY="sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7";
  const isEligiblePublicVenue=v=>{if(!v)return false;const status=String(v.venue_status||"approved").toLowerCase();const verification=String(v.verification_status||"verified").toLowerCase();const listing=v.public_listing_enabled!==false;return status==="approved"&&verification==="verified"&&listing};
  const focusCityOf=v=>{const city=normal(v?.city),area=normal(v?.area);if(/gurgaon|gurugram/.test(city)||/gurgaon|gurugram/.test(area))return "Gurgaon";if(/delhi|new delhi/.test(city)||/delhi/.test(area))return "Delhi";return ""};
  const normalizeFocusCity=v=>/gurgaon|gurugram/i.test(clean(v))?"Gurgaon":/delhi/i.test(clean(v))?"Delhi":"";
  const SHORTLIST_KEY="smv_venue_shortlist_v2",COMPARE_KEY="smv_venue_compare_v2";
  const client=window.supabase?.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
  const grid=document.getElementById("venueGrid"),shell=document.querySelector(".venue-filter-shell"),params=new URLSearchParams(location.search);
  const savedOnly = params.get("view") === "shortlist";
  let venues=[],shortlist=readIds(SHORTLIST_KEY),compare=readIds(COMPARE_KEY).slice(0,3);
  // The URL carries the same filters as the controls, so returning from a profile
  // or sharing the directory link reopens the same venue search.
  const queryFields = {q:"q", city:"city", type:"type", location:"area", food:"food", occasion:"occasion", capacity:"capacity", budget:"budget", more:"facility", sort:"sort"};
  const state = Object.fromEntries(Object.entries(queryFields).map(([key, param]) => [key, (params.get(param) || "").trim()]));
  state.q = state.q.toLowerCase();
  state.city ||= (params.get("location") || "").trim();
  if (!["name", "price-low", "capacity-high"].includes(state.sort)) state.sort = "recommended";
  function syncSearchUrl() {
    const url = new URL(location.href);
    url.searchParams.delete("location");
    for (const [key, param] of Object.entries(queryFields)) {
      if (state[key] && !(key === "sort" && state.sort === "recommended")) url.searchParams.set(param, state[key]);
      else url.searchParams.delete(param);
    }
    if (url.href !== location.href) history.replaceState(history.state, "", url);
  }
  const clean=v=>String(v==null?"":v).replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/\s+/g," ").trim(),normal=v=>clean(v).toLowerCase(),escapeHtml=v=>String(v??"").replace(/[&<>'\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'\"':"&quot;"})[c]);
  const safeUrl=v=>{try{const u=new URL(String(v||""));return["http:","https:"].includes(u.protocol)?u.href:""}catch(_){return""}};
  const publicLocation=v=>{try{if(window.SMVPublicDetails&&typeof window.SMVPublicDetails.location==="function")return window.SMVPublicDetails.location(v)}catch(_){}const area=clean(v&&v.area),city=clean(v&&v.city),parts=area.split(",").map(clean).filter(Boolean);if(city&&!parts.some(x=>normal(x)===normal(city)||normal(x)===normal("New "+city)))parts.push(city);return [...new Set(parts)].join(", ")||"Location on request"};
  const eventTypes=v=>{const raw=v.event_types||v.events||v.suitable_events||[];return Array.isArray(raw)?raw.map(String).map(clean).filter(Boolean):String(raw||"").split(/[,|]/).map(clean).filter(Boolean)};
  const money=v=>!v?null:new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(v));
  const capacityText=v=>{const a=Number(v.capacity_min||0),b=Number(v.capacity_max||0);return a&&b?`${a}–${b} guests`:b?`Up to ${b} guests`:a?`${a}+ guests`:"On request"};
  const priceText=v=>{const a=money(v.price_min_per_person),b=money(v.price_max_per_person);return a&&b?`${a}–${b}/person`:a?`${a}+/person`:b?`Up to ${b}/person`:"Quote on request"};
  const features=v=>{const a=[];if(v.food_veg)a.push("Vegetarian");if(v.food_non_veg)a.push("Non-Vegetarian");if(v.parking_available)a.push("Parking");if(v.rooms_available)a.push("Rooms");if(v.catering_available)a.push("Catering");if(v.decoration_available)a.push("Decoration");return a};
  const track=(name,details={})=>{try{window.dataLayer=window.dataLayer||[];if(typeof window.gtag==="function")window.gtag("event",name,details);else window.dataLayer.push({event:name,...details})}catch(_){}};
  const activeNeeds=()=>[
    state.city||state.location?`location: ${state.location||state.city}`:"",
    state.type?`venue type: ${state.type}`:"",
    state.occasion?`occasion: ${state.occasion}`:"",
    state.capacity?`capacity: ${state.capacity}`:"",
    state.budget?`budget: ${state.budget}`:"",
    state.food?`food: ${state.food}`:"",
    state.more?`facility: ${state.more}`:""
  ].filter(Boolean);
  const fitReasons=v=>{const reasons=[];if(state.city)reasons.push(`Located in ${listedCity(v)||state.city}`);if(state.location)reasons.push(`Area: ${clean(v.area)||clean(v.city)}`);if(state.type)reasons.push(`Type: ${clean(v.venue_type)}`);if(state.occasion)reasons.push(eventTypes(v).length?`Listed for ${state.occasion}`:`Confirm ${state.occasion.toLowerCase()} suitability`);if(state.capacity)reasons.push(Number(v.capacity_max||v.capacity_min)>0?`Capacity: ${capacityText(v)}`:"Confirm guest capacity");if(state.budget)reasons.push(Number(v.price_min_per_person)>0?`Listed price: ${priceText(v)}`:"Price on request");if(state.food)reasons.push(`${state.food} food listed`);if(state.more)reasons.push(v[state.more.toLowerCase()+"_available"]===true?`${state.more} listed`:`Confirm ${state.more.toLowerCase()}`);return reasons.length?reasons.slice(0,3).join(" · "):"Verified partner listing · Check profile for venue details"};
  function readIds(k){try{const x=JSON.parse(localStorage.getItem(k)||"[]");return Array.isArray(x)?x.map(String):[]}catch(_){return[]}}
  function saveIds(key, ids) {
    try {
      localStorage.setItem(key, JSON.stringify(ids));
      if (key === SHORTLIST_KEY) document.dispatchEvent(new Event("smv:shortlist-changed"));
    } catch (_) { /* Keep the current page selection when storage is unavailable. */ }
  }
  function capBucket(n){if(n<50)return"Less than 50";if(n<100)return"50–99";if(n<200)return"100–199";if(n<300)return"200–299";if(n<500)return"300–499";if(n<700)return"500–699";if(n<1000)return"700–999";return"1000+"}
  const CAPACITY_ORDER=["Less than 50","50–99","100–199","200–299","300–499","500–699","700–999","1000+"];
  const BUDGET_ORDER=["Up to ₹1,000","₹1,001–1,500","₹1,501–2,000","₹2,001–3,000","₹3,000+"];

  function installStyles(){
    if(document.getElementById("smvBrowsePremiumFilters"))return;
    const s=document.createElement("style");s.id="smvBrowsePremiumFilters";s.textContent=`
      #directory-intro > p:last-child a{color:#fff1cb;text-decoration:underline;text-underline-offset:3px}
      .smv-browse-top{position:relative;z-index:20;border-bottom:1px solid rgba(93,223,204,.16);background:linear-gradient(100deg,#062d29,#0b4a42 55%,#062d29);box-shadow:0 10px 28px rgba(0,0,0,.18)}
      .smv-browse-top-inner{width:min(1460px,calc(100% - 34px));margin:auto;display:grid;grid-template-columns:220px minmax(0,1fr) 165px 165px;gap:10px;padding:10px 0}.smv-browse-top select,.smv-browse-top input{min-height:45px;width:100%;border:1px solid rgba(109,231,211,.23);border-radius:11px;background:#073b35;color:#effffb;padding:0 12px;font:inherit;font-size:13px;font-weight:800;outline:none}.smv-browse-top input::placeholder{color:#8db7af}.smv-browse-top button{min-height:45px;border:1px solid rgba(240,205,112,.4);border-radius:11px;background:linear-gradient(135deg,#f3d984,#c69a36);color:#17382f;font:inherit;font-size:11.5px;font-weight:950;cursor:pointer}
      .smv-browse-marquee{overflow:hidden;border-bottom:1px solid rgba(243,204,91,.22);background:linear-gradient(90deg,#031d1a,#092f2b,#031d1a);color:#f5d77c;white-space:nowrap}.smv-browse-marquee-track{display:inline-block;min-width:200%;padding:7px 0;font-size:10.5px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;animation:smvBrowseTicker 24s linear infinite}.smv-browse-marquee-track span{display:inline-block;padding-right:70px}.smv-browse-marquee-track b{color:#62e5d2}@keyframes smvBrowseTicker{from{transform:translateX(0)}to{transform:translateX(-50%)}}
      .venue-filter-shell{position:sticky;top:88px;max-height:none!important;overflow:visible!important;padding:0!important;border:1px solid rgba(82,218,198,.22);border-radius:20px;background:linear-gradient(180deg,#0a3832,#062722 62%,#041c19);box-shadow:0 20px 48px rgba(0,0,0,.27),inset 0 1px 0 rgba(255,255,255,.035);color:#dff3ee}
      .smv-filter-clear-zone{padding:12px;border-bottom:1px solid rgba(255,255,255,.07)}.smv-filter-clear-zone.bottom{border-top:1px solid rgba(255,255,255,.07);border-bottom:0}.smv-filter-clear-btn{width:100%;min-height:38px;border:1px solid rgba(241,205,109,.34);border-radius:10px;background:linear-gradient(135deg,rgba(243,210,123,.14),rgba(243,200,75,.07));color:#f4d77f;font:inherit;font-size:11px;font-weight:950;cursor:pointer}
      .smv-filter-box{padding:0 14px 14px;border-bottom:1px solid rgba(255,255,255,.07)}.smv-filter-box:last-of-type{border-bottom:0}.smv-filter-title{margin:0 -14px 11px;padding:11px 14px;background:linear-gradient(90deg,#116458,#0a403a);color:#f4d986;font-size:11.5px;font-weight:950;letter-spacing:.11em;text-transform:uppercase}.smv-filter-list{display:grid;gap:4px}.smv-filter-choice{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:34px;padding:5px 8px;border:1px solid transparent;border-radius:9px;background:transparent;color:#d3e8e4;font:inherit;font-size:12.5px;line-height:1.25;text-align:left;cursor:pointer}.smv-filter-choice:hover{background:rgba(71,213,192,.09);border-color:rgba(71,213,192,.14);color:#fff}.smv-filter-choice.active{background:linear-gradient(90deg,rgba(45,204,181,.2),rgba(45,204,181,.08));border-color:rgba(69,220,197,.3);color:#79f1de;font-weight:950}.smv-filter-choice b{color:#efd27b;font-size:11px}.smv-filter-subsearch{width:100%;height:39px;margin:0 0 9px;padding:0 10px;border:1px solid rgba(91,218,200,.2);border-radius:9px;background:#073b35;color:#f2fffc;font:inherit;font-size:12px;outline:none}.smv-filter-subsearch::placeholder{color:#8eb8b0}
      .smv-result-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:11px;padding:11px 14px;border:1px solid rgba(94,226,207,.15);border-radius:12px;background:linear-gradient(135deg,rgba(17,74,66,.62),rgba(7,43,39,.68));color:#c9dfda;font-size:12px;font-weight:850}.smv-result-bar strong{color:#f5d986}.smv-active-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.smv-active-chip{min-height:27px;padding:3px 9px;border:1px solid rgba(109,231,211,.2);border-radius:999px;background:rgba(45,210,189,.08);color:#dff8f2;font:800 10px/1.2 inherit;cursor:pointer}.smv-clear{min-height:35px;padding:0 11px;border:1px solid rgba(235,199,101,.3);border-radius:9px;background:rgba(235,199,101,.08);color:#f3d47c;font:inherit;font-size:11px;font-weight:950;cursor:pointer}
      .venue-card{cursor:pointer}.smv-fit-note{margin:9px 0 0;padding:8px 10px;border-left:3px solid #2dd2bd;border-radius:8px;background:rgba(45,210,189,.07);color:#bfe2dc;font-size:10px;font-weight:850;line-height:1.45}.smv-fit-note b{color:#f3d984}.smv-venue-tools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:9px}.smv-tool-btn{min-height:37px;border:1px solid rgba(109,231,211,.16);border-radius:9px;background:rgba(255,255,255,.025);color:#bfd7d3;font:inherit;font-size:9.5px;font-weight:900;cursor:pointer}.smv-tool-btn.active{border-color:rgba(243,200,75,.4);background:rgba(243,200,75,.08);color:#f4d883}.smv-market-bar{position:fixed;z-index:9990;left:50%;bottom:16px;transform:translateX(-50%);width:min(760px,calc(100% - 24px));display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 14px;border:1px solid rgba(243,200,75,.28);border-radius:15px;background:rgba(3,24,23,.96);box-shadow:0 18px 50px rgba(0,0,0,.35);color:#dbeeea}.smv-market-bar[hidden]{display:none!important}.smv-market-bar button{min-height:36px;padding:0 11px;border:1px solid rgba(109,231,211,.18);border-radius:8px;background:rgba(255,255,255,.04);color:#d9efeb;font-size:9.5px;font-weight:900;cursor:pointer}.smv-market-bar button.primary{border:0;background:linear-gradient(135deg,#f1d476,#c89b36);color:#17352f}.smv-market-bar .smv-share-shortlist{display:inline-flex;align-items:center;min-height:36px;padding:0 11px;margin-right:5px;border:1px solid rgba(109,231,211,.18);border-radius:8px;background:rgba(255,255,255,.04);color:#d9efeb;font-size:9.5px;font-weight:900;text-decoration:none}.smv-market-bar>div{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.smv-compare-link{display:flex;align-items:center;justify-content:center;min-height:38px;margin-top:12px;border-radius:9px;background:linear-gradient(135deg,#f1d476,#c89b36);color:#17352f!important;font-size:10px;font-weight:950;text-decoration:none}
      .smv-overlay{position:fixed;z-index:10020;inset:0;display:grid;place-items:center;padding:18px;background:rgba(0,16,15,.76);backdrop-filter:blur(8px)}.smv-overlay[hidden]{display:none!important}.smv-modal{width:min(900px,100%);max-height:88vh;overflow:auto;padding:20px;border:1px solid rgba(109,231,211,.18);border-radius:20px;background:#071f1d;color:#e9f7f4;box-shadow:0 28px 80px rgba(0,0,0,.45)}.smv-modal-head{display:flex;justify-content:space-between;gap:12px}.smv-close{width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.07);color:#fff;font-size:21px;cursor:pointer}.smv-compare-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:15px}.smv-compare-item{padding:13px;border:1px solid rgba(109,231,211,.12);border-radius:12px;background:rgba(255,255,255,.025)}.smv-compare-item b{display:block;margin-top:8px;color:#f2d179;font-size:8px}.smv-empty{display:none;padding:24px;border:1px dashed rgba(109,231,211,.2);border-radius:14px;color:#97bdb6;text-align:center}
      @media(max-width:1000px){.smv-browse-top-inner{grid-template-columns:1fr 1fr}.smv-browse-top input{grid-column:1/-1;grid-row:1}.venue-filter-shell{position:static}.smv-filter-list{grid-template-columns:repeat(2,minmax(0,1fr))}.smv-compare-grid{grid-template-columns:1fr}}
      @media(max-width:620px){.smv-browse-top-inner{width:min(100% - 18px,1460px);grid-template-columns:1fr 1fr}.smv-browse-top input{grid-column:1/-1}.smv-browse-top select{grid-column:auto}.smv-browse-top button{grid-column:1/-1}.smv-filter-list{grid-template-columns:1fr}.smv-result-bar{align-items:flex-start;flex-direction:column}.smv-filter-choice{font-size:12px}}
    `;document.head.appendChild(s)
  }

  function installMobileFilterUi(){
    const results=document.querySelector(".venue-directory-results");
    if(!results)return;
    if(!document.getElementById("smvMobileDirectoryToolbar")){
      const bar=document.createElement("div");
      bar.id="smvMobileDirectoryToolbar";
      bar.className="smv-mobile-directory-toolbar";
      bar.innerHTML='<button type="button" id="smvMobileFilterToggle" aria-expanded="false"><span>☷ Filters</span><b id="smvMobileFilterCount">0 active</b></button><span id="smvMobileResultCount">0 venues</span>';
      results.prepend(bar);
    }
    if(!document.getElementById("smvMobileFilterBackdrop")){
      const backdrop=document.createElement("div");
      backdrop.id="smvMobileFilterBackdrop";
      backdrop.className="smv-mobile-filter-backdrop";
      backdrop.hidden=true;
      document.body.appendChild(backdrop);
      backdrop.addEventListener("click",()=>window.smvCloseMobileVenueFilters?.());
    }
    const toggle=document.getElementById("smvMobileFilterToggle");
    const filterParent=shell?.parentNode||null;
    const filterNextSibling=shell?.nextSibling||null;
    const setMobileFilterGeometry=open=>{
      if(!shell)return;
      if(open&&shell.parentNode!==document.body)document.body.appendChild(shell);
      const props={position:"fixed",left:"0px",right:"0px",top:"60px",bottom:"0px",width:"100%","max-height":"none",margin:"0","overflow-y":"auto","border-radius":"18px 18px 0 0","box-sizing":"border-box","z-index":"12000"};
      Object.entries(props).forEach(([name,value])=>{if(open)shell.style.setProperty(name,value,"important");else shell.style.removeProperty(name)});
      const backdrop=document.getElementById("smvMobileFilterBackdrop");
      if(backdrop){if(open)backdrop.style.setProperty("z-index","11990","important");else backdrop.style.removeProperty("z-index")}
      if(!open&&filterParent&&shell.parentNode===document.body){
        if(filterNextSibling&&filterNextSibling.parentNode===filterParent)filterParent.insertBefore(shell,filterNextSibling);
        else filterParent.appendChild(shell);
      }
    };
    toggle?.addEventListener("click",()=>{
      const open=!document.body.classList.contains("smv-mobile-filter-open");
      document.body.classList.toggle("smv-mobile-filter-open",open);
      setMobileFilterGeometry(open);
      const backdrop=document.getElementById("smvMobileFilterBackdrop");
      if(backdrop)backdrop.hidden=!open;
      toggle.setAttribute("aria-expanded",open?"true":"false");
    });
    window.smvCloseMobileVenueFilters=()=>{
      document.body.classList.remove("smv-mobile-filter-open");
      setMobileFilterGeometry(false);
      const backdrop=document.getElementById("smvMobileFilterBackdrop");
      if(backdrop)backdrop.hidden=true;
      toggle?.setAttribute("aria-expanded","false");
    };
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&document.body.classList.contains("smv-mobile-filter-open")){
        window.smvCloseMobileVenueFilters?.();
      }
    });
  }

  function installTopSearch(){
    if(document.getElementById("smvBrowseTop"))return;
    // The public directory uses .site-header rather than .page-header. Place
    // its intended search bar after the inline enquiry CTA when no legacy
    // page-header exists, so filter initialization can safely find its controls.
    const anchor=document.querySelector(".page-header")||
      document.querySelector(".venue-enquiry-trigger")||
      document.querySelector(".venue-directory-hero");
    if(!anchor)return;
    const bar=document.createElement("div");bar.id="smvBrowseTop";bar.className="smv-browse-top";bar.innerHTML='<div class="smv-browse-top-inner"><select id="smvBrowseCity" aria-label="City"><option value="">All locations</option></select><input id="smvBrowseSearch" aria-label="Venue, area or occasion" type="search" placeholder="Search venue, category, locality or occasion"><select id="smvBrowseSort" aria-label="Sort venues"><option value="recommended">Best-documented matches</option><option value="price-low">Price: Low to High</option><option value="capacity-high">Capacity: High to Low</option><option value="name">Name: A–Z</option></select><button id="smvBrowseFind" type="button">Search Venues →</button></div><div class="smv-browse-marquee"><div class="smv-browse-marquee-track"><span>✦ <b>No commission from venues</b> · Verified venue partners · Smart matching · Free venue discovery</span><span>✦ <b>No commission from venues</b> · Verified venue partners · Smart matching · Free venue discovery</span></div></div>';anchor.insertAdjacentElement("afterend",bar)
  }

  function choice(label,value,count,cat){return `<button type="button" class="smv-filter-choice" data-category="${cat}" data-value="${escapeHtml(value)}"><span>${escapeHtml(label)}</span><b>${count}</b></button>`}
  function budgetLabel(p){return p<=1000?BUDGET_ORDER[0]:p<=1500?BUDGET_ORDER[1]:p<=2000?BUDGET_ORDER[2]:p<=3000?BUDGET_ORDER[3]:BUDGET_ORDER[4]}
  function clearAll(){Object.assign(state,{q:"",city:"",type:"",location:"",food:"",occasion:"",capacity:"",budget:"",more:"",sort:"recommended"});const q=document.getElementById("smvBrowseSearch"),c=document.getElementById("smvBrowseCity"),s=document.getElementById("smvBrowseSort");if(q)q.value="";if(c)c.value="";if(s)s.value="recommended";shell?.querySelectorAll("[data-filter-search]").forEach(i=>i.value="");render()}

  function directoryCity(value) {
    const city = normal(value);
    if (/\bnoida\b/.test(city)) return "Noida";
    if (/\bfaridabad\b/.test(city)) return "Faridabad";
    return normalizeFocusCity(city);
  }
  const listedCity = v => directoryCity(v.city) || clean(v.city) || directoryCity(v.area);
  let lastFacetScope;
  function renderFilterChoices(scoped){
    const maps={type:new Map(),location:new Map(),food:new Map(),occasion:new Map(),capacity:new Map(),budget:new Map(),more:new Map()},inc=(m,k)=>{if(k)m.set(k,(m.get(k)||0)+1)};
    scoped.forEach(v=>{inc(maps.type,clean(v.venue_type)||"Venue");inc(maps.location,clean(v.city));inc(maps.location,clean(v.area));eventTypes(v).forEach(e=>inc(maps.occasion,e));inc(maps.capacity,capBucket(Number(v.capacity_max||v.capacity_min||0)));if(v.food_veg)inc(maps.food,"Vegetarian");if(v.food_non_veg)inc(maps.food,"Non-Vegetarian");if(v.parking_available)inc(maps.more,"Parking");if(v.rooms_available)inc(maps.more,"Rooms");if(v.catering_available)inc(maps.more,"Catering");if(v.decoration_available)inc(maps.more,"Decoration");const p=Number(v.price_min_per_person||0);if(p)inc(maps.budget,budgetLabel(p))});
    const ordered=(cat,map)=>cat==="capacity"?CAPACITY_ORDER.filter(x=>map.has(x)).map(x=>[x,map.get(x)]):cat==="budget"?BUDGET_ORDER.filter(x=>map.has(x)).map(x=>[x,map.get(x)]):cat==="food"?["Vegetarian","Non-Vegetarian"].filter(x=>map.has(x)).map(x=>[x,map.get(x)]):[...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true,sensitivity:"base"}));
    const box=(title,cat,searchable=false)=>`<section class="smv-filter-box"><div class="smv-filter-title">${title}</div>${searchable?`<input class="smv-filter-subsearch" data-filter-search="${cat}" placeholder="Search ${title.toLowerCase()}">`:""}<div class="smv-filter-list" data-list="${cat}">${choice("All","",scoped.length,cat)}${ordered(cat,maps[cat]).map(([x,c])=>choice(x,x,c,cat)).join("")}</div></section>`;
    ["Wedding","Engagement","Reception","Birthday","Anniversary","Corporate Event","Party"].forEach(e=>{if(!maps.occasion.has(e))maps.occasion.set(e,0)});
    const clearZone=position=>`<div class="smv-filter-clear-zone ${position}"><button type="button" class="smv-filter-clear-btn" data-clear-filters>Clear All Filters</button></div>`;
    shell.innerHTML='<div class="smv-filter-mobile-head"><strong>Refine Venues</strong><button type="button" id="smvMobileFilterDone">Done</button></div>'+clearZone("top")+box("VENUES","type")+box("LOCATION","location",true)+box("MEAL / FOOD","food")+box("OCCASION","occasion",true)+'<p class="smv-filter-note">Counts show venue-listed event support. A zero means support has not been confirmed in current listings.</p>'+box("VENUE CAPACITY","capacity")+box("BUDGET / PERSON","budget")+box("MORE FILTERS","more")+clearZone("bottom");
    shell.querySelector("#smvMobileFilterDone")?.addEventListener("click",()=>window.smvCloseMobileVenueFilters?.());
  }

  function buildFilters(){
    shell.addEventListener("click",e=>{if(e.target.closest("[data-clear-filters]")){clearAll();return}const b=e.target.closest(".smv-filter-choice");if(!b)return;state[b.dataset.category]=b.dataset.value||"";render()});
    shell.addEventListener("input",e=>{const i=e.target.closest("[data-filter-search]");if(!i)return;const t=normal(i.value),cat=i.dataset.filterSearch;shell.querySelectorAll(`[data-list="${cat}"] .smv-filter-choice`).forEach(b=>b.style.display=!t||normal(b.textContent).includes(t)?"":"none")});
    const city=document.getElementById("smvBrowseCity");city.innerHTML='<option value="">All locations</option><option value="Delhi">Delhi</option><option value="Gurgaon">Gurgaon</option><option value="Noida">Noida</option><option value="Faridabad">Faridabad</option>';if (savedOnly) city.options[0].textContent = "All saved locations";
    for (const label of new Set(venues.map(listedCity).filter(Boolean))) if (![...city.options].some(o => o.value === label)) city.add(new Option(label,label));
    if(state.city){const normalized=directoryCity(state.city)||state.city;if(normalized)city.value=normalized}
    document.getElementById("smvBrowseSearch").value=state.q;
    document.getElementById("smvBrowseSort").value=state.sort;
    document.getElementById("smvBrowseFind")?.addEventListener("click",()=>{state.q=normal(document.getElementById("smvBrowseSearch")?.value);state.city=clean(document.getElementById("smvBrowseCity")?.value);state.sort=clean(document.getElementById("smvBrowseSort")?.value)||"recommended";render()});
    document.getElementById("smvBrowseSearch")?.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();document.getElementById("smvBrowseFind")?.click()}});document.getElementById("smvBrowseCity")?.addEventListener("change",()=>{state.city=clean(document.getElementById("smvBrowseCity")?.value);render()});document.getElementById("smvBrowseSort")?.addEventListener("change",()=>{state.sort=clean(document.getElementById("smvBrowseSort")?.value);render()});
  }

  function searchWords(value) {
    return normal(value).replace(/\b(?:gurugram|ggn)\b/g, "gurgaon").replace(/\bsec(?:tor)?[.\s-]*(?=\d)/g, "sector ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  }
  function matches(v){const location=[clean(v.area),clean(v.city)].filter(Boolean);const hay=[clean(v.venue_name),clean(v.venue_type),...location,eventTypes(v).join(" "),features(v).join(" ")].join(" ");const searchable=searchWords(hay);const terms=searchWords(state.q).split(/\s+/).filter(Boolean);if(terms.length&&!terms.every(term=>/^\d+$/.test(term)?searchable.split(" ").includes(term):searchable.includes(term)))return false;if(state.type&&clean(v.venue_type)!==state.type)return false;if(state.location&&!location.some(x=>normal(x)===normal(state.location)))return false;if((state.food==="Vegetarian"||/^veg(etarian)?$/.test(state.q))&&v.food_veg!==true)return false;if(state.food==="Non-Vegetarian"&&v.food_non_veg!==true)return false;const listedEvents=eventTypes(v);if(state.occasion&&listedEvents.length&&!listedEvents.some(e=>normal(e).includes(normal(state.occasion))||normal(state.occasion).includes(normal(e))))return false;const knownCapacity=Number(v.capacity_max||v.capacity_min||0);if(state.capacity&&knownCapacity&&capBucket(knownCapacity)!==state.capacity)return false;if(state.budget){const p=Number(v.price_min_per_person||0);if(p&&budgetLabel(p)!==state.budget)return false}if(state.more==="Parking"&&v.parking_available===false)return false;if(state.more==="Rooms"&&v.rooms_available===false)return false;if(state.more==="Catering"&&v.catering_available===false)return false;if(state.more==="Decoration"&&v.decoration_available===false)return false;return true}

  function render(){
    syncSearchUrl();
    window.SMVVendorContext={city:state.city,event:state.occasion};
    window.dispatchEvent(new CustomEvent('smv:vendor-context'));
    const collection = savedOnly ? venues.filter(v => shortlist.includes(String(v.id))) : venues;
    const scoped = state.city ? collection.filter(v => normal(listedCity(v)) === normal(directoryCity(state.city) || state.city)) : collection;
    const facetScope = savedOnly ? JSON.stringify([state.city, shortlist]) : state.city;
    if (lastFacetScope !== facetScope) {
      renderFilterChoices(scoped);
      lastFacetScope = facetScope;
      const label = document.querySelector("#directory-intro .occasion-location");
      if (label) label.textContent = state.city || (savedOnly ? "Saved on this device" : "All locations");
    }
    let rows=scoped.filter(matches);if(state.sort==="price-low")rows.sort((a,b)=>(Number(a.price_min_per_person)||999999)-(Number(b.price_min_per_person)||999999));else if(state.sort==="capacity-high")rows.sort((a,b)=>Number(b.capacity_max||b.capacity_min||0)-Number(a.capacity_max||a.capacity_min||0));else if(state.sort==="name")rows.sort((a,b)=>clean(a.venue_name).localeCompare(clean(b.venue_name)));else rows.sort((a,b)=>{const completeness=v=>(v.cover_image_url?2:0)+(v.capacity_max?2:0)+(v.price_min_per_person?2:0)+(eventTypes(v).length?1:0)+(v.description?1:0)+(v.area?1:0);return completeness(b)-completeness(a)||(Number(Boolean(b.featured))-Number(Boolean(a.featured)))||clean(a.venue_name).localeCompare(clean(b.venue_name))});
    let bar=document.querySelector(".smv-result-bar");if(!bar){bar=document.createElement("div");bar.className="smv-result-bar";grid.parentNode.insertBefore(bar,grid)}const active=[["q","Search",state.q],["city","City",state.city],["type","Venue",state.type],["location","Area",state.location],["occasion","Occasion",state.occasion],["capacity","Guests",state.capacity],["budget","Budget",state.budget],["food","Food",state.food],["more","Facility",state.more]].filter(x=>Boolean(x[2]));bar.innerHTML=`<div><span><strong>${rows.length}</strong> of ${scoped.length} verified venues shown</span>${active.length?`<div class="smv-active-chips" aria-label="Active filters">${active.map(([key,label,value])=>`<button type="button" class="smv-active-chip" data-remove-filter="${key}" aria-label="Remove ${label} filter">${label}: ${escapeHtml(value)} ×</button>`).join("")}</div>`:""}</div><button class="smv-clear" type="button">Clear All Filters</button>`;bar.querySelector(".smv-clear")?.addEventListener("click",clearAll);bar.querySelectorAll("[data-remove-filter]").forEach(b=>b.addEventListener("click",()=>{state[b.dataset.removeFilter]="";if(b.dataset.removeFilter==="city"){const c=document.getElementById("smvBrowseCity");if(c)c.value=""}if(b.dataset.removeFilter==="q"){const q=document.getElementById("smvBrowseSearch");if(q)q.value=""}render()}));
    shell.querySelectorAll(".smv-filter-choice").forEach(b=>b.classList.toggle("active",state[b.dataset.category]===b.dataset.value));
    const activeFilterCount=["type","location","food","occasion","capacity","budget","more"].filter(k=>Boolean(state[k])).length;
    const mobileCount=document.getElementById("smvMobileFilterCount");
    if(mobileCount)mobileCount.textContent=activeFilterCount+" active";
    const mobileResults=document.getElementById("smvMobileResultCount");
    if(mobileResults)mobileResults.textContent=rows.length+" venue"+(rows.length===1?"":"s");
    let empty=document.querySelector(".smv-empty");if(!empty){empty=document.createElement("section");empty.className="smv-empty";empty.setAttribute("role","status");empty.setAttribute("aria-live","polite");grid.after(empty)}if (savedOnly && !collection.length) {
      empty.innerHTML = '<h2>Your shortlist is empty</h2><p>Tap the heart on a venue to save it here.</p><a href="venues.html">Explore venues →</a>';
    } else {
      empty.innerHTML=(state.occasion?"No venues currently list confirmed support for this event type.":"No venues match all the selected filters.")+'<br><a href="/#enquiry">Ask SMV to help find a suitable venue</a><button type="button" data-empty-clear>Clear all filters</button>';
    }if(!empty.dataset.clearBound){empty.addEventListener("click",e=>{if(e.target.closest("[data-empty-clear]"))clearAll()});empty.dataset.clearBound="1"}empty.style.display=rows.length?"none":"block";
    grid.innerHTML=rows.map((v,cardIndex)=>{const fit=fitReasons(v),id=String(v.id||""),href=`venue.html?id=${encodeURIComponent(id)}&pv=20260922-stable3`,cover=safeUrl(v.cover_image_url),mapUrl=safeUrl(v.google_maps_url),name=clean(v.venue_name)||"Venue Partner",loc=escapeHtml(publicLocation(v)),feat=features(v),short=shortlist.includes(id),comp=compare.includes(id),detailFields=[Boolean(safeUrl(v.cover_image_url)),Boolean(clean(v.area)||clean(v.city)),Boolean(clean(v.venue_type)),Boolean(clean(v.description)),Boolean(Number(v.capacity_max||v.capacity_min)),Boolean(Number(v.price_min_per_person||v.price_max_per_person)),Boolean(eventTypes(v).length),Boolean(feat.length)],completeness=detailFields.filter(Boolean).length,signals=[Number(v.capacity_max||v.capacity_min)>0?"Capacity shared":"",Number(v.price_min_per_person||v.price_max_per_person)>0?"Price guidance shared":"",eventTypes(v).length?"Event types listed":"",feat.length?"Facilities listed":""].filter(Boolean).slice(0,3);return `<article class="venue-card" data-profile-url="${escapeHtml(href)}" tabindex="0"><div class="venue-card-media">${cover?`<img src="${escapeHtml(cover)}" alt="${escapeHtml(name)} venue" loading="${cardIndex<2?'eager':'lazy'}" fetchpriority="${cardIndex===0?'high':'auto'}" decoding="async" onerror="this.onerror=null;this.style.display='none';this.parentElement.classList.add('has-image-error')">`:'<div class="venue-card-image-fallback">🏨</div>'}<div class="venue-card-top"><span class="venue-type">${escapeHtml(v.venue_type||"Venue")}</span><span class="verified" title="SMV has reviewed the partner/listing information for publication. This is not a guarantee of venue quality, availability or pricing.">✓ Verified</span></div></div><div class="venue-card-body"><h2>${escapeHtml(name)}</h2><p class="venue-location">⌖ ${loc}</p><div class="venue-facts"><div class="venue-fact"><small>CAPACITY</small>${escapeHtml(capacityText(v))}</div><div class="venue-fact"><small>PRICE GUIDANCE</small>${escapeHtml(priceText(v))}</div></div><div class="smv-card-data-coverage" aria-label="Information available">${`<span class="smv-card-data-label">LISTING DETAILS · ${completeness}/8 PROVIDED</span>`}${signals.length?signals.map(x=>`<span>${escapeHtml(x)}</span>`).join(""):"<span>Ask SMV to confirm missing details</span>"}</div><div class="venue-feature-list">${feat.length?feat.slice(0,5).map(x=>`<span>✓ ${escapeHtml(x)}</span>`).join(""):"<span>Details on request</span>"}</div><p class="smv-fit-note"><b>Why it fits:</b> ${escapeHtml(fit)}</p><p class="venue-description">${escapeHtml(clean(v.description).slice(0,150)||"Ask our team for availability, packages and venue details.")}</p><div class="venue-actions"><a class="button button-primary" href="${href}">View Venue</a><a class="button button-secondary" href="${href}&quote=1">Check Availability</a>${mapUrl?`<a class="button button-secondary smv-public-map" href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer">View Map</a>`:""}<a class="button button-secondary smv-public-call" href="tel:+918368322256" aria-label="Call Select My Venue at 8368322256">Call 8368322256</a></div><div class="smv-venue-tools"><button class="smv-tool-btn ${short?"active":""}" data-shortlist="${escapeHtml(id)}" type="button">${short?"✓ Shortlisted":"♡ Shortlist"}</button><button class="smv-tool-btn ${comp?"active":""}" data-compare="${escapeHtml(id)}" type="button">${comp?"✓ Comparing":"Compare"}</button></div></div></article>`}).join("");updateBar()
  }

  function updateBar(){let bar=document.getElementById("smvMarketBar");if(!bar){bar=document.createElement("div");bar.id="smvMarketBar";bar.className="smv-market-bar";document.body.appendChild(bar)}const selected=[...new Set([...shortlist,...compare])];bar.hidden=!selected.length;const shareRows=shortlist.map(id=>venues.find(v=>String(v.id)===id)).filter(Boolean);const shareText="My Select My Venue shortlist:\n"+shareRows.map(v=>`${clean(v.venue_name)} — ${publicLocation(v)}\n${location.origin}/venue.html?id=${encodeURIComponent(v.id)}`).join("\n\n");const shareHref="https://wa.me/?text="+encodeURIComponent(shareText);bar.innerHTML=`<strong>${selected.length} venue${selected.length===1?"":"s"} selected</strong><div><a href="${shareRows.length?shareHref:"#"}" target="_blank" rel="noopener noreferrer" class="smv-share-shortlist" ${shareRows.length?"":"hidden"}>Share shortlist</a><button id="smvCompareBtn" type="button" ${compare.filter(id=>venues.some(v=>String(v.id)===id)).length<2?"disabled":""}>Compare (${compare.length}/3)</button><button class="primary" id="smvClearSelected" type="button">Clear</button></div>`;bar.querySelector(".smv-share-shortlist")?.addEventListener("click",e=>{if(!shareRows.length)e.preventDefault();else track("share_venue_shortlist",{venue_count:shareRows.length})});bar.querySelector("#smvCompareBtn")?.addEventListener("click",openCompare);bar.querySelector("#smvClearSelected")?.addEventListener("click",()=>{shortlist=[];compare=[];saveIds(SHORTLIST_KEY,shortlist);saveIds(COMPARE_KEY,compare);render()})}
  function openCompare() {
    const rows = compare.map(id => venues.find(v => String(v.id) === id)).filter(Boolean);
    if (rows.length < 2) return;
    track("compare_venues", {venue_count:rows.length});
    const dialog = document.createElement("dialog");
    dialog.id = "smvCompareOverlay";
    dialog.className = "venue-compare-dialog";
    dialog.setAttribute("aria-labelledby", "compare-title");
    const candidates = rows.map(v => ({
      name: clean(v.venue_name) || "Venue", location: publicLocation(v), type: clean(v.venue_type),
      capacity: capacityText(v), price: priceText(v), facilities: features(v).join(" · ") || "On request"
    }));
    const cards = candidates.map((v, i) => {
      const url = "venue.html?id=" + encodeURIComponent(rows[i].id);
      return `<article><h3><a href="${url}">${escapeHtml(v.name)}</a></h3><p>${escapeHtml(v.location)}</p>
        <dl><dt>Guest capacity</dt><dd>${escapeHtml(v.capacity)}</dd><dt>Price per person</dt><dd>${escapeHtml(v.price)}</dd>
        <dt>Venue type</dt><dd>${escapeHtml(v.type || "On request")}</dd><dt>Food &amp; facilities</dt><dd>${escapeHtml(v.facilities)}</dd></dl>
        <a href="${url}&amp;quote=1">Check availability →</a></article>`;
    });
    dialog.innerHTML = `<header><h2 id="compare-title">Compare your venues</h2><button type="button" class="smv-close" aria-label="Close comparison">×</button></header>
      <div class="compare-venues">${cards.join("")}</div><button type="button" data-compare-advice>Compare these venues with AI</button>`;
    dialog.querySelector(".smv-close").onclick = () => dialog.close();
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.querySelector("[data-compare-advice]").onclick = () => {
      dialog.close();
      document.dispatchEvent(new CustomEvent("smv:comparison-advice", { detail: candidates }));
    };
    dialog.addEventListener("close", () => dialog.remove(), {once:true});
    document.body.appendChild(dialog);
    dialog.showModal();
  }

  grid?.addEventListener("click",e=>{const s=e.target.closest("[data-shortlist]");if(s){e.preventDefault();e.stopPropagation();const id=s.dataset.shortlist,adding=!shortlist.includes(id);shortlist=adding?[...shortlist,id].slice(-8):shortlist.filter(x=>x!==id);saveIds(SHORTLIST_KEY,shortlist);track(adding?"shortlist_add":"shortlist_remove",{venue_id:id});render();return}const c=e.target.closest("[data-compare]");if(c){e.preventDefault();e.stopPropagation();const id=c.dataset.compare,adding=!compare.includes(id);if(!adding)compare=compare.filter(x=>x!==id);else if(compare.length<3)compare.push(id);else{alert("Compare supports up to 3 venues.");return}saveIds(COMPARE_KEY,compare);track(adding?"compare_add":"compare_remove",{venue_id:id});render();return}const availability=e.target.closest('a[href*="quote=1"]');if(availability)track("check_availability_click",{venue_url:availability.getAttribute("href")});if(e.target.closest("a,button,input,select,textarea,label"))return;const card=e.target.closest(".venue-card[data-profile-url]");if(card){track("venue_card_open",{venue_url:card.dataset.profileUrl});location.href=card.dataset.profileUrl}});

  function includeProfileComparison() {
    const id = params.get("compare");
    if (!id || !venues.some(venue => String(venue.id) === id)) return;
    if (!compare.includes(id)) {
      if (compare.length < 3) {
        compare.push(id);
        saveIds(COMPARE_KEY, compare);
      } else {
        const notice = document.createElement("p");
        notice.setAttribute("role", "status");
        notice.textContent = "Three venues are already selected. Remove one to compare another venue.";
        grid.before(notice);
      }
    }
    const url = new URL(location.href);
    url.searchParams.delete("compare");
    history.replaceState(history.state, "", url);
  }

  async function load(){installStyles();installTopSearch();installMobileFilterUi();if(!grid||!shell){return}if(!client){grid.innerHTML='<div class="state-card"><h2>Venue search is temporarily unavailable</h2><p>Please refresh once or use the enquiry form while we reconnect the venue directory.</p></div>';return}const fallbackQuery=()=>client.from("venues").select("id,venue_name,venue_type,description,city,area,capacity_min,capacity_max,price_min_per_person,price_max_per_person,food_veg,food_non_veg,parking_available,rooms_available,catering_available,decoration_available,cover_image_url,google_maps_url,featured,event_types,venue_status,verification_status,public_listing_enabled,plan_status,plan_expires_at").eq("venue_status","approved").eq("verification_status","verified").eq("public_listing_enabled",true).order("featured",{ascending:false}).order("venue_name",{ascending:true});
    let r;
    try{
      r=await Promise.race([
        Promise.resolve(window.smvDirectoryReady).then(result=>result||client.rpc("smv_public_venues")),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error("Venue directory request timed out")),12000))
      ]);
    }catch(error){
      console.warn("Public venue RPC unavailable; trying approved public listings fallback:",error);
      r=await fallbackQuery();
    }
    if(r.error){
      console.warn("Public venue RPC returned an error; trying approved public listings fallback:",r.error);
      r=await fallbackQuery();
    }if(r.error){console.error("Venue directory load failed:",r.error);grid.innerHTML='<div class="state-card"><h2>Venue listings are temporarily unavailable</h2><p>Please refresh the page. You can still send an enquiry and our team will help you find a venue.</p><button type="button" class="button button-primary" onclick="location.reload()">Try Again</button></div>';return}venues=(Array.isArray(r.data)?r.data:[]).map(x=>x?.venue||x).filter(Boolean).filter(isEligiblePublicVenue);try{includeProfileComparison();buildFilters();render()}catch(error){console.error("Venue render error:",error);state.q="";state.city="";state.type="";state.location="";state.food="";state.occasion="";state.capacity="";state.budget="";state.more="";state.sort="recommended";try{render()}catch(secondError){console.error("Venue fallback render error:",secondError);grid.innerHTML='<div class="state-card"><h2>We could not apply those filters</h2><p><a href="venues.html">Show all venues</a> or change the search filters.</p></div>'}}}
  if (savedOnly) {
    document.title = "Your venue shortlist | Select My Venue";
    const intro = document.querySelector("#directory-intro");
    intro.querySelector(".occasion-location").textContent = "Saved on this device";
    intro.querySelector("h1").textContent = "Your venue shortlist.";
    intro.querySelector(":scope > p:last-of-type").innerHTML = 'Revisit your saved venues and compare up to three. <a href="venues.html">Browse all venues →</a>';
  }
  function restoreSelections() {
    shortlist = readIds(SHORTLIST_KEY);
    compare = readIds(COMPARE_KEY).slice(0, 3);
    if (lastFacetScope !== undefined) render();
  }
  window.addEventListener("storage", event => {
    if ([SHORTLIST_KEY, COMPARE_KEY, null].includes(event.key)) restoreSelections();
  });
  window.addEventListener("pageshow", event => { if (event.persisted) restoreSelections(); });
  load();
})();
