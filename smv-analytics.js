/* SMV public-site analytics. Explicit opt-in, independent of the existing Google Ads tag.
   Do not pass form data, profile IDs, query terms, account IDs, or private URLs. */
(function () {
  "use strict";
  const id = "G-SJE2J8N3SF";
  const preference = "smv_analytics_consent_v1";
  const publicPaths = new Set(["/","/join/","/join/index.html","/affordable-wedding-venues-delhi-ncr.html","/app/","/app/index.html","/banquet-hall-vs-wedding-lawn-delhi-ncr.html","/banquet-halls-in-delhi.html","/banquet-halls-in-gurgaon.html","/banquet-halls-in-noida.html","/birthday-party-vendors-delhi-ncr.html","/birthday-party-venue-checklist-delhi-ncr.html","/birthday-party-venues-delhi-ncr.html","/bridal-makeup-mehendi-delhi-ncr.html","/corporate-event-vendors-delhi-ncr.html","/corporate-event-venue-checklist-delhi-ncr.html","/corporate-event-venues-delhi-ncr.html","/delhi-ncr-venues.html","/dj-live-entertainment-delhi-ncr.html","/engagement-venue-checklist-delhi-ncr.html","/engagement-venues-delhi-ncr.html","/event-budget.html","/event-caterers-cakes-delhi-ncr.html","/event-decorators-delhi-ncr.html","/event-planners-delhi-ncr.html","/event-vendors-in-delhi.html","/event-vendors-in-gurgaon.html","/event-vendors-in-noida.html","/farmhouse-vs-banquet-hall-delhi-ncr.html","/how-to-choose-wedding-venue-capacity-delhi-ncr.html","/how-to-shortlist-wedding-venues-delhi-ncr.html","/index.html","/list-your-venue.html","/luxury-wedding-venues-delhi-ncr.html","/outdoor-wedding-weather-backup-delhi-ncr.html","/party-halls-delhi-ncr.html","/party-halls-in-delhi.html","/party-halls-in-gurgaon.html","/party-halls-in-noida.html","/privacy.html","/pure-veg-wedding-venues-delhi-ncr.html","/reception-venues-delhi-ncr.html","/seo-searches.html","/smart-match.html","/terms.html","/trust-booking-guide.html","/vendor-plans.html","/vendor-register.html","/vendor.html","/vendors.html","/venue.html","/venues-for-anniversary-delhi-ncr.html","/venues-for-baby-shower-delhi-ncr.html","/venues-for-birthday-delhi-ncr.html","/venues-for-conference-delhi-ncr.html","/venues-for-corporate-delhi-ncr.html","/venues-for-engagement-delhi-ncr.html","/venues-for-every-event-delhi-ncr.html","/venues-for-haldi-delhi-ncr.html","/venues-for-kitty-party-delhi-ncr.html","/venues-for-meeting-delhi-ncr.html","/venues-for-mehendi-delhi-ncr.html","/venues-for-other-delhi-ncr.html","/venues-for-party-delhi-ncr.html","/venues-for-private-party-delhi-ncr.html","/venues-for-reception-delhi-ncr.html","/venues-for-roka-delhi-ncr.html","/venues-for-sangeet-delhi-ncr.html","/venues-for-wedding-delhi-ncr.html","/venues-in-anand-vihar-delhi.html","/venues-in-chhatarpur-delhi.html","/venues-in-cyber-hub-gurgaon.html","/venues-in-delhi-chandigarh-highway-haryana.html","/venues-in-delhi.html","/venues-in-dlf-phase-3-gurgaon.html","/venues-in-faridabad.html","/venues-in-greater-kailash-delhi.html","/venues-in-gt-karnal-road-alipur-delhi.html","/venues-in-gurgaon.html","/venues-in-hamjapur-rajasthan.html","/venues-in-haryana.html","/venues-in-jim-corbett-ramnagar-uttarakhand.html","/venues-in-kapashera-bijwasan-delhi.html","/venues-in-kundli-delhi.html","/venues-in-lajpat-nagar-delhi.html","/venues-in-laxmi-nagar-delhi.html","/venues-in-mahavir-enclave-delhi.html","/venues-in-mg-road-gurgaon.html","/venues-in-moti-nagar-delhi.html","/venues-in-noida.html","/venues-in-pitampura-delhi.html","/venues-in-raisina-village-gurgaon.html","/venues-in-rajasthan.html","/venues-in-rajiv-chowk-gurgaon.html","/venues-in-rani-bagh-delhi.html","/venues-in-rohini-delhi.html","/venues-in-sector-149-noida.html","/venues-in-sector-24-moulsari-avenue-gurgaon.html","/venues-in-sector-30-gurgaon.html","/venues-in-sector-41-gurgaon.html","/venues-in-sector-45-gurgaon.html","/venues-in-sector-48-gurgaon.html","/venues-in-sector-63a-gurgaon.html","/venues-in-sector-66-gurgaon.html","/venues-in-sector-72-gurgaon.html","/venues-in-sector-79-gurgaon.html","/venues-in-sector-86-gurgaon.html","/venues-in-sector-89a-gurgaon.html","/venues-in-sector-92-gurgaon.html","/venues-in-sector-95-gurgaon.html","/venues-in-shakti-nagar-delhi.html","/venues-in-uttarakhand.html","/venues-in-wazirpur-delhi.html","/venues.html","/wedding-farmhouses-delhi-ncr.html","/wedding-lawns-delhi-ncr.html","/wedding-photographers-delhi-ncr.html","/wedding-reception-venue-checklist-delhi-ncr.html","/wedding-vendors-delhi-ncr.html","/wedding-venue-booking-questions-delhi-ncr.html","/wedding-venue-booking-timeline-delhi-ncr.html","/wedding-venue-budget-delhi-ncr.html","/wedding-venue-food-tasting-checklist-delhi-ncr.html","/wedding-venue-hidden-costs-delhi-ncr.html","/wedding-venue-site-visit-delhi-ncr.html","/wedding-venues-delhi-ncr.html","/wedding-venues-gt-karnal-road.html","/wedding-venues-in-chhatarpur.html","/wedding-venues-in-delhi.html","/wedding-venues-in-gurgaon.html","/wedding-venues-in-kapashera.html","/wedding-venues-in-noida.html","/wedding-venues-with-parking-delhi-ncr.html","/wedding-venues-with-rooms-delhi-ncr.html"]);
  if (!["https://selectmyvenue.com","https://www.selectmyvenue.com"].includes(location.origin) ||
      !publicPaths.has(location.pathname) ||
      (location.pathname === "/vendor-register.html" && /^#[a-f0-9]{64}$/i.test(location.hash)) ||
      window.smvAnalytics) return;
  const layerName = "smvAnalyticsLayer";
  const disable = "ga-disable-" + id;
  const known = {
    join_venue: ["partner_path_click","venue"],
    join_vendor: ["partner_path_click","vendor"],
    join_plans: ["partner_path_click","vendor_plans"],
    join_share: ["partner_invite_click","whatsapp"],
    join_copy: ["partner_link_copied","copied_link"],
    join_qr: ["partner_qr_download_click","qr"],
    venue_invite: ["partner_invite_click","venue_thanks"],
    vendor_invite: ["partner_invite_click","vendor_plans"],
    customer_enquiry: ["generate_lead","venue_enquiry"],
    customer_quick_enquiry: ["generate_lead","quick_enquiry"],
    customer_search_enquiry: ["generate_lead","search_enquiry"],
    venue_profile_enquiry: ["generate_lead","venue_profile"],
    vendor_quote: ["vendor_quote_request","vendor_quote"],
    vendor_match: ["vendor_quote_request","vendor_match"],
    venue_application: ["venue_owner_application","venue_listing"],
    vendor_registered: ["vendor_registration","vendor_listing"],
    vendor_callback: ["vendor_callback_request","vendor_callback"],
    vendor_plan_free: ["vendor_plan_selected","free"],
    vendor_plan_basic: ["vendor_plan_selected","basic"],
    vendor_plan_premium: ["vendor_plan_selected","premium"],
    vendor_plan_platinum: ["vendor_plan_selected","platinum"],
    vendor_after_enquiry: ["vendor_discovery_click","venue_enquiry"]
  };
  const validSources = new Set(["qr","google","bing","facebook","instagram","youtube","linkedin","pinterest","whatsapp","google_business","google-business","gbp","metricool","threads","reddit","x","twitter","copied_link","smv_venue_enquiry","smv_crm"]);
  const validMedia = new Set(["organic","social","organic_social","organic-social","referral","cpc","video","email","business_profile","local","organic_video","organic-video"]);
  // Campaign values are only accepted from this fixed vocabulary. No arbitrary user input.
  const acceptedCampaign = /^(?:(?:smv[-_])?(?:vendor|venue|customer|event[-_]budget|organic|seo|brand|launch|video|wedding|birthday|corporate)[-_](?:launch|promotion|registration|signup|discovery|organic|growth|awareness|reel|short|video|campaign|owners|listing|calculator|dec(?:ember)?[-_]?2026)(?:[-_]20\d{6})?|vendor[-_]invite|smv[-_]organic[-_](?:vendor|venue|customer)(?:[-_]20\d{6})?)$/;
  function safelyRead() { try { return localStorage.getItem(preference); } catch (_) { return null; } }
  function safelyStore(value) { try { localStorage.setItem(preference,value); } catch (_) {} }
  function safePage() {
    const pathname = location.pathname === "/index.html" ? "/" : location.pathname === "/app/index.html" ? "/app/" : location.pathname;
    const url = new URL(pathname,location.origin);
    const query = new URLSearchParams(location.search);
    for (const [key, values] of [["utm_source", validSources],["utm_medium", validMedia]]) {
      const value = (query.get(key)||"").toLowerCase();
      if (values.has(value)) url.searchParams.set(key,value);
    }
    const campaign = (query.get("utm_campaign")||"").toLowerCase();
    if (acceptedCampaign.test(campaign)) url.searchParams.set("utm_campaign",campaign);
    let ref = "";
    try {
      const r = new URL(document.referrer);
      if (["https:","http:"].includes(r.protocol)) ref = r.origin + "/";
    } catch (_) {}
    return {page_location:url.href,page_referrer:ref,page_title:pathname === "/" ? "Select My Venue" : pathname};
  }
  const context = safePage(); // Preserve sanitized landing attribution if filters replace the URL.
  let allowed = safelyRead() === "allow", initialized = false, viewed = false;
  let panel, preferences;
  window[disable] = !allowed;
  function gtag() {
    (window[layerName] = window[layerName] || []).push(arguments);
  }
  function initialize() {
    if (!allowed) return;
    window[disable] = false;
    if (!initialized) {
      initialized = true;
      gtag("js",new Date());
      gtag("set", context);
      gtag("config",id,{...context,send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,cookie_prefix:"smv_analytics",cookie_flags:"SameSite=Lax;Secure"});
      const tag = document.createElement("script");
      tag.id = "smvGa4Tag";
      tag.async = true;
      tag.referrerPolicy = "no-referrer";
      tag.src = "https://www.googletagmanager.com/gtag/js?id=" + id + "&l=" + layerName;
      document.head.appendChild(tag);
    }
    if (!viewed) {
      viewed = true;
      gtag("event","page_view",{...context,send_to:id});
    }
  }
  function clearAnalyticsCookies() {
    try {
      for (const entry of document.cookie.split(";")) {
        const key = entry.split("=")[0].trim();
        if (/^_?smv_analytics(?:_|$)/.test(key)) {
          document.cookie = key + "=; Max-Age=0; path=/; Secure; SameSite=Lax";
          document.cookie = key + "=; Max-Age=0; path=/; domain=.selectmyvenue.com; Secure; SameSite=Lax";
        }
      }
    } catch (_) {}
  }
  function choose(value, persist = true) {
    allowed = value === "allow";
    if (persist) safelyStore(value);
    window[disable] = !allowed;
    if (allowed) initialize();
    else { viewed = false; clearAnalyticsCookies(); }
    if (panel) panel.hidden = true;
    if (preferences) preferences.setAttribute("aria-expanded","false");
  }
  // Only fixed event types are accepted. Ignore any unrecognized name or additional fields.
  window.smvAnalytics = Object.freeze({
    track(type) {
      if (!allowed || !Object.prototype.hasOwnProperty.call(known,type)) return;
      try {
        initialize();
        const [event, lead_type] = known[type];
        gtag("event",event,{...context,send_to:id,lead_type});
      } catch (_) {} // analytics never blocks a successful form submission
    }
  });
  function showPreferences() {
    if (panel) {
      panel.hidden = false;
      preferences?.setAttribute("aria-expanded","true");
      panel.querySelector("button")?.focus();
    }
  }
  function attach() {
    if (!document.body || document.getElementById("smvAnalyticsPreference")) return;
    const css = document.createElement("style");
    css.textContent = "#smvAnalyticsPanel[hidden]{display:none!important}#smvAnalyticsPanel{box-sizing:border-box;position:fixed;z-index:10000;left:16px;bottom:16px;width:min(380px,calc(100vw - 32px));padding:16px;background:#fff;color:#123c32;border:1px solid #c6d8d0;border-radius:14px;box-shadow:0 8px 36px #092d2630;font:14px/1.45 system-ui,sans-serif;text-align:left}#smvAnalyticsPanel p{margin:7px 0 12px;color:#334b45;font:inherit}#smvAnalyticsPanel a{color:#065d4c;text-decoration:underline}#smvAnalyticsPanel .smv-consent-actions{display:flex;gap:8px;flex-wrap:wrap}#smvAnalyticsPanel button{flex:1;min-width:124px;background:#fff;color:#0e4b3c;border:1px solid #1a7661;border-radius:8px;font:600 14px system-ui;padding:10px;cursor:pointer}#smvAnalyticsPanel button:hover,#smvAnalyticsPanel button:focus-visible{background:#e9f4ef;outline:2px solid #08735c;outline-offset:2px}#smvAnalyticsPreference{font:inherit;color:inherit;background:none;border:0;text-decoration:underline;cursor:pointer;padding:6px}";
    document.head.appendChild(css);
    panel = document.createElement("section");
    panel.id = "smvAnalyticsPanel";
    panel.setAttribute("role","region");
    panel.setAttribute("aria-label","Optional website analytics");
    panel.innerHTML = '<strong>Help improve Select My Venue</strong><p>Allow optional Google Analytics to measure visits and completed requests. Your enquiry details are not included. <a href="/privacy.html#optional-analytics">Privacy policy</a></p><div class="smv-consent-actions"><button type="button" data-choice="allow">Allow analytics</button><button type="button" data-choice="deny">No thanks</button></div>';
    panel.hidden = safelyRead() === "allow" || safelyRead() === "deny";
    panel.querySelectorAll("button").forEach(b => b.addEventListener("click",()=>choose(b.dataset.choice)));
    document.body.appendChild(panel);
    preferences = document.createElement("button");
    preferences.type = "button";
    preferences.id = "smvAnalyticsPreference";
    preferences.textContent = "Analytics preferences";
    preferences.setAttribute("aria-controls",panel.id);
    preferences.setAttribute("aria-expanded",String(!panel.hidden));
    preferences.addEventListener("click",showPreferences);
    (document.querySelector("footer") || document.body).appendChild(preferences);
  }
  if (allowed) initialize();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded",attach,{once:true});
  else attach();
  window.addEventListener("storage",e => {
    if (e.key === preference || e.key === null) choose(safelyRead() === "allow" ? "allow" : "deny",false);
  });
})();
