import {publicListings, locations, parse, match, options, inr, start, criteriaLabels, cityOf} from './criteria.js';

const directory = 'https://uajqwyoqbbswkfiwosyw.supabase.co/rest/v1/rpc/smv_public_venues';
const publishableKey = 'sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7';
const el = id => document.getElementById(id);
const form = el('match-form'), query = el('match-query'), results = el('matches');
const submit = form.querySelector('[type=submit]');
const fields = {city: el('city'), area: el('area'), guests: el('group-size'), budget: el('per-head'),
  type: el('type'), event: el('event'), food: el('food'), parking: el('parking'), rooms: el('rooms')};
let venues = [], places = {city: [], area: []}, picks = [], shown = 0;
const compare = el('ai-compare');

function filters() {
  return Object.fromEntries(Object.entries(fields).map(([key,field]) => [
    key, field.type === 'checkbox' ? field.checked : field.type === 'number' ? Number(field.value) || '' : field.value
  ]));
}
function refresh() {
  const labels = criteriaLabels(filters());
  el('match-help').textContent = labels.length ? 'Filters · ' + labels.join(' · ') :
    query.value.trim() ? 'No filters recognised yet. Pick a city, guest count or other filter above.' :
      'We use the filters shown here. No phone number required.';
  results.hidden = true;
  el('advice-filters').replaceChildren();
  document.dispatchEvent(new Event('smv:match-reset'));
}
function readDescription() {
  const parsed = parse(query.value, places);
  for (const [key,field] of Object.entries(fields)) {
    if (field.type === 'checkbox') field.checked = parsed[key];
    else field.value = parsed[key];
  }
  refresh();
}
function choices(values) {
  for (const [key,items] of Object.entries(values)) {
    fields[key].replaceChildren(new Option('Any',''), ...items.map(text => new Option(text,text)));
  }
}
async function load() {
  el('directory-status').textContent = 'Loading published venues…';
  el('retry').hidden = true;
  submit.disabled = true;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(directory, {method:'POST', headers: {apikey: publishableKey,
      'Content-Type':'application/json'}, body:'{}', signal:controller.signal, referrerPolicy:'no-referrer'});
    if (!response.ok) throw new Error();
    venues = publicListings(await response.json());
    if (!venues.length) throw new Error();
    places = locations(venues);
    choices(places);
    if (query.value) readDescription();
    el('directory-status').textContent = '';
    submit.disabled = false;
    applyBudget();

  } catch {
    el('directory-status').textContent = 'We couldn’t load the venue directory. Check your connection or browse all venues below.';
    el('retry').hidden = false;
  } finally {
    clearTimeout(timeout);
  }
}
// Accept a budget plan only when every filter is supported. Never silently widen the city.
function applyBudget() {
  const params = new URLSearchParams(location.hash.slice(1));
  if (!params.has('guests') || query.value || criteriaLabels(filters()).length) return;
  const city = params.get('city'), event = params.get('event');
  const guests = params.get('guests'), budget = params.get('budget');
  if (!options.event.includes(event) || !/^[1-9]\d{0,4}$/.test(guests) ||
      !/^[1-9]\d{0,8}$/.test(budget)) return;
  if (!places.city.includes(city)) {
    el('match-help').textContent = 'This city is not available yet. Choose another city to see options.';
    el('adjust').open = true;
    return;
  }
  for (const [key,value] of Object.entries({city,event,guests,budget})) fields[key].value = value;
  el('adjust').open = true;
  refresh();
  form.requestSubmit();
}
function facts(v) {
  const min = Number(v.capacity_min), max = Number(v.capacity_max);
  const area = v.area || '', city = cityOf(v);
  const location = [area, area.toLowerCase().includes(city.toLowerCase()) ? '' : city].filter(Boolean).join(', ');
  return {
    name: String(v.venue_name).slice(0,140), type: v.venue_type || '', location,
    capacity: max > 0 ? (min > 0 ? min+'–' : 'Up to ')+max+' guests' : 'Confirm capacity',
    price: start(v) ? 'From '+inr(start(v))+'/person' : 'Ask for price',
    facilities: [v.rooms_available && 'Rooms', v.parking_available && 'Parking', v.food_veg && 'Veg',
      v.food_non_veg && 'Non-veg'].filter(Boolean).join(', ')
  };
}
function renderCard({v, reasons, confirm, estimate}) {
  const node = el('match-card').content.firstElementChild.cloneNode(true);
  const get = selector => node.querySelector(selector), info = facts(v);
  const link = '/venue.html?id=' + encodeURIComponent(v.id);
  node.querySelectorAll('a').forEach(a => { a.href = link; });
  get('.pick-links a:last-child').href = link + '&quote=1';
  get('.save').dataset.saveVenue = v.id;
  get('.save').setAttribute('aria-label','Save '+info.name+' to shortlist');
  const fallback = () => { get('.photo').textContent = 'Photo on request'; };
  try {
    const url = new URL(v.cover_image_url, location.origin);
    if (!v.cover_image_url || (url.origin !== location.origin && url.protocol !== 'https:')) fallback();
    else {
      const image = get('img');
      image.addEventListener('error', fallback, {once:true});
      image.alt = info.name;
      image.referrerPolicy = 'no-referrer';
      image.src = url.href;
    }
  } catch { fallback(); }
  get('.kind').textContent = info.type;
  get('.locality').textContent = info.location;
  get('h3 a').textContent = info.name;
  get('.capacity').textContent = [info.capacity,info.price].join(' · ');
  if (estimate) get('.estimate').textContent = 'Estimate from ' + inr(estimate);
  get('.why').textContent = 'Matches · ' + reasons.join(' · ');
  if (confirm.length) get('.confirm').textContent = 'Please confirm · '+confirm.join(' · ');
  return node;
}
function more() {
  const batch = picks.slice(shown, shown+6);
  el('picks').append(...batch.map(renderCard));
  shown += batch.length;
  el('more-venues').hidden = shown >= picks.length;
  document.dispatchEvent(new Event('smv:shortlist-changed'));
}

