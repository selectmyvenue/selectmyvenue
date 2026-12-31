// Razorpay hosted links only. No third-party scripts on a signed-in SMV page.
const safeLink=s=>typeof s==='string'&&/^https:\/\/rzp\.io\/[A-Za-z0-9_/-]+$/.test(s);
export function checkout({env,db,check,result,planFor,request=fetch}){
 const val=k=>(env(k)||'').trim();
 // Test credentials are restricted to an explicitly named, non-production project.
 const mode=val('SMV_RAZORPAY_LIVE'),project=val('SMV_RAZORPAY_TEST_PROJECT');
 const sandbox=mode==='test'&&/^[a-z]{20}$/.test(project)&&project!=='uajqwyoqbbswkfiwosyw'&&
   val('SUPABASE_URL')==='https://'+project+'.supabase.co'&&val('RAZORPAY_KEY_ID').startsWith('rzp_test_');
 const configured=(sandbox||['on','drain'].includes(mode)&&val('RAZORPAY_KEY_ID').startsWith('rzp_live_'))&&
   !!val('RAZORPAY_KEY_SECRET')&&!!val('RAZORPAY_WEBHOOK_SECRET');
 const enabled=configured&&mode!=='drain';
 const links=()=>db.from('smv_vendor_gateway');
 async function gateway(path,body){
   const r=await request('https://api.razorpay.com/v1/'+path,{redirect:'error',signal:AbortSignal.timeout(8500),
     headers:{Authorization:'Basic '+btoa(val('RAZORPAY_KEY_ID')+':'+val('RAZORPAY_KEY_SECRET')),'Content-Type':'application/json'},
     ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
   if(!r.ok)throw Error('Gateway unavailable');
   return r.json();
 }
 async function create(v,b,purchase){
   check(enabled&&v.revision===b.revision&&purchase&&!purchase.reported&&
    (v.next_plan?v.review==='approved':v.review==='pending'&&v.payment==='pending'&&v.cleared_by),'Refresh your listing and check payment eligibility.');
   const {plan,price,term}=purchase;
   check(['monthly','yearly'].includes(term)&&price>0&&planFor(plan)?.[term]===price,'Plan amount changed. Contact SMV.');
   if(v.checkout_id){
     const g=result(await links().select('state,expires_at').eq('id',v.checkout_id).eq('vendor_id',v.id).maybeSingle());
     check(g?.state==='open'&&Date.parse(g.expires_at)>Date.now()&&safeLink(v.checkout_url),'Awaiting payment status. Please do not pay twice. Contact SMV.');
     return {url:v.checkout_url};
   }
   const reference_id=crypto.randomUUID(),amount=price*100,until=Math.floor(Date.now()/1000)+1800;
   const link=await gateway('payment_links',{reference_id,amount,currency:'INR',accept_partial:false,expire_by:until,
     description:'Select My Venue '+plan+' '+term,notify:{email:false,sms:false},reminder_enable:false});
   check(/^plink_[A-Za-z0-9]+$/.test(link.id)&&link.reference_id===reference_id&&link.amount===amount&&link.currency==='INR'&&
    link.status==='created'&&safeLink(link.short_url),'Checkout unavailable. Do not pay again if debited.');
   check(result(await db.rpc('smv_gateway_open',{p_vendor:v.id,p_revision:v.revision,p_link:link.id,p_ref:reference_id,
     p_url:link.short_url,p_expires:new Date(until*1000).toISOString(),p_price:price,p_plan:plan,p_term:term})),'Refresh to see the current payment request.');
   return {url:link.short_url};
 }
 async function webhook(req){
   if(!configured)return new Response('Disabled',{status:503});
   const sig=req.headers.get('x-razorpay-signature')||'';
   if(!/^[a-f0-9]{64}$/i.test(sig))return new Response('Denied',{status:401});
   const raw=await req.arrayBuffer();
   if(raw.byteLength>262144)return new Response('Too large',{status:413});
   const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(val('RAZORPAY_WEBHOOK_SECRET')),{name:'HMAC',hash:'SHA-256'},false,['verify']);
   if(!await crypto.subtle.verify('HMAC',key,Uint8Array.from(sig.match(/../g),pair=>parseInt(pair,16)),raw))return new Response('Denied',{status:401});
   const {event,payload}=JSON.parse(new TextDecoder().decode(raw));
   if(!['payment_link.paid','payment_link.expired','payment_link.cancelled'].includes(event))return new Response('Ignored');
   const link=payload.payment_link?.entity,p=payload.payment?.entity;
   if(!link||!/^plink_[a-zA-Z0-9]+$/.test(link.id))return new Response('Ignored');
   const row=result(await links().select('state,price,reference_id').eq('id',link.id).maybeSingle());
   if(!row||row.reference_id!==link.reference_id||['paid','review'].includes(row.state))return new Response('Acknowledged');
   const state=event.split('.')[1],amount=row.price*100;
   if(link.status!==state||link.currency!=='INR'||link.amount!==amount)return new Response('Mismatch',{status:409});
   if(state==='paid'){
     if(link.amount_paid!==amount||!link.order_id||!/^pay_[a-zA-Z0-9]+$/.test(p?.id)||p.order_id!==link.order_id)return new Response('Mismatch',{status:409});
     const charge=await gateway('payments/'+p.id);
     if(charge.id!==p.id||charge.order_id!==link.order_id||charge.currency!=='INR'||charge.amount!==amount||
       charge.status!=='captured'||charge.captured!==true||charge.amount_refunded!==0)return new Response('Not captured',{status:409});
   }else if(link.amount_paid!==0)return new Response('Check partial payment',{status:409});
   result(await db.rpc('smv_gateway_result',{p_link:link.id,p_ref:row.reference_id,p_state:state,p_payment:state==='paid'?p.id:null,p_paise:amount}));
   return new Response('Acknowledged');
 }
 async function history(id,manual){
   if(!configured)return manual;
   const paid=result(await links().select('payment_id,price,processed_at').eq('vendor_id',id).eq('state','paid').order('processed_at',{ascending:false}).limit(100));
   return [...manual,...paid.map(x=>({reference:x.payment_id,price:x.price,confirmed_at:x.processed_at,method:'razorpay'}))]
    .sort((a,b)=>Date.parse(b.confirmed_at)-Date.parse(a.confirmed_at));
 }
 async function exceptions(){
   return configured?result(await links().select('vendor_id,payment_id,price').eq('state','review').order('processed_at',{ascending:false}).limit(100)):[];
 }
 return {enabled,configured,create,webhook,history,exceptions};
}
