/* ==========================================================================
   The VSK Stays — Facilities page
   Index hero, a day told through the sky, pool ripples, the tri-fold menu,
   lantern-lit essentials and the boarding pass. Needs js/core.js first.
   ========================================================================== */
(() => {
  'use strict';
  const { $, $$, clamp, lerp, easeInOut, reduce, finePointer, hasIO } = window.VSK;
  const desktop = () => VSK.vw > 900;
  let dayTo = null;

  /* ==========================================================================
     A DAY HERE — sky, sun and clock follow the hours as you move along
     ========================================================================== */
  const day = $('[data-day]');
  if (day) {
    const stage = $('.fc-day__stage', day);
    const track = $('[data-day-track]', day);
    const moments = $$('.moment', day);
    const arc = $('.fc-day__arc', day);
    const orb = $('.fc-day__orb', day);
    const clock = $('[data-clock]', day);
    const clockLabel = $('[data-clock-label]', day);
    const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const stops = moments.map(m => {
      const [a, b] = m.dataset.sky.split(',');
      return { min: Number(m.dataset.min), a: hex(a), b: hex(b), label: m.dataset.label };
    });
    let pinned = false;
    let dist = 0;
    let centres = [];
    let lastKey = '';

    const mix = (c1, c2, t) => c1.map((v, i) => Math.round(v + (c2[i] - v) * t));
    const rgb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
    const lum = c => (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;

    /* where along the line of photos are we? 0 = first moment, n-1 = last */
    const paintAt = focal => {
      let f = 0;
      if (focal >= centres[centres.length - 1]) f = centres.length - 1;
      else if (focal > centres[0]) {
        for (let i = 0; i < centres.length - 1; i++) {
          if (focal <= centres[i + 1]) { f = i + (focal - centres[i]) / (centres[i + 1] - centres[i]); break; }
        }
      }
      const i = Math.min(Math.floor(f), stops.length - 2);
      const t = clamp(f - i);
      const s0 = stops[i];
      const s1 = stops[i + 1];
      const min = s0.min + (s1.min - s0.min) * t;
      const a = mix(s0.a, s1.a, t);
      const b = mix(s0.b, s1.b, t);
      const night = (lum(a) + lum(b)) / 2 < .45;
      const key = `${a}|${b}|${Math.round(min / 5)}`;
      if (key !== lastKey) {
        lastKey = key;
        day.style.setProperty('--sky-a', rgb(a));
        day.style.setProperty('--sky-b', rgb(b));
        day.classList.toggle('is-night', night);
        day.style.setProperty('--ink', night ? '#f4f2ec' : '#1f2b24');
        day.style.setProperty('--ink-soft', night ? 'rgba(244,242,236,.72)' : 'rgba(31,43,36,.7)');
        const m5 = Math.round(min / 5) * 5;
        clock.textContent = `${String(Math.floor(m5 / 60)).padStart(2, '0')}:${String(m5 % 60).padStart(2, '0')}`;
        clockLabel.textContent = stops[Math.round(f)].label;
      }
      /* the sun (later the moon) travels along the arc */
      if (arc.getBoundingClientRect().width) {
        const r = arc.getBoundingClientRect();
        const sr = stage.getBoundingClientRect();
        const u = clamp((min - 360) / 960);
        const p0 = [-20, 250], p1 = [500, -170], p2 = [1020, 250];
        const bx = (1 - u) * (1 - u) * p0[0] + 2 * (1 - u) * u * p1[0] + u * u * p2[0];
        const by = (1 - u) * (1 - u) * p0[1] + 2 * (1 - u) * u * p1[1] + u * u * p2[1];
        orb.style.transform = `translate(${(r.left - sr.left + bx / 1000 * r.width).toFixed(1)}px, ${(r.top - sr.top + by / 260 * r.height).toFixed(1)}px)`;
      }
    };

    const measure = () => {
      pinned = desktop() && !reduce;
      day.classList.toggle('is-pinned', pinned);
      track.style.transform = '';
      if (pinned) {
        dist = Math.max(0, track.scrollWidth - VSK.vw);
        day.style.height = `${dist + VSK.vh}px`;
      } else {
        day.style.height = '';
      }
      centres = moments.map(m => m.offsetLeft + m.offsetWidth / 2);
      render();
    };

    const render = () => {
      if (pinned) {
        const r = day.getBoundingClientRect();
        if (r.bottom < 0 || r.top > VSK.vh) return;
        const x = clamp(-r.top / Math.max(1, dist)) * dist;
        track.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
        paintAt(x + VSK.vw * .55);
      } else {
        paintAt(track.scrollLeft + track.clientWidth * .5);
      }
    };

    VSK.onResize(measure);
    addEventListener('load', measure);
    VSK.onFrame(render);
    track.addEventListener('scroll', () => { if (!pinned) render(); }, { passive: true });

    /* jump to a moment (used by the index links in the hero) */
    dayTo = n => {
      const m = moments[n];
      if (!m) return;
      const behavior = reduce ? 'auto' : 'smooth';
      const top = day.getBoundingClientRect().top + scrollY;
      if (pinned) {
        scrollTo({ top: top + clamp(centres[n] - VSK.vw * .55, 0, dist), behavior });
      } else {
        scrollTo({ top, behavior });
        track.scrollTo({ left: m.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft), behavior });
      }
    };
  }

  /* ==========================================================================
     HERO — hover a line: the background and a floating photo change with it
     ========================================================================== */
  const hero = $('[data-index]');
  if (hero) {
    const items = $$('.fc-index__item', hero);
    const bgs = $$('.fc-hero__bg img', hero);
    const float = $('.fc-float', hero);
    const card = $('.fc-float__card', hero);
    const pics = $$('img', card);
    let cur = 0;
    let pos = { x: 0, y: 0 };
    let aim = { x: 0, y: 0 };
    let running = false;
    let over = false;

    const show = i => {
      if (i === cur) return;
      cur = i;
      bgs.forEach((b, k) => b.classList.toggle('is-on', k === i));
      pics.forEach((p, k) => p.classList.toggle('is-on', k === i));
    };
    items.forEach(a => {
      const i = Number(a.dataset.i);
      a.addEventListener('pointerenter', () => show(i));
      a.addEventListener('focus', () => show(i));
      if (a.dataset.dayTo && dayTo) {
        a.addEventListener('click', e => { e.preventDefault(); dayTo(Number(a.dataset.dayTo)); });
      }
    });

    if (finePointer && !reduce) {
      const loop = () => {
        const vx = aim.x - pos.x;
        pos.x = lerp(pos.x, aim.x, .14);
        pos.y = lerp(pos.y, aim.y, .14);
        float.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
        card.style.setProperty('--rot', `${clamp(vx * .04, -10, 10).toFixed(2)}deg`);
        if (over || Math.abs(vx) > .5) requestAnimationFrame(loop); else running = false;
      };
      const list = $('.fc-index', hero);
      hero.addEventListener('pointermove', e => {
        const r = hero.getBoundingClientRect();
        aim = { x: e.clientX - r.left, y: e.clientY - r.top };
        if (!over && !hero.classList.contains('is-hovering')) pos = { ...aim };
        if (!running) { running = true; requestAnimationFrame(loop); }
      });
      list.addEventListener('pointerenter', () => { over = true; hero.classList.add('is-hovering'); });
      list.addEventListener('pointerleave', () => { over = false; hero.classList.remove('is-hovering'); });
    }
  }

  /* ==========================================================================
     POOL — water that shimmers, and ripples wherever you move
     ========================================================================== */
  const pool = $('[data-pool]');
  if (pool && !reduce) {
    const layer = $('[data-ripples]', pool);
    const defs = $('.fc-pool__defs', pool);
    if (finePointer && desktop()) pool.classList.add('has-fx');
    /* the shimmer only runs while the pool is on screen */
    if (hasIO && defs.pauseAnimations) {
      new IntersectionObserver(([e]) => { if (e.isIntersecting) defs.unpauseAnimations(); else defs.pauseAnimations(); }).observe(pool);
    }
    let last = { x: -999, y: -999, t: 0 };
    const drop = (x, y, big) => {
      if (layer.childElementCount > 16) return;
      const s = document.createElement('span');
      s.className = 'ripple';
      s.style.left = `${x}px`;
      s.style.top = `${y}px`;
      if (big) s.style.animationDuration = '2.4s';
      s.addEventListener('animationend', () => s.remove());
      layer.appendChild(s);
      pool.classList.add('is-touched');
    };
    pool.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const r = pool.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      const now = performance.now();
      if (now - last.t < 70 || Math.hypot(x - last.x, y - last.y) < 34) return;
      last = { x, y, t: now };
      drop(x, y);
    });
    pool.addEventListener('pointerdown', e => {
      const r = pool.getBoundingClientRect();
      drop(e.clientX - r.left, e.clientY - r.top, true);
    });
  }

  /* ==========================================================================
     DINING — the menu opens: right flap first, then the left
     ========================================================================== */
  const menu = $('[data-menu]');
  if (menu) {
    VSK.onFrame(() => {
      if (!desktop() || reduce) { menu.style.setProperty('--fr', '0'); menu.style.setProperty('--fl', '0'); return; }
      const r = menu.getBoundingClientRect();
      if (r.bottom < -200 || r.top > VSK.vh + 200) return;
      const p = clamp((VSK.vh * .95 - r.top) / (VSK.vh * .6));
      menu.style.setProperty('--fr', (1 - easeInOut(clamp(p / .55))).toFixed(4));
      menu.style.setProperty('--fl', (1 - easeInOut(clamp((p - .32) / .58))).toFixed(4));
    });
  }

  /* ==========================================================================
     ESSENTIALS — the lantern and the card edges follow the cursor
     ========================================================================== */
  const spot = $('[data-spot]');
  if (spot && finePointer && !reduce) {
    const cards = $$('.ess', spot);
    let ev = null;
    let queued = false;
    const paint = () => {
      queued = false;
      const r = spot.getBoundingClientRect();
      spot.style.setProperty('--lx', `${(ev.clientX - r.left).toFixed(0)}px`);
      spot.style.setProperty('--ly', `${(ev.clientY - r.top).toFixed(0)}px`);
      cards.forEach(c => {
        const cr = c.getBoundingClientRect();
        c.style.setProperty('--mx', `${(ev.clientX - cr.left).toFixed(0)}px`);
        c.style.setProperty('--my', `${(ev.clientY - cr.top).toFixed(0)}px`);
      });
    };
    spot.addEventListener('pointermove', e => {
      ev = e;
      if (!queued) { queued = true; requestAnimationFrame(paint); }
    });
  }

  /* ==========================================================================
     BOARDING PASS — choose where you start; the car drives to Igatpuri
     ========================================================================== */
  const pass = $('[data-pass]');
  if (pass) {
    /* approximate, for orientation only */
    const FROM = {
      mumbai: { city: 'Mumbai', km: '~120 km', time: '2.5 – 3 h' },
      pune: { city: 'Pune', km: '~230 km', time: '4.5 – 5 h' },
      nashik: { city: 'Nashik', km: '~45 km', time: 'About 1 h' }
    };
    const chips = $$('[data-from]', pass);
    const cityEl = $('[data-pass-city]', pass);
    const kmEl = $('[data-pass-km]', pass);
    const timeEl = $('[data-pass-time]', pass);
    const path = $('.pass__path', pass);
    const car = $('.pass__car', pass);
    let raf = 0;
    let carT = 0;

    const placeCar = t => {
      carT = t;
      const w = path.clientWidth;
      const h = path.clientHeight;
      const x = (1 - t) * (1 - t) * 18 + 2 * (1 - t) * t * 100 + t * t * 182;
      const y = (1 - t) * (1 - t) * 30 + 2 * (1 - t) * t * -6 + t * t * 30;
      car.style.transform = `translate(${(x / 200 * w).toFixed(1)}px, ${(y / 40 * h).toFixed(1)}px)`;
    };
    const drive = () => {
      cancelAnimationFrame(raf);
      if (reduce) { placeCar(1); return; }
      const t0 = performance.now();
      const step = t => {
        const p = clamp((t - t0) / 1700);
        placeCar(easeInOut(p));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const pick = (btn, focus) => {
      const d = FROM[btn.dataset.from];
      chips.forEach(c => {
        const on = c === btn;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-checked', String(on));
        c.tabIndex = on ? 0 : -1;
      });
      if (focus) btn.focus();
      cityEl.classList.add('is-swap');
      setTimeout(() => {
        cityEl.textContent = d.city;
        kmEl.textContent = d.km;
        timeEl.textContent = d.time;
        cityEl.classList.remove('is-swap');
      }, reduce ? 0 : 220);
      drive();
    };
    chips.forEach((c, i) => {
      c.tabIndex = i ? -1 : 0;
      c.addEventListener('click', () => pick(c));
      c.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        pick(chips[(i + d + chips.length) % chips.length], true);
      });
    });
    placeCar(0);
    VSK.onResize(() => placeCar(carT));
    if (hasIO) {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); drive(); } }, { threshold: .5 });
      io.observe(pass);
    } else placeCar(1);

    /* a gentle tilt toward the cursor */
    if (finePointer && !reduce) {
      pass.addEventListener('pointermove', e => {
        const r = pass.getBoundingClientRect();
        pass.classList.add('is-tilting');
        pass.style.setProperty('--ty', `${(((e.clientX - r.left) / r.width - .5) * 8).toFixed(2)}deg`);
        pass.style.setProperty('--tx', `${(((e.clientY - r.top) / r.height - .5) * -8).toFixed(2)}deg`);
      });
      pass.addEventListener('pointerleave', () => {
        pass.classList.remove('is-tilting');
        pass.style.setProperty('--tx', '0deg');
        pass.style.setProperty('--ty', '0deg');
      });
    }
  }
})();
