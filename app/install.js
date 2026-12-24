(() => {
  'use strict';
  if (window.smvInstallReady) return;
  window.smvInstallReady = true;
  const root = document.documentElement;
  const mode = matchMedia('(display-mode: standalone)');
  const ios = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(navigator.userAgent);
  const embedded = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|ChatGPT|Line\//i.test(navigator.userAgent);
  const page = document.querySelector('[data-install-page]');
  const label = page?.querySelector('[data-install-label]');
  const status = page?.querySelector('[role=status]');
  let promptEvent;
  let installed = false;
  const standalone = () => mode.matches || navigator.standalone === true;
  // Installed windows and the browser tour use the public customer experience.
  // Ordinary site visits keep their venue-owner marketing and separate partner link.
  const launch = new URLSearchParams(location.search).get('smv_app') === 'customer';
  const tourKey = 'smv_customer_tour';
  let tour = launch;
  try {
    const sameSite = document.referrer && new URL(document.referrer).origin === location.origin;
    const restored = performance.getEntriesByType('navigation')[0]?.type !== 'navigate';
    if (!launch && (sameSite || restored)) tour = sessionStorage.getItem(tourKey) === 'yes';
    if (tour) sessionStorage.setItem(tourKey, 'yes');
    else sessionStorage.removeItem(tourKey);
  } catch { /* Standalone app mode works without web storage. */ }

  const ownerContent = [
    '[data-owner]', 'a[href*="vendor-plans.html"]', 'a[href*="vendor-register.html"]',
    '.smv-search-owner', '.smv-enquiry-offer', '.smv-owner-cta', '.smv-owner-showcase', '.smv-launch-offer',
    'a[href*="list-your-venue.html"]', 'a[href*="//partner.selectmyvenue.com"]',
    'a[href*="//crm.selectmyvenue.com"]', 'a[href*="//admin.selectmyvenue.com"]',
    'a[href*="//employee.selectmyvenue.com"]'
  ].join(',');
  function customerView() {
    if (!(standalone() || tour || installed)) return;
    root.classList.add('smv-customer');
    if (['/list-your-venue.html','/vendor-register.html','/vendor-plans.html','/vendor-account.html'].includes(location.pathname)) {
      location.replace('/?smv_app=customer');
      return;
    }
    document.querySelectorAll(ownerContent).forEach(node => node.remove());
    for (const section of document.querySelectorAll('.smv-home-faq details')) {
      if (/venue owner/i.test(section.querySelector('summary')?.textContent || '')) section.remove();
    }
    for (const copy of document.querySelectorAll('#smvCommissionStrip .smv-strip-copy span:nth-child(2)')) {
      copy.textContent = 'Free venue discovery for customers. Save your favourites and compare up to three venues.';
    }
    document.querySelector('#mainNav a[href="/smart-match.html"]')?.removeAttribute('data-smv-extra');
  }
  // The shared menu and home sections are built by different page scripts.
  document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(customerView), {once:true});
  window.addEventListener('load', customerView, {once:true});

  function sync() {
    customerView();
    root.classList.toggle('smv-installed', standalone() || installed);
    if (!page) return;
    const cta = page.querySelector('[data-smv-install]');
    if (standalone() || installed) {
      label.textContent = 'Explore venues';
      cta.href = '/?smv_app=customer';
      status.textContent = installed ? 'Installation accepted. Look for Select My Venue in your apps.' : 'You’re using the app.';
    } else if (promptEvent) {
      cta.href = '#install-steps';
      label.textContent = 'Install Select My Venue';
      status.textContent = 'Confirm in the browser to add the app.';
    } else {
      label.textContent = ios ? 'Show iPhone steps' : 'How to install';
      cta.href = '#install-steps';
      status.textContent = embedded ? 'Open this link in ' + (ios ? 'Safari' : 'Chrome') + ' to install.' :
        'Use the steps below if your browser doesn’t show an install prompt.';
    }
  }
  if (page) {
    const guide = page.querySelector(ios ? '#ios-steps' : android ? '#android-steps' : '#desktop-steps');
    guide.open = true;
    guide.parentNode.prepend(guide);
    const copy = page.querySelector('[data-copy-link]');
    copy.addEventListener('click', async () => {
      const url = 'https://selectmyvenue.com/app/';
      try {
        await navigator.clipboard.writeText(url);
        copy.textContent = 'Link copied';
      } catch {
        const link = page.querySelector('[data-link-field]');
        link.hidden = false;
        link.value = url;
        link.focus();
        link.select();
      }
    });
  }
  sync();
  mode.addEventListener?.('change', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    promptEvent = event;
    installed = false;
    sync();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    promptEvent = null;
    sync();
  });
  document.addEventListener('click', async event => {
    const action = event.target.closest('[data-smv-install]');
    if (!action || event.defaultPrevented || standalone() || installed ||
        event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    // Open the mobile handoff page on desktop. Keep the native prompt tied to a tap.
    if (!promptEvent || (!page && !android && !ios)) return;
    event.preventDefault();
    const invitation = promptEvent;
    promptEvent = null;
    try {
      await invitation.prompt();
      const choice = await invitation.userChoice;
      installed = installed || choice.outcome === 'accepted';
      sync();
      if (!installed && status) status.textContent = 'Installation cancelled. You can still browse or install later.';
    } catch {
      sync();
      if (!page) location.assign('/app/');
      else location.hash = 'install-steps';
    }
  });
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const register = () => navigator.serviceWorker.register('/sw.js', {scope: '/', updateViaCache: 'none'})
      .catch(() => { /* Browsing still works when service workers are disabled. */ });
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, {once: true});
  }
})();
