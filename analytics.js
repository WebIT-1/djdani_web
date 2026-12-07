/* ========================================
   ANALYTICS: Google Tag Manager + Consent Mode v2 + Meta Pixel
   Site-ul trimite evenimente în dataLayer. Tag-urile GA4 și
   Google Ads se configurează în GTM (tagmanager.google.com).
   Meta Pixel e încărcat direct de aici, doar cu acord pentru marketing.
======================================== */

const ANALYTICS = {
  GTM_ID: 'GTM-NKC8LG4Q',
  // Meta Events Manager → Surse de date → [pixel] → ID set de date (doar cifre)
  META_PIXEL_ID: '860731067134772',
  // Valoare estimată a unui lead, ca Google Ads să poată optimiza pe valoare
  LEAD_VALUE: { 'Nuntă': 100, 'Botez': 60, 'Majorat': 60, 'Petrecere privată': 50, 'Eveniment corporate': 80, 'Alt eveniment': 40 },
  CURRENCY: 'EUR'
};

(() => {
  const CONSENT_KEY = 'djdani_consent_v1';
  const dataLayer = window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { dataLayer.push(arguments); };

  // Consent Mode v2, setat ÎNAINTE de GTM.
  // În SEE + Marea Britanie + Elveția totul e refuzat până la acord (GDPR);
  // în restul lumii e acordat implicit. Bannerul apare oricum pentru toți.
  // Google modelează conversiile pentru vizitatorii care refuză.
  const CONSENT_REGIONS = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IS', 'IE', 'IT', 'LV', 'LI', 'LT', 'LU', 'MT', 'NL', 'NO', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'GB', 'CH'];
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted',
    wait_for_update: 500,
    region: CONSENT_REGIONS
  });
  gtag('consent', 'default', {
    ad_storage: 'granted',
    ad_user_data: 'granted',
    ad_personalization: 'granted',
    analytics_storage: 'granted',
    functionality_storage: 'granted',
    security_storage: 'granted'
  });
  gtag('set', 'ads_data_redaction', true);
  gtag('set', 'url_passthrough', true); // păstrează gclid în link-urile interne fără cookie

  /* ---------- Meta (Facebook) Pixel: se încarcă doar după acord pentru marketing ---------- */

  let metaLoaded = false;
  const loadMetaPixel = () => {
    if (!/^\d{10,20}$/.test(ANALYTICS.META_PIXEL_ID)) return;
    if (metaLoaded) { window.fbq('consent', 'grant'); return; }
    metaLoaded = true;
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq('init', ANALYTICS.META_PIXEL_ID);
    window.fbq('track', 'PageView');
  };
  const revokeMetaPixel = () => { if (metaLoaded) window.fbq('consent', 'revoke'); };

  // Evenimentele site-ului → evenimente standard Meta
  const META_EVENTS = {
    generate_lead: (p) => ['track', 'Lead', { value: p.value, currency: p.currency, content_category: p.event_type }],
    phone_click: () => ['track', 'Contact', { content_name: 'telefon' }],
    whatsapp_click: () => ['track', 'Contact', { content_name: 'whatsapp' }],
    form_start: () => ['trackCustom', 'FormStart', {}],
    booking_cta_click: (p) => ['trackCustom', 'BookingClick', { content_category: p.event_type, link_location: p.link_location }]
  };
  const sendToMeta = (name, params) => {
    if (!metaLoaded || !META_EVENTS[name]) return;
    const [method, event, data] = META_EVENTS[name](params);
    window.fbq(method, event, data);
  };

  const readConsent = () => { try { return JSON.parse(localStorage.getItem(CONSENT_KEY)); } catch { return null; } };
  const applyConsent = (choice) => {
    if (choice.ads) loadMetaPixel(); else revokeMetaPixel();
    const ads = choice.ads ? 'granted' : 'denied';
    gtag('consent', 'update', {
      analytics_storage: choice.analytics ? 'granted' : 'denied',
      ad_storage: ads, ad_user_data: ads, ad_personalization: ads
    });
    gtag('set', 'ads_data_redaction', !choice.ads);
    dataLayer.push({ event: 'consent_update', consent_analytics: !!choice.analytics, consent_ads: !!choice.ads });
  };
  const stored = readConsent();
  if (stored) applyConsent(stored);

  // Google Tag Manager (snippet-ul standard)
  dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js', page_type: pageType() });
  const gtm = document.createElement('script');
  gtm.async = true;
  gtm.src = `https://www.googletagmanager.com/gtm.js?id=${ANALYTICS.GTM_ID}`;
  document.head.appendChild(gtm);

  function pageType() {
    const path = location.pathname;
    if (path.includes('/blog/')) return 'articol';
    if (path.includes('galerie')) return 'galerie';
    return 'acasa';
  }

  /* ---------- Trimiterea evenimentelor ---------- */

  const track = (name, params = {}) => {
    dataLayer.push({ event: name, page_type: pageType(), ...params });
    sendToMeta(name, params);
  };

  // Telefon în format E.164 (+40...) pentru Enhanced Conversions (tag-ul Google Ads îl criptează SHA-256)
  const toE164 = (raw) => {
    let digits = String(raw || '').replace(/[^\d+]/g, '');
    if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
    else if (digits.startsWith('0')) digits = `+4${digits}`;
    else if (digits.startsWith('40')) digits = `+${digits}`;
    return /^\+\d{10,15}$/.test(digits) ? digits : undefined;
  };

  // Apelat din script.js după ce formularul a trecut validarea
  // onDone: navigarea spre WhatsApp, amânată până pleacă conversia (max. 2 s)
  window.trackLead = ({ eventType, eventDate, phone, onDone }) => {
    const value = ANALYTICS.LEAD_VALUE[eventType] ?? 40;
    const daysUntil = eventDate ? Math.round((new Date(`${eventDate}T12:00:00`) - new Date()) / 86400000) : undefined;
    const tel = toE164(phone);
    track('generate_lead', {
      lead_source: 'formular_whatsapp',
      event_type: eventType,
      days_until_event: daysUntil,
      value,
      currency: ANALYTICS.CURRENCY,
      user_data: { phone_number: tel } // doar pentru Enhanced Conversions, nu-l trimite în GA4
    });

    // Google Ads: conversia „Cerere ofertă” (eveniment de Google tag)
    let done = false;
    const finish = () => { if (!done) { done = true; onDone?.(); } };
    if (tel) gtag('set', 'user_data', { phone_number: tel });
    gtag('event', 'conversion_event_request_quote', {
      value,
      currency: ANALYTICS.CURRENCY,
      event_type: eventType,
      event_callback: finish,
      event_timeout: 2000
    });
    setTimeout(finish, 2200); // dacă Google e blocat (ad blocker), callback-ul nu vine niciodată
  };

  /* ---------- Click-uri: telefon, WhatsApp, Instagram, CTA ---------- */

  const locationOf = (el) => {
    if (el.closest('.form-status')) return 'formular_retry';
    if (el.closest('.mobile-sticky-cta')) return 'sticky_mobil';
    if (el.closest('.site-header')) return 'meniu';
    if (el.closest('.site-footer')) return 'footer';
    if (el.closest('.hero')) return 'hero';
    if (el.closest('.booking')) return 'booking';
    const section = el.closest('section[id]');
    return section ? section.id : 'pagina';
  };

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    const where = locationOf(link);
    if (href.startsWith('tel:')) {
      track('phone_click', { link_location: where });
    } else if (href.includes('wa.me/')) {
      if (where === 'formular_retry') return; // deja numărat ca lead
      track('whatsapp_click', { link_location: where });
    } else if (/instagram\.com|tiktok\.com|facebook\.com/.test(href)) {
      track('social_click', { network: new URL(href).hostname.replace('www.', ''), link_location: where });
    } else if (href.endsWith('#booking')) {
      track('booking_cta_click', { link_location: where, event_type: link.dataset.event, cta_text: link.textContent.trim().slice(0, 60) });
    }
  }, { capture: true });

  /* ---------- Implicare: start formular, video, filtre, FAQ ---------- */

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.querySelector('#booking-form');
    if (form) {
      form.addEventListener('focusin', () => track('form_start', { form_name: 'booking' }), { once: true });
      form.addEventListener('invalid', (event) => track('form_error', { form_name: 'booking', field: event.target.name }), { capture: true });
    }
    document.querySelectorAll('.youtube-play').forEach((btn) => btn.addEventListener('click', () => track('video_play', { video_provider: 'youtube' }), { once: true }));
    document.querySelectorAll('.filter-chip').forEach((chip) => chip.addEventListener('click', () => track('gallery_filter', { filter: chip.dataset.filter })));
    document.querySelectorAll('details').forEach((item) => item.addEventListener('toggle', () => { if (item.open) track('faq_open', { question: item.querySelector('summary')?.textContent.trim().slice(0, 90) }); }));

    const booking = document.querySelector('#booking');
    if (booking) new IntersectionObserver((entries, obs) => { if (entries[0].isIntersecting) { obs.disconnect(); track('booking_section_view'); } }, { threshold: 0.4 }).observe(booking);

    initBanner();
  });

  /* ---------- Banner cookie ---------- */

  function initBanner() {
    const banner = document.createElement('div');
    banner.className = 'cookie-banner';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-label', 'Preferințe cookie');
    banner.hidden = true;
    banner.innerHTML = `
      <p><strong>Cookie-uri</strong> Acest site folosește cookie-uri pentru a-ți oferi o experiență mai bună. Poți accepta toate cookie-urile sau poți alege doar pe cele necesare.</p>
      <div class="cookie-options" hidden>
        <label><input type="checkbox" checked disabled> Necesare</label>
        <label><input type="checkbox" name="analytics" checked> Statistici</label>
        <label><input type="checkbox" name="ads" checked> Marketing</label>
      </div>
      <div class="cookie-actions">
        <button type="button" class="cookie-btn cookie-accept">Accept tot</button>
        <button type="button" class="cookie-btn cookie-reject">Doar necesare</button>
        <button type="button" class="cookie-link cookie-customize">Personalizează</button>
      </div>`;
    document.body.appendChild(banner);

    const options = banner.querySelector('.cookie-options');
    const customize = banner.querySelector('.cookie-customize');
    const save = (choice) => {
      try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ ...choice, ts: Date.now() })); } catch {}
      applyConsent(choice);
      banner.hidden = true;
    };
    banner.querySelector('.cookie-accept').addEventListener('click', () => save({ analytics: true, ads: true }));
    banner.querySelector('.cookie-reject').addEventListener('click', () => save({ analytics: false, ads: false }));
    customize.addEventListener('click', () => {
      if (options.hidden) { options.hidden = false; customize.textContent = 'Salvează alegerea'; return; }
      save({ analytics: options.querySelector('[name="analytics"]').checked, ads: options.querySelector('[name="ads"]').checked });
    });

    const open = () => {
      const current = readConsent();
      if (current) { options.querySelector('[name="analytics"]').checked = current.analytics; options.querySelector('[name="ads"]').checked = current.ads; }
      banner.hidden = false;
    };
    if (!stored) open();

    // Link "Setări cookie" în footer, pe toate paginile
    const small = document.querySelector('.site-footer small');
    if (small) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cookie-settings-link';
      btn.textContent = 'Setări cookie';
      btn.addEventListener('click', () => { open(); options.hidden = false; customize.textContent = 'Salvează alegerea'; });
      small.append(' · ', btn);
    }
  }
})();
