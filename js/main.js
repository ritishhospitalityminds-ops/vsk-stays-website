/* ==========================================================================
   The VSK Stays, Igatpuri — homepage interactions
   Vanilla JavaScript, no dependencies.
   ========================================================================== */
(() => {
  'use strict';

  /* ---- Contact settings: replace with the real WhatsApp number ----
     Digits only, with country code (India = 91), e.g. '919876543210'. */
  const CONFIG = {
    whatsapp: '910000000000',
    whatsappGreeting: 'Hello The VSK Stays! I would like to know more about a stay in Igatpuri.'
  };

  /* ---------- Helpers ---------- */
  const doc = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const debounce = (fn, ms) => { let id; return (...a) => { clearTimeout(id); id = setTimeout(() => fn(...a), ms); }; };
  const hasIO = 'IntersectionObserver' in window;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let vw = innerWidth;
  let vh = innerHeight;

  /* ---------- Preloader ---------- */
  const heroImg = $('.hero__img');
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const heroReady = new Promise(resolve => {
    if (!heroImg || heroImg.complete) return resolve();
    heroImg.addEventListener('load', resolve, { once: true });
    heroImg.addEventListener('error', resolve, { once: true });
  });
  const fontsReady = document.fonts ? document.fonts.ready.catch(() => {}) : Promise.resolve();
  Promise.race([
    Promise.all([wait(reduce ? 0 : 1000), heroReady, fontsReady]),
    wait(3200)
  ]).then(() => doc.classList.add('is-loaded'));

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
        } else if (child.nodeType === Node.ELEMENT_NODE && !(child instanceof SVGElement)) {
          walk(child);
        }
      });
    };
    walk(el);
    return words;
  }

  /* Headings: masked word-by-word rise */
  $$('[data-split]').forEach(el => splitText(el, (text, i) => {
    const outer = document.createElement('span');
    const inner = document.createElement('span');
    outer.className = 'w';
    inner.textContent = text;
    inner.style.setProperty('--wi', i);
    outer.appendChild(inner);
    return outer;
  }));

  /* About lead: words light up as you scroll through them */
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
    btn.setAttribute('aria-label', text);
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
  const revealEls = $$('[data-reveal], [data-split], [data-inview]');
  if (hasIO && !reduce) {
    /* An element fully hidden by its own clip-path never reports as intersecting,
       so clip reveals are triggered by watching their parent instead. */
    const watch = new Map();
    revealEls.forEach(el => {
      const target = el.dataset.reveal === 'clip' ? el.parentElement : el;
      if (!watch.has(target)) watch.set(target, []);
      watch.get(target).push(el);
    });
    const revealIO = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        watch.get(entry.target).forEach(el => el.classList.add('is-in'));
        revealIO.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    watch.forEach((_, target) => revealIO.observe(target));
  } else {
    revealEls.forEach(el => el.classList.add('is-in'));
  }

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

  /* Active section highlighting (in-page links only) */
  const navLinks = $$('.nav__links a[href^="#"]');
  if (hasIO) {
    const heroSection = $('.hero');
    const targets = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
    const navIO = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const id = entry.target === heroSection ? '' : '#' + entry.target.id;
        navLinks.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === id));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    [heroSection, ...targets].forEach(t => t && navIO.observe(t));
  }

  /* ---------- Parallax + scroll-driven scenes ---------- */
  const hero = $('.hero');
  const heroLayers = $$('[data-hero-layer]').map(el => ({
    el, speed: Number(el.dataset.speed) || 0, depth: Number(el.dataset.depth) || 0
  }));
  const heroContent = $('[data-hero-content]');
  const fogFront = $('[data-fog-front]');
  const speedEls = $$('[data-speed]:not([data-hero-layer]):not([data-ribbon])').map(el => ({
    el, base: el.parentElement, speed: Number(el.dataset.speed) || 0
  }));
  const progress = $('.scroll-progress');
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

  function updateHero(y) {
    if (y > vh * 1.3) return;
    heroLayers.forEach(({ el, speed, depth }) => {
      const mx = -mouse.x * depth;
      const my = -mouse.y * depth * .6;
      el.style.translate = `${mx.toFixed(2)}px ${(y * speed + my).toFixed(2)}px`;
    });
    const p = clamp(y / (vh * .7));
    heroContent.style.translate = `0 ${(y * .3).toFixed(1)}px`;
    heroContent.style.opacity = (1 - p * 1.1).toFixed(3);
    fogFront.style.opacity = (.62 + p * .38).toFixed(3);
  }

  function updateSpeeds() {
    const rects = speedEls.map(o => o.base.getBoundingClientRect());
    speedEls.forEach((o, i) => {
      const r = rects[i];
      if (r.bottom < -300 || r.top > vh + 300) return;
      const offset = r.top + r.height / 2 - vh / 2;
      o.el.style.translate = `0 ${(-offset * o.speed).toFixed(1)}px`;
    });
  }

  /* About: scrubbed reading + the gold ridge line drawing itself */
  function updateScrub() {
    scrubs.forEach(el => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--p', clamp((vh * .92 - r.top) / (vh * .55)).toFixed(3));
    });
  }
  const ridgeArt = $('.intro__ridge');
  const ridgeBase = ridgeArt ? ridgeArt.closest('.intro__media') : null;
  function updateRidge() {
    if (!ridgeArt) return;
    const r = ridgeBase.getBoundingClientRect();
    ridgeArt.style.setProperty('--draw', easeInOut(clamp((vh * .95 - r.top) / (vh * .75))).toFixed(4));
  }

  /* Mobile sticky booking bar: shown after the hero, hidden at the closing CTA */
  const mobileBook = $('.mobile-book');
  const reserve = $('#reserve');
  function updateMobileBook(y) {
    if (!mobileBook) return;
    const show = vw < 768 && y > vh * .8 && (!reserve || reserve.getBoundingClientRect().top > vh * .85);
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
    progress.style.setProperty('--progress', clamp(max > 0 ? y / max : 0).toFixed(4));
    if (!reduce) { updateHero(y); updateSpeeds(); updateScrub(); updateRidge(); }
    updateMobileBook(y);
  }
  const requestFrame = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', requestFrame, { passive: true });

  /* Subtle mouse parallax on the hero layers */
  if (hero && finePointer && !reduce) {
    let raf = 0;
    const loop = () => {
      mouse.x = lerp(mouse.x, mouse.tx, .06);
      mouse.y = lerp(mouse.y, mouse.ty, .06);
      updateHero(scrollY);
      const moving = Math.abs(mouse.x - mouse.tx) > .001 || Math.abs(mouse.y - mouse.ty) > .001;
      raf = moving ? requestAnimationFrame(loop) : 0;
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    hero.addEventListener('pointermove', e => {
      mouse.tx = (e.clientX / vw - .5) * 2;
      mouse.ty = (e.clientY / vh - .5) * 2;
      kick();
    });
    hero.addEventListener('pointerleave', () => { mouse.tx = 0; mouse.ty = 0; kick(); });
  }

  /* ---------- About: the photo collage tilts in 3D with the cursor ---------- */
  const intro = $('.intro');
  const stage = $('.intro__stage');
  if (intro && stage && finePointer && !reduce) {
    const media = stage.parentElement;
    intro.addEventListener('pointermove', e => {
      const r = media.getBoundingClientRect();
      const x = clamp((e.clientX - (r.left + r.width / 2)) / r.width, -.8, .8);
      const y = clamp((e.clientY - (r.top + r.height / 2)) / r.height, -.8, .8);
      stage.style.setProperty('--sry', (x * 12).toFixed(2) + 'deg');
      stage.style.setProperty('--srx', (-y * 9).toFixed(2) + 'deg');
    });
    intro.addEventListener('pointerleave', () => {
      stage.style.setProperty('--sry', '0deg');
      stage.style.setProperty('--srx', '0deg');
    });
  }

  /* ---------- Ribbon: endless strips that react to scroll speed and direction ---------- */
  const ribbonWrap = $('.ribbon');
  const ribbons = $$('[data-ribbon]').map(row => ({
    row,
    track: $('.ribbon__track', row),
    dir: Number(row.dataset.dir) || -1,
    speed: Number(row.dataset.speed) || 40,
    x: 0, period: 0, hover: 1, hoverT: 1
  }));

  function measureRibbons() {
    ribbons.forEach(r => {
      const groups = $$('.ribbon__group', r.track);
      if (groups.length < 2) return;
      r.period = groups[1].offsetLeft - groups[0].offsetLeft;
      /* Keep enough copies that the strip always covers wide screens */
      let count = groups.length;
      while (r.period > 0 && count * r.period < vw + r.period && count < 8) {
        r.track.appendChild(groups[0].cloneNode(true));
        count++;
      }
    });
  }

  if (ribbonWrap && ribbons.length && !reduce && hasIO) {
    let running = false;
    let last = 0;
    let lastScroll = scrollY;
    let vel = 0;
    let scrollDir = 1;
    const tick = now => {
      if (!running) return;
      const dt = Math.min((now - last) / 1000, .05);
      last = now;
      const y = scrollY;
      const dy = y - lastScroll;
      lastScroll = y;
      if (Math.abs(dy) > 1) scrollDir = dy > 0 ? 1 : -1;
      vel = lerp(vel, clamp(dt > 0 ? dy / dt / 900 : 0, -3, 3), .08);
      const boost = 1 + Math.abs(vel) * 2.2;
      const skew = clamp(vel * 3, -7, 7);
      ribbons.forEach(r => {
        if (!r.period) return;
        r.hover = lerp(r.hover, r.hoverT, .06);
        r.x += r.dir * scrollDir * r.speed * boost * r.hover * dt;
        r.x = ((r.x % r.period) + r.period) % r.period - r.period;
        r.track.style.transform = `translate3d(${r.x.toFixed(2)}px, 0, 0) skewX(${(skew * r.dir).toFixed(2)}deg)`;
      });
      requestAnimationFrame(tick);
    };
    new IntersectionObserver(([entry]) => {
      const was = running;
      running = entry.isIntersecting && !document.hidden;
      if (running && !was) {
        last = performance.now();
        lastScroll = scrollY;
        requestAnimationFrame(tick);
      }
    }).observe(ribbonWrap);
    ribbons.forEach(r => {
      r.row.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') r.hoverT = .22; });
      r.row.addEventListener('pointerleave', () => { r.hoverT = 1; });
    });
  }

  /* ---------- Rooms: 3D expanding accordion ---------- */
  const rooms = $$('.room');
  const roomsWrap = $('[data-rooms]');
  const roomDots = $$('.rooms-dots span');
  const isCarousel = () => vw <= 900;
  const setRoom = room => rooms.forEach(r => r.classList.toggle('is-active', r === room));
  let hoverTimer;
  rooms.forEach(room => {
    room.addEventListener('click', e => { if (!e.target.closest('a')) setRoom(room); });
    room.addEventListener('focusin', () => setRoom(room));
    room.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === room) { e.preventDefault(); setRoom(room); }
    });
    room.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || isCarousel()) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => setRoom(room), 90);
    });
    room.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
  });

  const setVars = (el, vars) => Object.keys(vars).forEach(k => el.style.setProperty(k, vars[k]));
  const roomRest = { '--rx': '0deg', '--ry': '0deg', '--px': '0px', '--py': '0px' };

  /* Desktop: each card leans toward the cursor, the photo shifts behind a soft glare */
  if (finePointer && !reduce) {
    rooms.forEach(room => {
      room.addEventListener('pointermove', e => {
        if (isCarousel()) return;
        const r = room.getBoundingClientRect();
        const x = clamp((e.clientX - r.left) / r.width) - .5;
        const y = clamp((e.clientY - r.top) / r.height) - .5;
        room.classList.add('is-tilting');
        setVars(room, {
          '--rx': (-y * 5).toFixed(2) + 'deg',
          '--ry': (x * 7).toFixed(2) + 'deg',
          '--px': (-x * 18).toFixed(1) + 'px',
          '--py': (-y * 14).toFixed(1) + 'px',
          '--gx': ((x + .5) * 100).toFixed(1) + '%',
          '--gy': ((y + .5) * 100).toFixed(1) + '%'
        });
      });
      room.addEventListener('pointerleave', () => {
        room.classList.remove('is-tilting');
        setVars(room, roomRest);
      });
    });
  }

  /* Mobile: swipeable coverflow, cards turn and settle as they reach the snap point */
  let snapPad = 0;
  let coverflowOn = false;
  function updateCoverflow() {
    if (!roomsWrap) return;
    if (!isCarousel()) {
      if (coverflowOn) { rooms.forEach(room => { setVars(room, roomRest); room.style.removeProperty('--rs'); }); coverflowOn = false; }
      return;
    }
    coverflowOn = true;
    const wr = roomsWrap.getBoundingClientRect();
    let best = 0;
    let bestD = Infinity;
    rooms.forEach((room, i) => {
      const r = room.getBoundingClientRect();
      const d = clamp((r.left - (wr.left + snapPad)) / r.width, -1.5, 1.5);
      if (Math.abs(d) < bestD) { bestD = Math.abs(d); best = i; }
      if (reduce) return;
      room.style.setProperty('--ry', (d * 10).toFixed(2) + 'deg');
      room.style.setProperty('--rs', (1 - Math.min(Math.abs(d), 1) * .06).toFixed(4));
    });
    roomDots.forEach((dot, j) => dot.classList.toggle('is-active', j === best));
  }
  if (roomsWrap) {
    let cfTick = false;
    roomsWrap.addEventListener('scroll', () => {
      if (cfTick) return;
      cfTick = true;
      requestAnimationFrame(() => { cfTick = false; updateCoverflow(); });
    }, { passive: true });
  }

  /* ---------- Amenities: a camera drifting forward through clouds and floating cards ----------
     Each card waits at its own depth along the flight path and spirals in from a fresh
     direction (golden-angle spacing). Scrolling moves the camera; it eases into each card
     so there is time to read, then the card swings open and sails past. */
  const amen = $('[data-amen]');
  let amenResize = () => {};
  if (amen && !reduce) {
    const stage = $('.amen__stage', amen);
    const space = $('[data-amen-space]', amen);
    const fx = $('[data-amen-fx]', amen);
    const cards = $$('.amen-card', amen);
    const hudIndex = $('[data-amen-index]', amen);
    const hudName = $('[data-amen-name]', amen);
    const ticks = $$('[data-amen-ticks] li', amen);
    const steps = cards.length;
    const GAP = 1500;
    const pad2 = n => String(n).padStart(2, '0');
    const rand = (a, b) => a + Math.random() * (b - a);
    amen.classList.add('is-3d');
    amen.style.setProperty('--steps', steps);

    const items = [{ el: $('.amen__intro', amen), z: 0, a: -Math.PI / 2, hx: 0, hy: 0, thx: 0, thy: 0 }]
      .concat(cards.map((el, i) => ({ el, z: -(i + 1) * GAP, a: -.9 + i * 2.39996, hx: 0, hy: 0, thx: 0, thy: 0 })));

    /* Clouds to fly through, and gold dust scattered through the whole volume */
    const clouds = [];
    for (let k = 0; k <= steps; k++) {
      const img = document.createElement('img');
      img.className = 'amen__cloud';
      img.alt = '';
      img.decoding = 'async';
      img.src = `assets/images/cloud-${(k % 2) + 1}.webp`;
      fx.appendChild(img);
      clouds.push({ el: img, z: -(k + .55) * GAP, fx: (k % 2 ? 1 : -1) * rand(.35, .7), fy: rand(-.3, .28), o: rand(.6, .9), s: rand(.9, 1.4), flip: Math.random() < .5 ? -1 : 1, ph: rand(0, 6) });
    }
    const dust = [];
    for (let k = 0, n = vw < 768 ? 26 : 46; k < n; k++) {
      const d = document.createElement('i');
      d.className = 'amen__dust';
      fx.appendChild(d);
      dust.push({ el: d, z: rand(-(steps + 1.5) * GAP, GAP * .4), fx: rand(-1.1, 1.1), fy: rand(-.75, .75), o: rand(.35, .95), ph: rand(0, 6) });
    }

    let P = 950;
    let cam = 0;
    let camTarget = 0;
    let running = false;
    let focusIdx = -1;
    let time = 0;
    const look = { x: 0, y: 0, tx: 0, ty: 0 };
    const hide = o => { if (!o.off) { o.el.style.opacity = '0'; o.off = true; } };

    function placeItem(it, relZ) {
      const u = -relZ / GAP;                     /* >0 still ahead · 0 in focus · <0 flying past */
      let o = 1;
      if (u > 2.4) o = clamp(1 - (u - 2.4) / 1.3);
      else if (u < 0) o = clamp(1 + u / .36);
      if (o <= 0) return hide(it);
      it.off = false;
      const ang = it.a + u * .6;                 /* spiral in from its own direction */
      const spread = u >= 0 ? 1 - Math.exp(-u * 1.35) : -u * 2.6;
      const k = (P - relZ) / P;                  /* screen-space offset, whatever the depth */
      let dx = Math.cos(ang), dy = Math.sin(ang), sx = vw * .44, sy = vh * .26;
      if (vw < 768) {                            /* phones: too narrow for the sides, so cards rise out of the valley below */
        sx = vw * .3;
        if (u > 0) { dx *= .8; dy = .9 + .3 * Math.abs(dy); sy = vh * .3; }
      }
      const x = dx * spread * sx * k;
      const y = dy * spread * sy * k;
      const t = clamp(u, -1.2, 1.2);             /* faces the centre on approach, swings open as it passes */
      const ry = -dx * t * 24 + it.hx;
      const rx = dy * t * 16 + it.hy;
      const rz = dy * t * 4;
      it.el.style.opacity = o.toFixed(3);
      it.el.style.transform = `translate(-50%, -50%) translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${relZ.toFixed(1)}px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
      it.el.style.setProperty('--kb', (1.04 + clamp(u, 0, 2) * .09).toFixed(3));
    }

    function placeCloud(c, relZ) {
      if (relZ > P * .86 || relZ < -4 * GAP) return hide(c);
      c.off = false;
      const u = -relZ / GAP;
      const o = c.o * (u > 2.8 ? clamp(1 - (u - 2.8) / 1.2) : 1) * (relZ > 0 ? clamp(1 - relZ / (P * .86)) : 1);
      const sway = Math.sin(time * .18 + c.ph) * 60;
      c.el.style.opacity = o.toFixed(3);
      c.el.style.transform = `translate(-50%, -50%) translate3d(${(c.fx * vw * 1.5 + sway).toFixed(1)}px, ${(c.fy * vh * 1.3).toFixed(1)}px, ${relZ.toFixed(1)}px) scale(${(c.s * c.flip).toFixed(2)}, ${c.s.toFixed(2)})`;
    }

    function placeDust(d, relZ) {
      if (relZ > P * .9 || relZ < -4.2 * GAP) return hide(d);
      d.off = false;
      const u = -relZ / GAP;
      const o = d.o * (u > 3 ? clamp(1 - (u - 3) / 1.2) : 1) * (relZ > 0 ? clamp(1 - relZ / (P * .9)) : 1) * (.65 + .35 * Math.sin(time * 1.6 + d.ph));
      const bob = Math.sin(time * .7 + d.ph) * 16;
      d.el.style.opacity = o.toFixed(3);
      d.el.style.transform = `translate3d(${(d.fx * vw).toFixed(1)}px, ${(d.fy * vh + bob).toFixed(1)}px, ${relZ.toFixed(1)}px)`;
    }

    function render() {
      items.forEach(it => placeItem(it, it.z + cam));
      clouds.forEach(c => placeCloud(c, c.z + cam));
      dust.forEach(d => placeDust(d, d.z + cam));
      /* the cursor steers the camera: shifting the vanishing point parallaxes every depth */
      space.style.perspectiveOrigin = `${(50 + look.x * 9).toFixed(2)}% ${(48 + look.y * 7).toFixed(2)}%`;
      stage.style.setProperty('--sunx', (50 - look.x * 6).toFixed(2) + '%');
      stage.style.setProperty('--cp', (cam / (steps * GAP)).toFixed(4));
      const idx = Math.round(cam / GAP);         /* 0 = intro, 1…n = cards */
      if (idx !== focusIdx) {
        focusIdx = idx;
        cards.forEach((c, i) => c.classList.toggle('is-focus', i === idx - 1));
        ticks.forEach((t, i) => t.classList.toggle('is-on', i === idx - 1));
        stage.style.setProperty('--hud', idx > 0 ? '1' : '0');
        if (idx > 0) {
          hudIndex.textContent = `${pad2(idx)} / ${pad2(steps)}`;
          hudName.textContent = cards[idx - 1].dataset.name;
        }
      }
    }

    function readScroll() {
      const total = Math.max(1, amen.offsetHeight - vh);
      const t = clamp(-amen.getBoundingClientRect().top / total) * steps;
      const i = Math.min(Math.floor(t), steps - 1);
      const f = t - i;
      camTarget = (i + .3 * f + .7 * easeInOut(f)) * GAP;   /* ease into each card so it can be read */
    }

    let last = 0;
    const loop = now => {
      if (!running) return;
      time += Math.min((now - (last || now)) / 1000, .05);
      last = now;
      readScroll();
      cam = Math.abs(camTarget - cam) < .05 ? camTarget : lerp(cam, camTarget, .09);
      look.x = lerp(look.x, look.tx, .05);
      look.y = lerp(look.y, look.ty, .05);
      items.forEach(it => { it.hx = lerp(it.hx, it.thx, .1); it.hy = lerp(it.hy, it.thy, .1); });
      render();
      requestAnimationFrame(loop);
    };

    new IntersectionObserver(([entry]) => {
      const was = running;
      running = entry.isIntersecting;
      if (running && !was) { last = 0; requestAnimationFrame(loop); }
    }, { rootMargin: '150px 0px' }).observe(amen);

    if (finePointer) {
      amen.addEventListener('pointermove', e => {
        look.tx = (e.clientX / vw - .5) * 2;
        look.ty = (e.clientY / vh - .5) * 2;
        const card = e.target.closest('.amen-card.is-focus');
        items.forEach(it => {
          if (it.el !== card) { it.thx = 0; it.thy = 0; return; }
          const r = card.getBoundingClientRect();
          it.thx = ((e.clientX - r.left) / r.width - .5) * 16;
          it.thy = -((e.clientY - r.top) / r.height - .5) * 12;
        });
      });
      amen.addEventListener('pointerleave', () => {
        look.tx = 0; look.ty = 0;
        items.forEach(it => { it.thx = 0; it.thy = 0; });
      });
    }

    /* Keyboard users: tabbing into a card flies the camera to it */
    cards.forEach((card, i) => card.addEventListener('focusin', () => {
      const y = amen.getBoundingClientRect().top + scrollY + ((i + 1) / steps) * (amen.offsetHeight - vh);
      if (Math.abs(scrollY - y) > 4) window.scrollTo(0, y);
    }));

    amenResize = () => {
      P = vw < 768 ? 720 : 950;
      space.style.setProperty('--persp', P + 'px');
      readScroll();
      cam = camTarget;
      render();
    };
  }

  /* ---------- Magnetic buttons ---------- */
  if (finePointer && !reduce) {
    $$('[data-magnetic]').forEach(el => {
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

  /* ---------- Monsoon rain (canvas, only while visible) ---------- */
  const rain = $('.monsoon__rain');
  if (rain && !reduce && hasIO) {
    const ctx = rain.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let w = 0, h = 0, drops = [], running = false;
    const newDrop = anywhere => ({
      x: Math.random() * w * 1.25 - w * .05,
      y: anywhere ? Math.random() * h : -30 - Math.random() * h * .3,
      l: 10 + Math.random() * 24,
      v: 9 + Math.random() * 13,
      a: .1 + Math.random() * .3
    });
    const size = () => {
      w = rain.clientWidth; h = rain.clientHeight;
      rain.width = Math.round(w * dpr); rain.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(240, Math.round((w * h) / 8500));
      drops = Array.from({ length: count }, () => newDrop(true));
    };
    const draw = () => {
      if (!running) return;
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (const d of drops) {
        ctx.strokeStyle = `rgba(222, 234, 228, ${d.a})`;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.l * .16, d.y + d.l);
        ctx.stroke();
        d.y += d.v;
        d.x -= d.v * .16;
        if (d.y > h) Object.assign(d, newDrop(false));
      }
      requestAnimationFrame(draw);
    };
    new IntersectionObserver(([entry]) => {
      const was = running;
      running = entry.isIntersecting && !document.hidden;
      if (running && !was) { if (!w) size(); requestAnimationFrame(draw); }
    }).observe(rain);
    addEventListener('resize', debounce(() => { if (w) size(); }, 200));
  }

  /* ---------- Quick availability bar → booking page ---------- */
  const toISO = d => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const addDays = (iso, n) => { const d = new Date(iso + 'T00:00'); d.setDate(d.getDate() + n); return toISO(d); };
  const todayISO = toISO(new Date());

  function linkDates(inEl, outEl) {
    if (!inEl || !outEl) return;
    inEl.min = todayISO;
    outEl.min = addDays(todayISO, 1);
    inEl.addEventListener('change', () => {
      if (!inEl.value) return;
      outEl.min = addDays(inEl.value, 1);
      if (!outEl.value || outEl.value <= inEl.value) outEl.value = addDays(inEl.value, 1);
    });
  }
  linkDates($('#qb-in'), $('#qb-out'));

  /* The form submits natively (GET → booking.html?checkin=…&checkout=…&guests=…);
     missing dates give the bar a gentle shake alongside the browser's own hint. */
  const qb = $('#quick-book');
  if (qb) {
    qb.addEventListener('invalid', () => {
      qb.classList.remove('is-invalid');
      void qb.offsetWidth;
      qb.classList.add('is-invalid');
    }, true);
  }

  /* WhatsApp shortcut links */
  $$('[data-contact="whatsapp"]').forEach(a => {
    a.href = `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(CONFIG.whatsappGreeting)}`;
    a.target = '_blank';
    a.rel = 'noopener';
  });

  /* Footer year */
  $$('[data-year]').forEach(el => { el.textContent = String(new Date().getFullYear()); });

  /* ---------- Init + resize ---------- */
  const onResize = () => {
    vw = innerWidth;
    vh = innerHeight;
    if (vw > 1180 && doc.classList.contains('menu-open')) setMenu(false);
    if (roomsWrap) snapPad = parseFloat(getComputedStyle(roomsWrap).paddingLeft) || 0;
    measureRibbons();
    updateCoverflow();
    amenResize();
    frame();
  };
  addEventListener('resize', debounce(onResize, 150));
  addEventListener('load', onResize);
  fontsReady.then(measureRibbons);
  onResize();
})();
