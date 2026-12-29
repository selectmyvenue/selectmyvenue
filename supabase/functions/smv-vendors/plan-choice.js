import {validBankReference} from './bank-reference.js';
import { plans, planFor } from '../../../vendors/catalog.js';

export function choicesFor(v){
  if(v.next_plan||v.reported_ref!=null||v.confirmed_ref!=null||!['free','pending'].includes(v.payment)||
    v.portfolio_state==='pending'||!(v.review==='pending'||(v.review==='approved'&&v.plan==='free')))return [];
  return plans.map(p=>({
    ...p, fits:v.photo_paths.length<=p.photos && v.profile.packages.length<=p.packages &&
      !(v.profile.video && p.photos<25) && !(v.profile.instagram && p.id==='free')
  }));
}

export async function savePlan({db,check,clean},actor,v,b) {
  const p=planFor(b.plan);
  check(b.revision===v.revision,'This application changed. Please reopen it.');
  check(p&&choicesFor(v).some(c=>c.id===p.id&&c.fits),'Resolve any existing payment or portfolio review first. Check the plan limits.');
  check(b.checked===true && ['monthly','yearly'].includes(b.term) && ['prepare','publish'].includes(b.mode),'Verify the business, chosen plan and billing period.');
  const price=p[b.term];
  check(b.price===price,'Price changed. Refresh before approving.');
  check(price>0 || (v.review==='pending'&&b.term==='monthly'&&b.mode==='publish'),'Choose a paid upgrade for a live free listing.');
  const ref=clean(b.reference,70).toUpperCase();
  if(price>0 && b.mode==='publish'){
    check(b.received===true&&Number(b.amount)===price&&validBankReference(ref),'Check the full bank credit, amount and reference before activation.');
  }else check(!ref&&!b.received&&!b.amount,'Clear the payment fields before continuing.');
  const saved=await db.rpc('smv_vendor_choose_plan',{p_id:v.id,p_actor:actor,p_revision:v.revision,p_plan:p.id,p_term:b.term,
    p_price:price,p_mode:b.mode,p_ref:ref,p_confirmed:true,p_paid:b.received===true});
  check(!saved.error,saved.error?.code==='23505'?'That payment or approval has already been recorded. Reopen this application.':'Could not save. Reopen the application and verify the selected plan.');
  return {review:saved.data,plan:p.title,price,term:b.term};
}
