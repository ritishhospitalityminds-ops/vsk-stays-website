/* ==========================================================================
   The VSK Stays, Igatpuri — shared site script (loaded on every page)
   Header, menu, reveals, split headings, Book Now buttons, parallax, WhatsApp
   links and a tiny API (window.VSK) that each page's own script builds on.
   Vanilla JavaScript, no dependencies.
   ========================================================================== */
(() => {
  'use strict';

  /* ---- Contact settings: replace with the real details ----
     WhatsApp: digits only, with country code (India = 91), e.g. '919876543210'. */
  const CONFIG = {
    whatsapp: '910000000000',
    whatsappGreeting: 'Hello The VSK Stays! I would like to know more about a stay in Igatpuri.',
    phone: '+91 00000 00000',
    email: 'reservations@example.com'
  };

  /* ---------- Helpers ---------- */
  const doc = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const debounce = (fn, ms) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const hasIO = 'IntersectionObserver' in window;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let vw = innerWidth;
  let vh = innerHeight;

  /* ---------- Loaded state ----------
     The homepage preloader plays once per visit; inner pages only wait for fonts. */
  const preloader = $('.preloader');
  let seen = false;
  try { seen = sessionStorage.getItem('vsk-seen') === '1'; sessionStorage.setItem('vsk-seen', '1'); } catch (e) { /* private mode */ }
  const playIntro = preloader && !seen && !reduce;
  if (preloader && !playIntro) doc.classList.add('skip-preloader');
  const lcp = $('[data-lcp]') || $('.hero__img');
  const lcpReady = new Promise(resolve => {
    if (!lcp || lcp.complete) return resolve();
    lcp.addEventListener('load', resolve, { once: true });
    lcp.addEventListener('error', resolve, { once: true });
  });
  const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  const loaded = Promise.race([
    Promise.all([wait(playIntro ? 1000 : 0), playIntro ? lcpReady : Promise.resolve(), fontsReady]),
    wait(playIntro ? 3200 : 900)
  ]).then(() => { doc.classList.add('is-loaded'); });

  /* ---------- Text splitting ---------- */
  /* Walks an element's text and hands every word to `make`; SVG children are left alone. */
  function splitText(el, make) {
    const words = [];
    const walk = node => {
      Array.from(node.childNodes).forEach(child => {
        if (child.nodeType === Node.TEXT_NODE) {
          const frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = make(part, words.length);
            words.push(w);
            frag.appendChild(w);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === Node.ELEMENT_NODE && !(child instanceof SVGElement) && !child.hasAttribute('data-nosplit')) {
          walk(child);
        }
      });
    };
    walk(el);
    return words;
  }

  /* Headings: masked word-by-word rise */
  const splitHeading = el => splitText(el, (text, i) => {
    const outer = document.createElement('span');
    const inner = document.createElement('span');
    outer.className = 'w';
    inner.textContent = text;
    inner.style.setProperty('--wi', i);
    outer.appendChild(inner);
    return outer;
  });
  $$('[data-split]').forEach(splitHeading);

  /* Paragraphs that light up word by word as you scroll through them */
  const scrubs = $$('[data-scrub]');
  scrubs.forEach(el => {
    const words = splitText(el, text => {
      const s = document.createElement('span');
      s.className = 'sw';
      s.textContent = text;
      return s;
    });
    words.forEach((w, i) => w.style.setProperty('--k', (i / words.length).toFixed(3)));
    if (reduce) el.style.setProperty('--p', '1');
  });

  /* Book Now buttons: letters that roll on hover */
  $$('.btn-book').forEach(btn => {
    const label = $('.btn-book__label', btn);
    if (!label) return;
    const text = label.textContent.trim();
    if (!btn.hasAttribute('aria-label')) btn.setAttribute('aria-label', text);
    label.setAttribute('aria-hidden', 'true');
    label.textContent = '';
    Array.from(text).forEach((ch, i) => {
      const s = document.createElement('span');
      s.className = 'l';
      s.textContent = ch;
      s.dataset.l = ch;
      s.style.setProperty('--li', i);
      label.appendChild(s);
    });
  });

  /* ---------- Reveal on scroll ---------- */
  $$('[data-stagger]').forEach(group => {
    $$('[data-reveal]', group).forEach((el, i) => el.style.setProperty('--i', i));
  });
  /* An element fully hidden by its own clip-path never reports as intersecting,
     so clip reveals are triggered by watching their parent instead. */
  const watch = new Map();
  const revealIO = hasIO && !reduce ? new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      (watch.get(entry.target) || []).forEach(el => el.classList.add('is-in'));
      watch.delete(entry.target);
      revealIO.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 }) : null;
  function observe(els) {
    els.forEach(el => {
      if (!revealIO) { el.classList.add('is-in'); return; }
      const target = el.dataset.reveal === 'clip' ? el.parentElement : el;
      if (!watch.has(target)) { watch.set(target, []); revealIO.observe(target); }
      watch.get(target).push(el);
    });
  }
  observe($$('[data-reveal], [data-split], [data-inview]'));

  /* ---------- Header + mobile menu ---------- */
  const header = $('.site-header');
  const toggle = $('.nav__toggle');
  const menu = $('#mobile-menu');
  let lastY = scrollY;

  function updateHeader(y) {
    header.classList.toggle('is-scrolled', y > 40);
    if (doc.classList.contains('menu-open')) return;
    const delta = y - lastY;
    if (Math.abs(delta) < 6) return;
    if (delta > 0 && y > vh * .9) header.classList.add('is-hidden');
    else if (delta < 0) header.classList.remove('is-hidden');
    lastY = y;
  }

  function setMenu(open) {
    doc.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    $('.sr-only', toggle).textContent = open ? 'Close menu' : 'Open menu';
    if (open) {
      menu.removeAttribute('inert');
      header.classList.remove('is-hidden');
      setTimeout(() => { const first = $('a', menu); if (first) first.focus({ preventScroll: true }); }, 450);
    } else {
      menu.setAttribute('inert', '');
    }
  }
  toggle.addEventListener('click', () => setMenu(!doc.classList.contains('menu-open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && doc.classList.contains('menu-open')) { setMenu(false); toggle.focus(); }
  });

  /* ---------- Scroll engine ---------- */
  const speedEls = $$('[data-speed]:not([data-hero-layer]):not([data-ribbon])').map(el => ({
    el, base: el.parentElement, speed: Number(el.dataset.speed) || 0
  }));
  const progress = $('.scroll-progress');
  const frameFns = [];
  const resizeFns = [];

  function updateSpeeds() {
    const rects = speedEls.map(o => o.base.getBoundingClientRect());
    speedEls.forEach((o, i) => {
      const r = rects[i];
      if (r.bottom < -300 || r.top > vh + 300) return;
      const offset = r.top + r.height / 2 - vh / 2;
      o.el.style.translate = `0 ${(-offset * o.speed).toFixed(1)}px`;
    });
  }

  function updateScrub() {
    scrubs.forEach(el => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--p', clamp((vh * .92 - r.top) / (vh * .55)).toFixed(3));
    });
  }

  /* Mobile sticky booking bar: shown after the first screen, hidden over closing calls to action */
  const mobileBook = $('.mobile-book');
  const mbHide = $$('#reserve, [data-mb-hide]');
  function updateMobileBook(y) {
    if (!mobileBook) return;
    const covered = mbHide.some(el => { const r = el.getBoundingClientRect(); return r.top < vh * .85 && r.bottom > vh * .3; });
    const show = vw < 768 && y > vh * .8 && !covered;
    if (show === mobileBook.classList.contains('is-visible')) return;
    mobileBook.classList.toggle('is-visible', show);
    if (show) mobileBook.removeAttribute('inert'); else mobileBook.setAttribute('inert', '');
  }

  let ticking = false;
  function frame() {
    ticking = false;
    const y = scrollY;
    const max = doc.scrollHeight - vh;
    updateHeader(y);
    if (progress) progress.style.setProperty('--progress', clamp(max > 0 ? y / max : 0).toFixed(4));
    if (!reduce) { updateSpeeds(); updateScrub(); }
    updateMobileBook(y);
    frameFns.forEach(fn => fn(y));
  }
  const requestFrame = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', requestFrame, { passive: true });

  /* ---------- Magnetic buttons ---------- */
  function magnetic(els) {
    if (!finePointer || reduce) return;
    els.forEach(el => {
      let ox = 0;
      let oy = 0;
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect();
        const cx = r.left - ox + r.width / 2;
        const cy = r.top - oy + r.height / 2;
        ox = (e.clientX - cx) * .22;
        oy = (e.clientY - cy) * .35;
        el.style.translate = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
      });
      el.addEventListener('pointerleave', () => { ox = 0; oy = 0; el.style.translate = ''; });
    });
  }
  magnetic($$('[data-magnetic]'));

  /* ---------- Dates ---------- */
  const toISO = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return toISO(d); };
  const todayISO = toISO(new Date());
  function linkDates(inEl, outEl, onChange) {
    if (!inEl || !outEl) return;
    inEl.min = todayISO;
    outEl.min = addDays(todayISO, 1);
    inEl.addEventListener('change', () => {
      if (inEl.value) {
        outEl.min = addDays(inEl.value, 1);
        if (!outEl.value || outEl.value <= inEl.value) outEl.value = addDays(inEl.value, 1);
      }
      if (onChange) onChange();
    });
    if (onChange) outEl.addEventListener('change', onChange);
  }

  /* ---------- WhatsApp links (a data-wa-text attribute overrides the greeting) ---------- */
  const waLink = text => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text || CONFIG.whatsappGreeting)}`;
  $$('[data-contact="whatsapp"]').forEach(a => {
    a.href = waLink(a.dataset.waText);
    a.target = '_blank';
    a.rel = 'noopener';
  });

  /* Footer year */
  $$('[data-year]').forEach(el => { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Toast + copy to clipboard ---------- */
  let toastEl;
  let toastTimer;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add('is-on'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2400);
  }
  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied: ' + text);
      return true;
    } catch (e) {
      toast('Copy this: ' + text);
      return false;
    }
  }

  /* ---------- Resize ---------- */
  const onResize = () => {
    vw = innerWidth;
    vh = innerHeight;
    if (vw > 1180 && doc.classList.contains('menu-open')) setMenu(false);
    resizeFns.forEach(fn => fn());
    frame();
  };
  addEventListener('resize', debounce(onResize, 150));
  addEventListener('load', onResize);

  /* ---------- Public API for page scripts ---------- */
  window.VSK = {
    CONFIG, $, $$, clamp, lerp, easeInOut, easeOut, debounce, wait, hasIO, reduce, finePointer,
    get vw() { return vw; },
    get vh() { return vh; },
    loaded, fontsReady,
    splitText, splitHeading, observe, magnetic, linkDates, toISO, addDays, todayISO, waLink, toast, copy,
    onFrame(fn) { frameFns.push(fn); requestFrame(); },
    onResize(fn) { resizeFns.push(fn); fn(); },
    requestFrame
  };
  frame();
})();
