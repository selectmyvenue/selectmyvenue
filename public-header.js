(function(){"use strict";

var HEADER_HTML = `<header id="smvSiteHeader" class="site-header">
  <div class="header-inner">
    <a href="/#home" class="brand" aria-label="Select My Venue home"><img src="logo.png" alt="Select My Venue" class="main-logo"></a>
    <nav id="mainNav" aria-label="Main navigation">
      <a href="/#home" data-nav-home>Home</a>
      <a href="venues.html">Browse Venues</a>
      <a href="vendors.html">Vendors</a>
      <a href="vendor-plans.html" data-owner data-smv-extra>List Your Business</a>
      <a href="delhi-ncr-venues.html" data-smv-extra>Delhi NCR</a>
      <a href="/#aiPlanner">AI Planner</a>
      <a href="/smart-match.html" data-smv-extra>Smart Match</a>
      <a href="/app/" data-smv-extra data-smv-install>Download App</a>
      <a href="/#how">How It Works</a>
      <a href="venues.html?view=shortlist" data-nav-saved><span aria-hidden="true" class="saved-heart">♡</span> Shortlist <span class="saved-count" hidden></span></a>
      <a href="list-your-venue.html"><small class="listing-note">FREE</small> List Your Venue</a>
      <a href="/#enquiry" class="nav-cta">Find My Venue</a>
    </nav>
    <a class="header-contact" href="tel:+918368322256" aria-label="Call Select My Venue at +91 83683 22256"><span class="phone-prefix"><span aria-hidden="true">✆</span> +91</span> 83683 22256</a>
    <button class="menu-toggle" id="menuToggle" type="button" aria-label="Menu" aria-controls="mainNav" aria-expanded="false"><span aria-hidden="true"></span></button>
  </div>
</header>`;

function ensureStyle(){
  var old=document.getElementById("smvCanonicalHeaderCss");
  if(old)old.remove();
  var link=document.createElement("link");
  link.id="smvCanonicalHeaderCss";
  link.rel="stylesheet";
  link.href="shared-home-header.css?v=20261211-logo-fit";
  document.head.appendChild(link);var mobile=document.createElement("link");mobile.id="smvCustomerMobileCss";mobile.rel="stylesheet";mobile.href="customer-mobile-20261001.css?v=20261001-v3";document.head.appendChild(mobile);var finalMobile=document.createElement("link");finalMobile.id="smvFinalMobileUiCss";finalMobile.rel="stylesheet";finalMobile.href="mobile-ui-final-20261001.css?v=20261001-final-3";document.head.appendChild(finalMobile);
}

function rebuildHeader(){
  var existing=document.querySelector("header.site-header, header.page-header");
  if(!existing)return;
  var wrap=document.createElement("div");
  wrap.innerHTML=HEADER_HTML;
  if (document.documentElement.classList.contains("smv-customer")) {
    wrap.querySelector('a[href="list-your-venue.html"]')?.remove();
    wrap.querySelector('[data-owner]')?.remove();
    wrap.querySelector('a[href="/smart-match.html"]')?.removeAttribute("data-smv-extra");
  }
  if (location.pathname === "/list-your-venue.html") {
    wrap.querySelectorAll("[data-smv-extra]").forEach(link => link.remove());
  } else {
    // Include generated city, event and guide pages without editing generated files.
    const install = wrap.querySelector("[data-smv-install]");
    function copyInstallLink() {
      const link = install.cloneNode(true);
      link.removeAttribute("data-smv-extra");
      return link;
    }
    const crumbs = document.querySelector("main.search-landing-main > .breadcrumbs, main.organic-page > .crumb");
    if (crumbs) {
      const row = document.createElement("div");
      row.className = "smv-install-row";
      crumbs.before(row);
      row.append(crumbs, copyInstallLink());
    }
    const footer = document.querySelector("footer.page-footer");
    if (footer && !footer.querySelector("[data-smv-install]")) footer.appendChild(copyInstallLink());
  }
  existing.replaceWith(wrap.firstElementChild);
}

function markActive() {
  const header = document.getElementById("smvSiteHeader");
  if (!header) return;
  const path = location.pathname.split("/").pop() || "index.html";
  let href;
  if (path === "index.html") {
    href = ["/#how", "/#aiPlanner", "/#enquiry"].includes("/" + location.hash) ? "/" + location.hash : "/#home";
  } else if (["vendor.html","vendor-plans.html","vendor-register.html","vendors.html"].includes(path)) {
    href = "vendors.html";
  } else if (path === "venues.html" || path === "venue.html") {
    href = new URLSearchParams(location.search).get("view") === "shortlist" ? "venues.html?view=shortlist" : "venues.html";
  } else if (path === "delhi-ncr-venues.html" || path.startsWith("venues-in-")) {
    href = "delhi-ncr-venues.html";
  } else if (path === "smart-match.html") {
    href = "/smart-match.html";
  } else if (path === "list-your-venue.html") {
    href = path;
  }
  for (const link of header.querySelectorAll("#mainNav a")) {
    const current = link.getAttribute("href") === href;
    link.classList.toggle("active", current);
    if (current) link.setAttribute("aria-current", link.pathname === location.pathname && !link.hash ? "page" : "location");
    else link.removeAttribute("aria-current");
  }
}

const savedKey = "smv_venue_shortlist_v2";
function savedVenues() {
  try {
    const ids = JSON.parse(localStorage.getItem(savedKey) || "[]");
    return Array.isArray(ids) ? [...new Set(ids.filter(Boolean).map(String))] : [];
  } catch (_) { return []; }
}

function syncSavedCount() {
  const ids = savedVenues();
  const link = document.querySelector("#smvSiteHeader [data-nav-saved]");
  if (link) {
    const badge = link.querySelector(".saved-count");
    badge.textContent = String(ids.length);
    badge.hidden = ids.length === 0;
    link.setAttribute("aria-label", "Shortlist, " + ids.length + (ids.length === 1 ? " saved venue" : " saved venues"));
  }
  for (const control of document.querySelectorAll("button[data-save-venue]")) {
    const saved = ids.includes(control.dataset.saveVenue);
    control.setAttribute("aria-pressed", String(saved));
    control.querySelector("[data-heart]").textContent = saved ? "♥" : "♡";
  }
}

function toggleSavedVenue(event) {
  const button = event.target.closest("button[data-save-venue]");
  if (!button || !button.dataset.saveVenue) return;
  const id = button.dataset.saveVenue;
  const ids = savedVenues();
  const next = ids.includes(id) ? ids.filter(value => value !== id) : [...ids, id].slice(-8);
  try {
    localStorage.setItem(savedKey, JSON.stringify(next));
    document.dispatchEvent(new Event("smv:shortlist-changed"));
  } catch (_) {
    button.title = "Allow browser storage to save venues on this device.";
  }
}

function initMenu(){
  // One delegated owner for the menu. The mobile shell calls the same
  // installer, so a tap can never toggle the menu twice.
  if(window.__smvMenuDelegationInstalled)return;
  window.__smvMenuDelegationInstalled=true;
  function close(){
    var btn=document.getElementById("menuToggle"),nav=document.getElementById("mainNav");
    if(nav)nav.classList.remove("open");
    if(btn)btn.setAttribute("aria-expanded","false");
  }
  document.addEventListener("click",function(e){
    var target=e.target;
    if(!target||!target.closest)return;
    var btn=target.closest("#menuToggle");
    if(btn){
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      var nav=document.getElementById("mainNav");
      if(!nav)return;
      var open=nav.classList.toggle("open");
      btn.setAttribute("aria-expanded",open?"true":"false");
      return;
    }
    if(target.closest(".smv-nav-more"))return;
    if(target.closest("#mainNav a")){close();return;}
    if(!target.closest(".site-header"))close();
  },true);
  document.addEventListener("keydown",function(e){if(e.key==="Escape" && document.getElementById("mainNav")?.classList.contains("open")){close();document.getElementById("menuToggle")?.focus();}});
}

function loadAIAssistant(){
  var path=(location.pathname.split("/").pop()||"index.html").toLowerCase();
  var isDiscoveryPage=path==="index.html"||path==="venues.html"||path==="venue.html"||path==="smart-match.html"||path==="delhi-ncr-venues.html"||/(^|-)venues?-/i.test(path);
  if(!isDiscoveryPage||window.__SMV_FINAL_REAL_AI_INITIALIZED||document.querySelector("script[data-smv-ai-assistant]"))return;
  var css=document.getElementById("smvAIAssistantCss");
  if(!css){css=document.createElement("link");css.id="smvAIAssistantCss";css.rel="stylesheet";css.href="smv-ai-assistant.css?v=20261115-context-discovery-1";document.head.appendChild(css);}
  var script=document.createElement("script");
  script.src="smv-ai-assistant.js?v=20261220-match";
  script.async=false;
  script.setAttribute("data-smv-ai-assistant","1");
  document.body.appendChild(script);
}
function installEntry(){
  if (location.pathname === "/list-your-venue.html") return;
  if (document.querySelector('script[src="/app/install.js"]')) return;
  const manifest = document.createElement("link");
  manifest.rel = "manifest";
  manifest.href = "/manifest.webmanifest";
  const style = document.createElement("link");
  style.rel = "stylesheet";
  style.href = "/app/entry.css?v=20261221-links";
  const loader = document.createElement("script");
  loader.src = "/app/install.js";
  document.head.append(manifest, style, loader);
}

function init(){
  installEntry();
  if(document.querySelector('main.organic-page,main.search-landing-main,main.venue-directory-main,main#match')){
    const style=document.createElement('link');
    style.rel='stylesheet';style.href='/vendors/related.css?v=20261223';
    document.head.append(style);
    import('/vendors/context.js?v=20261223').catch(()=>{});
  }
  ensureStyle(); rebuildHeader(); markActive(); initMenu(); loadAIAssistant(); syncSavedCount();
  document.addEventListener("click", toggleSavedVenue);
  window.addEventListener("hashchange", markActive);
  window.addEventListener("pageshow", syncSavedCount);
  window.addEventListener("storage", event => {
    if (event.key === savedKey || event.key === null) syncSavedCount();
  });
  document.addEventListener("smv:shortlist-changed", syncSavedCount);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});else init();
})();