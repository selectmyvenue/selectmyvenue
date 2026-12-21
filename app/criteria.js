// Local, explainable filters. Free text stays on this device.
export function publicListings(rows) {
  if (!Array.isArray(rows)) throw new TypeError('Unexpected directory response');
  const seen = new Set();
  return rows.map(row => row?.venue || row).filter(v => {
    if (!v?.venue_name || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(v.id) ||
        v.public_listing_enabled === false || (v.venue_status && v.venue_status !== 'approved') ||
        (v.verification_status && v.verification_status !== 'verified') || seen.has(v.id)) return false;
    seen.add(v.id);
    return true;
  });
}

function plain(value) {
  return String(value || '').toLowerCase()
    .replace(/[०-९]/g, n => String(n.charCodeAt(0) - 2406))
    .replace(/गुरुग्राम|गुड़गांव|गुरगांव|गुड़गाँव/g, ' gurgaon ')
    .replace(/दिल्ली/g, ' delhi ').replace(/नोएडा/g, ' noida ')
    .replace(/शादी|विवाह/g, ' wedding ').replace(/जन्मदिन/g, ' birthday ')
    .replace(/लोगों|लोग|मेहमानों|मेहमान/g, ' guests ').replace(/प्लेट/g, ' plate ')
    .replace(/रुपये|रुपए/g, ' rupees ').replace(/पार्किंग/g, ' parking ')
    .replace(/\b(?:gurugram|ggn|gurg[aá]on)\b/g, 'gurgaon').replace(/\bnew delhi\b/g, 'delhi')
    .replace(/\bsec(?:tor)?[ -]*(\d+)/g,'sector $1').replace(/\brd\b/g,'road')
    .replace(/\bchh?at+t?a?rpur\b/g,'chattarpur')
    .replace(/(\d),(?=\d{3}\b)/g,'$1')
    .replace(/\b(\d{1,2}(?:\.\d+)?)\s*k\b/g, (_, n) => String(Math.round(Number(n) * 1000)))
    .replace(/[^a-z0-9₹]+/g,' ').trim();
}
const events = [
  ['Wedding', /\b(wedding|marriage|shaadi|shadi|vivah)\b/],
  ['Engagement', /\b(engagement|sagai)\b/], ['Roka', /\broka\b/],
  ['Birthday', /\b(birth ?day|bday|janamdin)\b/], ['Anniversary', /\banniversary\b/],
  ['Corporate Event', /\b(corporate|office|team event)\b/],
  ['Baby Shower', /\bbaby shower\b/], ['Kitty Party', /\bkitty party\b/],
  ['Private Party', /\bprivate party\b/], ['Mehendi', /\bmehe?ndi\b/],
  ...['Conference','Meeting','Reception','Sangeet','Haldi','Party'].map(x => [x,new RegExp('\\b'+x.toLowerCase()+'\\b')])
];
const venueTypes = [
  ['Farmhouse', /\bfarm(?: ?house)?s?\b/], ['Banquet Hall', /\bbanquets?\b/],
  ['Hotel', /\bhotels?\b/], ['Restaurant', /\brestaurants?\b/], ['Resort', /\bresorts?\b/]
];
export const options = {
  event: events.map(([name]) => name),
  type: venueTypes.map(([name]) => name),
  food: ['Veg', 'Non-veg']
};
export const cityOf = v => ({'New Delhi':'Delhi','Gurugram':'Gurgaon'}[v.city] || v.city || '');
export function areasOf(v) {
  return String(v.area || '').split(/,|&|\s+-\s+/).map(x => x.trim().replace(/^sec(?:tor)?[ -]*(\d+[a-z]?)(?: region)?$/i, 'Sector $1'))
    .filter(x => x && !['delhi','gurgaon','noida',plain(v.city)].includes(plain(x)));
}
export function locations(venues) {
  const unique = list => [...new Set(list.filter(Boolean))].sort();
  return {city: unique(venues.map(cityOf)), area: unique(venues.flatMap(areasOf))};
}

