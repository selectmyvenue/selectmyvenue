// Contact checks only. Codes are never submitted with listing details.
export function verifyContact(host,channel,contact,rpc,onVerified,original){
 if(!host)return ()=>true;
 const wa=channel==='whatsapp',mobile=wa||channel==='mobile',destination=()=>typeof contact==='string'?contact:contact.value.trim();
 host.innerHTML='<div class="notice stack"><strong>Verify your '+(wa?'mobile number via WhatsApp (optional)':mobile?'mobile number':'email address')+'</strong>'+
   '<button class="alt" type="button" data-send>Send '+(wa?'WhatsApp':mobile?'SMS':'email')+' code</button>'+
   '<div hidden data-entry><label>Verification code<input inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label>'+
   '<button type="button" data-check>Verify code</button></div><span role="status" aria-live="polite"></span></div>';
 const part=s=>host.querySelector(s),send=part('[data-send]'),entry=part('[data-entry]'),input=part('input'),check=part('[data-check]'),note=part('[role=status]');
 let verified='',sent='',busy=false,validUntil=0;
 function refresh(){
   const target=destination(),done=!!target&&target===verified&&validUntil>Date.now();
   host.hidden=original!==undefined&&target===original;
   send.hidden=done;send.disabled=check.disabled=busy;
   entry.hidden=done||!sent||sent!==target;
   if(!busy)note.textContent=done?'Verified.':entry.hidden?(wa?'Request a code only for your own number. Verification is needed for WhatsApp alerts. Never enter a bank OTP or PIN.':'Use only a code requested here. Never enter a bank OTP or PIN.'):'Code sent. Enter it within 10 minutes.';
   return done||host.hidden;
 }
 async function run(confirm){
   const target=destination(),code=input.value.trim();
   if(busy||refresh())return;
   if(mobile&&!/^[6-9]\d{9}$/.test(target)){note.textContent='Enter a 10-digit Indian mobile number.';return}
   if(confirm&&(target!==sent||!/^\d{4,10}$/.test(code))){note.textContent='Enter the code you received.';return}
   busy=true;refresh();note.textContent=confirm?'Checking code…':'Sending code…';
   try{
     const response=await rpc(confirm?'check-code':'send-code',{channel,target,...(confirm?{code}:{})});
     if(confirm?!response.verified:!response.sent)throw Error('Please try again.');
     input.value='';
     if(confirm){verified=target;validUntil=Date.now()+19*60000}
     else{sent=target;send.textContent='Resend code'}
     busy=false;refresh();
     if(confirm)onVerified?.();else if(!entry.hidden)input.focus();
   }catch(err){busy=false;refresh();note.textContent=err.message}
 }
 if(typeof contact!=='string')contact.addEventListener('input',()=>{input.value='';refresh()});
 send.onclick=()=>run(false);check.onclick=()=>run(true);
 input.onkeydown=ev=>{if(ev.key==='Enter'){ev.preventDefault();run(true)}};
 refresh();
 return ()=>{const ok=refresh();if(!ok)host.scrollIntoView({block:'center'});return ok};
}
