export const groups = {
  'Photography & film': ['Wedding photography','Birthday photography','Video & cinematography','Pre-wedding shoots','Photo booths'],
  'Decor & celebrations': ['Balloon decoration','Wedding decoration','Flowers & floral design','Tent & furniture rentals','Stage & lighting','Home surprises','Terrace celebrations','Baby welcome decor','Proposal setups','Candlelight dinners'],
  'Beauty & wedding wear': ['Bridal makeup','Party makeup & hair','Mehendi artists','Bridal jewellery rentals','Lehenga rentals','Sherwani rentals'],
  'Food & gifting': ['Event catering','Home catering','Birthday cakes','Wedding cakes','Live food counters','Return gifts','Wedding hampers'],
  'Music & entertainment': ['DJ & sound','Anchors & hosts','Dhol & bands','Live singers & music','Dance & choreography','Magicians','Puppet shows','Mascots','Face painting & temporary tattoos','Kids activities & games','LED screens & projectors'],
  'Planning & guest services': ['Wedding planners','Birthday party planners','Corporate event planners','Home party planners','Pandit services','Wedding car rentals','Guest transport','Valet parking','Event staffing']
};
export const categories = Object.values(groups).flat();
export const cities=['Gurgaon','Delhi','Noida','Greater Noida','Faridabad','Ghaziabad','Manesar','Bahadurgarh','Sonipat'];
export const events=['Wedding','Engagement','Reception','Birthday','Anniversary','Corporate','Baby shower','Haldi','Mehendi','Sangeet','Roka','House party','Other'];
export const plans=[
 {id:'free',title:'Free',monthly:0,yearly:0,photos:3,packages:1,benefits:['Public profile after review','Private lead inbox & availability calendar','Lead stages & price updates']},
 {id:'basic',title:'Basic',monthly:299,yearly:2999,photos:10,packages:3,benefits:['Direct phone & WhatsApp','Instagram link','Free CRM tools, private notes & follow-ups']},
 {id:'premium',title:'Premium',monthly:499,yearly:4999,photos:25,packages:5,benefits:['Everything in Basic','Portfolio video link','Profile views & contact clicks','Suggested quotes with expiry']},
 {id:'platinum',title:'Platinum',monthly:999,yearly:9999,photos:50,packages:10,benefits:['Everything in Premium','Labelled sponsored placement','Rotating homepage showcase','Booking & quote analytics']}
];
export const planFor=id=>plans.find(p=>p.id===id);
export const money=n=>'₹'+Number(n).toLocaleString('en-IN');
export const support='918368322256';
export const apiURL='https://uajqwyoqbbswkfiwosyw.supabase.co/functions/v1/smv-vendors';
export const publicKey='sb_publishable_hfiuO4ZRn4VZmEkrN2RV-A_lZX_R3z7';
export const live=v=>v.review==='approved' && (v.payment==='free' ||
 (v.payment==='verified' && Date.parse(v.expires_at)>Date.now()));
export function matchLocal(q) {
 const words=q.toLowerCase().replace(/gurugram|\bggn\b/g,'gurgaon').replace(/new delhi|dilli/g,'delhi')
   .replace(/\b(?:lakhs?|lacs?|lakhon)\b/g,'lakh').replace(/\b(?:hazaar|hajar|thousand)\b/g,'hazar')
   .replace(/\b(?:mehmaan|mehman|logo|logon)\b/g,'guests');
 const city=[...cities].sort((a,b)=>b.length-a.length).find(c=>words.includes(c.toLowerCase()));
 const event=events.find(c=>words.includes(c.toLowerCase()))||(/shaadi|shadi|marriage/.test(words)?'Wedding':/bday/.test(words)?'Birthday':'');
 const hints=[[/photo|camera|shoot/,event==='Birthday'?'Birthday photography':'Wedding photography'],[/make.?up|mua/,'Bridal makeup'],[/balloon|gubbare/,'Balloon decoration'],[/mehndi|mehendi/,'Mehendi artists'],[/cater|khana/,'Event catering'],[/cake/,'Birthday cakes'],[/\bdj\b/,'DJ & sound'],[/decor|sajawat/,event==='Birthday'?'Balloon decoration':'Wedding decoration']];
 const category=categories.find(c=>words.includes(c.toLowerCase()))||hints.find(([re])=>re.test(words))?.[1];
 const n=words.replace(/,/g,'').match(/(?:₹\s*|rs\.?\s*|budget\s*|under\s*|up to\s*|below\s*|tak\s*)(\d+(?:\.\d+)?)\s*(k|lakh|hazar)?\b|\b(\d+(?:\.\d+)?)\s*(k|lakh|hazar)\b|\b(\d{3,8})\s*(?:rupees|rs|inr|rupaye|ka budget|tak)\b/);
 const unit=n?.[2]||n?.[4];
 const guests=Number(words.replace(/,/g,'').match(/\b(\d{1,6})\s*(?:guests?|people|pax|logon|log|persons?|members?)\b/)?.[1]||0);
 return {guests,city:city||'',category:category||'',event:event||'',budget:n?Math.round(Number(n[1]||n[3]||n[5])*(unit==='lakh'?100000:unit?1000:1)):0};
}
