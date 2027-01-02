import {contactNotice} from './business.js?v=20261229-verify-2';
import {plans,money,support} from './catalog.js?v=20270101-fit';
import {app,$,call,request} from './ui.js?v=20270102-quick';
// Let applicants choose a conversation. Never forward the lead or URL parameters to WhatsApp.
const fromAd=new URLSearchParams(location.search).get('utm_campaign')==='vendor_registration';
const chatText='Namaste SMV, mujhe apni event service register karni hai. Free aur paid plans ki details bata dijiye.';
const chatURL='https://wa.me/'+support+'?text='+encodeURIComponent(chatText);
const chat='<a class="btn vendor-chat" id="vendorChat" target="_blank" rel="noopener noreferrer" href="'+chatURL+'"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 11.8A8.8 8.8 0 0 1 8 19.7L3 21l1.3-5a8.8 8.8 0 1 1 16.5-4.2Z"/><path d="M8.7 7.4c-2.5 2.7 4 9.8 7.1 8l.6-1.2-2.3-1.4-1 1a9 9 0 0 1-3-3.1l1-1-1.2-2.4Z"/></svg>WhatsApp SMV</a>';
app.innerHTML='<div class="row over"><a href="/vendors.html">← Event vendors</a><a class="btn alt" data-owner href="/vendor-account.html">Vendor login →</a></div>'+
 '<section class="vendor-hero compact"><small>FOR EVENT PROFESSIONALS &nbsp; / &nbsp; DELHI NCR</small><h1>List your <em>event business.</em></h1><p>Share your work with Delhi NCR customers. Start with one photo and a price. Get help writing your profile and receive quote requests after review. Zero booking commission. Start free or add direct phone and WhatsApp from ₹299/month.</p><div class="actions"><a href="/vendor-register.html?plan=free" class="btn">Start free →</a>'+chat+'<a class="btn alt" href="#listing-plans">Paid plans from ₹299/mo ↓</a><button class="link" id="talk">Request a call</button></div><p class="vendor-chat-info">Registration help · +91 83683 22256 · Review the message before sending.</p></section>'+
 '<section class="vendor-demand-benefit"><strong>Venue enquiries also open the door to your services</strong><p>When customers submit a venue enquiry on SMV, we offer them the option to discover event vendors — photography, decor, makeup, catering, DJs, planners and more. Your approved listing can be discovered through relevant searches and quote requests, based on service, location, event, availability and plan. Customers decide whether to request a quote; individual leads and bookings are not guaranteed.</p></section>'+
 '<section id="journey" class="journey"><div><small>HOW CUSTOMERS FIND YOU</small><h2>From a search to your inbox</h2></div>'+
 '<div class="path"><article><small>01 &nbsp; DISCOVERY</small><h3>Show your work</h3><p>Customers can discover services after sending a venue enquiry, on venue pages, through the event budget planner or with an English or Hinglish search with guest counts and per-plate budgets. Our AI helps turn a description into editable filters.</p></article>'+
 '<article><small>02 &nbsp; MATCHING</small><h3>Reach a relevant client</h3><p>A direct quote request goes to the chosen vendor when available. With permission, a general request goes to up to three live vendors by service, city, event, budget and open dates. Exact locality matches get preference.</p></article>'+
 '<article><small>03 &nbsp; RESPONSE</small><h3>Take it from here</h3><p>Verify your email or WhatsApp in Notifications for new enquiry alerts. Manage replies and progress from your inbox. Premium and Platinum vendors can share a written quote on the customer’s private page.</p></article></div>'+
 '<div class="example"><small>EXAMPLE &nbsp; / &nbsp; GURGAON</small><strong>“Wedding catering for 200 guests, ₹1 lakh”</strong><p>At ₹500 per guest, the package fits. If you block that slot, the enquiry skips you. The customer confirms availability and books directly with you.</p></div></section>'+
 '<div id="listing-plans" class="row term"><h2>Start free. Grow with more tools.</h2><div class="switch"><button id="monthly">Monthly</button><button id="yearly">Yearly</button></div></div>'+
 '<div class="plan-readiness">'+contactNotice()+'<p>Start with a WhatsApp code or username. Have a business address, PIN, photo and price ready. Get help drafting your profile and choose your final plan before submitting. Free listings have no expiry.</p><p>Run a venue instead? <a href="/list-your-venue.html#applyTitle">Apply as a venue owner →</a></p></div><section id="tiers"></section><details class="box plan-comparison"><summary>Compare what each plan unlocks</summary><div id="comparePlans"></div><p>All listings require review. Paid visibility and enquiry tools do not guarantee leads or bookings.</p></details><aside class="box row"><div><h3>Prefer to talk it through?</h3><p>Ask about eligibility, payment or your portfolio.</p></div><button id="callback">Request a call</button></aside>'+
 '<div class="notes"><h2>How it works</h2><p>1. Choose a plan, sign in and submit your portfolio. With up to three photos, one package and no social links, you can opt to publish on Free after review and pay for your upgrade later. Use the dashboard to check your review status.</p><p>2. We verify your business and private address first. Free listings need no payment. For a paid plan, open <b>Plan &amp; payment</b> in your dashboard. For direct UPI, check the payee and amount, pay once and submit the UTR. SMV checks the bank credit manually before activation. For help, call +91 83683 22256.</p>'+
 '<p>3. Your listing goes live after approval and payment verification, where applicable. Your first paid term starts with paid activation. Request renewal in your dashboard. No automatic debits.</p>'+
 '<p>Check your inbox regularly. It refreshes while open. If there’s no eligible match, the request stays with SMV. Plans cover visibility and features. Enquiries and bookings depend on customer interest. No minimum volume is guaranteed.</p></div>';
