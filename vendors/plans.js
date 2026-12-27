import {plans,money} from './catalog.js?v=vendor2412c';
import {app,$,call,request} from './ui.js?v=20261227-ga4';
app.innerHTML='<div class="row over"><a href="/vendors.html">← Event vendors</a><a class="btn alt" data-owner href="/vendor-account.html">Vendor login →</a></div>'+
 '<section class="vendor-hero compact"><small>FOR EVENT PROFESSIONALS &nbsp; / &nbsp; DELHI NCR</small><h1>List your <em>event business.</em></h1><p>Reach people planning weddings, birthdays and corporate events in Delhi NCR. Show your packages and photos with zero booking commission.</p><div class="actions"><a href="/vendor-register.html?plan=free" class="btn">Start free →</a><a class="btn alt" href="#listing-plans">Compare paid plans ↓</a><button class="link" id="talk">Request a call</button></div></section>'+
 '<section id="journey" class="journey"><div><small>HOW CUSTOMERS FIND YOU</small><h2>From a search to your inbox</h2></div>'+
 '<div class="path"><article><small>01 &nbsp; DISCOVERY</small><h3>Show your work</h3><p>Customers find services through venue pages, the event budget planner or an English or Hinglish search. Our AI helps turn a description into editable filters.</p></article>'+
 '<article><small>02 &nbsp; MATCHING</small><h3>Reach a relevant client</h3><p>A direct quote request goes to the chosen vendor when available. With permission, a general request goes to up to three live vendors by service, city, event, budget and open dates. Exact locality matches get preference.</p></article>'+
 '<article><small>03 &nbsp; RESPONSE</small><h3>Take it from here</h3><p>Check your inbox, enable alerts while the dashboard is open and track progress. Premium and Platinum vendors can share a written quote on the customer’s private page.</p></article></div>'+
 '<div class="example"><small>EXAMPLE &nbsp; / &nbsp; GURGAON</small><strong>“Wedding catering for 200 guests, ₹1 lakh”</strong><p>At ₹500 per guest, the package fits. If you block that slot, the enquiry skips you. The customer confirms availability and books directly with you.</p></div></section>'+
 '<div id="listing-plans" class="row term"><h2>Start free. Grow with more tools.</h2><div class="switch"><button id="monthly">Monthly</button><button id="yearly">Yearly</button></div></div>'+
 '<section id="tiers"></section><aside class="box row"><div><h3>Prefer to talk it through?</h3><p>Ask about eligibility, payment or your portfolio.</p></div><button id="callback">Request a call</button></aside>'+
 '<div class="notes"><h2>How it works</h2><p>1. Choose a plan, create your login and submit your portfolio. Use the dashboard to check your review status.</p><p>2. We check the business first. For paid listings, use the business UPI details when enabled in your account or call +91 83683 22256. Submit the bank reference once. SMV checks the credit before publication.</p>'+
 '<p>3. Your listing goes live after approval and payment verification, where applicable. Your paid term starts on publication. Request renewal in your dashboard. No automatic debits.</p>'+
 '<p>Check your inbox regularly. It refreshes while open. If there’s no eligible match, the request stays with SMV. Plans cover visibility and features. Enquiries and bookings depend on customer interest. No minimum volume is guaranteed.</p></div>';
let term='monthly';
function paint(next){
 term=next;
 for(const t of ['monthly','yearly'])$(t).setAttribute('aria-pressed',String(t===next));
 $('tiers').innerHTML=plans.map(p=>'<article class="box '+p.id+'"><small>'+p.title+'</small><h2>'+money(p[term])+'</h2><span>'+(p.monthly?(term==='yearly'?'per year · save '+money(p.monthly*12-p.yearly):'per month'):'No expiry')+'</span>'+
  '<p class="tier-purpose">'+({free:'Get listed, receive enquiries and manage availability.',basic:'Unlock direct contact and follow-ups.',premium:'Add written quotes, video and activity insights.',platinum:'Add labelled visibility and booking analytics.'}[p.id])+'</p><a class="btn" href="/vendor-register.html?plan='+p.id+'&term='+term+'">'+(p.monthly?'Choose '+p.title:'Start free')+' →</a>'+
  '<ul>'+[p.photos+' photos · '+p.packages+' package'+(p.packages>1?'s':''),...p.benefits].map(b=>'<li>'+b+'</li>').join('')+'</ul>'+
  (p.monthly?'<button class="link" data-plan="'+p.title+'">Request a call</button>':'')+'</article>').join('');
}
$('monthly').onclick=()=>paint('monthly');$('yearly').onclick=()=>paint('yearly');
$('tiers').onclick=e=>{if(e.target.dataset.plan)request('callback',e.target.dataset.plan+' · '+term+' subscription')};
$('talk').onclick=$('callback').onclick=()=>request('callback','Help choosing a vendor plan');
paint('monthly');

// A vendor or venue owner chooses the recipient. No contacts are read or invitations sent automatically.
const invite = document.createElement('aside');
invite.className='box row';
invite.dataset.owner='';
invite.innerHTML='<div><h3>Know a great vendor?</h3><p>Invite them to list their work for free. Send them the plan details to review.</p></div>'+
 '<div class="actions"><a class="btn" id="inviteVendor" target="_blank" rel="noopener noreferrer">Invite on WhatsApp</a>'+
 '<button type="button" class="btn alt" id="copyVendor">Copy invite link</button></div><span id="inviteStatus" role="status"></span>';
app.querySelector('.notes').before(invite);
const inviteURL=source=>location.origin+'/vendor-plans.html?utm_source='+source+'&utm_medium=referral&utm_campaign=vendor_invite';
$('inviteVendor').href='https://wa.me/?text='+encodeURIComponent('Show your event services on Select My Venue in Delhi NCR. Start free with 3 photos and 1 package. Listings go live after review. See plans here '+inviteURL('whatsapp'));
$('copyVendor').onclick=async()=>{
 const url=inviteURL('copied_link');
 try{await navigator.clipboard.writeText(url);$('inviteStatus').textContent='Invite link copied.'}
 catch{const input=document.createElement('input');input.readOnly=true;input.setAttribute('aria-label','Copy vendor invite link');input.value=url;$('inviteStatus').replaceChildren(input);input.select()}
};

