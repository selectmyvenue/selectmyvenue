import {app,api,esc as e,profileURL,call} from './ui.js?v=vendor2412c';
import {money} from './catalog.js?v=vendor2412c';
const ticket=location.hash.slice(1);
async function show(action='track'){
 try{
   if(!/^[a-f0-9]{64}$/.test(ticket))throw Error('Open the full private link you saved.');
   const x=await api(action,{ticket});
   if(x.withdrawn){app.innerHTML='<section class="box narrow"><h2>Access withdrawn</h2><p>Your request is no longer visible in vendor inboxes. This cannot recall details already seen.</p></section>';return}
   app.innerHTML='<section class="narrow stack"><div class="row over"><a href="/vendors.html">Explore services</a>'+call+'</div><small>PRIVATE REQUEST &nbsp; / &nbsp; KEEP YOUR LINK SAFE</small><h1>Your vendor replies</h1><p>Bookmark this page to check for responses for 90 days. Anyone with this link can see replies and withdraw access. A quote is not a confirmed booking.</p>'+
   (x.replies.length?x.replies.map(r=>'<article class="box stack"><small>'+e(r.stage)+'</small><h3>'+e(r.business)+'</h3>'+(r.amount?'<b>'+money(r.amount)+' · valid through '+e(r.until)+'</b><p>'+e(r.offer)+'</p>':'<p>No written quote yet. The vendor may contact you directly.</p>')+'<a href="'+profileURL(r.id)+'">View profile →</a></article>').join(''):'<div class="notice">No live match to show right now. SMV has your request.</div>')+
   '<div class="row"><button id="refresh">Check replies</button><button class="link" id="withdraw">Withdraw request</button></div></section>';
   document.getElementById('refresh').onclick=()=>show();
   document.getElementById('withdraw').onclick=()=>{if(confirm('Remove this request from vendor inboxes? This cannot undo prior contact.'))show('withdraw')};
 }catch(err){app.innerHTML='<section class="box narrow stack"><p>'+e(err.message)+'</p>'+call+'</section>'}
}
show();
