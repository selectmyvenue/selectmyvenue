(function(){
  "use strict";
  const SUPABASE_URL="https://uajqwyoqbbswkfiwosyw.supabase.co";
  const SUPABASE_ANON_KEY="sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7";
  const isEligiblePublicVenue=v=>{if(!v)return false;const status=String(v.venue_status||"approved").toLowerCase();const verification=String(v.verification_status||"verified").toLowerCase();const listing=v.public_listing_enabled!==false;return status==="approved"&&verification==="verified"&&listing};
  const isFocusMarket=v=>{const city=String(v?.city||"").toLowerCase(),area=String(v?.area||"").toLowerCase();return /gurgaon|gurugram/.test(city)||/gurgaon|gurugram/.test(area)||/delhi|new delhi/.test(city)||/delhi/.test(area)};
  const SUCCESS_TEXT="Requirement received! Thank you for choosing Select My Venue. Our venue team will review your event details and contact you as soon as possible during support hours.";
  const clean=v=>String(v==null?"":v).replace(/<[^>]+>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/\s+/g," ").trim();
  const normal=v=>clean(v).toLowerCase();
  const escapeHtml=v=>String(v??"").replace(/[&<>'\"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'\"':"&quot;"})[c]);
  const eventTypes=item=>{const raw=item.event_types||item.events||item.suitable_events||[];return Array.isArray(raw)?raw.map(String).map(clean).filter(Boolean):String(raw||"").split(/[,|]/).map(clean).filter(Boolean)};

  const earlyGrid=document.getElementById("homeVenueGrid");
  if(earlyGrid)earlyGrid.dataset.smartFiltersInstalled="1";
  function onReady(fn){if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",fn,{once:true});else fn();}

  function ensurePerformanceCss(){
    let link=document.getElementById("smvPerformanceStability");
    if(!link){link=document.createElement("link");link.id="smvPerformanceStability";link.rel="stylesheet";document.head.appendChild(link)}
    link.href="performance-stability.css?v=20260914-marketplace-filters-5";
  }

  function installLuxuryPolish(){
    if(document.getElementById("smvLuxuryPolish"))return;
    const s=document.createElement("style");s.id="smvLuxuryPolish";s.textContent=`
      .contact-section{position:relative}.contact-card{border:1px solid rgba(235,199,102,.26)!important;background:linear-gradient(145deg,#0a3933 0%,#062924 62%,#031b18 100%)!important;box-shadow:0 14px 34px rgba(0,0,0,.20),inset 0 1px 0 rgba(255,255,255,.04)!important}.contact-card:hover{border-color:rgba(245,211,119,.62)!important;box-shadow:0 20px 46px rgba(0,0,0,.28),0 0 0 1px rgba(218,181,83,.08)!important}.contact-card b{color:#f3d27b!important;background:linear-gradient(145deg,rgba(245,211,119,.16),rgba(45,210,189,.08))!important;border:1px solid rgba(245,211,119,.24)!important}.contact-card strong{color:#fff3cf!important}.contact-card span{color:#c7ded9!important}.contact-card small{color:#d1b96f!important}
      .site-footer{border-top:1px solid rgba(235,199,102,.28)!important;background:linear-gradient(180deg,#041e1b 0%,#021412 55%,#010c0b 100%)!important;box-shadow:inset 0 1px 0 rgba(243,205,105,.05)!important}.site-footer .footer-link-group h4{color:#f3d27b!important}.site-footer .footer-link-group a{color:#a8c7c1!important}.site-footer .footer-link-group a:hover{color:#ffe39a!important}.site-footer .footer-bottom{border-top-color:rgba(235,199,102,.18)!important;color:#89aaa4!important}.footer-final-logo img{opacity:.9!important;filter:drop-shadow(0 8px 20px rgba(0,0,0,.28))}
    `;document.head.appendChild(s)
  }

  function isHumanName(value){const name=clean(value);return name.length>=2&&name.length<=80&&!/\d/.test(name)&&/[A-Za-z\u00C0-\u024F\u0900-\u097F]{2}/u.test(name.replace(/\s/g,""))&&/^[A-Za-z\u00C0-\u024F\u0900-\u097F .'-]+$/u.test(name)}
  function validMobile(value){const m=clean(value).replace(/\D/g,"").slice(-10);return /^[6-9]\d{9}$/.test(m)&&!/^(\d)\1{9}$/.test(m)}
  function addHoneypot(form){if(!form||form.elements?._smv_company_website)return;const f=document.createElement("input");f.type="text";f.name="_smv_company_website";f.tabIndex=-1;f.autocomplete="off";f.setAttribute("aria-hidden","true");f.style.cssText="position:absolute;left:-10000px;width:1px;height:1px;opacity:0;pointer-events:none";form.appendChild(f)}
  function installFormGuards(){const prep=()=>{addHoneypot(document.getElementById("customerEnquiryForm"));document.querySelectorAll("form").forEach(f=>{if(f.querySelector("#smvPopupName,#popupCustomerName"))addHoneypot(f)})};prep();new MutationObserver(prep).observe(document.body,{childList:true,subtree:true});document.addEventListener("submit",e=>{const form=e.target;if(!(form instanceof HTMLFormElement))return;const main=form.id==="customerEnquiryForm",name=main?document.getElementById("customerName"):form.querySelector("#smvPopupName,#popupCustomerName"),mobile=main?document.getElementById("customerMobile"):form.querySelector("#smvPopupMobile,#popupCustomerMobile");if(!main&&!name)return;if(clean(form.elements?._smv_company_website?.value)){e.preventDefault();e.stopImmediatePropagation();return}if(name&&!isHumanName(name.value)){e.preventDefault();e.stopImmediatePropagation();name.setCustomValidity("Please enter your real name using letters only.");name.reportValidity();name.focus();name.addEventListener("input",()=>name.setCustomValidity(""),{once:true});return}if(mobile&&!validMobile(mobile.value)){e.preventDefault();e.stopImmediatePropagation();mobile.setCustomValidity("Please enter a valid 10-digit Indian mobile number.");mobile.reportValidity();mobile.focus();mobile.addEventListener("input",()=>mobile.setCustomValidity(""),{once:true})}},true)}
  function ensureEmailField(){const form=document.getElementById("customerEnquiryForm");if(!form)return;const existing=document.getElementById("customerEmail");if(existing){const field=existing.closest(".field");if(field){field.hidden=false;field.style.display=""}return}const mobile=document.getElementById("customerMobile")?.closest(".field");if(!mobile)return;const field=document.createElement("div");field.className="field";field.innerHTML='<label for="customerEmail">EMAIL</label><input id="customerEmail" type="email" placeholder="your@email.com" autocomplete="email">';mobile.insertAdjacentElement("afterend",field)}
  function installMainEnquiryEnhancements(){const form=document.getElementById("customerEnquiryForm"),message=document.getElementById("customerEnquiryMessage");if(!form||!message||form.dataset.smvLeadFix==="1")return;form.dataset.smvLeadFix="1";const source=document.getElementById("leadSource");if(source)source.value="Website - Home page";new MutationObserver(()=>{if(message.className.includes("success")&&/thank you|received|submitted|success/i.test(message.textContent||"")){message.textContent=SUCCESS_TEXT;message.className="form-message success smv-front-success"}}).observe(message,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["class"]})}
  function installWhatsappCleanup(){const cleanUp=()=>{const x=document.querySelector(".floating-whatsapp");if(!x)return;x.querySelectorAll(".floating-whatsapp-text").forEach(n=>n.remove());x.setAttribute("aria-label","Chat with Select My Venue on WhatsApp");x.title="WhatsApp"};cleanUp();new MutationObserver(cleanUp).observe(document.body,{childList:true,subtree:true})}

  function marketplaceCss(){
    if(document.getElementById("smvHomeMarketplacePremiumStyles"))return;
    const s=document.createElement("style");s.id="smvHomeMarketplacePremiumStyles";s.textContent=`
      #featuredVenues .smv-home-filter-layout{display:grid!important;grid-template-columns:310px minmax(0,1fr)!important;gap:22px!important;align-items:start!important}
      #featuredVenues .smv-home-filter-panel{position:sticky!important;top:92px!important;max-height:none!important;overflow:visible!important;padding:0!important;border:1px solid rgba(88,221,202,.22)!important;border-radius:20px!important;background:linear-gradient(180deg,#0a3832,#062722 62%,#041c19)!important;box-shadow:0 20px 48px rgba(0,0,0,.27),inset 0 1px 0 rgba(255,255,255,.035)!important;color:#e1f4f0!important}
      #featuredVenues .smv-filter-clear-zone{padding:12px;border-bottom:1px solid rgba(255,255,255,.07)}#featuredVenues .smv-filter-clear-zone.bottom{border-top:1px solid rgba(255,255,255,.07);border-bottom:0}
      #featuredVenues .smv-filter-clear-btn{width:100%;min-height:38px;border:1px solid rgba(241,205,109,.34);border-radius:10px;background:linear-gradient(135deg,rgba(243,210,123,.14),rgba(243,200,75,.07));color:#f4d77f;font:inherit;font-size:11px;font-weight:950;cursor:pointer}
      #featuredVenues .smv-filter-box{padding:0 14px 14px;border-bottom:1px solid rgba(255,255,255,.07)}#featuredVenues .smv-filter-box:last-of-type{border-bottom:0}
      #featuredVenues .smv-filter-title{margin:0 -14px 11px;padding:11px 14px;background:linear-gradient(90deg,#116458,#0a403a);color:#f4d986;font-size:11.5px;font-weight:950;letter-spacing:.11em;text-transform:uppercase}
      #featuredVenues .smv-filter-list{display:grid;gap:4px}
      #featuredVenues .smv-filter-choice{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:34px;padding:5px 8px;border:1px solid transparent;border-radius:9px;background:transparent;color:#d3e8e4;font:inherit;font-size:12.5px;line-height:1.25;text-align:left;cursor:pointer}
      #featuredVenues .smv-filter-choice:hover{background:rgba(76,214,194,.09);border-color:rgba(76,214,194,.14);color:#fff}#featuredVenues .smv-filter-choice.active{background:linear-gradient(90deg,rgba(45,204,181,.2),rgba(45,204,181,.08));border-color:rgba(69,220,197,.3);color:#79f1de;font-weight:950}
      #featuredVenues .smv-filter-choice b{color:#efd27b;font-size:11px;font-weight:900}
      #featuredVenues .smv-filter-subsearch{width:100%;height:39px;margin:0 0 9px;padding:0 10px;border:1px solid rgba(91,218,200,.2);border-radius:9px;background:#073b35;color:#f2fffc;font:inherit;font-size:12px;outline:none}#featuredVenues .smv-filter-subsearch::placeholder{color:#8eb8b0}
      #featuredVenues .smv-home-result-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:11px;padding:11px 14px;border:1px solid rgba(94,226,207,.15);border-radius:12px;background:linear-gradient(135deg,rgba(17,74,66,.62),rgba(7,43,39,.68));color:#c9dfda;font-size:12px;font-weight:850}#featuredVenues .smv-home-result-bar strong{color:#f5d986}
      #featuredVenues .smv-home-clear-all{min-height:35px;padding:0 11px;border:1px solid rgba(235,199,101,.3);border-radius:9px;background:rgba(235,199,101,.08);color:#f3d47c;font:inherit;font-size:11px;font-weight:950;cursor:pointer}
      #featuredVenues .smv-home-no-results{display:none;padding:26px;border:1px dashed rgba(94,226,207,.22);border-radius:15px;color:#9bbdb7;text-align:center;font-weight:850}
      #featuredVenues .smv-home-market-search,#featuredVenues .smv-home-filter-toggle,#featuredVenues .smv-home-market-filter-toggle{display:none!important}#featuredVenues .home-venue-card[hidden]{display:none!important}
      @media(max-width:980px){#featuredVenues .smv-home-filter-layout{grid-template-columns:1fr!important}#featuredVenues .smv-home-filter-panel{position:static!important}#featuredVenues .smv-filter-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:620px){#featuredVenues .smv-filter-list{grid-template-columns:1fr}#featuredVenues .smv-filter-choice{font-size:12px}}
      @media(max-width:620px){#featuredVenues .smv-home-market-filter-toggle{display:flex!important;align-items:center;justify-content:center;width:100%;min-height:44px;margin:0 0 12px;padding:10px 14px;border:1px solid rgba(243,210,123,.38);border-radius:12px;background:linear-gradient(135deg,#0d5148,#07352f);color:#f4d986;font:inherit;font-weight:900;cursor:pointer}#featuredVenues .smv-home-filter-panel{display:none!important}#featuredVenues .smv-home-filter-panel.open{display:block!important;margin:0 0 14px}}
    `;document.head.appendChild(s)
  }

  function capacityBucket(n){if(n<50)return"Less than 50";if(n<100)return"50–99";if(n<200)return"100–199";if(n<300)return"200–299";if(n<500)return"300–499";if(n<700)return"500–699";if(n<1000)return"700–999";return"1000+"}
  const CAPACITY_ORDER=["Less than 50","50–99","100–199","200–299","300–499","500–699","700–999","1000+"];
  const BUDGET_ORDER=["Up to ₹1,000","₹1,001–1,500","₹1,501–2,000","₹2,001–3,000","₹3,000+"];
  function createChoice(label,value,count,category){return `<button type="button" class="smv-filter-choice" data-category="${escapeHtml(category)}" data-value="${escapeHtml(value)}"><span>${escapeHtml(label)}</span><b>${count}</b></button>`}

  function buildMarketplace(rows){
    const section=document.getElementById("featuredVenues"),grid=document.getElementById("homeVenueGrid");if(!section||!grid)return;marketplaceCss();grid.dataset.smartFiltersInstalled="1";
    const legacyPanel=section.querySelector(".smv-home-filter-panel");if(legacyPanel)legacyPanel.remove();section.querySelectorAll(".smv-home-filter-toggle,.smv-home-market-search,.smv-home-market-filter-toggle").forEach(n=>n.remove());
    let layout=grid.closest(".smv-home-filter-layout"),results=grid.closest(".smv-home-results");if(!layout||!results){layout=document.createElement("div");layout.className="smv-home-filter-layout";results=document.createElement("div");results.className="smv-home-results";grid.parentNode.insertBefore(layout,grid);layout.appendChild(results);results.appendChild(grid)}
    const panel=document.createElement("aside");panel.className="smv-home-filter-panel";panel.id="smvHomeMarketplaceFilterPanel";layout.insertBefore(panel,results);
    const filterToggle=document.createElement("button");
    filterToggle.type="button";
    filterToggle.className="smv-home-market-filter-toggle";
    filterToggle.setAttribute("aria-expanded","false");
    filterToggle.setAttribute("aria-controls",panel.id);
    filterToggle.textContent="Filter venues";
    filterToggle.addEventListener("click",function(){
      const open=!panel.classList.contains("open");
      panel.classList.toggle("open",open);
      filterToggle.setAttribute("aria-expanded",String(open));
    });
    section.querySelector(".home-venues-heading-actions").prepend(filterToggle);
    const maps={type:new Map(),location:new Map(),food:new Map(),occasion:new Map(),capacity:new Map(),budget:new Map(),more:new Map()},inc=(m,k)=>{if(k)m.set(k,(m.get(k)||0)+1)};
    rows.forEach(v=>{inc(maps.type,clean(v.venue_type)||"Venue");inc(maps.location,clean(v.city));inc(maps.location,clean(v.area));eventTypes(v).forEach(e=>inc(maps.occasion,e));inc(maps.capacity,capacityBucket(Number(v.capacity_max||v.capacity_min||0)));if(v.food_veg)inc(maps.food,"Vegetarian");if(v.food_non_veg)inc(maps.food,"Non-Vegetarian");if(v.parking_available)inc(maps.more,"Parking");if(v.rooms_available)inc(maps.more,"Rooms");if(v.catering_available)inc(maps.more,"Catering");if(v.decoration_available)inc(maps.more,"Decoration");const p=Number(v.price_min_per_person||0);if(p)inc(maps.budget,p<=1000?BUDGET_ORDER[0]:p<=1500?BUDGET_ORDER[1]:p<=2000?BUDGET_ORDER[2]:p<=3000?BUDGET_ORDER[3]:BUDGET_ORDER[4])});
    const ordered=(cat,map)=>{if(cat==="capacity")return CAPACITY_ORDER.filter(x=>map.has(x)).map(x=>[x,map.get(x)]);if(cat==="budget")return BUDGET_ORDER.filter(x=>map.has(x)).map(x=>[x,map.get(x)]);if(cat==="food")return ["Vegetarian","Non-Vegetarian"].filter(x=>map.has(x)).map(x=>[x,map.get(x)]);return [...map.entries()].sort((a,b)=>a[0].localeCompare(b[0],undefined,{numeric:true,sensitivity:"base"}))};
    const box=(title,cat,searchable=false)=>`<section class="smv-filter-box"><div class="smv-filter-title">${escapeHtml(title)}</div>${searchable?`<input class="smv-filter-subsearch" data-filter-search="${cat}" placeholder="Search ${title.toLowerCase()}">`:""}<div class="smv-filter-list" data-list="${cat}">${createChoice("All","",rows.length,cat)}${ordered(cat,maps[cat]).map(([x,c])=>createChoice(x,x,c,cat)).join("")}</div></section>`;
    const clearZone=position=>`<div class="smv-filter-clear-zone ${position}"><button type="button" class="smv-filter-clear-btn" data-clear-filters>Clear All Filters</button></div>`;
    panel.innerHTML=clearZone("top")+box("VENUES","type")+box("LOCATION","location",true)+box("MEAL / FOOD","food")+box("OCCASION","occasion",true)+box("VENUE CAPACITY","capacity")+box("BUDGET / PERSON","budget")+box("MORE FILTERS","more")+clearZone("bottom");
    let resultBar=results.querySelector(".smv-home-result-bar");if(!resultBar){resultBar=document.createElement("div");resultBar.className="smv-home-result-bar";results.insertBefore(resultBar,grid)}
    let empty=results.querySelector(".smv-home-no-results");if(!empty){empty=document.createElement("div");empty.className="smv-home-no-results";empty.textContent="No matching venues found. Try another filter or clear all filters.";results.appendChild(empty)}
    const state={type:"",location:"",food:"",occasion:"",capacity:"",budget:"",more:""};
    const matches=v=>{if(state.type&&clean(v.venue_type)!==state.type)return false;if(state.location&&![clean(v.city),clean(v.area)].some(x=>normal(x)===normal(state.location)))return false;if(state.food==="Vegetarian"&&v.food_veg!==true)return false;if(state.food==="Non-Vegetarian"&&v.food_non_veg!==true)return false;if(state.occasion&&!eventTypes(v).some(e=>normal(e).includes(normal(state.occasion))||normal(state.occasion).includes(normal(e))))return false;if(state.capacity&&capacityBucket(Number(v.capacity_max||v.capacity_min||0))!==state.capacity)return false;if(state.budget){const p=Number(v.price_min_per_person||0),label=p<=1000?BUDGET_ORDER[0]:p<=1500?BUDGET_ORDER[1]:p<=2000?BUDGET_ORDER[2]:p<=3000?BUDGET_ORDER[3]:BUDGET_ORDER[4];if(!p||label!==state.budget)return false}if(state.more==="Parking"&&v.parking_available!==true)return false;if(state.more==="Rooms"&&v.rooms_available!==true)return false;if(state.more==="Catering"&&v.catering_available!==true)return false;if(state.more==="Decoration"&&v.decoration_available!==true)return false;return true};
    const batchSize = 3;
    let limit = batchSize;
    const cards = [...grid.querySelectorAll(".home-venue-card")];
    const byId = new Map(rows.map(venue => [String(venue.id), venue]));
    const more = document.createElement("button");
    more.type = "button";
    more.className = "smv-home-more-venues";
    more.setAttribute("aria-controls", grid.id);
    more.textContent = "Show more venues";
    grid.after(more);

    const count = document.createElement("span");
    count.setAttribute("role", "status");
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "smv-home-clear-all";
    reset.textContent = "Clear filters";
    resultBar.replaceChildren(count, reset);

    function apply() {
      let remaining = 0;
      for (const card of cards) {
        const venue = byId.get(card.dataset.venueId);
        const match = venue && matches(venue);
        if (match) remaining++;
        card.hidden = !match || remaining > limit;
      }
      const shown = Math.min(remaining, limit);
      count.textContent = remaining ? `Showing ${shown} of ${remaining} venues` : "0 venues";
      more.hidden = shown === remaining;
      reset.hidden = !Object.values(state).some(Boolean);
      empty.style.display = remaining ? "none" : "block";
      panel.querySelectorAll(".smv-filter-choice").forEach(button => {
        const active = state[button.dataset.category] === button.dataset.value;
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
      });
    }
    function clearAll() {
      Object.keys(state).forEach(key => state[key] = "");
      panel.querySelectorAll("[data-filter-search]").forEach(input => input.value = "");
      panel.querySelectorAll(".smv-filter-choice").forEach(button => button.style.display = "");
      limit = batchSize;
      apply();
    }
    reset.addEventListener("click", clearAll);
    more.addEventListener("click", () => {
      const oldLimit = limit;
      limit += batchSize;
      apply();
      cards.filter(card => !card.hidden)[oldLimit]?.querySelector("a")?.focus();
    });
    panel.addEventListener("click", event => {
      if (event.target.closest("[data-clear-filters]")) return clearAll();
      const button = event.target.closest(".smv-filter-choice");
      if (!button) return;
      state[button.dataset.category] = button.dataset.value || "";
      limit = batchSize;
      apply();
    });
    panel.addEventListener("input",e=>{const i=e.target.closest("[data-filter-search]");if(!i)return;const t=normal(i.value),cat=i.dataset.filterSearch;panel.querySelectorAll(`[data-list="${cat}"] .smv-filter-choice`).forEach(b=>b.style.display=!t||normal(b.textContent).includes(t)?"":"none")});
    apply();
  }

  function showTypeCollections(rows) {
    const section = document.getElementById("venue-type-collections");
    const grid = document.getElementById("venue-type-links");
    if (!section || !grid) return;
    const types = new Map();
    for (const venue of rows) {
      const type = clean(venue.venue_type);
      if (!type) continue;
      const group = types.get(type) || {type, count:0, cover:""};
      group.count++;
      if (!group.cover && /^https?:\/\//i.test(venue.cover_image_url)) group.cover = venue.cover_image_url;
      types.set(type, group);
    }
    const sorted = [...types.values()].sort((a,b) => b.count - a.count || a.type.localeCompare(b.type));
    grid.innerHTML = sorted.map(({type, count, cover}) => {
      const url = "venues.html?" + new URLSearchParams({type});
      return `<a href="${escapeHtml(url)}">${cover ? `<img src="${escapeHtml(cover)}" loading="lazy" decoding="async" alt="">` : ""}
        <span><strong>${escapeHtml(type)}</strong><small>${count} ${count === 1 ? "venue" : "venues"}</small></span></a>`;
    }).join("");
    grid.querySelectorAll("img").forEach(img => img.addEventListener("error", () => img.remove(), {once:true}));
    section.hidden = sorted.length === 0;
  }

  async function loadVenues(){
    const section=document.getElementById("featuredVenues"),grid=document.getElementById("homeVenueGrid");if(!section||!grid||!window.supabase?.createClient)return;
    try{const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});let r=await client.rpc("smv_public_venues");if(r.error&&/function|schema cache/i.test(String(r.error.message||"")))r=await client.from("venues").select("id,venue_name,venue_type,description,city,area,capacity_min,capacity_max,price_min_per_person,price_max_per_person,food_veg,food_non_veg,parking_available,rooms_available,catering_available,decoration_available,cover_image_url,featured,event_types,venue_status,verification_status,public_listing_enabled,plan_status,plan_expires_at").eq("venue_status","approved").eq("verification_status","verified").eq("public_listing_enabled",true).order("featured",{ascending:false}).order("venue_name",{ascending:true});if(r.error)throw r.error;const rows=(Array.isArray(r.data)?r.data:[]).map(x=>x?.venue||x).filter(Boolean).filter(isEligiblePublicVenue).filter(isFocusMarket);showTypeCollections(rows);if(!rows.length){grid.innerHTML='<div class="smv-venue-load-note" role="status"><p>No verified Delhi NCR venues are available to display right now. Please browse the directory or send an enquiry for help.</p><a href="venues.html">Browse all venues →</a></div>';section.hidden=false;return}grid.innerHTML=rows.map(item=>{const name=clean(item.venue_name)||"Verified Venue",city=clean(item.city),area=clean(item.area),cover=clean(item.cover_image_url),max=Number(item.capacity_max||0),min=Number(item.capacity_min||0),price=Number(item.price_min_per_person||0),href=`venue.html?id=${encodeURIComponent(item.id)}&pv=20260922-stable3`,loc=window.SMVPublicDetails.location(item),features=[];if(item.food_veg)features.push("Vegetarian");if(item.food_non_veg)features.push("Non-Vegetarian");if(item.parking_available)features.push("Parking");if(item.rooms_available)features.push("Rooms");if(item.catering_available)features.push("Catering");if(item.decoration_available)features.push("Decoration");return `<article class="home-venue-card" data-venue-id="${escapeHtml(String(item.id||""))}" data-profile-url="${escapeHtml(href)}"><a href="${href}" class="home-venue-media">${cover?`<img src="${escapeHtml(cover)}" alt="${escapeHtml(name)}" loading="lazy" decoding="async">`:'<div class="home-venue-image-fallback">🏨</div>'}<div class="home-venue-badges"><span class="home-venue-badge verified" title="SMV has reviewed the partner/listing information for publication. This is not a guarantee of venue quality, availability or pricing.">✓ Verified Partner</span>${item.featured?'<span class="home-venue-badge">Featured</span>':''}</div></a><button type="button" class="home-save-venue" data-save-venue="${escapeHtml(String(item.id))}" aria-label="Shortlist ${escapeHtml(name)}" aria-pressed="false"><span data-heart aria-hidden="true">♡</span></button><div class="home-venue-content"><h3><a href="${href}">${escapeHtml(name)}</a></h3><p class="home-venue-location">⌖ ${escapeHtml(loc)}</p><div class="home-venue-facts"><span>${max?`Up to ${max.toLocaleString("en-IN")} guests`:min?`${min.toLocaleString("en-IN")}+ guests`:"Capacity on request"}</span><span>${price?`From ₹${price.toLocaleString("en-IN")}/person`:"Quote on request"}</span></div>${features.length?`<div class="home-venue-features">${features.slice(0,4).map(f=>`<span>${escapeHtml(f)}</span>`).join("")}</div>`:""}<div class="home-venue-actions"><a class="primary-btn" href="${href}">View Venue →</a><a class="secondary-btn" href="${href}&quote=1">Check Availability</a></div></div></article>`}).join("");section.hidden=false;buildMarketplace(rows);document.dispatchEvent(new Event("smv:shortlist-changed"));const allLink=section.querySelector(".home-venues-heading-actions a");if(allLink)allLink.textContent=`View all ${rows.length} venues →`;grid.addEventListener("click",e=>{if(e.target.closest("a,button,input,select,textarea,label"))return;const card=e.target.closest(".home-venue-card[data-profile-url]");if(card?.dataset.profileUrl)location.href=card.dataset.profileUrl})}catch(err){section.hidden=false;grid.innerHTML='<div class="smv-venue-load-note" role="alert"><p>We could not load verified venues right now. Please check your connection and try again.</p><button type="button" class="smv-venue-retry">Retry loading venues</button> <a href="venues.html">Browse the venue directory →</a></div>';const retry=grid.querySelector(".smv-venue-retry");if(retry)retry.addEventListener("click",()=>{retry.disabled=true;retry.textContent="Retrying…";loadVenues()},{once:true});console.warn("Homepage venues unavailable:",err)}}

  function safeInit(){ensurePerformanceCss();installLuxuryPolish();ensureEmailField();installFormGuards();installMainEnquiryEnhancements();installWhatsappCleanup();const grid=document.getElementById("homeVenueGrid");if(grid)grid.dataset.smartFiltersInstalled="1";loadVenues();window.setTimeout(()=>{if(grid&&grid.querySelector(".home-venue-loading")){grid.innerHTML='<div class="smv-venue-load-note" role="status"><p>Venue listings are taking longer than expected to load.</p><button type="button" class="smv-venue-retry">Retry loading venues</button> <a href="venues.html">Browse all venues →</a></div>';const retry=grid.querySelector(".smv-venue-retry");if(retry)retry.addEventListener("click",()=>{retry.disabled=true;retry.textContent="Retrying…";loadVenues()},{once:true})}},8000)}
  onReady(safeInit);
})();
