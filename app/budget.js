import {inr} from './criteria.js';
const el = id => document.getElementById(id);
const form = el('plan');
const fields = [...form.querySelectorAll('input,select')];

const source = new URLSearchParams(location.search);

// No personal or free-text fields in shared plans. Restore a complete valid copy or none.
function safeValue(field, value) {
  if (field.tagName === 'SELECT') return [...field.options].some(o => o.value === value);
  return /^\d{1,9}$/.test(value) && +value >= +field.min && +value <= +field.max;
}
function restore() {
  const shared = new URLSearchParams(location.hash.slice(1));
  if (shared.has('total')) {
    if (fields.every(f => safeValue(f, shared.get(f.name)))) {
      for (const field of fields) field.value = shared.get(field.name);
      el('origin').textContent = 'Shared plan · Changes here only affect your copy.';
    } else {
      el('origin').textContent = 'This shared plan is incomplete. Showing example amounts instead.';
    }
  } else {
    for (const f of fields.filter(f => f.tagName === 'SELECT')) {
      if (safeValue(f, source.get(f.name))) f.value = source.get(f.name);
    }
  }
}
const controls = ['whatsapp', 'copy', 'native'].map(el);
el('native').hidden = !navigator.share;
function changes() {
  el('feedback').textContent = '';
  el('manual').hidden = true;
  const valid = fields.every(f => f.validity.valid && safeValue(f, f.value));
  controls.forEach(b => b.disabled = !valid);
  el('receiptBody').hidden = !valid;
  el('rate').classList.add('long');
  const {event,city,total,guests,decor,photo,extra,buffer} = Object.fromEntries(
    fields.map(f => [f.name, f.type === 'number' ? f.valueAsNumber : f.value])
  );
  el('occasion').textContent = event + ' · ' + city;
  const eventType = ({'Corporate Event':'Corporate','Baby Shower':'Baby shower'})[event] || event;
  function service(category, amount) {
    const params = new URLSearchParams({city,event:eventType});
    if (category) params.set('category',category);
    if (valid) params.set('guests',guests);
    if (valid && amount > 0) params.set('budget', amount);
    return '/vendors.html?' + params + (category ? '#request' : '');
  }
  const birthday = event === 'Birthday';
  const wedding = ['Wedding','Reception','Engagement','Roka','Haldi','Mehendi','Sangeet'].includes(event);
  el('decorQuote').href = service(birthday ? 'Balloon decoration' : wedding ? 'Wedding decoration' :
    event === 'Baby Shower' ? 'Baby welcome decor' : 'Flowers & floral design', decor);
  const photoParams = new URLSearchParams({city,event:eventType,group:'0'});
  if (valid) photoParams.set('guests',guests);
  if (valid && photo > 0) photoParams.set('budget',photo);
  el('photoQuote').href = service(birthday ? 'Birthday photography' : 'Wedding photography', photo);
  // The catalogue has no generic photography category. Let these customers pick one.
  if (!birthday && !wedding) el('photoQuote').href = '/vendors.html?' + photoParams + '#request';
  el('moreServices').href = service();
  if (!valid) {
    el('rate').textContent = 'Check your figures';
    el('summary').textContent = 'Use whole numbers, at least one guest and a reserve from 0 to 100%. Enter zero for unused costs.';
    return;
  }
  const fixed = decor + photo + extra;
  const held = Math.ceil(total * buffer / 100);
  const left = total - fixed - held;
  const rate = Math.floor(left / guests);
  const parts = [Math.max(0,left),fixed,held];
  ['available','fixed','held'].forEach((id,i) => {
    el(id).textContent = inr(parts[i]);
    el('bar').children[i].style.width = (parts[i] / Math.max(total, fixed + held) * 100) + '%';
  });
  el('bar').hidden = left < 0;
  el('matches').hidden = el('choices').hidden = rate < 1;
  el('explain').hidden = rate < 1;
  if (rate < 1) {
    el('rate').textContent = left < 0 ? inr(-left) + ' over budget' : 'No budget per plate';
    el('summary').textContent = 'Reduce costs or increase the total before searching for venues.';
    return;
  }
  el('rate').classList.toggle('long',rate >= 100000);
  el('rate').textContent = inr(rate);
  el('summary').textContent = 'per guest for ' + guests.toLocaleString('en-IN') + (guests===1 ? ' guest' : ' guests') + ' · venue and food combined';
  const delta = Math.min(25,Math.max(1,Math.round(guests / 10)));
  el('scenarios').replaceChildren();
  for (const count of [guests - delta, guests, guests + delta]) {
    if (count < 1 || count > 99999) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(count === guests));
    button.textContent = count + (count === 1 ? ' guest' : ' guests');
    const price = document.createElement('b');
    price.textContent = inr(Math.floor(left/count));
    button.append(price);
    button.onclick = () => {
      form.elements.guests.value = count;
      edited();
      el('scenarios').querySelector('[aria-pressed=true]')?.focus({preventScroll:true});
    };
    el('scenarios').append(button);
  }
  const params = new URLSearchParams({city,event,guests,budget:rate});
  el('matches').href = '/smart-match.html#' + params;
}
function edited(){
  el('origin').textContent = 'Your figures · Edit any amount to update the plan.';
  changes();
}
function shareLink(channel) {
  const url=new URL('/event-budget.html',location.origin);
  url.search=new URLSearchParams({utm_source:channel,utm_medium:'referral',utm_campaign:'event_budget'});
  url.hash=new URLSearchParams(new FormData(form));
  return url.href;
}
function shareText(){
  const f = form.elements;
  return 'Let’s check this ' + f.namedItem('event').value.toLowerCase() + ' budget for ' +
    f.guests.value + (f.guests.value === '1' ? ' guest in ' : ' guests in ') + f.city.value + '. What would you change?';
}
async function copy(url) {
  try {
    await navigator.clipboard.writeText(url);
    el('feedback').textContent = 'Plan link copied.';
  } catch {
    el('manual').hidden = false;
    el('manual').value = url;
    el('manual').select();
    el('feedback').textContent = 'Copy the selected link to share your plan.';
  }
}
el('copy').onclick = () => copy(shareLink('copied_link'));
el('whatsapp').onclick = () => window.open('https://wa.me/?text=' +
  encodeURIComponent(shareText()+'\n'+shareLink('whatsapp')), '_blank', 'noopener,noreferrer');
