(function () {
  "use strict";
  const hero = document.querySelector("main .hero");
  if (!hero || document.getElementById("smvHomepageSearchForm")) return;

  let matchedVenues = [];
  const selectedCompareIds = new Set();

  const style = document.createElement("style");
  style.textContent = `
    .smv-home-search{position:relative;isolation:isolate;overflow:hidden;width:100%;max-width:none;box-sizing:border-box;margin:0;padding:clamp(42px,5vw,76px) max(18px,calc((100vw - 1220px)/2));border:0;border-radius:0;background:linear-gradient(90deg,rgba(3,27,23,.94) 0%,rgba(3,37,31,.84) 48%,rgba(3,31,27,.62) 100%),url('assets/hero/hero-bright-wedding-v2.webp') center 48%/cover no-repeat;color:#fff8e9;box-shadow:0 24px 65px rgba(0,0,0,.22);z-index:4}
    .smv-home-search:before{content:"";position:absolute;inset:0;z-index:-1;background:radial-gradient(ellipse at 78% 18%,rgba(224,190,111,.2),transparent 38%),linear-gradient(0deg,rgba(2,24,20,.28),transparent 42%);pointer-events:none}
    .smv-home-search h2{max-width:900px;margin:0 auto 10px;color:#fff8e9;font-family:Georgia,"Times New Roman",serif;font-size:clamp(30px,4.2vw,54px);font-weight:500;line-height:1.06;letter-spacing:-.035em;text-align:center;text-wrap:balance}
    .smv-home-search>p{max-width:760px;margin:0 auto;color:rgba(255,249,235,.9);font-size:14px;line-height:1.7;text-align:center}
    .smv-search-trust{display:flex;justify-content:center;flex-wrap:wrap;gap:9px;margin:19px auto 22px}
    .smv-search-trust span{display:inline-flex;align-items:center;gap:7px;min-height:34px;padding:0 13px;border:1px solid rgba(235,215,168,.35);border-radius:999px;background:rgba(4,35,29,.58);color:#fff7e7;font-size:11px;font-weight:800;backdrop-filter:blur(10px)}
    .smv-search-trust span:before{content:"✓";color:#e6c77d;font-weight:950}
    #smvHomepageSearchForm{width:min(1120px,100%);box-sizing:border-box;margin:0 auto;padding:clamp(18px,2.4vw,30px);border:1px solid rgba(226,195,125,.62);border-radius:22px;background:rgba(251,249,243,.97);color:#173d35;box-shadow:0 25px 65px rgba(0,0,0,.3),inset 0 1px 0 rgba(255,255,255,.9);backdrop-filter:blur(14px)}
    .smv-search-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:15px 14px;margin-top:0}
    .smv-search-field{min-width:0}
    .smv-search-field label{display:block;margin-bottom:7px;color:#36534a;font-size:10px;font-weight:900;letter-spacing:.07em;text-transform:uppercase}
    /* Date flexibility is a compact inline checkbox, never a full-width text input. */
    .smv-search-field .smv-date-flexible{display:flex;align-items:center;gap:9px;width:max-content;max-width:100%;margin:10px 0 0;padding:8px 12px;border:1px solid #e6dcc4;border-radius:999px;background:linear-gradient(120deg,#fffdf8,#f8f1e3);color:#53685e;font-size:11px;font-weight:800;letter-spacing:0;text-transform:none;cursor:pointer}
    .smv-search-field .smv-date-flexible input[type="checkbox"]{appearance:auto;-webkit-appearance:checkbox;display:inline-block;width:17px!important;height:17px!important;min-width:17px!important;min-height:17px!important;max-width:17px!important;margin:0!important;padding:0!important;flex:0 0 17px;border:0;border-radius:4px;accent-color:#0b6656;box-shadow:none!important}
    .smv-search-field .smv-date-flexible input[type="checkbox"]:focus-visible{outline:3px solid rgba(184,149,73,.3);outline-offset:2px}
    .smv-search-field:has(input[type="date"]){align-self:start}
    .smv-search-field input[type="date"]{color-scheme:light}
    .smv-search-intro{display:grid;gap:5px;margin:0 0 19px;padding:0 0 15px;border-bottom:1px solid #e9e1d1}
    .smv-search-intro strong{color:#a17b32;font-size:10px;font-weight:950;letter-spacing:.16em}
    .smv-search-intro span{color:#65766e;font-size:12px;line-height:1.5}
    .smv-search-field input:hover,.smv-search-field select:hover{border-color:#c8b27b}
    .smv-search-advanced{transition:border-color .18s,box-shadow .18s}
    .smv-search-advanced[open]{border-color:#d4bd83;box-shadow:0 8px 22px rgba(47,63,50,.06)}
    .smv-search-advanced summary{padding:2px 0}
    .smv-search-submit{position:relative;overflow:hidden;min-height:58px;border-radius:14px;background:linear-gradient(110deg,#f2d58f 0%,#e2b85f 48%,#c99a32 100%);box-shadow:0 12px 26px rgba(153,112,30,.22),inset 0 1px rgba(255,255,255,.55);font-size:16px;letter-spacing:.01em}
    .smv-search-submit:focus-visible{outline:3px solid rgba(184,149,73,.35);outline-offset:3px}
    .smv-search-owner{border-color:rgba(231,207,151,.45);box-shadow:0 12px 30px rgba(0,0,0,.16)}

    .smv-search-field input,.smv-search-field select{width:100%;min-height:49px;box-sizing:border-box;padding:0 13px;border:1px solid #d8dfd8;border-radius:11px;background:#fff;color:#193d34;font:inherit;font-size:13px;outline:none;transition:border-color .18s,box-shadow .18s}
    .smv-search-field input:focus,.smv-search-field select:focus{border-color:#b89549;box-shadow:0 0 0 3px rgba(184,149,73,.15)}
    .smv-search-field input::placeholder{color:#8b9992}
    .smv-search-advanced{grid-column:1/-1;margin-top:2px;padding:11px 13px;border:1px solid #e4e8df;border-radius:12px;background:#fffdf8}.smv-search-advanced summary{color:#52685f;font-size:11px;font-weight:900;cursor:pointer}.smv-search-advanced .smv-search-grid{margin-top:12px}.smv-search-advanced .smv-search-field{max-width:360px}
    .smv-search-submit{display:block;width:100%;min-height:54px;margin-top:19px;border:1px solid rgba(145,107,28,.35);border-radius:12px;background:linear-gradient(110deg,#e9c76f,#c99a32);color:#17382f;font-size:17px;font-weight:950;letter-spacing:.005em;box-shadow:0 9px 22px rgba(153,112,30,.2);cursor:pointer;transition:transform .18s,filter .18s,box-shadow .18s}
    .smv-search-submit:hover{transform:translateY(-2px);filter:brightness(1.035);box-shadow:0 13px 26px rgba(153,112,30,.25)}
    .smv-search-contact{margin-top:16px;padding:16px;border:1px solid #e4d7b7;border-radius:14px;background:#fffdf7}.smv-search-contact[hidden]{display:none}
    .smv-search-contact h3{margin:0 0 5px;color:#173d35;font-size:18px}.smv-search-contact p{margin:0 0 12px;color:#62736e;font-size:12px}
    .smv-search-contact-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .smv-search-consent{display:flex;gap:8px;align-items:flex-start;margin-top:12px;color:#526b63;font-size:11px}.smv-search-consent input{margin-top:2px;accent-color:#0b6656}
    .smv-search-status{min-height:18px;margin:10px 0 0;color:#355e52;font-size:12px;text-align:center}
    .smv-search-owner{display:flex;align-items:center;justify-content:space-between;gap:20px;width:min(1120px,100%);box-sizing:border-box;margin:18px auto 0;padding:17px 20px;border:1px solid rgba(231,207,151,.28);border-radius:15px;background:rgba(3,34,29,.76);color:#f8f1df;backdrop-filter:blur(12px)}
    .smv-search-owner strong{display:block;margin-bottom:4px;color:#f2d48e;font-size:14px}.smv-search-owner p{margin:0;color:#e2e8df;font-size:11px;line-height:1.5}
    .smv-search-owner a{display:inline-flex;align-items:center;justify-content:center;min-height:42px;padding:0 16px;border:1px solid rgba(232,199,118,.65);border-radius:10px;background:linear-gradient(110deg,#e9c76f,#c99a32);color:#17382f;font-size:11px;font-weight:950;text-decoration:none;white-space:nowrap}
    .smv-search-results{width:min(1200px,calc(100% - 36px));margin:30px auto;padding:22px;border-radius:18px;background:#062b26;color:#fff}
    .smv-search-results[hidden]{display:none}.smv-search-result-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
    .smv-search-result{overflow:hidden;border:1px solid #ffffff22;border-radius:12px;background:#0b3932}
    .smv-search-result img{width:100%;height:155px;object-fit:cover}.smv-search-result div{padding:12px}
    .smv-search-result h3{font-size:17px;color:#fff}.smv-search-result p{margin-top:5px;color:#c5dbd4;font-size:12px}
    .smv-search-result .price{color:#f3d37d;font-weight:800}
    .smv-search-result h3 a{color:#fff;text-decoration:underline;text-decoration-color:rgba(243,211,125,.65);text-underline-offset:3px}
    .smv-search-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
    .smv-search-result-actions a{display:inline-flex;align-items:center;justify-content:center;min-height:38px;padding:0 12px;border-radius:9px;background:#e9c76f;color:#17382f;font-size:11px;font-weight:900;text-decoration:none}
    .smv-search-result-actions a.secondary{border:1px solid #d8c58d;background:transparent;color:#fff4d8}
    .smv-search-result .match-label{margin-top:10px;color:#f3d37d;font-size:10px;font-weight:900;text-transform:uppercase;letter-spacing:.06em}
    .smv-search-result .confirm-label{margin-top:8px;color:#f4d6a1;font-size:11px}
    .smv-compare-pick{display:flex;align-items:center;gap:8px;margin-top:10px;color:#f8e9c3;font-size:12px;font-weight:800;cursor:pointer}.smv-compare-pick input{width:16px;height:16px;accent-color:#e9c76f}
    .smv-compare-panel{width:min(1200px,calc(100% - 36px));margin:0 auto 30px;padding:20px;border:1px solid #d9c38b;border-radius:18px;background:#fffdf7;color:#183d34;box-shadow:0 16px 42px rgba(0,0,0,.12)}.smv-compare-panel[hidden]{display:none}.smv-compare-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px}.smv-compare-head h3{color:#173d35}.smv-compare-head button,.smv-compare-clear{border:1px solid #c8ad6c;border-radius:9px;padding:8px 12px;background:#f3e5c2;color:#24473c;font-weight:800;cursor:pointer}.smv-compare-scroll{overflow-x:auto}.smv-compare-table{width:100%;border-collapse:collapse;min-width:520px}.smv-compare-table th,.smv-compare-table td{padding:11px;border-bottom:1px solid #e8e0cf;text-align:left;font-size:12px;vertical-align:top}.smv-compare-table th{color:#8a6829;background:#faf4e7}.smv-compare-table td:first-child{font-weight:850;color:#36564b}.smv-compare-note{margin:10px 0 0;color:#6d776f;font-size:11px}
    @media(max-width:760px){.smv-compare-panel{width:calc(100% - 20px);padding:14px}.smv-compare-head{align-items:flex-start;flex-direction:column}}
    .smv-search-empty a{color:#f3d37d;font-weight:800}
    @media(max-width:760px){.smv-home-search{padding:38px 14px 28px;background-position:58% center}.smv-home-search h2{font-size:clamp(29px,7vw,40px)}.smv-home-search>p{font-size:12px}.smv-search-grid,.smv-search-contact-grid{grid-template-columns:1fr 1fr;gap:12px}.smv-search-owner{align-items:flex-start;flex-direction:column;gap:12px}.smv-search-owner a{width:100%}.smv-search-results{width:calc(100% - 20px);padding:14px}.smv-search-result-grid{grid-template-columns:1fr}}
    @media(max-width:480px){.smv-search-grid,.smv-search-contact-grid{grid-template-columns:1fr}.smv-home-search{padding:30px 10px 22px}#smvHomepageSearchForm{padding:15px;border-radius:16px}.smv-search-trust{gap:6px;margin:15px auto}.smv-search-trust span{min-height:30px;padding:0 10px;font-size:9px}.smv-search-submit{font-size:15px}}
    @media(prefers-reduced-motion:reduce){.smv-search-submit{transition:none}}

    /* Compact premium search card, scoped to the homepage discovery form. */
    .smv-home-search{padding:clamp(28px,4vw,56px) max(16px,calc((100% - 1200px)/2));background-position:center 48%}
    .smv-home-search .smv-search-eyebrow{color:#efd49b;text-transform:uppercase;letter-spacing:.14em;font-size:11px;font-weight:800;margin:0 auto 10px}
    .smv-home-search h2{font-size:clamp(30px,3.5vw,46px)}
    #smvHomepageSearchForm{width:min(980px,100%);padding:clamp(16px,2.5vw,28px);border:1px solid #d5bb83;border-radius:22px;background:linear-gradient(145deg,#fffdf8,#f7f3e9);box-shadow:0 22px 65px #001e1980,inset 0 1px 0 #fff}
    #smvHomepageSearchForm .smv-search-intro{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px;padding-bottom:14px}
    .smv-search-intro .smv-intro-copy{display:grid;gap:5px;min-width:0}
    #smvHomepageSearchForm .smv-search-intro strong{color:#795a25;font-size:11px;letter-spacing:.1em}
    #smvHomepageSearchForm .smv-search-intro span{color:#405c51}
    #smvHomepageSearchForm .smv-step-badge{flex-shrink:0;border:1px solid #c9d8c9;border-radius:999px;padding:7px 10px;background:#edf4eb;color:#254b3d;font-size:10px;font-weight:800}
    #smvHomepageSearchForm .smv-search-grid{gap:15px 14px}
    #smvHomepageSearchForm .smv-search-field label{color:#254b3d;font-size:12px;font-weight:750;letter-spacing:0;text-transform:none}
    #smvHomepageSearchForm .smv-search-field :is(input:not([type=checkbox]),select){min-height:46px;border-color:#cbd3c9;border-radius:10px;font-size:14px}
    #smvHomepageSearchForm .smv-search-field input::placeholder{color:#687971}
    #smvHomepageSearchForm .smv-search-field input:disabled{background:#eaece6;color:#687971}
    #smvHomepageSearchForm .smv-date-flexible{margin-top:7px;padding:5px 9px}
    #smvHomepageSearchForm .smv-search-advanced{border-color:#d8cfb9;background:#fffdf8}
    #smvHomepageSearchForm .smv-search-advanced summary{font-size:12px;color:#345747}
    #smvHomepageSearchForm .smv-search-submit{min-height:50px;margin-top:15px;background:linear-gradient(110deg,#efcf84,#d3a74c);font-size:15px;color:#17382f}
    #smvHomepageSearchForm .smv-search-status:empty{display:none}
    #smvHomepageSearchForm .smv-search-reassurance{margin:12px 0 0;color:#405c51;font-size:11px;text-align:center;line-height:1.5}
    #smvHomepageSearchForm .smv-budget-hint{display:block;margin-top:5px;font-size:11px;line-height:1.4;color:#405c51}
    #smvHomepageSearchForm .smv-budget-hint[hidden]{display:none}
    .smv-search-owner{width:min(980px,100%)}
    @media(max-width:600px){.smv-home-search{padding:26px 12px}.smv-home-search .smv-search-trust{margin:12px auto 16px}#smvHomepageSearchForm{padding:15px;border-radius:16px}#smvHomepageSearchForm .smv-search-grid{gap:12px}#smvHomepageSearchForm .smv-search-field :is(input:not([type=checkbox]),select){font-size:16px}#smvHomepageSearchForm .smv-search-intro{align-items:flex-start;flex-wrap:wrap}#smvHomepageSearchForm .smv-search-submit{font-size:15px}}

    /* Editorial discovery experience: photographic side panel, actual form alongside it. */
    html body .smv-home-search{padding:clamp(24px,3.5vw,48px) max(14px,calc((100% - 1180px)/2));background:#f5eee0;color:#173c31;box-shadow:none;overflow:hidden}
    html body .smv-home-search:before{background:radial-gradient(ellipse at 10% 20%,#e4d1a875,transparent 50%);pointer-events:none}
    .smv-search-editorial{display:grid;grid-template-columns:minmax(0,.78fr) minmax(0,1.22fr);width:100%;max-width:1180px;margin:auto;border:1px solid #cfb784;border-radius:24px;overflow:hidden;background:#fffaf2;box-shadow:0 20px 50px #4c38201c;isolation:isolate}
    .smv-search-story{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-width:0;padding:clamp(22px,3.5vw,42px);min-height:510px;overflow:hidden;background:linear-gradient(180deg,#092c2310 0%,#092c2366 32%,#062d24f5 85%),url('assets/hero/garden-celebration-dusk.webp') center/cover no-repeat;color:#fffaf0}
    .smv-search-story:before{content:"";position:absolute;inset:12px;border:1px solid #e5ce9690;border-radius:15px;pointer-events:none}
    html body .smv-home-search .smv-search-story .smv-search-eyebrow{font-size:11px;color:#f4dba0;text-align:left;margin:0 0 12px;line-height:1.4;letter-spacing:.12em}
    html body .smv-home-search .smv-search-story h2{font:500 clamp(31px,3.2vw,48px)/1.04 Georgia,serif;text-align:left;letter-spacing:-.035em;color:#fff9ed;margin:0 0 12px;max-width:13ch}
    html body .smv-home-search .smv-search-story h2 em{color:#f2d595;font-weight:400}
    .smv-search-story>p:not(.smv-search-eyebrow){font-size:14px;color:#f0eee5;line-height:1.6;margin:0 0 18px;max-width:34ch}
    .smv-search-story .smv-search-trust{display:grid;justify-content:start;gap:7px;margin:0}
    .smv-search-story .smv-search-trust span{padding:0;min-height:0;background:none;border:0;border-radius:0;backdrop-filter:none;font-size:12px;font-weight:650;color:#fff6e2}
    .smv-search-story .smv-story-rule{width:48px;border-top:1px solid #ead19a;margin:0 0 14px}
    html body #smvHomepageSearchForm{width:100%;max-width:none;margin:0;padding:clamp(18px,3vw,36px);border:0;border-radius:0;background:#fffaf2;box-shadow:none;min-width:0}
    #smvHomepageSearchForm .smv-search-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:13px 14px}
    #smvHomepageSearchForm .smv-search-intro{border-bottom:1px solid #dfd0b3;gap:10px}
    #smvHomepageSearchForm .smv-search-intro strong{font:500 clamp(21px,2vw,28px)/1.15 Georgia,serif;letter-spacing:0;color:#173f34}
    #smvHomepageSearchForm .smv-search-intro span{font-size:12px}
    #smvHomepageSearchForm .smv-search-field :is(input:not([type=checkbox]),select){border:1px solid #d3c7ad;background:#fff;min-height:44px;font-size:14px}
    #smvHomepageSearchForm .smv-search-field label{font-size:12px;color:#284e40}
    #smvHomepageSearchForm .smv-search-submit{background:#16483a;color:#fff8e9;border:1px solid #be9a50;box-shadow:0 7px 18px #204c3526;border-radius:9px;min-height:49px}
    #smvHomepageSearchForm .smv-search-advanced{padding:10px 12px;border-radius:8px}
    #smvHomepageSearchForm .smv-search-owner{display:none}
    .smv-search-owner{max-width:1180px;width:100%;background:#143d31;margin-top:14px}
    .smv-preset-row{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
    #smvHomepageSearchForm .smv-preset-row button{min-height:28px;padding:3px 8px;border:1px solid #d4c6a5;border-radius:6px;background:#faf4e6;color:#365747;font-size:11px;cursor:pointer;font-weight:650}
    #smvHomepageSearchForm .smv-preset-row button[aria-pressed="true"]{background:#1b4c3c;color:#fff;border-color:#1b4c3c}
    #smvHomepageSearchForm .smv-preset-row button:focus-visible{outline:2px solid #856621;outline-offset:2px}
    @media(max-width:900px){.smv-search-editorial{grid-template-columns:1fr}.smv-search-story{min-height:0;padding:28px 24px;background-position:center 42%;background-image:linear-gradient(90deg,#092c23ef,#092c2355),url('assets/hero/garden-celebration-dusk.webp')}.smv-search-story .smv-search-trust{display:flex;flex-wrap:wrap;gap:8px 15px}.smv-search-story>p:not(.smv-search-eyebrow){max-width:40ch;font-size:13px;margin-bottom:12px}.smv-search-story h2{max-width:20ch!important}.smv-search-story:before{inset:8px}}
    @media(max-width:480px){html body .smv-home-search{padding:14px 10px}.smv-search-editorial{border-radius:17px}.smv-search-story{padding:24px 19px}html body .smv-home-search .smv-search-story h2{font-size:32px}.smv-search-story .smv-search-trust span{font-size:10px}html body #smvHomepageSearchForm{padding:16px 13px}#smvHomepageSearchForm .smv-search-grid{grid-template-columns:1fr}#smvHomepageSearchForm .smv-search-field :is(input:not([type=checkbox]),select){font-size:16px}#smvHomepageSearchForm .smv-search-intro{margin-bottom:13px}#smvHomepageSearchForm .smv-step-badge{font-size:10px}}
  `;
  document.head.appendChild(style);

  const box = document.createElement("section");
  box.className = "smv-home-search";
  box.innerHTML = '<div class="smv-search-editorial"><div class="smv-search-story"><p class="smv-search-eyebrow">✦ AI Venue Discovery Platform</p><span class="smv-story-rule" aria-hidden="true"></span><h2>Beautiful celebrations <em>begin here.</em></h2><p>Discover suitable venues based on your event, preferred location, guest count and budget.</p>' +
    '<div class="smv-search-trust"><span>Free for customers &amp; families</span><span>Instant venue matches</span><span>No booking commission for venue partners</span></div></div>' +
    '<form id="smvHomepageSearchForm"><div class="smv-search-intro"><div class="smv-intro-copy"><strong>Get a smarter venue shortlist</strong><span>Start with your event and city. Everything else is optional.</span></div><span class="smv-step-badge" id="smvSearchStep">01 / Discover venues</span></div><div class="smv-search-grid">' +
    '<div class="smv-search-field"><label for="smv-search-eventType">Event type *</label><select id="smv-search-eventType" name="eventType" required><option value="">Choose your event</option><option>Wedding</option><option>Engagement</option><option>Reception</option><option>Birthday</option><option>Anniversary</option><option>Corporate Event</option><option>Party</option><option>Other</option></select></div>' +
    '<div class="smv-search-field"><label for="smv-search-city">Preferred city *</label><select id="smv-search-city" name="city" required><option value="">Select city</option><option>Delhi</option><option>Gurgaon</option></select></div>' +
    '<div class="smv-search-field"><label for="smv-search-area">Preferred locality / area</label><input id="smv-search-area" name="area" maxlength="100" placeholder="e.g. Dwarka, Gurgaon"></div>' +
    '<div class="smv-search-field"><label for="smv-search-eventDate">Event date (optional)</label><input type="date" id="smv-search-eventDate" name="eventDate"><label class="smv-date-flexible"><input type="checkbox" name="eventDateNotDecided" value="yes"><span>Date not decided</span></label></div>' +
    '<div class="smv-search-field"><label for="smv-search-guests">Expected guest count</label><input type="number" min="1" max="100000" id="smv-search-guests" name="guests" placeholder="e.g. 250"><div class="smv-preset-row" aria-label="Guest count presets"><button type="button" data-preset-field="guests" data-preset-value="100" aria-pressed="false">100</button><button type="button" data-preset-field="guests" data-preset-value="250" aria-pressed="false">250</button><button type="button" data-preset-field="guests" data-preset-value="500" aria-pressed="false">500</button></div></div>' +
    '<div class="smv-search-field"><label for="smv-search-budgetPerPerson">Max budget per guest (₹)</label><input type="number" min="0" max="10000000" id="smv-search-budgetPerPerson" name="budgetPerPerson" placeholder="e.g. 1500"><div class="smv-preset-row" aria-label="Budget per guest presets"><button type="button" data-preset-field="budgetPerPerson" data-preset-value="1000" aria-pressed="false">₹1,000</button><button type="button" data-preset-field="budgetPerPerson" data-preset-value="1500" aria-pressed="false">₹1,500</button><button type="button" data-preset-field="budgetPerPerson" data-preset-value="2500" aria-pressed="false">₹2,500</button></div><small class="smv-budget-hint" id="smvBudgetHint" aria-live="polite" hidden></small></div>' +
    '<details class="smv-search-advanced"><summary>Refine your shortlist · Venue type &amp; food (optional)</summary><div class="smv-search-grid"><div class="smv-search-field"><label for="smv-search-venueType">Venue type</label><select id="smv-search-venueType" name="venueType"><option value="">Any type</option><option>Banquet Hall</option><option>Hotel</option><option>Restaurant</option><option>Farmhouse</option><option>Resort</option></select></div><div class="smv-search-field"><label for="smv-search-food">Food preference</label><select id="smv-search-food" name="food"><option value="">Any</option><option>Veg</option><option>Non-Veg</option><option>Both</option><option>Jain</option></select></div></div></details>' +
    '<div class="smv-search-field" style="position:absolute;left:-10000px" aria-hidden="true"><label for="smv-search-website">Website</label><input id="smv-search-website" name="website" tabindex="-1" autocomplete="off"></div></div>' +
    '<div id="smvSearchContact" class="smv-search-contact" hidden><h3>Where should we send your venue matches?</h3><p>Please share your contact details so our team can help with your requirements.</p><div class="smv-search-contact-grid">' +
    '<div class="smv-search-field"><label for="smv-search-customerName">Your name *</label><input id="smv-search-customerName" name="customerName" maxlength="100" autocomplete="name" placeholder="Enter your full name"></div>' +
    '<div class="smv-search-field"><label for="smv-search-mobile">Mobile number *</label><input id="smv-search-mobile" name="mobile" type="tel" inputmode="numeric" maxlength="14" autocomplete="tel" placeholder="10-digit mobile number"></div></div>' +
    '<label class="smv-search-consent"><input type="checkbox" name="contactConsent" value="yes"><span>I agree that Select My Venue may contact me about this venue enquiry.</span></label></div>' +
    '<button class="smv-search-submit" type="submit">Get My Smart Venue Shortlist →</button><p class="smv-search-reassurance">Free for customers · Browse matches without sharing your contact details.</p><p id="smvHomepageSearchStatus" class="smv-search-status" role="status" aria-live="polite"></p></form></div>' +
    '<div class="smv-search-owner"><div><strong>Own a venue? Get discovered by customers.</strong><p>Build your venue presence, receive relevant enquiries and manage opportunities with Partner CRM. You keep your booking value—SMV charges no booking commission. Partner listing plans are separate.</p></div><a href="list-your-venue.html">List Your Venue →</a></div>';
  (document.getElementById("occasion-collections") || hero).after(box);

  const results = document.createElement("section");
  results.id = "smvHomepageSearchResults";
  results.className = "smv-search-results";
  results.hidden = true;
  results.innerHTML = '<h2>Suitable venues for your search</h2><p>Based on published venue information. Price and availability must be confirmed.</p><div id="smvHomepageSearchGrid" class="smv-search-result-grid"></div>';
  box.after(results);
  const comparePanel = document.createElement("section");
  comparePanel.className = "smv-compare-panel";
  comparePanel.id = "smvVenueCompare";
  comparePanel.hidden = true;
  comparePanel.innerHTML = '<div class="smv-compare-head"><div><h3>Compare your shortlisted venues</h3><p>Select up to 3 venues to compare the published details side by side.</p></div><button type="button" data-compare-clear>Clear selection</button></div><div class="smv-compare-scroll"><table class="smv-compare-table"><tbody id="smvCompareRows"></tbody></table></div><p class="smv-compare-note">Prices, capacity and event-date availability are indicative only where shown. Confirm final details directly with each venue.</p>';
  results.after(comparePanel);

  const form = box.querySelector("form");
  const status = box.querySelector("#smvHomepageSearchStatus");
  const contact = box.querySelector("#smvSearchContact");
  const grid = results.querySelector("#smvHomepageSearchGrid");
  const step = form.querySelector('#smvSearchStep');
  const date = form.elements.eventDate;
  const flexible = form.elements.eventDateNotDecided;
  const budgetHint = form.querySelector('#smvBudgetHint');
  flexible.addEventListener('change', () => { date.disabled = flexible.checked; if (flexible.checked) date.value = ''; });
  function updateBudgetHint() {
    const guests = Number(form.elements.guests.value), budget = Number(form.elements.budgetPerPerson.value);
    budgetHint.hidden = !(guests > 0 && budget > 0 && Number.isFinite(guests * budget));
    if (!budgetHint.hidden) budgetHint.textContent = 'Guest budget estimate: ₹' + (guests * budget).toLocaleString('en-IN') + ' (excludes extras)';
  }
  form.elements.guests.addEventListener('input', updateBudgetHint);
  form.elements.budgetPerPerson.addEventListener('input', updateBudgetHint);
  function syncPresets() {
    form.querySelectorAll('[data-preset-field]').forEach(button => {
      button.setAttribute('aria-pressed', String(form.elements[button.dataset.presetField].value === button.dataset.presetValue));
    });
  }
  form.addEventListener('click', event => {
    const button = event.target.closest('[data-preset-field]');
    if (!button || !['guests','budgetPerPerson'].includes(button.dataset.presetField)) return;
    const input = form.elements[button.dataset.presetField];
    input.value = button.dataset.presetValue;
    input.dispatchEvent(new Event('input', {bubbles:true}));
  });
  form.elements.guests.addEventListener('input', syncPresets);
  form.elements.budgetPerPerson.addEventListener('input', syncPresets);
  const esc = v => String(v ?? "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]));
  function renderVenueResults(venues, emptyMessage) {
    grid.innerHTML = "";
    matchedVenues = Array.isArray(venues) ? venues : [];
    selectedCompareIds.clear();
    comparePanel.hidden = true;
    if (!matchedVenues.length) {
      grid.innerHTML = '<div class="smv-search-empty"><p>' + esc(emptyMessage) + '</p><p><a href="venues.html">Browse all available venues</a></p></div>';
    }
    matchedVenues.forEach(v => {
      const c = document.createElement("article");
      c.className = "smv-search-result";
      const id = String(v.id || "");
      const profileUrl = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)
        ? "venue.html?id=" + encodeURIComponent(id) : "";
      let imageUrl = "";
      try {
        const candidate = new URL(String(v.cover_image_url || ""), window.location.href);
        if (candidate.protocol === "https:" || candidate.protocol === "http:") imageUrl = candidate.href;
      } catch (_) {}
      const image = imageUrl ? '<img loading="lazy" src="' + esc(imageUrl) + '" alt="' + esc(v.venue_name || "Venue") + '" decoding="async">' : "";
      const title = profileUrl ? '<a href="' + esc(profileUrl) + '">' + esc(v.venue_name || "Venue") + '</a>' : esc(v.venue_name || "Venue");
      const reasons = Array.isArray(v.matchReasons) ? v.matchReasons : [];
      const confirmations = Array.isArray(v.needsConfirmation) ? v.needsConfirmation : [];
      const capacity = v.capacity_max ? "Up to " + Number(v.capacity_max).toLocaleString("en-IN") + " guests" : "Capacity to confirm";
      const price = v.price_min_per_person == null ? "Price on request" : "₹" + Number(v.price_min_per_person).toLocaleString("en-IN") + "/person";
      const actions = profileUrl
        ? '<div class="smv-search-result-actions"><a href="' + esc(profileUrl) + '">View Venue Details →</a><a class="secondary" href="' + esc(profileUrl + "&quote=1") + '">Check Availability</a></div>'
        : '<p class="confirm-label">Contact our team to view this venue profile.</p>';
      c.innerHTML = image + '<div><h3>' + title + '</h3><p>' + esc(v.venue_type || "Venue") + ' · ' + esc([v.area,v.city].filter(Boolean).join(", ")) + '</p><p>' + esc(capacity) + '</p><p class="price">' + esc(price) + '</p><label class="smv-compare-pick"><input type="checkbox" data-compare-index="' + matchedVenues.indexOf(v) + '" aria-label="Add ' + esc(v.venue_name || "venue") + ' to comparison"> Compare this venue</label>' +
        (reasons.length ? '<p class="match-label">Matching details</p><p>' + esc(reasons.join(" · ")) + '</p>' : '') +
        (confirmations.length ? '<p class="confirm-label"><strong>Confirm with venue:</strong> ' + esc(confirmations.join(" · ")) + '</p>' : '<p class="confirm-label">Confirm final pricing and date availability directly with the venue.</p>') +
        actions + '</div>';
      grid.append(c);
    });
    results.hidden = false;
  }
  let contactStepShown = false;
  let submitted = false;

  form.addEventListener("submit", async e => {
    e.preventDefault();
    if (submitted || form.querySelector('.smv-search-submit').disabled) return;
    const p = Object.fromEntries(new FormData(form).entries());
    if (!p.eventType || !p.city) {
      status.textContent = "Please select occasion and city.";
      return;
    }
    if (!contactStepShown) {
      const button = form.querySelector(".smv-search-submit");
      button.disabled = true;
      button.textContent = "Finding verified venues…";
      status.textContent = "Searching approved public listings. No enquiry is being submitted.";
      try {
        const previewPayload = {
          eventType:p.eventType,
          city:p.city,
          area:p.area || "",
          eventDate:p.eventDateNotDecided === "yes" ? "" : (p.eventDate || ""),
          guests:p.guests ? Number(p.guests) : null,
          budgetPerPerson:p.budgetPerPerson ? Number(p.budgetPerPerson) : null,
          venueType:p.venueType || "",
          food:p.food || ""
        };
        const previewResponse = await fetch("https://uajqwyoqbbswkfiwosyw.supabase.co/functions/v1/smv-homepage-venue-preview", {
          method:"POST",
          headers:{"Content-Type":"application/json","apikey":"sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7","Authorization":"Bearer sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7"},
          body:JSON.stringify(previewPayload)
        });
        const previewData = await previewResponse.json();
        if (!previewResponse.ok || !previewData || previewData.success !== true || !Array.isArray(previewData.venues)) {
          throw new Error(previewData && previewData.error ? previewData.error : "Venue search is temporarily unavailable.");
        }
        renderVenueResults(previewData.venues, "No exact public listing matched these requirements. Try a broader area or adjust your guest count or budget.");
        contact.hidden = false;
        contactStepShown = true;
        step.textContent = '02 / Optional assistance';
        form.querySelector(".smv-search-submit").textContent = "Send My Enquiry →";
        status.textContent = "Here are your venue matches. Browsing is free—share your contact details only if you want the SMV team to assist.";
        results.scrollIntoView({behavior:"smooth",block:"start"});
      } catch (error) {
        contact.hidden = false;
        contactStepShown = true;
        step.textContent = '02 / Optional assistance';
        status.textContent = "Live venue preview is temporarily unavailable. You can still share your details and our team will help with your shortlist.";
        button.textContent = "Send My Enquiry →";
      } finally {
        button.disabled = false;
      }
      return;
    }

    const name = String(p.customerName || "").trim();
    if (!name || !p.mobile) {
      status.textContent = "Your venue matches are already visible. To send an enquiry to our team, please add your name and mobile number.";
      form.querySelector('[name="customerName"]').focus();
      return;
    }
    const mobile = String(p.mobile || "").replace(/[\s()-]/g, "");
    const digits = mobile.replace(/^\+91/, "").replace(/^91(?=\d{10}$)/, "");
    if (name.length < 2) { status.textContent = "Please enter your name."; form.querySelector('[name="customerName"]').focus(); return; }
    if (!/^\d{10}$/.test(digits) || !/^[6-9]\d{9}$/.test(digits)) { status.textContent = "Please enter a valid 10-digit Indian mobile number."; form.querySelector('[name="mobile"]').focus(); return; }
    if (!p.contactConsent) { status.textContent = "Please confirm that we may contact you about this enquiry."; return; }

    const payload = {...p, eventDate:p.eventDateNotDecided==="yes"?"":p.eventDate, customerName:name, mobile:digits};
    const button = form.querySelector(".smv-search-submit");
    submitted = true;
    button.disabled = true;
    button.textContent = "Saving enquiry & finding venues…";
    status.textContent = "Submitting your requirements securely…";
    try {
      const r = await fetch("https://uajqwyoqbbswkfiwosyw.supabase.co/functions/v1/smv-homepage-search", {
        method:"POST",
        headers:{"Content-Type":"application/json","apikey":"sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7","Authorization":"Bearer sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7"},
        body:JSON.stringify(payload)
      });
      const d = await r.json();
      if (!r.ok || !d.success || !d.crmLeadCreated) throw new Error(d.error || "Your enquiry could not be saved. Please try again.");
      window.smvAnalytics?.track("customer_search_enquiry");
      renderVenueResults(d.venues, "No exact public listing matched these requirements. Your enquiry is safely received, and our team can help explore more options.");
      status.textContent = "Thank you! Your enquiry has been received by our team. Here are suitable public listings.";
      results.scrollIntoView({behavior:"smooth",block:"start"});
      button.textContent = "Enquiry Submitted ✓";
    } catch (err) {
      status.textContent = err.message || "Submission failed. Please try again.";
      submitted = false;
      button.disabled = false;
      button.textContent = "Try Again →";
    }
  });

  function renderComparison() {
    const chosen = matchedVenues.filter((v, i) => selectedCompareIds.has(String(i)));
    comparePanel.hidden = chosen.length === 0;
    if (!chosen.length) { comparePanel.querySelector("#smvCompareRows").innerHTML = ""; return; }
    const rows = [
      ["Venue", v => esc(v.venue_name || "Venue")],
      ["Type", v => esc(v.venue_type || "Not listed")],
      ["Location", v => esc([v.area, v.city].filter(Boolean).join(", ") || "Not listed")],
      ["Capacity", v => v.capacity_max ? "Up to " + Number(v.capacity_max).toLocaleString("en-IN") + " guests" : "Confirm with venue"],
      ["Starting price", v => v.price_min_per_person == null ? "Price on request" : "₹" + Number(v.price_min_per_person).toLocaleString("en-IN") + " / person"],
      ["Price confirmation", v => Array.isArray(v.needsConfirmation) && v.needsConfirmation.length ? esc(v.needsConfirmation.join(" · ")) : "Confirm final quote and date availability"]
    ];
    const head = "<tr><th>Compare</th>" + chosen.map(v => "<th>" + esc(v.venue_name || "Venue") + "</th>").join("") + "</tr>";
    comparePanel.querySelector("#smvCompareRows").innerHTML = head + rows.map(([label, value]) => "<tr><td>" + label + "</td>" + chosen.map(v => "<td>" + value(v) + "</td>").join("") + "</tr>").join("");
  }

  grid.addEventListener("change", e => {
    const input = e.target.closest("[data-compare-index]");
    if (!input) return;
    const id = String(input.dataset.compareIndex);
    if (input.checked && selectedCompareIds.size >= 3) {
      input.checked = false;
      status.textContent = "You can compare up to 3 venues at a time.";
      return;
    }
    if (input.checked) selectedCompareIds.add(id); else selectedCompareIds.delete(id);
    renderComparison();
  });
  comparePanel.addEventListener("click", e => {
    if (!e.target.closest("[data-compare-clear]")) return;
    selectedCompareIds.clear();
    grid.querySelectorAll("[data-compare-index]").forEach(input => { input.checked = false; });
    renderComparison();
  });
})();
