(function () {
  "use strict";

  const SUPABASE_URL = "https://uajqwyoqbbswkfiwosyw.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7";
  const MEDIA_BUCKET = "venue-media";
  const PREMIUM_SUCCESS = "Requirement received! Thank you for choosing Select My Venue. Our venue team will review your event details and contact you as soon as possible during support hours.";
  const GOOGLE_ADS_CONVERSION_SEND_TO = "AW-18435642634/_rfMCLfZsfAcEIqq5tZE";
  const ATTRIBUTION_STORAGE_KEY = "smv-traffic-attribution-v1";
  const params = new URLSearchParams(window.location.search);
  const venueId = params.get("id") || "";
  const autoQuote = params.get("quote") === "1";
  const validVenueId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(venueId);

  const client = window.supabase?.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  const byId = id => document.getElementById(id);
  let currentVenue = null;
  let currentMedia = { cover: "", images: [], videos: [] };
  let quoteIntent = "availability";

  function track(name,details={}){
    try{
      window.dataLayer=window.dataLayer||[];
      if(typeof window.gtag==="function")window.gtag("event",name,details);
      else window.dataLayer.push({event:name,...details});
    }catch(_){}
  }

  function fireGoogleAdsLeadConversion(){
    try{
      window.dataLayer=window.dataLayer||[];
      window.gtag=window.gtag||function(){window.dataLayer.push(arguments);};
      window.gtag("event","conversion",{send_to:GOOGLE_ADS_CONVERSION_SEND_TO,value:1.0,currency:"INR"});
    }catch(error){
      console.warn("Google Ads conversion tracking warning:",error);
    }
  }

  function clean(value){return String(value==null?"":value).trim();}

  function isHumanName(value){
    const name=clean(value);
    if(name.length<2||name.length>80||/\d/.test(name))return false;
    if(!/[A-Za-z\u00C0-\u024F\u0900-\u097F]{2}/u.test(name.replace(/\s/g,"")))return false;
    return /^[A-Za-z\u00C0-\u024F\u0900-\u097F .'-]+$/u.test(name);
  }

  function isValidIndianMobile(value){
    const mobile=cleanMobile(value);
    return /^[6-9][0-9]{9}$/.test(mobile)&&!/^(\d)\1{9}$/.test(mobile);
  }

  function captureAttribution(){
    let saved={};
    try{saved=JSON.parse(sessionStorage.getItem(ATTRIBUTION_STORAGE_KEY)||"{}")||{};}catch(_){}
    ["gclid","gbraid","wbraid","utm_source","utm_medium","utm_campaign","utm_term","utm_content"].forEach(key=>{
      const value=clean(params.get(key));if(value)saved[key]=value.slice(0,500);
    });
    if(!saved.landing_page)saved.landing_page=location.href.slice(0,1000);
    if(!saved.first_referrer&&document.referrer)saved.first_referrer=document.referrer.slice(0,1000);
    saved.last_page=location.href.slice(0,1000);
    try{sessionStorage.setItem(ATTRIBUTION_STORAGE_KEY,JSON.stringify(saved));}catch(_){}
    return saved;
  }

  function isGoogleAdsTraffic(attribution){
    const source=clean(attribution?.utm_source).toLowerCase();
    const medium=clean(attribution?.utm_medium).toLowerCase();
    return !!(attribution&&(attribution.gclid||attribution.gbraid||attribution.wbraid)||source.includes("google")&&/cpc|ppc|paid/.test(medium));
  }

  function attributionLines(){
    const attribution=captureAttribution();
    const lines=[];
    if(isGoogleAdsTraffic(attribution))lines.push("Traffic channel: Google Ads");
    else if(/google\./i.test(clean(attribution.first_referrer)))lines.push("Traffic channel: Google Organic");
    else if(attribution.first_referrer)lines.push("Traffic channel: Referral");
    else lines.push("Traffic channel: Direct / Unknown");
    if(attribution.gclid)lines.push("Google Click ID: "+attribution.gclid);
    if(attribution.gbraid)lines.push("Google GBRAID: "+attribution.gbraid);
    if(attribution.wbraid)lines.push("Google WBRAID: "+attribution.wbraid);
    if(attribution.utm_source)lines.push("UTM Source: "+attribution.utm_source);
    if(attribution.utm_medium)lines.push("UTM Medium: "+attribution.utm_medium);
    if(attribution.utm_campaign)lines.push("UTM Campaign: "+attribution.utm_campaign);
    if(attribution.utm_term)lines.push("UTM Term: "+attribution.utm_term);
    if(attribution.landing_page)lines.push("Landing page: "+attribution.landing_page);
    lines.push("Submitted URL: "+location.href.slice(0,1000));
    return lines;
  }

  function addHoneypot(form){
    if(!form||form.elements?._smv_company_website)return;
    const field=document.createElement("input");
    field.type="text";field.name="_smv_company_website";field.tabIndex=-1;field.autocomplete="off";field.setAttribute("aria-hidden","true");
    field.style.position="absolute";field.style.left="-10000px";field.style.width="1px";field.style.height="1px";field.style.opacity="0";field.style.pointerEvents="none";
    form.appendChild(field);
  }

  function honeypotFilled(form){return !!clean(form?.elements?._smv_company_website?.value);}

  captureAttribution();

  function safeHttpUrl(value) {
    try { const url = new URL(String(value || "")); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; }
    catch (_) { return ""; }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>'"]/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[char]);
  }

  function cleanMobile(value) { return String(value || "").replace(/\D/g, "").slice(-10); }

  function money(value) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return null;
    return new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", maximumFractionDigits:0}).format(number);
  }

  function capacity(venue) {
    const minimum = Number(venue.capacity_min || 0), maximum = Number(venue.capacity_max || 0);
    if (minimum && maximum) return `${minimum}–${maximum} guests`;
    if (maximum) return `Up to ${maximum} guests`;
    if (minimum) return `${minimum}+ guests`;
    return "On request";
  }

  function pricing(venue) {
    const minimum = money(venue.price_min_per_person), maximum = money(venue.price_max_per_person);
    if (minimum && maximum) return `${minimum}–${maximum} per person`;
    if (minimum) return `From ${minimum} per person`;
    if (maximum) return `Up to ${maximum} per person`;
    return "Quote on request";
  }

  function fullAddress(venue) {
    const direct = String(venue.address || venue.full_address || "").trim();
    if (direct) return direct;
    return [venue.area, venue.city, venue.state, venue.pincode].map(value => String(value || "").trim()).filter(Boolean).join(", ") || "Address on request";
  }

  function venueSource() {
    const name = String(currentVenue?.venue_name || "Venue Profile").trim();
    return `Website - ${name}`.slice(0, 180);
  }

  function venueFeatures(venue) {
    const list = [];
    if (venue.food_veg) list.push(["🥗", "Vegetarian food"]);
    if (venue.food_non_veg) list.push(["🍽", "Non-vegetarian food"]);
    if (venue.parking_available) list.push(["P", "Parking available"]);
    if (venue.rooms_available) list.push(["▣", "Rooms available"]);
    if (venue.catering_available) list.push(["♨", "Catering support"]);
    if (venue.decoration_available) list.push(["✦", "Decoration support"]);
    return list;
  }

  function publicMediaUrl(path) {
    if (!client || !path) return "";
    return safeHttpUrl(client.storage.from(MEDIA_BUCKET).getPublicUrl(path)?.data?.publicUrl);
  }

  function mediaRows(rows, folder) {
    return (rows || [])
      .filter(item => item?.name && item.name !== ".emptyFolderPlaceholder")
      .map(item => publicMediaUrl(`${venueId}/${folder}/${item.name}`))
      .filter(Boolean);
  }

  const isPhoto=item=>item?.name&&item.name!==".emptyFolderPlaceholder"&&(/^image\//i.test(item.metadata?.mimetype||"")||/\.(jpe?g|png|webp|avif|gif)$/i.test(item.name));
  async function listAllMedia(folder){
    const rows=[];
    for(let offset=0;offset<10000;offset+=100){
      const result=await client.storage.from(MEDIA_BUCKET).list(folder,{limit:100,offset,sortBy:{column:"name",order:"asc"}});
      if(result.error){if(!rows.length)throw result.error;break;}
      const page=result.data||[];rows.push(...page);if(page.length<100)break;
    }
    return rows;
  }
  async function loadStorageMedia(venue) {
    if (!client?.storage || !validVenueId) return {cover:safeHttpUrl(venue.cover_image_url), images:[], videos:[]};
    const folders=await Promise.allSettled([listAllMedia(venueId),listAllMedia(venueId+"/gallery"),listAllMedia(venueId+"/videos")]);
    const [root,gallery,videos]=folders.map(x=>x.status==="fulfilled"?x.value:[]);
    const rootPhotos=root.filter(isPhoto).sort((a,b)=>b.name.localeCompare(a.name));
    const galleryPhotos=gallery.filter(isPhoto);
    const images=[...new Set([...galleryPhotos.map(x=>publicMediaUrl(venueId+"/gallery/"+x.name)),...rootPhotos.map(x=>publicMediaUrl(venueId+"/"+x.name))].filter(Boolean))];
    const savedRoot=rootPhotos.find(x=>/^cover-/i.test(x.name));
    const cover=safeHttpUrl(venue.cover_image_url)||(savedRoot?publicMediaUrl(venueId+"/"+savedRoot.name):"")||images[0]||"";
    return {cover,images:images.filter(x=>x!==cover),videos:mediaRows(videos.filter(x=>/^video\//i.test(x.metadata?.mimetype||"")||/\.(mp4|webm|mov)$/i.test(x.name)),"videos")};
  }

  function readableDescription(value){
    let raw=String(value||"").replace(/\\n/g,"\n").replace(/\\r/g,"").replace(/\\"/g,'"').trim();
    if(!raw)return "Ask our team for availability, packages and detailed venue information.";
    if(/<[a-z][^>]*>/i.test(raw)){
      const doc=new DOMParser().parseFromString(raw,"text/html");
      doc.querySelectorAll("script,style,iframe,object,embed,template,noscript").forEach(n=>n.remove());
      const walk=node=>{
        if(node.nodeType===3)return node.nodeValue||"";
        if(node.nodeType!==1)return "";
        const tag=node.tagName;
        if(tag==="BR")return "\n";
        const inner=Array.from(node.childNodes).map(walk).join("");
        if(tag==="LI")return "\n• "+inner.trim()+"\n";
        if(/^(P|DIV|H[1-6]|UL|OL|SECTION|ARTICLE|BLOCKQUOTE)$/.test(tag))return "\n\n"+inner.trim()+"\n\n";
        return inner;
      };
      raw=Array.from(doc.body.childNodes).map(walk).join("");
    }
    return raw.replace(/d├⌐cor/g,"décor").replace(/\r/g,"").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim()||"Venue details on request.";
  }

  function setMeta(name, description, imageUrl) {
    const pageUrl=`https://selectmyvenue.com/venue.html?id=${encodeURIComponent(venueId)}`;
    const title=`${name} | Verified Venue | Select My Venue`;
    document.title=title;
    byId("venueMetaDescription")?.setAttribute("content",description);
    // Do not ship a generic source-HTML canonical that conflicts with the final venue URL.
    // Add the venue-specific canonical only after the public listing has been resolved.
    let canonical=byId("venueCanonical");
    if(!canonical){
      canonical=document.createElement("link");
      canonical.id="venueCanonical";
      canonical.rel="canonical";
      document.head.appendChild(canonical);
    }
    canonical.href=pageUrl;
    byId("venueOgTitle")?.setAttribute("content",title);
    byId("venueOgDescription")?.setAttribute("content",description);
    byId("venueOgUrl")?.setAttribute("content",pageUrl);
    const socialImage=imageUrl||"https://selectmyvenue.com/logo.png";
    byId("venueOgImage")?.setAttribute("content",socialImage);
    byId("venueOgImageSecure")?.setAttribute("content",socialImage);
    byId("venueOgImageAlt")?.setAttribute("content",`${name} venue photos`);
    byId("venueTwitterTitle")?.setAttribute("content",title);
    byId("venueTwitterDescription")?.setAttribute("content",description);
    byId("venueTwitterImage")?.setAttribute("content",imageUrl||"https://selectmyvenue.com/logo.png");
  }

  function setStructuredData(venue, images, description) {
    const location=[venue.area,venue.city].filter(Boolean).join(", ");
    const data={"@context":"https://schema.org","@type":"EventVenue","@id":`https://selectmyvenue.com/venue.html?id=${venue.id}`,name:venue.venue_name,description,url:`https://selectmyvenue.com/venue.html?id=${venue.id}`,publicAccess:true,address:{"@type":"PostalAddress",streetAddress:venue.address||venue.area||undefined,addressLocality:venue.city||location||undefined,addressRegion:venue.state||undefined,postalCode:venue.pincode||undefined,addressCountry:"IN"},maximumAttendeeCapacity:Number(venue.capacity_max||0)||undefined,image:images.length?images:undefined};
    Object.keys(data.address).forEach(key=>data.address[key]===undefined&&delete data.address[key]);
    Object.keys(data).forEach(key=>data[key]===undefined&&delete data[key]);
    if(byId("venueStructuredData"))byId("venueStructuredData").textContent=JSON.stringify(data);
  }

  function setupEstimate(venue) {
    const input = byId("estimate-guests");
    if (!input) return;
    const total = byId("estimate-total");
    const fit = byId("estimate-fit");
    const currency = new Intl.NumberFormat("en-IN", {style:"currency", currency:"INR", maximumFractionDigits:0});
    const low = Number(venue.price_min_per_person) || 0;
    const high = Number(venue.price_max_per_person) || 0;
    const minGuests = Number(venue.capacity_min) || 0;
    const maxGuests = Number(venue.capacity_max) || 0;
    function update() {
      const count = input.valueAsNumber;
      fit.textContent = "";
      if (!input.value || !Number.isInteger(count) || !input.validity.valid) {
        total.textContent = input.value ? "Enter a whole number between 1 and 1,00,000." : "Enter your guest count";
        return;
      }
      if (low > 0 && high > low) total.textContent = currency.format(count * low) + " – " + currency.format(count * high);
      else if (low > 0 && high === low) total.textContent = currency.format(count * low);
      else if (low > 0 && !high) total.textContent = "From " + currency.format(count * low);
      else if (high > 0 && !low) total.textContent = "Up to " + currency.format(count * high);
      else total.textContent = "Ask the venue for a per-person quote.";
      if (maxGuests && count > maxGuests) fit.textContent = "Above the listed capacity of " + maxGuests + " guests.";
      else if (minGuests && count < minGuests) fit.textContent = "Below the listed minimum of " + minGuests + " guests.";
      else if (maxGuests) fit.textContent = "Within the listed capacity. Confirm seating for your event layout.";
      else fit.textContent = "Confirm capacity for your guest count.";
    }
    input.addEventListener("input", update);
    update();
  }

  function renderProfileDetails(venue, media) {
    if (byId("venueProfileDetailsStrip")) return;
    const hero = document.querySelector(".venue-profile-hero");
    if (!hero) return;
    const photoCount = window.SMVPublicDetails.photos(media.cover,media.images).length;
    const location = window.SMVPublicDetails.location(venue);
    const vegPrice = venue.price_min_per_person ? `${money(venue.price_min_per_person)} / pax` : pricing(venue);
    const details = [
      ["✓", "Verified", "Select My Venue partner"],
      (Number(venue.capacity_min)>0||Number(venue.capacity_max)>0)?["👥", "Capacity", capacity(venue)]:null,
      (money(venue.price_min_per_person)||money(venue.price_max_per_person))?["₹", "Package price", pricing(venue)]:null,
      (venue.area||venue.city)?["📍", "Location", location]:null,
      (venue.address||venue.full_address)?["🏠", "Address", fullAddress(venue)]:null,
      photoCount?["📷", "Photos", `${photoCount} photo${photoCount === 1 ? "" : "s"}`]:null,
      window.SMVPublicDetails.events(venue).length?["✦", "Event types", window.SMVPublicDetails.events(venue).join(" · ")]:null,
      venueFeatures(venue).length?["◇", "Facilities", venueFeatures(venue).map(item=>item[1]).join(" · ")]:null
    ];
    const section = document.createElement("section");
    section.id = "venueProfileDetailsStrip";
    section.className = "venue-profile-details-strip venue-white-card";
    section.innerHTML = details.filter(Boolean).map(([icon, label, value]) => `<div class="venue-profile-detail-item"><b>${icon}</b><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join("");
    hero.insertAdjacentElement("afterend", section);
    const legacyFacts=document.querySelector(".venue-profile-facts");
    if(legacyFacts)legacyFacts.hidden=true;
  }

  function renderHighlights(venue) {
    const highlights=[];
    if(venue.capacity_max)highlights.push(["Guest fit",`Suitable for events up to ${venue.capacity_max} guests based on listed capacity.`]);
    if(venue.price_min_per_person)highlights.push(["Budget visibility",`Listed pricing starts around ${money(venue.price_min_per_person)} per person.`]);
    if(venue.parking_available)highlights.push(["Guest convenience","Parking is listed as available at this venue."]);
    if(venue.rooms_available)highlights.push(["Stay option","Rooms are listed as available for event guests."]);
    if(venue.catering_available)highlights.push(["Food planning","Catering support is listed as available."]);
    if(venue.decoration_available)highlights.push(["Event setup","Decoration support is listed as available."]);
    byId("venueProfileHighlights").closest("section").hidden=!highlights.length;
    byId("venueProfileHighlights").innerHTML=highlights.slice(0,6).map(([title,text])=>`<div class="venue-highlight"><b>${escapeHtml(title)}</b><span>${escapeHtml(text)}</span></div>`).join("");
  }

  function openLightbox(url,name){
    if(!url)return;
    const lightbox=document.createElement("div");
    lightbox.className="venue-lightbox";
    lightbox.innerHTML=`<button type="button" aria-label="Close">×</button><img src="${escapeHtml(url)}" alt="${escapeHtml(name)} venue photo">`;
    const close=()=>lightbox.remove();
    lightbox.addEventListener("click",event=>{if(event.target===lightbox||event.target.tagName==="BUTTON")close();});
    document.body.appendChild(lightbox);
  }

  function renderGallery(name,media){
    const section=byId("venueProfileGallerySection"),grid=byId("venueProfileGallery"),videosSection=byId("venueProfileVideosSection"),videosGrid=byId("venueProfileVideos");
    const gallery=[...new Set((media.images||[]).filter(url=>url&&url!==media.cover))];
    if(gallery.length&&section&&grid){
      section.hidden=false;
      byId("profile-gallery-link").hidden=false;
      byId("venueGalleryCount").textContent=`${gallery.length} photo${gallery.length===1?"":"s"}`;
      grid.innerHTML=gallery.map((url,index)=>`<button type="button" class="venue-gallery-photo" data-gallery-index="${index}"><img src="${escapeHtml(url)}" alt="${escapeHtml(name)} venue photo ${index+1}" loading="lazy" decoding="async"></button>`).join("");
      grid.querySelectorAll("[data-gallery-index]").forEach(button=>button.addEventListener("click",()=>openLightbox(gallery[Number(button.dataset.galleryIndex)],name)));
    }
    if((media.videos||[]).length&&videosSection&&videosGrid){
      videosSection.hidden=false;
      byId("venueVideoCount").textContent=`${media.videos.length} video${media.videos.length===1?"":"s"}`;
      videosGrid.innerHTML=media.videos.map(url=>`<video class="venue-profile-video" controls playsinline preload="metadata" src="${escapeHtml(url)}"></video>`).join("");
    }
    const mediaCount=(media.cover?1:0)+gallery.length+(media.videos||[]).length;
    if(mediaCount&&byId("venueProfileMediaCount")){
      byId("venueProfileMediaCount").hidden=false;
      byId("venueProfileMediaCount").textContent=`${mediaCount} media`;
    }
  }

  const spaceFields={
  "fields": [
    [
      "Food & packages",
      [
        [
          "lunchVeg",
          "Veg lunch / person",
          "inr"
        ],
        [
          "lunchNonVeg",
          "Non-veg lunch / person",
          "inr"
        ],
        [
          "dinnerVeg",
          "Veg dinner / person",
          "inr"
        ],
        [
          "dinnerNonVeg",
          "Non-veg dinner / person",
          "inr"
        ],
        [
          "minGuests",
          "Minimum guarantee",
          "count"
        ],
        [
          "minSpend",
          "Minimum spend",
          "inr"
        ],
        [
          "tax",
          "Taxes",
          [
            "Included",
            "Extra",
            "Exempt"
          ]
        ],
        [
          "meals",
          "Menu options",
          "Jain, vegan, kids’ menu"
        ],
        [
          "package",
          "Package inclusions",
          "Menu, soft drinks, setup and service"
        ]
      ]
    ],
    [
      "Timings & entertainment",
      [
        [
          "day",
          "Day slot",
          "10 am – 4 pm"
        ],
        [
          "night",
          "Evening slot",
          "6 pm – midnight"
        ],
        [
          "musicEnd",
          "Music ends",
          "time"
        ],
        [
          "close",
          "Venue closes",
          "time"
        ],
        [
          "dj",
          "DJ policy",
          [
            "In-house only",
            "Outside vendors allowed",
            "In-house or outside",
            "Not available"
          ]
        ],
        [
          "live",
          "Live music",
          [
            "Allowed",
            "Not allowed",
            "With approval"
          ]
        ],
        [
          "late",
          "Overtime / hour",
          "inr"
        ],
        [
          "music",
          "Sound restrictions",
          "Outdoor music, volume and end times"
        ]
      ]
    ],
    [
      "Décor, catering & house rules",
      [
        [
          "decor",
          "Décor policy",
          [
            "In-house only",
            "Outside vendors allowed",
            "In-house or outside",
            "Not available"
          ]
        ],
        [
          "decorFrom",
          "Starting décor fee",
          "inr"
        ],
        [
          "catering",
          "Catering policy",
          [
            "In-house only",
            "Outside vendors allowed",
            "In-house or outside",
            "Not available"
          ]
        ],
        [
          "alcohol",
          "Alcohol policy",
          [
            "Not allowed",
            "Venue service only",
            "BYOB allowed",
            "Venue service or BYOB",
            "Subject to approval"
          ]
        ],
        [
          "corkage",
          "Corkage / bottle",
          "inr"
        ],
        [
          "ritual",
          "Havan / ceremonial fire",
          [
            "Allowed",
            "Not allowed",
            "With approval"
          ]
        ],
        [
          "baraat",
          "Baraat entry",
          [
            "Allowed",
            "Not allowed",
            "With approval"
          ]
        ],
        [
          "pets",
          "Pets",
          [
            "Allowed",
            "Not allowed",
            "With approval"
          ]
        ],
        [
          "rules",
          "Additional rules",
          "Setup access, vendors and venue restrictions"
        ]
      ]
    ],
    [
      "Rooms, access & transport",
      [
        [
          "roomPrice",
          "Room / night",
          "inr"
        ],
        [
          "freeRooms",
          "Complimentary rooms",
          "count"
        ],
        [
          "change",
          "Changing rooms",
          "count"
        ],
        [
          "valet",
          "Valet parking",
          [
            "Yes",
            "No",
            "On request",
            "Extra charge"
          ]
        ],
        [
          "parkingFee",
          "Parking terms",
          "Self-parking, fee or nearby parking"
        ],
        [
          "metro",
          "Nearest metro",
          "Station and route"
        ],
        [
          "landmark",
          "Landmark / entry",
          "Gate or arrival directions"
        ],
        [
          "access",
          "Accessibility",
          "Step-free route and accessible facilities"
        ],
        [
          "stay",
          "Stay details",
          "Room types, check-in and check-out"
        ]
      ]
    ],
    [
      "Booking & cancellation",
      [
        [
          "advance",
          "Advance payment",
          "percent"
        ],
        [
          "balance",
          "Balance due",
          "Before the event or on arrival"
        ],
        [
          "deposit",
          "Security deposit",
          "inr"
        ],
        [
          "methods",
          "Payment methods",
          "UPI, card, bank transfer"
        ],
        [
          "refund",
          "Cancellation & refund",
          "Refund terms and notice period"
        ],
        [
          "reschedule",
          "Date changes",
          "Rescheduling rules and charges"
        ],
        [
          "extras",
          "Other charges",
          "Electricity, cleaning, service or permits"
        ]
      ]
    ]
  ],
  "space": [
    [
      "kind",
      "Space type",
      [
        "Indoor hall",
        "Outdoor space",
        "Terrace / rooftop",
        "Lawn / garden",
        "Indoor + outdoor",
        "Covered outdoor",
        "Poolside",
        "Courtyard",
        "Open area",
        "Restaurant / lounge",
        "Conference room",
        "Boardroom",
        "Ballroom",
        "Other"
      ]
    ],
    [
      "name",
      "Space name",
      "e.g. Pearl Ballroom"
    ],
    [
      "seated",
      "Seated guests",
      "count"
    ],
    [
      "floating",
      "Floating guests",
      "count"
    ],
    [
      "area",
      "Size (sq ft)",
      "count"
    ],
    [
      "rent",
      "Rental / event",
      "inr"
    ],
    [
      "floor",
      "Level / floor",
      "Ground floor"
    ],
    [
      "ac",
      "Air conditioning",
      [
        "Yes",
        "No",
        "On request",
        "Extra charge"
      ]
    ],
    [
      "cover",
      "Weather backup",
      [
        "Indoor backup",
        "Covered space",
        "Tent on request",
        "No backup"
      ]
    ],
    [
      "layout",
      "Layouts / best suited for",
      "Classroom, cocktail or theatre"
    ],
    [
      "features",
      "Space highlights",
      "Stage, private entry or garden view"
    ]
  ]
};
  function displayVenueProfile(venue,extra,schema,media){
  const target=document.getElementById('smvVenueSpaces');
  if(!target)return;
  const el=(tag,css,text)=>{
    const node=document.createElement(tag);
    if(css)node.className=css;
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const data=extra?.details||{};
  const text=x=>typeof x==='string'?x.trim():'';
  const number=x=>Number(x).toLocaleString('en-IN',{maximumFractionDigits:2});
  const facts=(fields,values)=>{
    const items=[];
    for(const [key,label,kind] of fields){
      const value=values[key];
      if(value==null||(typeof value==='string'&&!value.trim()))continue;
      let shown=text(value);
      if(['count','percent','inr'].includes(kind)){
        if(!Number.isFinite(Number(value))||Number(value)<0||(kind!=='percent'&&Number(value)===0))continue;
        shown=(kind==='inr'?'₹':'')+number(value)+(kind==='percent'?'%':'');
      } else if(kind==='time'&&/^\d\d:\d\d$/.test(shown)){
        const h=Number(shown.slice(0,2));
        shown=(h%12||12)+shown.slice(2)+(h>=12?' pm':' am');
      }
      if(shown&&!/^(?:on request|unknown|not specified|not confirmed|n\/a|-)$/i.test(shown))items.push([label,shown]);
    }
    return items;
  };
  const dl=entries=>{
    const table=el('dl','svd-table');
    entries.forEach(([label,value])=>{
      const item=el('div');
      item.append(el('dt','',label),el('dd','',value));
      table.append(item);
    });
    return table;
  };
  const spaces=Array.isArray(data.spaces)?data.spaces.filter(s=>s&&text(s.kind)):[];
  const cards=el('div','svd-cards');
  function add(s,legacy){
    const card=el('article','svd-card');
    if(s.photo&&(media?.cover===s.photo||media?.images?.includes(s.photo))){
      const img=el('img','svd-photo');
      img.alt=text(s.name)||s.kind;
      img.loading='lazy';
      img.decoding='async';
      img.src=s.photo;
      img.onerror=()=>img.remove();
      card.append(img);
    }
    if(s.name)card.append(el('div','svd-tag',s.kind));
    card.append(el('h3','',text(s.name)||s.kind));
    const info=facts(schema.space.slice(2),s);
    if(legacy>0)info.unshift(['Guest capacity',number(legacy)]);
    if(info.length)card.append(dl(info));
    cards.append(card);
  }
  spaces.forEach(s=>add(s));
  for(const [key,kind] of [['lawn','Lawn / garden'],['open_area','Open area'],['outdoor_space','Outdoor space']]){
    const item=extra?.areas?.[key];
    if(item?.available&&!spaces.some(s=>s.kind===kind))add({kind},item.capacity);
  }
  const other=[];
  if(extra?.indoor??venue.indoor_available)other.push('Indoor');
  if(extra?.outdoor??venue.outdoor_available)other.push('Outdoor');
  if(!cards.childElementCount){if(other.includes('Indoor'))add({kind:'Indoor event space'});if(other.includes('Outdoor'))add({kind:'Outdoor event space'});}
  const box=el('div','svd-inner');
  if(cards.childElementCount){
    box.append(el('p','svd-tag','PLAN YOUR SETUP'),el('h2','', 'Event spaces'),cards);
  }
  const basics=[];
  const tags=window.SMVPublicDetails.events(venue);
  if(tags.length)basics.push(['Suitable for',tags.join(' · ')]);
  if(other.length)basics.push(['Setting',other.join(' & ')]);
  if(venue.room_count>0)basics.push(['Guest rooms',number(venue.room_count)]);
  if(extra?.parking>0)basics.push(['Parking',number(extra.parking)+' vehicles']);
  if(!data.catering&&extra?.outsideCatering)basics.push(['Outside catering','Allowed']);
  if(!data.alcohol&&extra?.alcohol)basics.push(['Alcohol','Allowed']);
  if(basics.length){
    box.append(el('h2','', 'At a glance'),dl(basics));
  }
  if(Array.isArray(extra?.amenities)&&extra.amenities.length){
    const list=el('ul','svd-tags');
    extra.amenities.forEach(label=>list.append(el('li','',label)));
    box.append(el('h3','', 'Amenities'),list);
  }
  for(const [name,fields] of schema.fields){
    const entries=facts(fields,data);
    if(!entries.length)continue;
    const group=el('details','svd-group');
    group.open=name==='Food & packages';
    group.append(el('summary','',name),dl(entries));
    box.append(group);
  }
  if(!box.childElementCount)return;
  box.append(el('p','svd-note','Confirm the space, layout, date and final quote with the venue before booking.'));
  target.textContent='';
  target.append(box);
  target.hidden=false;
  const link=document.getElementById('smvVenueSpacesLink');
  if(link){link.hidden=false;link.textContent=cards.childElementCount?'Event spaces':'Venue details';}
}

  function renderProfile(venue,media){
    currentVenue=venue;currentMedia=media;
    const name=String(venue.venue_name||"Verified Venue");
    const type=String(venue.venue_type||"Venue");
    const location=window.SMVPublicDetails.location(venue);
    const description=readableDescription(venue.description);
    const hasDescription=Boolean(String(venue.description||"").trim())&&!["Venue details on request.","Ask our team for availability, packages and detailed venue information."].includes(description);
    const whatsappUrl=`https://wa.me/918368322256?text=${encodeURIComponent(`Hi Select My Venue, I am interested in ${name}. Please share details and availability.`)}`;
    const mapUrl=safeHttpUrl(venue.google_maps_url)||(fullAddress(venue)!=="Address on request"?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(name+" "+fullAddress(venue)):"");
    const save = byId("profile-save");
    save.dataset.saveVenue = String(venue.id);
    save.setAttribute("aria-label", "Shortlist " + name);
    document.dispatchEvent(new Event("smv:shortlist-changed"));
    const share = byId("profile-share-brief");
    const profileUrl = new URL("venue.html", window.location.href);
    profileUrl.searchParams.set("id", venue.id);
    const brief = [name, location, "Guest capacity: " + capacity(venue), "Price guidance: " + pricing(venue), profileUrl.href];
    share.href = "https://wa.me/?" + new URLSearchParams({text:brief.join("\n")});
    share.hidden = false;
    byId("venueBreadcrumb").textContent=name;
    byId("venueProfileName").textContent=name;
    byId("venueProfileType").textContent=type;
    byId("venueProfileFactType").textContent=type;
    byId("venueProfileLocation").textContent=`⌖ ${location}`;
    byId("venueProfileLocation").hidden=!(venue.area||venue.city);
    byId("venueProfileCapacity").textContent=capacity(venue);
    byId("venueProfilePrice").textContent=pricing(venue);
    byId("venueProfileDescription").textContent=description;
    byId("venueProfileDescription").style.whiteSpace="pre-line";
    byId("venueProfileDescription").closest("section").hidden=!hasDescription;
    const aboutLink=document.querySelector('a[href="#venueAboutHeading"]');if(aboutLink)aboutLink.hidden=!hasDescription;
    const hasPrice=Boolean(money(venue.price_min_per_person)||money(venue.price_max_per_person));
    byId("venue-estimate").hidden=!hasPrice;
    const estimateLink=document.querySelector('a[href="#venue-estimate"]');if(estimateLink)estimateLink.hidden=!hasPrice;
    byId("venueAboutHeading").textContent=`Discover ${name}.`;
    byId("venueQuoteVenueName").textContent=name;
    byId("venueProfileWhatsapp").href=whatsappUrl;
    if(byId("venueQuickVenueName"))byId("venueQuickVenueName").textContent=name;
    if(media.cover){
      const image=byId("venueProfileImage");image.src=media.cover;image.alt=`${name} venue`;image.hidden=false;byId("venueProfileFallback").hidden=true;
    }
    if(mapUrl){byId("venueProfileMap").href=mapUrl;byId("venueProfileMap").hidden=false;}
    const featureList=venueFeatures(venue);
    byId("venueProfileFeatures").innerHTML=featureList.map(([icon,label])=>`<div class="venue-profile-feature"><span>${icon}</span><strong>${escapeHtml(label)}</strong></div>`).join("");
    byId("venue-facilities").hidden=!featureList.length;
    const facilityLink=document.querySelector('a[href="#venue-facilities"]');if(facilityLink)facilityLink.hidden=!featureList.length;
    renderHighlights(venue);renderGallery(name,media);renderProfileDetails(venue,media);
    const metaDescription=`${name} in ${location}. View photos, capacity, pricing and facilities, then request a personalised quote from Select My Venue.`;
    const structuredImages=[media.cover,...media.images].filter(Boolean);
    setMeta([name,venue.area||venue.city].filter(Boolean).join(", "),metaDescription,media.cover);setStructuredData(venue,structuredImages,description);
    byId("venueProfileLoading").hidden=true;byId("venueProfile").hidden=false;
    if(autoQuote)setTimeout(openQuoteModal,220);
  }

  function openQuoteModal(event){
    if(!currentVenue)return;
    quoteIntent=event?.currentTarget?.dataset?.quoteIntent==="site-visit"?"site-visit":"availability";
    const modal=byId("venueQuoteModal");if(!modal)return;
    const title=byId("venueQuoteTitle"),submit=byId("venueQuoteSubmit"),trust=modal.querySelector(".venue-quote-trust"),kicker=modal.querySelector(".venue-quote-kicker");
    if(quoteIntent==="site-visit"){
      if(kicker)kicker.textContent="✦ SITE VISIT REQUEST";
      if(title)title.textContent="Request a venue site visit";
      if(submit)submit.textContent="Request Site Visit →";
      if(trust)trust.textContent="Your preferred date helps our team coordinate with the venue. The visit is confirmed only after the venue accepts it.";
    }else{
      if(kicker)kicker.textContent="✦ QUICK VENUE ENQUIRY";
      if(title)title.textContent="Check price & availability";
      if(submit)submit.textContent="Check Price & Availability →";
      if(trust)trust.textContent="No long form. Your selected venue is attached automatically.";
    }
    track(quoteIntent==="site-visit"?"site_visit_open":"availability_open",{venue_id:String(currentVenue.id||""),venue_name:clean(currentVenue.venue_name)});
    modal.hidden=false;document.body.style.overflow="hidden";setTimeout(()=>byId("venueQuoteName")?.focus(),40);
  }
  function closeQuoteModal(){const modal=byId("venueQuoteModal");if(!modal)return;modal.hidden=true;document.body.style.overflow="";}

  async function insertCustomerEnquiry(payload){
    if(!client) return { error: new Error("Supabase client is not initialized.") };
    const cleanPayload={...payload};
    delete cleanPayload.priority;
    delete cleanPayload.assigned_to;
    delete cleanPayload.follow_up_at;
    delete cleanPayload.last_contacted_at;
    return await client.from("customer_enquiries").insert(cleanPayload);
  }

  async function submitQuote(event){
    event.preventDefault();if(!client||!currentVenue)return;
    const form=event.currentTarget;
    const name=byId("venueQuoteName").value.trim();
    const mobile=cleanMobile(byId("venueQuoteMobile").value);
    const occasion=byId("venueQuoteEvent").value;
    const eventDate=byId("venueQuoteDate").value||null;
    const guests=Number(byId("venueQuoteGuests").value||0)||null;
    const budget=Number(byId("venueQuoteBudget").value||0)||null;
    const status=byId("venueQuoteStatus"),button=byId("venueQuoteSubmit");
    if(honeypotFilled(form))return;
    if(!isHumanName(name)){status.textContent="Please enter your real name using letters only.";status.className="venue-quote-status error";byId("venueQuoteName")?.focus();return;}
    if(!isValidIndianMobile(mobile)){status.textContent="Please enter a valid 10-digit Indian mobile number.";status.className="venue-quote-status error";byId("venueQuoteMobile")?.focus();return;}
    if(!occasion){status.textContent="Please select your event.";status.className="venue-quote-status error";return;}
    const venueLocation=[currentVenue.area,currentVenue.city].filter(Boolean).join(", ")||currentVenue.city||null;
    const intentLabel=quoteIntent==="site-visit"?"Site visit request":"Price and availability request";
    const requirements=[`Customer intent: ${intentLabel}`,`Specific venue enquiry: ${currentVenue.venue_name}`,`Venue ID: ${currentVenue.id}`,venueLocation?`Venue location: ${venueLocation}`:null,quoteIntent==="site-visit"?"Preferred visit date: "+(eventDate||"To be discussed"):null,"Submitted from venue profile quick quote",`Page: ${window.location.pathname||"/venue.html"}`,...attributionLines()].filter(Boolean).join("\n");
    button.disabled=true;button.textContent="Sending…";status.textContent="";status.className="venue-quote-status";
    const{error}=await insertCustomerEnquiry({customer_name:name,mobile,location:venueLocation,occasion,event_date:eventDate,guests,budget_per_person:budget,requirements,source:venueSource(),status:"new"});
    button.disabled=false;button.textContent=quoteIntent==="site-visit"?"Request Site Visit →":"Check Price & Availability →";
    if(error){
      console.error("Venue quote error:",error);
      status.textContent="We could not submit this enquiry right now. Please try again or call +91 83683 22256.";
      status.className="venue-quote-status error";
      return;
    }
    window.smvAnalytics?.track("venue_profile_enquiry");
    fireGoogleAdsLeadConversion();
    track(quoteIntent==="site-visit"?"site_visit_submit":"availability_submit",{venue_id:String(currentVenue.id||""),venue_name:clean(currentVenue.venue_name)});
    status.textContent=quoteIntent==="site-visit"?"Site visit request received. Our team will contact you to coordinate a suitable time with the venue. The visit is confirmed only after venue approval.":PREMIUM_SUCCESS;
    status.className="venue-quote-status success";
    event.currentTarget.reset();
    setTimeout(()=>status.scrollIntoView({behavior:"smooth",block:"center"}),80);
  }

  function installQuickEnquiryStyles(){
    if(byId("venueQuickEnquiryStyles"))return;
    const style=document.createElement("style");style.id="venueQuickEnquiryStyles";style.textContent=`
      body.venue-profile-page{font-size:13px!important;line-height:1.5!important}.venue-profile-page p,.venue-profile-page li,.venue-profile-page a,.venue-profile-page button,.venue-profile-page input,.venue-profile-page select,.venue-profile-page textarea{font-size:12.5px!important}.venue-breadcrumbs{font-size:11.5px!important}.venue-profile-titlebar h1,#venueProfileName{font-size:clamp(29px,3.2vw,44px)!important}.venue-profile-location{font-size:13px!important;font-weight:800!important}.venue-profile-facts span{font-size:9.5px!important}.venue-profile-facts strong{font-size:13px!important}.venue-profile-panel h2,.venue-profile-enquiry h2{font-size:clamp(21px,2.1vw,30px)!important}.venue-profile-panel>p:last-child,.venue-profile-enquiry>p,#venueProfileDescription{font-size:12.5px!important;line-height:1.5!important}.venue-profile-feature strong,.venue-highlight span{font-size:12.5px!important;line-height:1.42!important}.venue-highlight b{font-size:13px!important}.button,.venue-profile-page button,.venue-profile-page a.button{font-size:12.5px!important}.venue-profile-details-strip{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;gap:9px!important;margin:12px 0!important;padding:12px!important;border:1px solid rgba(45,210,189,.18)!important;border-radius:18px!important;background:linear-gradient(145deg,rgba(12,44,40,.95),rgba(5,30,27,.98))!important}.venue-profile-detail-item{display:grid!important;grid-template-columns:34px 1fr!important;grid-template-rows:auto auto!important;gap:2px 9px!important;align-items:center!important;min-height:58px!important;padding:10px!important;border:1px solid rgba(255,255,255,.08)!important;border-radius:13px!important;background:rgba(255,255,255,.035)!important}.venue-profile-detail-item b{grid-row:1/3;width:34px;height:34px;display:grid;place-items:center;border-radius:50%;background:rgba(45,210,189,.10);color:#2dd2bd;font-size:16px}.venue-profile-detail-item span{color:#9fc1bc;font-size:9.5px!important;font-weight:950;letter-spacing:.07em;text-transform:uppercase}.venue-profile-detail-item strong{color:#f3fbfa;font-size:13px!important;line-height:1.25;font-weight:900}.venue-profile-enquiry{position:sticky!important;top:90px!important;align-self:start!important}.venue-quick-enquiry-form{display:grid;gap:8px;margin:10px 0 8px;padding:13px;border:1px solid #dfe9e5;border-radius:14px;background:#fff;box-shadow:0 8px 22px rgba(18,56,50,.045)}.venue-quick-title{color:#123f37;font-size:17px!important;font-weight:950;margin-bottom:0}.venue-quick-subtitle{margin:-2px 0 4px;color:#5f746e;font-size:11.5px!important;line-height:1.35;font-weight:750}.venue-quick-enquiry-form label{display:grid;gap:5px}.venue-quick-enquiry-form label span{color:#59766f;font-size:9.5px!important;font-weight:900;letter-spacing:.06em;text-transform:uppercase}.venue-quick-enquiry-form input,.venue-quick-enquiry-form select{width:100%;box-sizing:border-box;border:1px solid #d9e5e1;border-radius:10px;background:#fbfdfc;color:#173f37;font:inherit;font-size:12.5px!important;font-weight:700;outline:none;height:40px;padding:0 10px}.venue-quick-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.venue-quick-enquiry-form button{height:44px;min-height:44px;border:0;border-radius:11px;background:linear-gradient(135deg,#0fbaa3,#087f71);color:#fff;font-size:13px!important;font-weight:950;cursor:pointer;box-shadow:0 9px 22px rgba(8,127,113,.18);display:flex!important;align-items:center!important;justify-content:center!important}.venue-quick-enquiry-form button:disabled{opacity:.65;cursor:wait}.venue-quick-status{min-height:18px;font-size:13px!important;line-height:1.4;font-weight:850}.venue-quick-status.success,.venue-quote-status.success{position:relative!important;display:block!important;margin:12px 0 8px!important;padding:16px 18px 16px 52px!important;border:1px solid rgba(39,166,116,.28)!important;border-radius:16px!important;background:linear-gradient(135deg,#effff8 0%,#f7fffb 58%,#fffbea 100%)!important;color:#075a43!important;font-size:13.5px!important;font-weight:850!important;line-height:1.45!important;box-shadow:0 14px 34px rgba(5,95,72,.12),inset 0 1px 0 rgba(255,255,255,.85)!important;text-shadow:none!important}.venue-quick-status.success:before,.venue-quote-status.success:before{content:'✓'!important;position:absolute!important;left:16px!important;top:14px!important;width:24px!important;height:24px!important;display:grid!important;place-items:center!important;border-radius:50%!important;background:linear-gradient(135deg,#19c99b,#0b8b69)!important;color:#fff!important;font-size:15px!important;font-weight:950!important;box-shadow:0 6px 14px rgba(12,139,105,.25)!important}.venue-quick-status.success:after,.venue-quote-status.success:after{content:none!important;display:none!important;margin-top:4px!important;color:#24705c!important;font-size:12px!important;font-weight:700!important;line-height:1.45!important}.venue-quick-status.error,.venue-quote-status.error{color:#b42318;font-weight:850}.venue-quote-card{max-height:min(92vh,680px)!important;overflow:auto!important}.venue-quote-submit,#venueQuoteSubmit{display:flex!important;visibility:visible!important;opacity:1!important;position:sticky!important;bottom:0!important;z-index:5!important;width:100%!important;min-height:46px!important;margin-top:12px!important;align-items:center!important;justify-content:center!important}#venueProfileQuoteAside{display:none!important}.venue-profile-enquiry>.venue-assist-points{margin-top:10px!important}.venue-profile-enquiry>small{display:block;margin-top:8px!important;font-size:11px!important}
      @media(max-width:900px){.venue-profile-enquiry{position:static!important}.venue-quick-enquiry-form{grid-template-columns:1fr 1fr}.venue-quick-title,.venue-quick-subtitle,.venue-quick-enquiry-form button,.venue-quick-status{grid-column:1/-1}.venue-quick-row{display:contents}.venue-profile-details-strip{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
      @media(max-width:620px){body.venue-profile-page{font-size:13px!important}.venue-profile-titlebar h1,#venueProfileName{font-size:31px!important}.venue-profile-details-strip{grid-template-columns:1fr!important;padding:10px!important}.venue-profile-detail-item strong{font-size:12.5px!important}.venue-quick-enquiry-form{grid-template-columns:1fr;padding:12px}.venue-quick-title,.venue-quick-subtitle,.venue-quick-enquiry-form button,.venue-quick-status{grid-column:auto}.venue-quick-row{display:grid;grid-template-columns:1fr 1fr}.venue-profile-page p,.venue-profile-page li,.venue-profile-page a,.venue-profile-page button,.venue-profile-page input,.venue-profile-page select,.venue-profile-page textarea{font-size:13px!important}}
    `;document.head.appendChild(style);
  }

  function installQuickEnquiryForm(){
    const aside=document.querySelector(".venue-profile-enquiry");if(!aside||byId("venueQuickEnquiryForm"))return;
    const intro=aside.querySelector("p"),form=document.createElement("form");
    form.id="venueQuickEnquiryForm";form.className="venue-quick-enquiry-form";
    form.innerHTML=`<div class="venue-quick-title">Check Availability & Prices</div><div class="venue-quick-subtitle">For <strong id="venueQuickVenueName">this venue</strong> · one quick request.</div><label><span>Event *</span><select id="venueQuickEvent" required><option value="">Select event</option><option>Wedding</option><option>Engagement</option><option>Reception</option><option>Birthday</option><option>Corporate Event</option><option>Party</option><option>Anniversary</option><option>Other</option></select></label><label><span>Event Date</span><input id="venueQuickDate" type="date"></label><div class="venue-quick-row"><label><span>Guests</span><input id="venueQuickGuests" type="number" min="1" placeholder="e.g. 250"></label><label><span>Budget / Person</span><input id="venueQuickBudget" type="number" min="0" placeholder="₹ e.g. 1500"></label></div><label><span>Name *</span><input id="venueQuickName" autocomplete="name" required placeholder="Your name"></label><label><span>Mobile *</span><input id="venueQuickMobile" inputmode="numeric" autocomplete="tel" maxlength="14" required placeholder="10-digit mobile"></label><button id="venueQuickSubmit" type="submit">Check Price & Availability →</button><div id="venueQuickStatus" class="venue-quick-status" role="status" aria-live="polite"></div>`;
    addHoneypot(form);
    if(intro)intro.insertAdjacentElement("afterend",form);else aside.prepend(form);
    form.addEventListener("submit",submitQuickEnquiry);
  }

  async function submitQuickEnquiry(event){
    event.preventDefault();if(!client||!currentVenue)return;
    const form=event.currentTarget;
    const occasion=String(byId("venueQuickEvent")?.value||"").trim();
    const eventDate=byId("venueQuickDate")?.value||null;
    const guests=Number(byId("venueQuickGuests")?.value||0)||null;
    const budget=Number(byId("venueQuickBudget")?.value||0)||null;
    const name=String(byId("venueQuickName")?.value||"").trim();
    const mobile=cleanMobile(byId("venueQuickMobile")?.value||"");
    const status=byId("venueQuickStatus"),button=byId("venueQuickSubmit");
    if(honeypotFilled(form))return;
    if(!occasion){status.textContent="Please select your event.";status.className="venue-quick-status error";byId("venueQuickEvent")?.focus();return;}
    if(!isHumanName(name)){status.textContent="Please enter your real name using letters only.";status.className="venue-quick-status error";byId("venueQuickName")?.focus();return;}
    if(!isValidIndianMobile(mobile)){status.textContent="Please enter a valid 10-digit Indian mobile number.";status.className="venue-quick-status error";byId("venueQuickMobile")?.focus();return;}
    const location=[currentVenue.area,currentVenue.city].filter(Boolean).join(", ")||currentVenue.city||null;
    const requirements=[`Specific venue enquiry: ${currentVenue.venue_name}`,`Venue ID: ${currentVenue.id}`,location?`Venue location: ${location}`:null,"Submitted from venue profile availability panel",`Page: ${window.location.pathname||"/venue.html"}`,...attributionLines()].filter(Boolean).join("\n");
    button.disabled=true;button.textContent="Checking…";status.textContent="";status.className="venue-quick-status";
    const{error}=await insertCustomerEnquiry({customer_name:name,mobile,email:null,location,occasion,event_date:eventDate,guests,budget_per_person:budget,requirements,source:venueSource(),status:"new"});
    button.disabled=false;button.textContent="Check Price & Availability →";
    if(error){
      console.error("Venue quick enquiry error:",error);
      status.textContent="Unable to send right now. Please try again or call +91 83683 22256.";
      status.className="venue-quick-status error";
      return;
    }
    window.smvAnalytics?.track("venue_profile_enquiry");
    fireGoogleAdsLeadConversion();
    status.textContent=PREMIUM_SUCCESS;
    status.className="venue-quick-status success";
    event.currentTarget.reset();
    setTimeout(()=>status.scrollIntoView({behavior:"smooth",block:"center"}),80);
  }

  function setupActions(){
    installQuickEnquiryStyles();
    installQuickEnquiryForm();
    document.querySelectorAll(".venue-quote-trigger").forEach(button=>button.addEventListener("click",openQuoteModal));
    document.querySelectorAll("[data-close-quote]").forEach(node=>node.addEventListener("click",closeQuoteModal));
    const quoteForm=byId("venueQuoteForm");
    addHoneypot(quoteForm);
    quoteForm?.addEventListener("submit",submitQuote);
    byId("venueShareBtn")?.addEventListener("click",async()=>{
      const shareUrl=new URL("https://uajqwyoqbbswkfiwosyw.supabase.co/functions/v1/venue-share-preview");
      if(currentVenue?.id)shareUrl.searchParams.set("id",String(currentVenue.id));
      const cleanUrl=shareUrl.toString();
      const shareData={title:currentVenue?.venue_name||"Select My Venue",text:`View ${currentVenue?.venue_name||"this verified venue"} on Select My Venue.`,url:cleanUrl};
      try{
        if(navigator.share)await navigator.share(shareData);
        else{await navigator.clipboard.writeText(cleanUrl);byId("venueShareBtn").textContent="Link Copied";setTimeout(()=>byId("venueShareBtn").textContent="Share",1600);}
      }catch(_){}
    });
    document.addEventListener("keydown",event=>{if(event.key==="Escape")closeQuoteModal();});
  }

  function showError(){byId("venueProfileLoading").hidden=true;byId("venueProfileError").hidden=false;}

  async function loadProfile(){
    if(!validVenueId||!client)return showError();
    const{data,error}=await Promise.resolve(window.smvDirectoryReady).then(result=>result||client.rpc("smv_public_venues"));
    if(error){console.error("Venue profile error:",error);return showError();}
    const venue=(Array.isArray(data)?data:[]).map(item=>item?.venue||item).find(item=>String(item?.id)===venueId);
    if(!venue)return showError();
    const detailsPromise=Promise.resolve(client.rpc('smv_venue_profile_details',{p_venue_id:venue.id}))
      .then(result=>result.error?null:result.data).catch(()=>null);
    const media=await loadStorageMedia(venue);
    renderProfile(venue,media);
    detailsPromise.then(extra=>displayVenueProfile(venue,extra,spaceFields,media)).catch(()=>console.warn('Venue detail panel unavailable'));
    setupEstimate(venue);
    window.SMVCurrentVenue = venue;
    window.SMVCurrentVenueMedia = media;
    window.dispatchEvent(new CustomEvent("smv:venue-ready",{detail:{venue,media}}));
  }

  setupActions();
  loadProfile().catch(error => {
    console.warn("Unable to load the public venue profile", error);
    showError();
  });
})();