// Only whitelisted filters and public venue facts reach the existing AI Assistant.
// The customer's original free-text search never goes into the assistant or CRM.
function prepareAdvice(q) {
  const values = {plannerLocation: [q.area,q.city].filter(Boolean).join(', '), plannerGuests: q.guests,
    plannerBudget: q.budget, plannerEventType:q.event, plannerVenueType:q.type, plannerFood:q.food,
    plannerRequirements: [q.rooms && 'Rooms',q.parking && 'Parking'].filter(Boolean).join(', ')};
  el('advice-filters').replaceChildren(...Object.entries(values).map(([id,value]) => {
    const field = document.createElement('input');
    field.type = 'hidden';
    field.id = id;
    field.value = value;
    return field;
  }));
}
function find(event) {
  event.preventDefault();
  if (submit.disabled) return;
  const q = filters(), labels = criteriaLabels(q);
  if (!labels.length) {
    el('adjust').open = true;
    el('match-help').textContent = 'Select at least one filter, or try an example above.';
    fields.city.focus();
    return;
  }
  picks = match(venues,q);
  shown = 0;
  el('picks').replaceChildren();
  el('result-title').textContent = picks.length ? picks.length+(picks.length===1 ? ' venue' : ' venues')+' to explore' : 'No matching venues yet';
  el('used-filters').textContent = labels.join(' · ');
  el('advice-message').textContent = '';
  el('explanation').textContent = picks.length ?
    'Most complete matches first, then lowest starting price. Estimates use the starting rate per person and exclude taxes and extras. Confirm menus, rates and dates with the venue.' :
    'Try another area or change your guest count or price. You can also ask the AI Assistant for ideas.';
  compare.hidden = picks.length < 2;
  compare.textContent = 'Compare top ' + Math.min(3,picks.length) + ' with AI';
  prepareAdvice(q);
  window.SMVVendorContext={city:q.city,event:q.event};
  window.dispatchEvent(new CustomEvent('smv:vendor-context'));
  more();
  results.hidden = false;
  results.focus({preventScroll:true});
  results.scrollIntoView({block:'start'});
}
compare.addEventListener('click', () => {
  if (document.documentElement.dataset.venueAdvisorReady !== 'true') {
    el('advice-message').textContent = 'AI Assistant is unavailable right now. Save venues and compare them in My shortlist.';
    return;
  }
  el('advice-message').textContent = '';
  document.dispatchEvent(new CustomEvent('smv:comparison-advice', {
    detail: picks.slice(0,3).map(({v}) => facts(v))
  }));
});
query.addEventListener('input', readDescription);
for (const field of Object.values(fields)) {
  field.addEventListener('input', refresh);
  field.addEventListener('invalid', () => { el('adjust').open = true; });
}
form.addEventListener('submit', find);
form.addEventListener('reset', () => {
  el('adjust').open = false;
  requestAnimationFrame(() => {refresh(); query.focus();});
});
form.querySelectorAll('[data-try]').forEach(button => button.addEventListener('click', () => {
  query.value = button.dataset.try;
  readDescription();
}));
el('retry').addEventListener('click',load);
el('more-venues').addEventListener('click',more);
choices({...options,...places});
load();
