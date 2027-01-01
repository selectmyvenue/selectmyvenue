(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const lang = el('lang'), select = el('forWho'), feedback = el('feedback');
  const translate = Array.from(document.querySelectorAll('[data-hi]'), node => [node, node.textContent]);
  const tracks = type => window.smvAnalytics?.track(type);
  let hi = false;
  const invitations = {
    both: ['/join/', 'Know a venue or event professional in Delhi NCR? Start free on Select My Venue. Listings go live after review. Zero booking commission.', 'दिल्ली एनसीआर में आपका वैन्यू या इवेंट बिज़नेस है? Select My Venue पर मुफ़्त शुरुआत करें। जाँच के बाद लिस्टिंग, बुकिंग पर कोई कमीशन नहीं।'],
    venue: ['/list-your-venue.html', 'Run a venue in Delhi NCR? Apply free on Select My Venue with your location and guest capacity. Photos can wait. Partner plans are separate.', 'दिल्ली एनसीआर में आपका वैन्यू है? जगह और मेहमानों की क्षमता बताकर Select My Venue पर मुफ़्त आवेदन करें। फ़ोटो बाद में दे सकते हैं। पार्टनर प्लान अलग हैं।'],
    vendor: ['/vendor-plans.html', 'Offer event services in Delhi NCR? List your work on Select My Venue. The free plan includes 3 photos, 1 package and quote requests after review. Direct calls and WhatsApp need a paid plan.', 'दिल्ली एनसीआर में इवेंट सर्विस देते हैं? Select My Venue पर जाँच के बाद मुफ़्त प्रोफ़ाइल में 3 फ़ोटो, 1 पैकेज और कोटेशन अनुरोध की सुविधा है। सीधे कॉल और WhatsApp पेड प्लान पर हैं।']
  };
  function url(source) {
    const route = invitations[select.value][0];
    const campaign = {both:'smv_brand_registration',venue:'smv_venue_registration',vendor:'smv_vendor_registration'}[select.value];
    return 'https://selectmyvenue.com'+route+'?utm_source='+source+'&utm_medium=referral&utm_campaign='+campaign;
  }
  function update() {
    const message = invitations[select.value][hi ? 2 : 1];
    feedback.replaceChildren();
    el('preview').textContent = message;
    el('send').href = 'https://wa.me/?text='+encodeURIComponent(message+'\n'+url('whatsapp'));
  }
  lang.onclick = () => {
    hi = !hi;
    document.documentElement.lang = hi ? 'hi' : 'en-IN';
    lang.textContent = hi ? 'English' : 'हिंदी';
    for(const [node,english] of translate) node.textContent = hi ? node.dataset.hi : english;
    update();
  };
  el('copy').onclick = async () => {
    const link = url('copied_link');
    try {
      await navigator.clipboard.writeText(link);
      feedback.textContent = hi ? 'लिंक कॉपी हो गया।' : 'Link copied.';
      tracks('join_copy');
    } catch {
      const field = document.createElement('input');
      field.readOnly = true;
      field.value = link;
      field.setAttribute('aria-label', hi ? 'लिंक कॉपी करें' : 'Select and copy this link');
      feedback.replaceChildren(field);
      field.select();
    }
  };
  el('send').onclick = () => tracks('join_share');
  document.querySelectorAll('[data-track]').forEach(a => a.addEventListener('click',() => tracks(a.dataset.track)));
  select.onchange = update;
  update();
  lang.hidden = el('tools').hidden = false;
})();
