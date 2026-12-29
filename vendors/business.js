import {esc as e} from './ui.js?v=20261229-verify-2';
import {money,planFor} from './catalog.js?v=vendor2412c';

export const directPrice=money(planFor('basic').monthly)+'/month';
export function contactNotice(paid=false,live=false){
 const title=paid?(live?'Customers can call or WhatsApp you':'Call and WhatsApp after activation'):'Free · Quote requests only';
 const body=paid?(live?'Your business phone and WhatsApp buttons are visible on your public profile while your paid plan is active.':'Once SMV approves your listing and verifies payment, customers can call or WhatsApp you directly. On Free, your number is hidden and customers can request a quote.'):
  'Your phone number and WhatsApp stay hidden on Free. Customers can send quote requests to your inbox. Choose Basic, Premium or Platinum from '+directPrice+' for direct calls, WhatsApp, more photos and packages.';
 return '<div class="contact-scope"><b>'+title+'</b><p>'+body+'</p></div>';
}
export function addressFields(a={}){
 return '<div class="private-address stack"><div><b>Private business address</b><p>Only you and SMV reviewers can see this address. Customers see your service area and city. Do not include your street address in public text or photos.</p></div>'+
 '<label>Building or shop, street and locality<input required minlength="10" maxlength="240" autocomplete="address-line1" name="street" placeholder="Shop 4, Main Road, Sector 15" value="'+e(a?.line)+'"></label>'+
 '<div class="pair"><label>Business city<input required minlength="2" maxlength="80" autocomplete="address-level2" name="addressCity" value="'+e(a?.city)+'"></label><label>Postal PIN code<input required inputmode="numeric" pattern="[1-9][0-9]{5}" maxlength="6" autocomplete="postal-code" name="pin" placeholder="6 digits" title="Enter the six-digit postal code of your business" value="'+e(a?.pin)+'"></label></div></div>';
}
