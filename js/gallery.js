/* ==========================================================================
   The VSK Stays — Gallery page
   Drag-anywhere canvas, filterable grid (FLIP), lightbox, polaroids.
   Needs js/core.js first.
   ========================================================================== */
(() => {
  'use strict';
  const { $, $$, clamp, reduce, hasIO } = window.VSK;
  const photo = (id, w, h) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=70&w=${w}&h=${h}`;
  const ease = 'cubic-bezier(.16,1,.3,1)';

  const grid = $('[data-grid]');
  const items = $$('.g-item', grid);
  const btns = items.map(li => $('.g-btn', li));
  const data = btns.map(b => ({
    id: b.dataset.id,
    w: Number(b.dataset.w),
    h: Number(b.dataset.h),
    cap: $('.g-cap b', b).textContent,
    cat: $('.g-cap small', b).textContent,
    alt: $('img', b).alt
  }));

  /* ==========================================================================
     LIGHTBOX — grows out of the photo you tapped and shrinks back into it
     ========================================================================== */
  const lb = $('[data-lightbox]');
  const stage = $('[data-lb-stage]', lb);
  const img = $('[data-lb-img]', lb);
  const iEl = $('[data-lb-i]', lb);
  const nEl = $('[data-lb-n]', lb);
  const capEl = $('[data-lb-cap]', lb);
  const catEl = $('[data-lb-cat]', lb);
  let set = [];          /* indexes of the photos you can step through */
  let pos = 0;           /* position within set */
  let busy = false;

  const fit = d => {
    const sw = stage.clientWidth;
    const sh = stage.clientHeight;
    const r = d.w / d.h;
    const w = Math.min(sw, sh * r);
    return { w: Math.round(w), h: Math.round(w / r) };
  };
  const paint = () => {
    const i = set[pos];
    const d = data[i];
    const s = fit(d);
    const big = 1800 / Math.max(d.w, d.h);
    /* show the grid's copy at once, then swap in the large one when it arrives */
    const thumb = $('img', btns[i]);
    img.src = thumb.currentSrc || thumb.src;
    const full = photo(d.id, Math.round(d.w * big), Math.round(d.h * big));
    const pre = new Image();
    pre.onload = () => { if (set[pos] === i) img.src = full; };
    pre.src = full;
    img.alt = d.alt;
    img.style.width = `${s.w}px`;
    img.style.height = `${s.h}px`;
    iEl.textContent = String(pos + 1).padStart(2, '0');
    nEl.textContent = String(set.length).padStart(2, '0');
    capEl.textContent = d.cap;
    catEl.textContent = d.cat;
  };
  const flipFrom = (el, back) => {
    const a = el.getBoundingClientRect();
    const b = img.getBoundingClientRect();
    const from = `translate(${(a.left + a.width / 2 - (b.left + b.width / 2)).toFixed(1)}px, ${(a.top + a.height / 2 - (b.top + b.height / 2)).toFixed(1)}px) scale(${(a.width / b.width).toFixed(4)})`;
    const frames = [{ transform: from, opacity: .6 }, { transform: 'none', opacity: 1 }];
    return img.animate(back ? frames.reverse() : frames, { duration: back ? 480 : 650, easing: ease, fill: back ? 'forwards' : 'none' });
  };

  const open = (i, from) => {
    const visible = items.map((li, k) => (li.hidden ? -1 : k)).filter(k => k >= 0);
    set = visible.includes(i) ? visible : items.map((_, k) => k);
    pos = set.indexOf(i);
    document.documentElement.classList.add('lb-open');
    lb.showModal();
    paint();
    requestAnimationFrame(() => lb.classList.add('is-open'));
    if (from && !reduce) flipFrom(from, false);
  };
  const close = () => {
    if (!lb.open || busy) return;
    busy = true;
    lb.classList.remove('is-open');
    const finish = () => {
      lb.close();
      img.getAnimations().forEach(a => a.cancel());
      document.documentElement.classList.remove('lb-open');
      busy = false;
    };
    const target = btns[set[pos]];
    const r = target.getBoundingClientRect();
    const onScreen = !items[set[pos]].hidden && r.bottom > 0 && r.top < innerHeight;
    if (reduce) { finish(); return; }
    if (onScreen) flipFrom(target, true).finished.then(finish, finish);
    else img.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).finished.then(finish, finish);
  };
  const step = d => {
    if (busy || set.length < 2) return;
    pos = (pos + d + set.length) % set.length;
    if (reduce) { paint(); return; }
    busy = true;
    img.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-d * 50}px)` }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.then(() => {
      paint();
      img.getAnimations().forEach(a => a.cancel());
      img.animate([{ opacity: 0, transform: `translateX(${d * 50}px)` }, { opacity: 1, transform: 'none' }], { duration: 450, easing: ease });
      busy = false;
    });
  };

  btns.forEach((b, i) => b.addEventListener('click', () => open(i, $('img', b))));
  $('[data-lb-close]', lb).addEventListener('click', close);
  $('[data-lb-prev]', lb).addEventListener('click', () => step(-1));
  $('[data-lb-next]', lb).addEventListener('click', () => step(1));
  lb.addEventListener('cancel', e => { e.preventDefault(); close(); });
  lb.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });
  /* swipe on touch; a tap on the dark area around the photo closes */
  let sx = null;
  stage.addEventListener('pointerdown', e => { sx = { x: e.clientX, y: e.clientY }; });
  stage.addEventListener('pointerup', e => {
    if (!sx) return;
    const dx = e.clientX - sx.x;
    const dy = e.clientY - sx.y;
    sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
    else if (Math.abs(dx) < 6 && Math.abs(dy) < 6 && e.target === stage) close();
  });
  addEventListener('resize', () => { if (lb.open) paint(); });

  /* ==========================================================================
     CANVAS — tiles on an endless, wrapping grid; drag it in any direction
     ========================================================================== */
  const hero = $('[data-canvas]');
  const plane = $('[data-canvas-plane]');
  if (hero && plane) {
    const N = 24;
    const HS = [1.24, 1.06, 1.32, 1.14, 1.2, 1.02];
    const tiles = [];
    for (let k = 0; k < N; k++) {
      const i = (k * 7) % data.length;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'gl-tile';
      b.tabIndex = -1;
      b.dataset.open = String(i);
      b.style.setProperty('--k', String(k));
      const im = document.createElement('img');
      im.src = photo(data[i].id, 420, 540);
      im.alt = '';
      im.decoding = 'async';
      im.draggable = false;
      if (k > 11) im.loading = 'lazy';
      b.appendChild(im);
      plane.appendChild(b);
      tiles.push({ el: b, i, k, bx: 0, by: 0, w: 0, h: 0 });
    }

    let g = { cw: 0, ch: 0, cols: 6, W: 0, H: 0 };
    let ox = 0;
    let oy = 0;
    let vx = 0;
    let vy = 0;
    let drag = null;
    let moved = 0;
    let visible = true;
    let running = false;

    const layout = () => {
      const vw = hero.clientWidth;
      const mobile = vw < 768;
      const cols = mobile ? 4 : 6;
      const rows = N / cols;
      const cw = Math.max(mobile ? 168 : 240, vw / (cols - 1.15));
      const ch = cw * 1.32;
      g = { cw, ch, cols, W: cols * cw, H: rows * ch };
      tiles.forEach(t => {
        const c = t.k % cols;
        const r = Math.floor(t.k / cols);
        t.w = cw * .8;
        t.h = Math.min(t.w * HS[t.k % HS.length], ch * .9);
        t.bx = c * cw + (cw - t.w) / 2;
        t.by = r * ch + (c % 2 ? ch * .46 : 0) + (ch - t.h) / 2;
        t.el.style.width = `${t.w.toFixed(0)}px`;
        t.el.style.height = `${t.h.toFixed(0)}px`;
      });
      place();
    };
    const mod = (a, n) => ((a % n) + n) % n;
    const place = () => {
      const { cw, ch, W, H } = g;
      tiles.forEach(t => {
        const x = mod(t.bx + ox + cw, W) - cw;
        const y = mod(t.by + oy + ch, H) - ch;
        t.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      });
    };
    const loop = () => {
      if (!visible && !drag) { running = false; return; }
      if (!drag) {
        if (Math.abs(vx) + Math.abs(vy) > .08) { ox += vx; oy += vy; vx *= .94; vy *= .94; }
        else if (!reduce) { ox -= .32; oy -= .18; }
      }
      place();
      requestAnimationFrame(loop);
    };
    const start = () => { if (!running) { running = true; requestAnimationFrame(loop); } };

    plane.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, ox, oy, lx: e.clientX, ly: e.clientY, lt: performance.now(), on: false, id: e.pointerId };
      vx = vy = 0;
      moved = 0;
    });
    plane.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      const dy = e.clientY - drag.y;
      if (!drag.on) {
        if (Math.hypot(dx, dy) < 5) return;
        drag.on = true;
        plane.classList.add('is-dragging');
        plane.setPointerCapture(drag.id);
        start();
      }
      moved = Math.hypot(dx, dy);
      const now = performance.now();
      const dt = Math.max(1, now - drag.lt);
      vx = (e.clientX - drag.lx) / dt * 16;
      vy = (e.clientY - drag.ly) / dt * 16;
      drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = now;
      ox = drag.ox + dx;
      oy = drag.oy + dy;
    });
    const end = e => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      if (!drag.on) { vx = vy = 0; }
      drag = null;
      plane.classList.remove('is-dragging');
      start();
    };
    plane.addEventListener('pointerup', end);
    plane.addEventListener('pointercancel', end);
    plane.addEventListener('click', e => {
      const t = e.target.closest('.gl-tile');
      if (!t || moved > 6) return;
      open(Number(t.dataset.open), t);
    });

    VSK.onResize(layout);
    requestAnimationFrame(() => plane.classList.add('is-ready'));
    if (hasIO) new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) start(); }).observe(hero);
    else start();
  }

  /* ==========================================================================
     GRID — rises in as it scrolls into view
     ========================================================================== */
  const markIn = li => li.classList.add('is-in');
  if (hasIO && !reduce) {
    items.forEach((li, k) => li.style.setProperty('--d', `${(k % 4) * 70}ms`));
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { markIn(en.target); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(li => io.observe(li));
  } else items.forEach(markIn);

  /* ==========================================================================
     FILTER — the grid rearranges itself (FLIP)
     ========================================================================== */
  const filter = $('[data-filter]');
  const chips = $$('[data-cat]', filter);
  const countEl = $('[data-count]');
  let filtering = false;

  const apply = cat => {
    if (filtering) return;
    const show = li => cat === 'all' || li.dataset.cat === cat;
    const before = new Map();
    items.forEach(li => { if (!li.hidden) before.set(li, li.getBoundingClientRect()); });
    const leaving = items.filter(li => !li.hidden && !show(li));
    const swap = () => {
      items.forEach(li => {
        li.hidden = !show(li);
        if (!li.hidden) { li.style.setProperty('--d', '0ms'); markIn(li); }
      });
      countEl.textContent = String(items.filter(li => !li.hidden).length);
      if (reduce) return;
      items.forEach(li => {
        if (li.hidden) return;
        const a = li.getBoundingClientRect();
        const b = before.get(li);
        if (b) {
          const dx = b.left - a.left;
          const dy = b.top - a.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) li.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 750, easing: ease });
        } else {
          li.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: 120, easing: ease, fill: 'backwards' });
        }
      });
    };
    if (reduce || !leaving.length) { swap(); return; }
    filtering = true;
    Promise.all(leaving.map(li => li.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished))
      .then(() => {
        leaving.forEach(li => li.getAnimations().forEach(a => a.cancel()));
        swap();
        filtering = false;
      });
  };

  chips.forEach(c => c.addEventListener('click', () => {
    if (c.getAttribute('aria-pressed') === 'true') return;
    chips.forEach(o => o.setAttribute('aria-pressed', String(o === c)));
    apply(c.dataset.cat);
    /* keep the grid in view if the filter bar has scrolled off the top */
    const top = grid.getBoundingClientRect().top;
    if (top < 0) scrollTo({ top: scrollY + filter.getBoundingClientRect().top - 10, behavior: reduce ? 'auto' : 'smooth' });
  }));

  /* the filter bar sits under the header while the header is showing */
  const header = $('.site-header');
  VSK.onFrame(() => {
    const h = header && !header.classList.contains('is-hidden') ? header.offsetHeight : 0;
    filter.style.top = `${h}px`;
    const r = filter.getBoundingClientRect();
    const g = grid.getBoundingClientRect();
    filter.classList.toggle('is-stuck', r.top <= h + 1 && g.bottom > r.bottom + 40);
  });

  /* ==========================================================================
     POLAROIDS — fan out when they arrive; tap one to bring it to the top
     ========================================================================== */
  const pile = $('[data-polaroids]');
  if (pile) {
    const cards = $$('.polaroid', pile);
    let z = 3;
    cards.forEach(c => c.addEventListener('click', () => { z += 1; c.style.setProperty('--z', String(z)); }));
    if (hasIO && !reduce) {
      const io = new IntersectionObserver(([en]) => { if (en.isIntersecting) { pile.classList.add('is-fanned'); io.disconnect(); } }, { threshold: .45 });
      io.observe(pile);
    } else pile.classList.add('is-fanned');
  }
})();
