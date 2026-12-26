const form = document.querySelector('#booking-form');
const toggle = document.querySelector('.menu-toggle');
const nav = document.querySelector('.main-nav');
const WHATSAPP = 'https://wa.me/40731390536';
document.querySelector('#year').textContent = new Date().getFullYear();

/* ========================================
   MENIU MOBIL
======================================== */

const setMenu = (open) => { nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); toggle.setAttribute('aria-label', open ? 'Închide meniul' : 'Deschide meniul'); };
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); toggle.focus(); } });
document.addEventListener('click', (event) => { if (nav.classList.contains('open') && !nav.contains(event.target) && !toggle.contains(event.target)) setMenu(false); });

/* ========================================
   VIDEO: încărcare leneșă + pauză în afara ecranului
======================================== */

const loadVideo = (video) => { if (video.dataset.loaded) return; video.src = video.dataset.src; video.dataset.loaded = 'true'; video.addEventListener('loadeddata', () => video.classList.add('ready'), { once: true }); video.load(); };
const videoObserver = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => { if (isIntersecting) { loadVideo(target); target.play().catch(() => {}); } else if (target.dataset.loaded) { target.pause(); } }), { rootMargin: '200px 0px' });
document.querySelectorAll('.lazy-video').forEach((video) => videoObserver.observe(video));

/* ========================================
   GALERIE: filtre pe categorii
======================================== */

const filters = document.querySelectorAll('.filter-chip');
filters.forEach((chip) => chip.addEventListener('click', () => {
  const category = chip.dataset.filter;
  filters.forEach((other) => other.setAttribute('aria-pressed', String(other === chip)));
  document.querySelectorAll('.gallery-item').forEach((item) => { item.hidden = category !== 'all' && item.dataset.category !== category; });
}));

/* ========================================
   YOUTUBE: iframe-ul se încarcă doar la click
======================================== */

document.querySelectorAll('.youtube-frame[data-video]').forEach((frame) => frame.querySelector('.youtube-play').addEventListener('click', () => {
  const iframe = document.createElement('iframe');
  iframe.src = `https://www.youtube-nocookie.com/embed/${frame.dataset.video}?start=${frame.dataset.start || 0}&autoplay=1`;
  iframe.title = 'DJ Dani set YouTube';
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  iframe.allowFullscreen = true;
  frame.replaceChildren(iframe);
}, { once: true }));

/* ========================================
   WIDGET RECENZII: se încarcă doar când secțiunea se apropie
======================================== */

const reviewsWidget = document.querySelector('#reviews-widget-372');
if (reviewsWidget) {
  const loadWidget = () => { const script = document.createElement('script'); script.src = 'https://starwall.io/embed/hH5RHPOK4oReMRum3GStqKy2oVnr63FK/widget.js'; script.async = true; document.body.appendChild(script); };
  new IntersectionObserver((entries, instance) => { if (entries.some((entry) => entry.isIntersecting)) { instance.disconnect(); loadWidget(); } }, { rootMargin: '800px 0px' }).observe(reviewsWidget);
  // Pe touch, swipe-ul îl face browserul (vezi style.css): oprim gesturile caruselului Starwall
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) {
    const stopCarouselGesture = (event) => { if (event.target.closest('.reviews-widget__reviews-container')) event.stopPropagation(); };
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach((type) => reviewsWidget.addEventListener(type, stopCarouselGesture, { capture: true, passive: true }));
  }
}

/* ========================================
   RECENZII GOOGLE: slider automat + săgeți
   Swipe-ul pe telefon e nativ (scroll-snap). Autoplay-ul se oprește cât
   timp vizitatorul interacționează, când secțiunea nu e pe ecran și dacă
   sistemul cere mișcare redusă.
======================================== */

document.querySelectorAll('.g-reviews').forEach((root) => {
  const list = root.querySelector('.g-review-list');
  const cards = [...list.children];
  if (cards.length < 2) return;

  const nav = document.createElement('div');
  nav.className = 'g-reviews-nav';
  nav.innerHTML = '<button type="button" aria-label="Recenzia anterioară">←</button><button type="button" aria-label="Recenzia următoare">→</button><span class="g-reviews-count" aria-live="polite"></span>';
  list.after(nav);
  const [prev, next] = nav.querySelectorAll('button');
  const counter = nav.querySelector('.g-reviews-count');
  list.setAttribute('aria-roledescription', 'carusel');

  const step = () => cards[1].offsetLeft - cards[0].offsetLeft;
  const current = () => Math.round(list.scrollLeft / step());
  const perView = () => Math.max(1, Math.round(list.clientWidth / step()));
  const lastIndex = () => Math.max(0, cards.length - perView());
  const goTo = (index) => {
    const target = index > lastIndex() ? 0 : index < 0 ? lastIndex() : index;
    list.scrollTo({ left: target * step() });
  };
  const update = () => { counter.textContent = `${Math.min(current() + perView(), cards.length)} / ${cards.length}`; };

  prev.addEventListener('click', () => { goTo(current() - 1); restart(); });
  next.addEventListener('click', () => { goTo(current() + 1); restart(); });
  list.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  window.addEventListener('resize', update);
  update();

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let timer = null, paused = false, visible = false;
  const stop = () => { clearInterval(timer); timer = null; };
  const start = () => { stop(); if (!reduced && visible && !paused && !document.hidden) timer = setInterval(() => goTo(current() + 1), 5000); };
  const restart = () => start();
  const pause = () => { paused = true; stop(); };
  const resume = () => { paused = false; start(); };

  // Doar mouse-ul real și focusul de la tastatură opresc autoplay-ul (un tap pe săgeată nu)
  root.addEventListener('pointerenter', (event) => { if (event.pointerType === 'mouse') pause(); });
  root.addEventListener('pointerleave', (event) => { if (event.pointerType === 'mouse') resume(); });
  root.addEventListener('focusin', (event) => { if (event.target.matches(':focus-visible')) pause(); });
  root.addEventListener('focusout', () => { if (!root.matches(':hover')) resume(); });
  // Pe telefon: după un swipe, autoplay-ul repornește după câteva secunde
  let touchTimer;
  list.addEventListener('touchstart', () => { clearTimeout(touchTimer); pause(); }, { passive: true });
  list.addEventListener('touchend', () => { touchTimer = setTimeout(resume, 4000); }, { passive: true });
  document.addEventListener('visibilitychange', start);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; start(); }, { threshold: 0.4 }).observe(root);
});