// Put the offer above the longer product explanation for acquisition traffic.
const help=$('vendorChat');
if(fromAd)help.parentElement.prepend(help);
help.addEventListener('click',()=>window.smvAnalytics?.track('vendor_whatsapp_help_click'));
const journey=$('journey');
for(const section of [$('listing-plans'),app.querySelector('.plan-readiness'),$('tiers'),app.querySelector('.plan-comparison')]) journey.before(section);
let term='monthly';
function paint(next){
 term=next;
 for(const t of ['monthly','yearly'])$(t).setAttribute('aria-pressed',String(t===next));
 $('tiers').innerHTML=plans.map(p=>'<article class="box '+p.id+'"><small>'+p.title+(p.id==='basic'?' <span class="plan-purpose-label">Direct enquiries</span>':p.id==='premium'?' <span class="plan-purpose-label">Quotes + insights</span>':'')+'</small><h2>'+money(p[term])+'</h2><span>'+(p.monthly?(term==='yearly'?'per year · save '+money(p.monthly*12-p.yearly):'per month'):'No expiry')+'</span>'+
  '<p class="tier-purpose">'+({free:'Quote requests in your inbox. Phone and WhatsApp hidden.',basic:'Add direct phone, WhatsApp and follow-up tools.',premium:'Call & WhatsApp, written quotes, portfolio video and insights.',platinum:'Call & WhatsApp, sponsored visibility and booking analytics.'}[p.id])+'</p><a class="btn" href="/vendor-register.html?plan='+p.id+'&term='+term+'">'+(p.monthly?'Choose '+p.title:'Start free')+' →</a>'+
  '<ul>'+[p.photos+' photos · '+p.packages+' package'+(p.packages>1?'s':''),...p.benefits].map(b=>'<li>'+b+'</li>').join('')+'</ul>'+
  (p.monthly?'<button class="link" data-plan="'+p.title+'">Request a call</button>':'')+'</article>').join('');
}
$('monthly').onclick=()=>paint('monthly');$('yearly').onclick=()=>paint('yearly');
$('tiers').onclick=e=>{if(e.target.dataset.plan)request('callback',e.target.dataset.plan+' · '+term+' subscription')};
$('talk').onclick=$('callback').onclick=()=>request('callback','Help choosing a vendor plan');
paint('monthly');
const comparisons=[['Public listing & enquiry inbox',0],['Direct phone & WhatsApp',1],['Private notes & follow-ups',1],['Written quotes & portfolio video',2],['Profile views & contact clicks',2],['Labelled sponsored visibility',3],['Booking & quote analytics',3]];
$('comparePlans').innerHTML='<table><caption class="visually-hidden">Feature comparison by vendor plan</caption><thead><tr><th scope="col">Feature</th>'+plans.map(p=>'<th scope="col">'+p.title+'</th>').join('')+'</tr></thead><tbody>'+comparisons.map(([feature,min])=>'<tr><th scope="row">'+feature+'</th>'+plans.map((p,i)=>'<td>'+(i>=min?'Included':min===1&&feature.startsWith('Direct')?'Hidden':'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
// Track only a fixed public plan-selection event. No customer details, account identifiers or payment data.
document.addEventListener('click',event=>{
 const link=event.target.closest?.('a[href]');if(!link)return;
 const url=new URL(link.href,location.origin);if(url.origin!==location.origin||url.pathname!=='/vendor-register.html')return;
 const chosen=plans.find(p=>p.id===url.searchParams.get('plan'));if(chosen)window.smvAnalytics?.track('vendor_plan_'+chosen.id);
});

// A vendor or venue owner chooses the recipient. No contacts are read or invitations sent automatically.
const invite = document.createElement('aside');
invite.className='box row';
invite.dataset.owner='';
invite.innerHTML='<div><h3>Know a great vendor?</h3><p>Invite them to list their work for free. Send them the plan details to review.</p></div>'+
 '<div class="actions"><a class="btn" id="inviteVendor" target="_blank" rel="noopener noreferrer">Invite on WhatsApp</a>'+
 '<button type="button" class="btn alt" id="copyVendor">Copy invite link</button></div><span id="inviteStatus" role="status"></span>';
invite.insertAdjacentHTML('beforeend','<a href="/join/#invite">Invite a venue, share in Hindi or download a QR code →</a>');
app.querySelector('.notes').before(invite);
$('inviteVendor').addEventListener('click',()=>window.smvAnalytics?.track('vendor_invite'));
const inviteURL=source=>location.origin+'/vendor-plans.html?utm_source='+source+'&utm_medium=referral&utm_campaign=vendor_invite';
$('inviteVendor').href='https://wa.me/?text='+encodeURIComponent('Show your event services on Select My Venue in Delhi NCR. Start free with 3 photos, 1 package and quote requests. Direct phone and WhatsApp are available on paid plans from ₹299/month. Listings go live after review. See plans here '+inviteURL('whatsapp'));
$('copyVendor').onclick=async()=>{
 const url=inviteURL('copied_link');
 try{await navigator.clipboard.writeText(url);$('inviteStatus').textContent='Invite link copied.'}
 catch{const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Copy vendor invite link');input.value=url;$('inviteStatus').replaceChildren(input);input.select()}
};

