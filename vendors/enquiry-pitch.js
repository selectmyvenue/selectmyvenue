/* Post-venue-enquiry discovery. No personal data, automatic request, or network call. */
(function () {
 "use strict";
 if(window.SMVVenueVendorPitch)return;
 const targets='[data-quick-message],#customerEnquiryMessage,#venueQuoteStatus,#venueQuickStatus,#smvHomepageSearchStatus,.smv-popup-success-box';
 const panels=new Map();
 let scheduled=false;
 const base='/vendors.html?utm_source=smv_venue_enquiry&utm_medium=referral&utm_campaign=vendor_discovery';
 function link(hash=''){
  const app=new URLSearchParams(location.search).get('smv_app')==='customer'||document.documentElement.classList.contains('smv-customer');
  return base+(app?'&smv_app=customer':'')+hash;
 }
 function isReceipt(node) {
  if(node.closest('[hidden]'))return false;
  const text=node.textContent.trim();
  if(node.matches('.smv-popup-success-box'))return /Requirement Received!/i.test(text);
  if(node.id==='smvHomepageSearchStatus')return /^Thank you! Your enquiry has been received by our team\./i.test(text);
  return node.classList.contains('success')&&/requirement received|enquiry (?:has been )?received|site visit request received|enquiry submitted successfully|thank you for choosing select my venue/i.test(text);
 }
 function build() {
  const panel=document.createElement('aside');panel.className='smv-vendor-after-enquiry';panel.setAttribute('aria-label','Explore event vendor services');
  const title=document.createElement('strong');title.textContent='Complete your event with vendors';
  const text=document.createElement('p');text.textContent='While our venue team reviews your enquiry, explore photographers, decorators, makeup artists, caterers, DJs, planners and more. Compare published services and request a quote if you need one.';
  const actions=document.createElement('div');actions.className='smv-vendor-pitch-actions';
  const browse=document.createElement('a');browse.href=link();browse.textContent='Explore event vendors →';
  const request=document.createElement('a');request.href=link('#request');request.textContent='Ask for vendor matches';request.className='smv-vendor-pitch-secondary';
  for(const a of [browse,request]){a.addEventListener('click',()=>window.smvAnalytics?.track('vendor_after_enquiry'));actions.append(a)}
  const note=document.createElement('small');note.textContent='Optional. Your venue enquiry is not automatically sent to vendors.';
  panel.append(title,text,actions,note);return panel;
 }
 function scan() {
  scheduled=false;
  for(const [node,panel] of panels)if(!node.isConnected||!panel.isConnected||!isReceipt(node)){panel.remove();panels.delete(node)}
  for(const node of document.querySelectorAll(targets)){
   if(!isReceipt(node)||panels.has(node))continue;
   const panel=build();
   if(node.matches('.smv-popup-success-box')){
    const close=node.querySelector('#smvSuccessClose');if(close)close.before(panel);else node.append(panel);
   }else if(node.id==='smvHomepageSearchStatus'){
    const grid=document.querySelector('#smvHomepageSearchResults #smvHomepageSearchGrid');
    if(grid)grid.before(panel);else node.after(panel);
   }else node.after(panel);
   panels.set(node,panel);
  }
 }
 function schedule(){if(scheduled)return;scheduled=true;requestAnimationFrame(scan)}
 function start(){
  if(!document.body||document.getElementById('smvVendorPitchStyle'))return;
  const css=document.createElement('style');css.id='smvVendorPitchStyle';
  css.textContent='.smv-vendor-after-enquiry{box-sizing:border-box!important;grid-column:1/-1!important;width:100%!important;min-width:0!important;max-width:100%!important;margin:12px 0!important;padding:clamp(12px,2vw,18px)!important;background:#f0f7f0!important;border:1px solid #c9dfd0!important;border-radius:13px!important;color:#123f34!important;text-align:left!important;line-height:1.5!important;font:inherit;overflow-wrap:break-word!important}.smv-vendor-after-enquiry strong{display:block;color:#174c3c!important;font-size:15px!important;line-height:1.35!important}.smv-vendor-after-enquiry p{margin:7px 0 10px!important;color:#39584d!important;font-size:13px!important;line-height:1.5!important}.smv-vendor-pitch-actions{display:flex!important;gap:8px!important;flex-wrap:wrap!important}.smv-vendor-pitch-actions a{display:inline-flex!important;box-sizing:border-box!important;align-items:center!important;justify-content:center!important;text-decoration:none!important;min-height:44px!important;min-width:0!important;max-width:100%!important;white-space:normal!important;background:#0b5b4b!important;color:#fff!important;border:1px solid #0b5b4b!important;border-radius:9px!important;padding:9px 13px!important;text-align:center!important;font-size:13px!important;font-weight:700!important}.smv-vendor-pitch-actions a.smv-vendor-pitch-secondary{background:#fff!important;color:#0b5141!important;border-color:#a7c8b7!important}.smv-vendor-pitch-actions a:focus-visible{outline:3px solid #c3984d!important;outline-offset:2px!important}.smv-vendor-after-enquiry small{display:block;color:#4e695f!important;font-size:11px!important;margin-top:8px!important;line-height:1.45!important}.smv-popup-success:has(.smv-vendor-after-enquiry){padding:18px 14px!important;align-items:flex-start!important}.smv-popup-success:has(.smv-vendor-after-enquiry) .smv-success-icon{width:44px!important;height:44px!important;margin:0 auto 8px!important;font-size:24px!important}@media(max-width:450px){.smv-vendor-pitch-actions a{flex:1 1 100%!important}}';
  document.head.append(css);
  new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden']});
  scan();
 }
 window.SMVVenueVendorPitch={refresh:schedule};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