/* ========================================
   MESAJE VOCALE (recenzii audio în stil WhatsApp)
======================================== */

document.querySelectorAll('[data-voice]').forEach((note) => {
  const audio = note.querySelector('audio');
  const button = note.querySelector('.voice-play');
  const wave = note.querySelector('.voice-wave');
  const bars = [...wave.children];
  const time = note.querySelector('.voice-time');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const total = () => (Number.isFinite(audio.duration) ? audio.duration : 9);

  const render = () => {
    const ratio = audio.currentTime / total();
    bars.forEach((bar, i) => bar.classList.toggle('on', i / bars.length < ratio));
    time.textContent = fmt(audio.currentTime > 0 ? audio.currentTime : total());
    wave.setAttribute('aria-valuenow', String(Math.round(audio.currentTime)));
    wave.setAttribute('aria-valuemax', String(Math.round(total())));
  };
  const seek = (ratio) => { audio.currentTime = Math.min(Math.max(ratio, 0), 0.999) * total(); render(); };

  button.addEventListener('click', () => {
    if (audio.paused) {
      document.querySelectorAll('[data-voice] audio').forEach((other) => { if (other !== audio) other.pause(); });
      audio.play().catch(() => {});
    } else audio.pause();
  });
  audio.addEventListener('play', () => { note.classList.add('playing'); button.setAttribute('aria-label', 'Pauză'); });
  audio.addEventListener('pause', () => { note.classList.remove('playing'); button.setAttribute('aria-label', 'Ascultă mesajul vocal'); });
  audio.addEventListener('timeupdate', render);
  audio.addEventListener('loadedmetadata', render);
  audio.addEventListener('ended', () => { audio.currentTime = 0; render(); });
  wave.addEventListener('click', (event) => {
    const box = wave.getBoundingClientRect();
    seek((event.clientX - box.left) / box.width);
    if (audio.paused) button.click();
  });
  wave.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); seek((audio.currentTime + (event.key === 'ArrowRight' ? 1 : -1)) / total()); }
    if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); button.click(); }
  });
});

/* ========================================
   FORMULAR BOOKING → WHATSAPP
======================================== */

if (form) {
  const dateInput = form.querySelector('[name="date"]');
  const eventSelect = form.querySelector('[name="event"]');
  const status = form.querySelector('.form-status');
  const today = new Date();
  dateInput.min = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  // Click pe un tip de eveniment → îl preselectăm în formular
  document.querySelectorAll('[data-event]').forEach((link) => link.addEventListener('click', () => { eventSelect.value = link.dataset.event; }));

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const data = new FormData(form);
    const formatted = new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${data.get('date')}T12:00:00`));
    const message = ['Salut, Dani! Aș vrea să verific disponibilitatea pentru un eveniment.', '', `Nume: ${data.get('name')}`, `Telefon: ${data.get('phone')}`, `Eveniment: ${data.get('event')}`, `Data: ${formatted}`, `Locație: ${data.get('location')}`, data.get('message') ? `Detalii: ${data.get('message')}` : ''].filter(Boolean).join('\n');
    const url = `${WHATSAPP}?text=${encodeURIComponent(message)}`;
    // Fila nouă se deschide imediat (altfel browserul o blochează). Fără 'noopener' în
    // window.open, care întoarce mereu null; tăiem legătura cu pagina manual.
    const popup = window.open(url, '_blank');
    if (popup) popup.opener = null;
    // Unele browsere mobile blochează ferestrele noi: deschidem în aceeași filă,
    // după ce pleacă conversia
    const openHere = popup ? null : () => { window.location.href = url; };
    if (window.trackLead) window.trackLead({ eventType: data.get('event'), eventDate: data.get('date'), phone: data.get('phone'), onDone: openHere });
    else openHere?.();
    status.hidden = false;
    status.innerHTML = `Am deschis WhatsApp. Nu s-a deschis? <a href="${url}" target="_blank" rel="noreferrer">Încearcă din nou</a> sau sună la <a href="tel:+40731390536">0731 390 536</a>.`;
  });
}

/* ========================================
   STICKY NAVBAR SCROLL STATE
======================================== */

(() => {
  const header = document.querySelector(".site-header");

  if (!header) return;

  const updateHeader = () => {
    header.classList.toggle("is-scrolled", window.scrollY > 24);
  };

  // Starea inițială, inclusiv la refresh în mijlocul paginii
  updateHeader();

  // Listener pasiv: nu blochează scroll-ul
  window.addEventListener("scroll", updateHeader, {
    passive: true
  });
})();

/* ========================================
   CTA MOBIL: ascuns când formularul e pe ecran
======================================== */

(() => {
  const booking = document.querySelector('#booking');
  if (!booking) return;
  new IntersectionObserver(([entry]) => document.body.classList.toggle('booking-visible', entry.isIntersecting), { threshold: 0.15 }).observe(booking);
})();
