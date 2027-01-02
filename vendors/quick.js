import {api,esc as e} from './ui.js?v=20270102-quick';
import {money} from './catalog.js?v=20270101-fit';

export function indianNumber(value){
 return value.replace(/[\s()-]/g,'').replace(/^(?:\+?91|0)(?=[6-9]\d{9}$)/,'');
}
export async function mobileSignIn(password,join,onLoggedIn,passwordFirst=false){
 const opts=await api('login-options').catch(()=>null);
 if(!opts?.whatsapp||!password.isConnected)return;
 if(opts.exhausted){
   password.insertAdjacentHTML('beforebegin','<p class="notice">The daily WhatsApp code limit is reached. New vendors can use a username below. For an existing mobile login, try after midnight IST or contact SMV. Do not create a duplicate.</p>');
   return;
 }
 const form=document.createElement('form');
 form.id='mobileStart';form.className='stack quick-box';
 form.innerHTML='<label>WhatsApp number<input name="phone" required autocomplete="tel" inputmode="tel" type="tel" placeholder="+91 98765 43210" maxlength="22"></label>'+
  '<label class="agree"><input type="checkbox" name="agree" required><span>This is my number. I agree to the <a target="_blank" rel="noopener" href="/terms.html">terms</a> and <a target="_blank" rel="noopener" href="/privacy.html">privacy policy</a>. Send me a login code on WhatsApp.</span></label>'+
  '<div class="stack" hidden data-entry><label>6-digit login code<input name="otp" autocomplete="one-time-code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" disabled></label><p>Use this SMV code only here. Never enter a bank OTP or PIN.</p></div>'+
  '<button type="submit">Get WhatsApp code →</button><span role="status"></span>'+
  '<button class="link" type="button" data-again hidden>Change number or resend</button>'+
  '<p>Verify to sign in or create a new account. If you joined with a username, use your password below.</p>';
 const switcher=document.createElement('button');
 switcher.className='link';switcher.type='button';switcher.textContent=join?'Use a username and password instead':'Sign in with password';
 const host=password.parentElement;
 host.querySelector('h2').after(form,switcher);
 // Never replace a form where a visitor has started typing.
 let useOTP=!passwordFirst&&!password.matches(':focus-within')&&!password.elements.handle.value&&!password.elements.password.value;
 function mode(){
   form.hidden=!useOTP;password.hidden=useOTP;
   switcher.textContent=useOTP?(join?'Use a username and password instead':'Sign in with password'):'Use a WhatsApp code instead';
 }
 mode();
 switcher.onclick=()=>{useOTP=!useOTP;mode();(useOTP?form.elements.phone:password.elements.handle).focus()};
 const {phone,otp,agree}=form.elements,submit=form.querySelector('[type=submit]'),msg=form.querySelector('[role=status]');
 const entry=form.querySelector('[data-entry]'),again=form.querySelector('[data-again]');
 let challenge='',busy=false;
 function step(id){
   challenge=id;otp.value='';phone.readOnly=!!id;
   entry.hidden=again.hidden=otp.disabled=!id;otp.required=!!id;
   submit.textContent=id?'Verify & continue →':'Get WhatsApp code →';
 }
 again.onclick=()=>{if(!busy){step('');msg.textContent='Wait a minute between requests.';phone.focus()}};
 form.onsubmit=async ev=>{
   ev.preventDefault();if(busy)return;
   const target=indianNumber(phone.value);
   if(!/^[6-9]\d{9}$/.test(target)){msg.textContent='Check your 10-digit Indian mobile number.';return}
   busy=submit.disabled=switcher.disabled=again.disabled=true;
   phone.readOnly=true;msg.textContent=challenge?'Checking…':'Sending…';
   try{
     const b={phone:target,agreed:agree.checked};
     if(!challenge){
       const r=await api('login-send',b);
       if(!r.challenge)throw Error('Use the password option or try again.');
       step(r.challenge);msg.textContent='Code sent. Expires in 10 minutes.';otp.focus();
     }else{
       const r=await api('login-check',{...b,challenge,code:otp.value.trim()});
       if(!r.session)throw Error('Request a new code.');
       otp.value='';msg.textContent='Verified. Opening your account…';
       await onLoggedIn(r.session);
     }
   }catch(err){msg.textContent=err.message}
   finally{phone.readOnly=!!challenge;busy=submit.disabled=switcher.disabled=again.disabled=false}
 };
}
export function setupReplies(app,v,rpc){
 for(const btn of app.querySelectorAll('[data-reply]')){
   btn.onclick=async()=>{
     const box=btn.parentElement,field=box.querySelector('textarea'),note=box.querySelector('[role=status]');
     btn.disabled=true;note.textContent='Preparing a suggestion…';
     const r=await rpc('suggest-copy',{kind:'reply',category:v.category,city:v.city,occasion:btn.dataset.reply}).catch(()=>null);
     const text=r?.reply||'Thank you for your enquiry. Could you share your preferred timing and any special requirements so I can check availability?';
     field.value=text+(btn.dataset.price?' Our '+btn.dataset.pack+' package starts at '+money(btn.dataset.price)+' per '+btn.dataset.unit+'.':'');
     field.hidden=false;
     const copy=box.querySelector('[data-copy-reply]');copy.hidden=false;
     note.textContent=(r?.ai?'AI draft':'Starter draft')+' · Edit before sharing. Nothing has been sent.';
     copy.onclick=async()=>{
       try{await navigator.clipboard.writeText(field.value);note.textContent='Copied. You decide when to send.'}
       catch{field.select();note.textContent='Select and copy the reply.'}
     };
     btn.hidden=true;
   };
 }
}
export function replyBox(r,p){
 return '<div class="stack reply-box"><button type="button" class="link" data-reply="'+e(r.occasion)+'" data-price="'+e(p?.price)+'" data-pack="'+e(p?.name)+'" data-unit="'+e(p?.unit||'package')+'">Draft a reply with AI →</button>'+
 '<small>Only service, city and occasion go to the writing assistant.</small><textarea hidden aria-label="Edit suggested reply" rows="4"></textarea><span role="status"></span><button class="alt" data-copy-reply type="button" hidden>Copy reply</button></div>';
}