el('native').onclick = async () => {
  const url=shareLink('share');
  try { await navigator.share({title:'Select My Venue',text:shareText(),url}); }
  catch(err) { if(err.name !== 'AbortError') await copy(url); }
};
form.oninput = edited;
form.onsubmit = e => {e.preventDefault();el('breakdown').focus();};
form.onreset = () => {
  el('origin').textContent='Example amounts only. Replace them with your own figures.';
  history.replaceState(null,'',location.pathname + location.search);
  requestAnimationFrame(changes);
};
// Keep the campaign name for the existing enquiry flow, never the shared budget fragment.
try {
  const key='smv-traffic-attribution-v1';
  const attribution=JSON.parse(sessionStorage.getItem(key) || '{}');
  for(const name of ['utm_source','utm_medium','utm_campaign']) {
    if (/^[a-z0-9_-]{1,64}$/i.test(source.get(name)||'')) attribution[name]=source.get(name);
  }
  if (source.has('utm_source')) sessionStorage.setItem(key, JSON.stringify(attribution));
} catch { /* Calculations still work with storage disabled. */ }
window.addEventListener('hashchange', () => {
  if (location.hash.includes('total=')) {
    for (const field of fields) field.value = field.defaultValue ?? field.options[0].value;
    restore();
    changes();
  }
});
restore();
changes();