export function parse(text, places) {
  const s = plain(String(text).slice(0,240).replace(/\b[6-9]\d{4}[ -]?\d{5}\b/g, ' '));
  const has = value => (' ' + s + ' ').includes(' ' + plain(value) + ' ');
  const find = pairs => pairs.find(([,pattern]) => pattern.test(s))?.[0] || '';
  const guest = s.match(/\b(\d{1,5})\s*(?:guests?|pax|people|persons?|log(?:o|on)?|members?|mehmaan|mehman|heads?)\b/)
    || s.match(/\b(?:guests?|pax|people|guests? count)\s*(\d{1,5})\b/);
  const rest = guest ? s.replace(guest[0], ' ') : s;
  const amount = rest.match(/(?:₹|\brs|\binr|\brupees)\s*(\d{2,5})\b/) ||
    rest.match(/\b(\d{2,5})\s*(?:(?:per |a )?(?:plate|person|head|guest|pax)|pp|rs|rupees|mein per plate)\b/) ||
    rest.match(/\b(?:under|within|up to|upto|max|budget)(?: of| is)?\s+(\d{2,5})\b/);
  const sector = s.match(/\bsector \d+[a-z]?\b/)?.[0];
  const area = [...places.area].sort((a,b) => b.length - a.length).find(a => has(a)) ||
    (sector && places.area.find(a => (' '+plain(a)+' ').includes(' '+sector+' '))) || '';
  return {
    city: places.city.find(c => has(c) && !(c === 'Delhi' && s.includes('delhi ncr'))) || '',
    area, guests: Number(guest?.[1]) || '', budget: Number(amount?.[1]) || '',
    event: find(events), type: find(venueTypes),
    food: /\bnon ?veg(?:etarian)?\b/.test(s) ? 'Non-veg' : /\bveg(?:etarian)?\b/.test(s) ? 'Veg' : '',
    parking: /\bparking\b/.test(s) && !/\b(no|without) parking\b/.test(s),
    rooms: /\brooms?\b/.test(s) && !/\b(no|without) rooms?\b/.test(s)
  };
}

export const inr = number => '₹' + Number(number).toLocaleString('en-IN');
export const start = v => Number(v.price_min_per_person) > 0 ? Number(v.price_min_per_person) : 0;
export function criteriaLabels(q) {
  return [q.area, q.city, q.event, q.type, q.guests && q.guests+' guests',
    q.budget && 'Up to '+inr(q.budget)+'/person', q.food, q.rooms && 'Rooms', q.parking && 'Parking'].filter(Boolean);
}

// A known conflict excludes a venue. Missing data always needs confirmation.
// Order first by evidence, then by published starting price. No guessed availability.
export function match(venues, q) {
  const results = [];
  for (const v of venues) {
    const reasons = [], confirm = [];
    let conflict = false;
    function check(active, known, fits, label) {
      if (!active) return;
      if (!known) confirm.push(label);
      else if (fits) reasons.push(label);
      else conflict = true;
    }
    const min = Number(v.capacity_min), max = Number(v.capacity_max), rate = start(v);
    const tags = (Array.isArray(v.event_types) ? v.event_types : String(v.event_types || '').split(','))
      .map(plain).filter(Boolean);
    check(q.city, cityOf(v), cityOf(v) === q.city, q.city);
    check(q.area, v.area, areasOf(v).some(x => plain(x) === plain(q.area)), q.area);
    if (q.guests && ((min > 0 && q.guests < min) || (max > 0 && q.guests > max))) continue;
    check(q.guests, max > 0 && min > 0, true, 'Group size');
    check(q.budget, rate, rate <= q.budget, 'Starting price');
    check(q.type, v.venue_type, plain(v.venue_type) === plain(q.type), q.type);
    check(q.event, tags.length, tags.includes(plain(q.event)) ||
      (q.event === 'Party' && tags.includes('private party')), q.event);
    const food = q.food === 'Veg' ? v.food_veg : v.food_non_veg;
    check(q.food, typeof food === 'boolean', food, q.food);
    check(q.parking, typeof v.parking_available === 'boolean', v.parking_available, 'Parking');
    check(q.rooms, typeof v.rooms_available === 'boolean', v.rooms_available, 'Rooms');
    if (!conflict && reasons.length) results.push({v, reasons, confirm, estimate: q.guests && rate ? q.guests * rate : 0});
  }
  return results.sort((a,b) => a.confirm.length - b.confirm.length ||
    (start(a.v) || Infinity) - (start(b.v) || Infinity) || a.v.venue_name.localeCompare(b.v.venue_name));
}
