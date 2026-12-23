import {plans,money} from './catalog.js';
import {app,$,call,request} from './ui.js';
app.innerHTML='<div class="row over"><a href="/vendors.html">← Event vendors</a>'+call+'</div>'+
 '<section class="vendor-hero compact"><small>FOR EVENT PROFESSIONALS &nbsp; / &nbsp; DELHI NCR</small><h1>List your <em>event business.</em></h1><p>Reach people planning weddings, birthdays and corporate events in Delhi NCR. Show your packages and photos with zero booking commission.</p><div class="actions"><a href="/vendor-register.html?plan=free" class="btn">Start free →</a><button class="link" id="talk">Request a call</button></div></section>'+
 '<div class="row term"><h2>Listing plans</h2><div class="switch"><button id="monthly">Monthly</button><button id="yearly">Yearly</button></div></div>'+
 '<section id="tiers"></section><aside class="box row"><div><h3>Prefer to talk it through?</h3><p>Ask about eligibility, payment or your portfolio.</p></div><button id="callback">Request a call</button></aside>'+
 '<div class="notes"><h2>How it works</h2><p>1. Choose your plan, add your work and submit your profile for review.</p><p>2. We call to verify your business and arrange manual payment for paid plans. Pay only after confirming the details with SMV at +91 83683 22256.</p>'+
 '<p>3. Your listing goes live after approval and payment verification, where applicable. Your paid term starts on publication. Renewal is manual.</p>'+
 '<p>Plans cover visibility and features. Enquiries and bookings depend on customer interest. No minimum volume is guaranteed.</p></div>';
let term='monthly';
function paint(next){
 term=next;
 for(const t of ['monthly','yearly'])$(t).setAttribute('aria-pressed',String(t===next));
 $('tiers').innerHTML=plans.map(p=>'<article class="box '+p.id+'"><small>'+p.title+'</small><h2>'+money(p[term])+'</h2><span>'+(p.monthly?(term==='yearly'?'per year · save '+money(p.monthly*12-p.yearly):'per month'):'No expiry')+'</span>'+
  '<a class="btn" href="/vendor-register.html?plan='+p.id+'&term='+term+'">'+(p.monthly?'Choose '+p.title:'Start free')+' →</a>'+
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
