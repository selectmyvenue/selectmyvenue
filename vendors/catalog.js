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
// Older packages stored an explicit minimum as their whole inclusion line.
export function minimumGuests(p){
 if(p.unit!=='guest')return 0;
 const n=p.minGuests??Number(/^minimum\s+([1-9]\d{0,5})\s+(?:guests?|pax|people)\.?$/i.exec((p.info||'').trim())?.[1]);
 return Number.isSafeInteger(n)&&n>0&&n<=100000?n:0;
}
export function packageEstimate(p,count){
 if(p.unit!=='guest')return p.price;
 const n=Number(count);
 if(!Number.isSafeInteger(n)||n<1||n>100000||n<minimumGuests(p))return null;
 return p.price*n;
}
// Distinguish per-plate and total INR amounts even if remote interpretation is unavailable.
export function plateBudget(q,count){
 const m=q.toLowerCase().replace(/[०-९]/g,x=>String('०१२३४५६७८९'.indexOf(x))).replace(/,/g,'').match(/(?:^|[^\d.])(?:₹|rs\.?|inr)?\s*(\d{1,8}(?:\.\d{1,2})?)\s*(k)?\s*(?:rs\.?|rupees?|rupaye)?\s*(?:per\s*|\/\s*)(?:plate|guest|head|person|pax)\b/);
 if(!m)return null;
 const rate=Math.round(Number(m[1])*(m[2]?1000:1)),total=count*rate;
 return {rate,budget:Number.isSafeInteger(total)&&total>0&&total<=100000000?total:0};
}
export function matchLocal(q) {
 const words=q.toLowerCase().replace(/[०-९]/g,x=>String('०१२३४५६७८९'.indexOf(x)))
   .replace(/दिल्ली/g,' delhi ').replace(/गुरुग्राम|गुड़गांव|गुड़गाँव/g,' gurgaon ').replace(/नोएडा/g,' noida ')
   .replace(/शादी/g,' wedding ').replace(/जन्मदिन/g,' birthday ').replace(/लोग|मेहमान/g,' guests ')
   .replace(/खाना|कैटरिंग/g,' catering ').replace(/सजावट/g,' decor ').replace(/फोटोग्राफर/g,' photographer ')
   .replace(/लाख/g,' lakh ').replace(/हजार|हज़ार/g,' hazar ').replace(/बजट/g,' budget ')
   .replace(/gurugram|\bggn\b/g,'gurgaon').replace(/new delhi|dilli/g,'delhi')
   .replace(/\b(?:lakhs?|lacs?|lakhon)\b/g,'lakh').replace(/\b(?:hazaar|hajar|thousand)\b/g,'hazar')
   .replace(/\b(?:mehmaano?|mehman|logo|logon|log|ppl|plates)\b/g,'guests');
 const city=[...cities].sort((a,b)=>b.length-a.length).find(c=>words.includes(c.toLowerCase()));
 const event=events.find(c=>words.includes(c.toLowerCase()))||(/shaadi|shadi|marriage/.test(words)?'Wedding':/bday|birthday/.test(words)?'Birthday':'');
 const hints=[[/pre[- ]?wedding.*(?:photo|shoot)/,'Pre-wedding shoots'],[/videogra|cinematogra/,'Video & cinematography'],[/photo|camera|shoot/,event==='Birthday'?'Birthday photography':'Wedding photography'],[/make.?up|\bmua\b/,event==='Birthday'||/party makeup/.test(words)?'Party makeup & hair':'Bridal makeup'],[/balloon|gubbare/,'Balloon decoration'],[/mehndi|mehendi/,'Mehendi artists'],[/cater|khana|buffet|khaana|per plate/,'Event catering'],[/dhol/,'Dhol & bands'],[/pandit/,'Pandit services'],[/florist|phool/,'Flowers & floral design'],[/wedding planner|shaadi planner/,'Wedding planners'],[/cake/,event==='Wedding'?'Wedding cakes':'Birthday cakes'],[/\bdj\b/,'DJ & sound'],[/decor|sajawat/,event==='Birthday'?'Balloon decoration':'Wedding decoration']];
 const category=categories.find(c=>words.includes(c.toLowerCase()))||hints.find(([re])=>re.test(words))?.[1];
 const n=words.replace(/,/g,'').match(/(?:₹\s*|rs\.?\s*|budget\s*|under\s*|up to\s*|below\s*|tak\s*)(\d+(?:\.\d+)?)\s*(k|lakh|hazar)?\b|\b(\d+(?:\.\d+)?)\s*(k|lakh|hazar)\b|\b(\d{3,8})\s*(?:rupees|rs|inr|rupaye|ka budget|tak)\b/);
 const unit=n?.[2]||n?.[4];
 const guests=Number(words.replace(/,/g,'').match(/\b(\d{1,6})\s*(?:guests?|people|pax|logon|log|persons?|members?)\b/)?.[1]||0);
 const plate=plateBudget(words,guests);
 return {guests,city:city||'',category:category||'',event:event||'',...(plate?{plateRate:plate.rate}:{}),budget:plate?plate.budget:n?Math.round(Number(n[1]||n[3]||n[5])*(unit==='lakh'?100000:unit?1000:1)):0};
}
