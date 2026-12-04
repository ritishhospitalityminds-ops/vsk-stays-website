/* ==========================================================================
   The VSK Stays — Rooms page
   Split hero, photo decks, look-around panorama, stay finder, price planner,
   FAQ accordion and the floating booking dock. Needs js/core.js first.
   ========================================================================== */
(() => {
  'use strict';
  const { $, $$, clamp, lerp, reduce, finePointer, hasIO, linkDates, addDays, toISO, waLink, toast } = window.VSK;

  /* Placeholder rates — replace with the real tariff. */
  const ROOMS = {
    deluxe: { name: 'Deluxe Room', short: 'Deluxe', rate: 5999, max: 3 },
    studio: { name: 'Studio', short: 'Studio', rate: 7499, max: 4 }
  };
  const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
  const pad = n => String(n).padStart(2, '0');
  const inView = (el, margin = 0) => {
    const r = el.getBoundingClientRect();
    return r.bottom > -margin && r.top < VSK.vh + margin;
  };

  /* ==========================================================================
     HERO — the seam leans toward whichever room you point at
     ========================================================================== */
  const duo = $('[data-duo]');
  if (duo) {
    const seam = $('[data-seam]', duo);
    let target = 50;
    let split = 50;
    let lastMove = -1e9;
    let running = false;
    let visible = true;
    let pinned = false;

    const paint = () => {
      const mobile = VSK.vw < 768;
      const skew = mobile ? 5 : 7;
      duo.style.setProperty('--split', split.toFixed(2));
      /* weight of the Deluxe side: 0..1, .5 when the seam is centred */
      duo.style.setProperty('--wa', clamp(.5 + (split - 50) / 28).toFixed(3));
      if (mobile) {
        seam.setAttribute('x1', '0'); seam.setAttribute('x2', '100');
        seam.setAttribute('y1', (split + skew).toFixed(2)); seam.setAttribute('y2', (split - skew).toFixed(2));
      } else {
        seam.setAttribute('y1', '0'); seam.setAttribute('y2', '100');
        seam.setAttribute('x1', (split + skew).toFixed(2)); seam.setAttribute('x2', (split - skew).toFixed(2));
      }
    };

    const loop = t => {
      if (!visible) { running = false; return; }
      /* with no pointer for a while the seam breathes, hinting that it moves */
      if (t - lastMove > 2600) target = 50 + Math.sin(t / 1400) * 4.5;
      split = lerp(split, target, .07);
      paint();
      requestAnimationFrame(loop);
    };
    const start = () => { if (!running && !reduce) { running = true; requestAnimationFrame(loop); } };

    if (finePointer) {
      duo.addEventListener('pointermove', e => {
        if (pinned) return;
        const r = duo.getBoundingClientRect();
        const m = VSK.vw < 768 ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
        target = 50 + clamp((.5 - m) * 2, -1, 1) * 14;
        lastMove = performance.now();
      });
    }
    /* hovering a room's label pulls the seam firmly its way */
    $$('.rm-hero__side', duo).forEach((side, i) => {
      const pull = () => { pinned = true; target = i ? 37 : 63; lastMove = performance.now() + 1e6; };
      const free = () => { pinned = false; lastMove = performance.now(); };
      side.addEventListener('pointerenter', pull);
      side.addEventListener('pointerleave', free);
      side.addEventListener('focus', pull);
      side.addEventListener('blur', free);
    });

    paint();
    VSK.onResize(paint);
    if (hasIO) {
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(duo);
    } else start();
  }

  /* ==========================================================================
     DECKS — throw the top photo away to see the next one
     ========================================================================== */
  $$('[data-deck]').forEach(deck => {
    const stackEl = $('[data-deck-stack]', deck);
    const cards = $$('.deck__card', deck);
    const idxEl = $('[data-deck-i]', deck);
    const capEl = $('[data-deck-cap]', deck);
    const dir = getComputedStyle(deck).getPropertyValue('--dir').trim() === '-1' ? -1 : 1;
    const n = cards.length;
    let order = cards.map((_, i) => i);
    let busy = false;

    const pose = k => {
      if (k === 0) return 'translate3d(0,0,0) rotate(0deg) scale(1)';
      const d = VSK.vw <= 900 ? 1 : dir;
      return `translate3d(${(k * d * 15).toFixed(0)}px, ${(-k * 13).toFixed(0)}px, 0) rotate(${(k * d * 3).toFixed(1)}deg) scale(${(1 - k * .045).toFixed(3)})`;
    };
    const layout = () => {
      order.forEach((ci, k) => {
        const c = cards[ci];
        c.style.zIndex = String(n - k);
        c.style.transform = pose(k);
        c.style.opacity = k < 3 ? '1' : '0';
        c.setAttribute('aria-hidden', String(k !== 0));
      });
      const top = order[0];
      idxEl.textContent = pad(top + 1);
      capEl.textContent = cards[top].dataset.caption || '';
    };

    /* the top card flies off in `side` direction, then tucks in at the back */
    const next = (side = 1) => {
      if (busy) return;
      const c = cards[order[0]];
      if (reduce) { order.push(order.shift()); layout(); return; }
      busy = true;
      const w = stackEl.offsetWidth;
      c.style.transition = 'transform .45s cubic-bezier(.3,.6,.4,1), opacity .4s ease';
      c.style.transform = `translate3d(${(side * w * .62).toFixed(0)}px, ${(-w * .06).toFixed(0)}px, 0) rotate(${side * 16}deg)`;
      c.style.opacity = '0';
      setTimeout(() => {
        c.style.transition = '';
        order.push(order.shift());
        layout();
        busy = false;
      }, 380);
    };
    const prev = () => {
      if (busy) return;
      order.unshift(order.pop());
      const c = cards[order[0]];
      if (!reduce) {
        /* bring the card in from the side it would have been thrown to */
        c.style.transition = 'none';
        c.style.transform = `translate3d(${(-dir * stackEl.offsetWidth * .5).toFixed(0)}px, -20px, 0) rotate(${-dir * 12}deg)`;
        c.style.opacity = '0';
        c.style.zIndex = String(n + 1);
        void c.offsetWidth;
        c.style.transition = '';
      }
      layout();
    };

    $('[data-deck-next]', deck).addEventListener('click', () => next(dir));
    $('[data-deck-prev]', deck).addEventListener('click', prev);
    stackEl.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { e.preventDefault(); next(dir); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); prev(); }
    });

    /* drag / swipe the top card */
    let drag = null;
    stackEl.addEventListener('pointerdown', e => {
      if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const c = cards[order[0]];
      drag = { c, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t: performance.now(), vx: 0, lx: e.clientX, lt: performance.now(), on: false, id: e.pointerId };
    });
    stackEl.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dx = e.clientX - drag.x0;
      drag.dy = e.clientY - drag.y0;
      const now = performance.now();
      drag.vx = (e.clientX - drag.lx) / Math.max(1, now - drag.lt);
      drag.lx = e.clientX; drag.lt = now;
      if (!drag.on) {
        if (Math.abs(drag.dx) < 6 || Math.abs(drag.dx) < Math.abs(drag.dy)) return;
        drag.on = true;
        drag.c.classList.add('is-dragging');
        stackEl.setPointerCapture(drag.id);
      }
      drag.c.style.transform = `translate3d(${drag.dx.toFixed(1)}px, ${(drag.dy * .25).toFixed(1)}px, 0) rotate(${(drag.dx * .045).toFixed(2)}deg)`;
    });
    const end = e => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const { c, dx, vx, on } = drag;
      drag = null;
      c.classList.remove('is-dragging');
      if (!on) return;
      stackEl.dataset.dragged = '1';
      setTimeout(() => { delete stackEl.dataset.dragged; }, 50);
      if (Math.abs(dx) > 110 || Math.abs(vx) > .55) next(Math.sign(dx || vx) || 1);
      else layout();
    };
    stackEl.addEventListener('pointerup', end);
    stackEl.addEventListener('pointercancel', end);
    /* a tap (not a drag) on the photo also moves on */
    stackEl.addEventListener('click', () => { if (!stackEl.dataset.dragged) next(dir); });

    layout();
    VSK.onResize(layout);
  });

  /* ==========================================================================
     PANORAMA — drag, swipe or arrow-key around a wide view of the room
     ========================================================================== */
  const panoSec = $('[data-pano]');
  if (panoSec) {
    const view = $('[data-pano-view]', panoSec);
    const track = $('[data-pano-track]', panoSec);
    const scenes = $$('[data-pano-scene]', panoSec);
    const tabs = $$('[data-pano-tab]', panoSec);
    const bar = $('[data-pano-pos]', panoSec);
    let max = 0;
    let x = 0;
    let target = 0;
    let vel = 0;
    let dragging = null;
    let lastTouch = -1e9;
    let autoDir = -1;
    let running = false;
    let visible = false;
    let moved = 0;

    const measure = () => {
      /* make the photo at least 30% wider than the frame, so short wide screens still get a real look-around */
      const fw = view.clientWidth;
      const fh = view.clientHeight;
      const th = Math.max(fh * 1.35, fw * 1.3 / 2.358);
      track.style.height = `${th.toFixed(0)}px`;
      track.style.top = `${((fh - th) / 2).toFixed(0)}px`;
      max = Math.max(0, track.offsetWidth - fw);
      if (!x && !target) { x = target = -max * .32; }
      x = target = clamp(target, -max, 0);
      render();
    };
    const render = () => {
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      if (bar) bar.style.setProperty('--pp', max ? (-x / max).toFixed(4) : '0');
    };
    const loop = t => {
      if (!visible && !dragging) { running = false; return; }
      if (!dragging) {
        if (Math.abs(vel) > .05) { target += vel; vel *= .94; }
        else if (!reduce && t - lastTouch > 3200) {
          /* drift slowly from one side to the other while nobody is looking around */
          target += autoDir * .35;
          if (target <= -max) autoDir = 1;
          if (target >= 0) autoDir = -1;
        }
        if (target > 0) { target = 0; vel = 0; }
        if (target < -max) { target = -max; vel = 0; }
      }
      x = lerp(x, target, dragging ? .35 : .12);
      render();
      requestAnimationFrame(loop);
    };
    const start = () => { if (!running) { running = true; requestAnimationFrame(loop); } };

    view.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      dragging = { x0: e.clientX, y0: e.clientY, t0: target, lx: e.clientX, lt: performance.now(), on: false, id: e.pointerId };
      vel = 0;
      moved = 0;
      lastTouch = performance.now();
    });
    view.addEventListener('pointermove', e => {
      if (!dragging || e.pointerId !== dragging.id) return;
      const dx = e.clientX - dragging.x0;
      const dy = e.clientY - dragging.y0;
      if (!dragging.on) {
        if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(dy)) return;
        dragging.on = true;
        view.classList.add('is-dragging', 'is-touched');
        view.setPointerCapture(dragging.id);
        start();
      }
      moved = Math.abs(dx);
      const now = performance.now();
      vel = (e.clientX - dragging.lx) / Math.max(1, now - dragging.lt) * 16;
      dragging.lx = e.clientX; dragging.lt = now;
      /* a little rubber band past the edges */
      let t = dragging.t0 + dx;
      if (t > 0) t *= .3;
      if (t < -max) t = -max + (t + max) * .3;
      target = t;
      lastTouch = now;
    });
    const endDrag = e => {
      if (!dragging || (e && e.pointerId !== dragging.id)) return;
      const was = dragging.on;
      dragging = null;
      view.classList.remove('is-dragging');
      lastTouch = performance.now();
      if (!was) vel = 0;
      start();
    };
    view.addEventListener('pointerup', endDrag);
    view.addEventListener('pointercancel', endDrag);
    /* a drag that ends on a hotspot must not open it */
    view.addEventListener('click', e => { if (moved > 5) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);

    view.addEventListener('keydown', e => {
      const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key];
      if (!d) return;
      e.preventDefault();
      view.classList.add('is-touched');
      vel = 0;
      target = clamp(target + d * view.clientWidth * .25, -max, 0);
      lastTouch = performance.now();
      start();
    });

    /* hotspots: tap to read, tap again (or another) to close */
    $$('.hotspot', panoSec).forEach(h => {
      h.setAttribute('aria-expanded', 'false');
      h.addEventListener('click', () => {
        const on = !h.classList.contains('is-on');
        $$('.hotspot.is-on', panoSec).forEach(o => { o.classList.remove('is-on'); o.setAttribute('aria-expanded', 'false'); });
        h.classList.toggle('is-on', on);
        h.setAttribute('aria-expanded', String(on));
        lastTouch = performance.now() + 4000;
      });
    });

    const showScene = i => {
      tabs.forEach((t, k) => {
        const on = k === i;
        t.classList.toggle('is-on', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
      });
      scenes.forEach((s, k) => {
        s.classList.toggle('is-on', k === i);
        s.inert = k !== i;
      });
      $$('.hotspot.is-on', panoSec).forEach(o => o.classList.remove('is-on'));
      /* sweep across on a change of room, so it feels like turning to look */
      vel = 0;
      target = -max * (i ? .55 : .32);
      lastTouch = performance.now();
      start();
    };
    tabs.forEach((t, k) => {
      t.addEventListener('click', () => showScene(k));
      t.addEventListener('keydown', e => {
        const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const j = (k + d + tabs.length) % tabs.length;
        tabs[j].focus();
        showScene(j);
      });
    });
    scenes.forEach((s, k) => { s.inert = k !== 0; });

    VSK.onResize(measure);
    /* the track width depends on the image box, which is known once laid out */
    addEventListener('load', measure);
    if (hasIO) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { rootMargin: '100px' }).observe(view);
    else { visible = true; start(); }
  }

  /* ==========================================================================
     SHARED ROOM CHOICE — the planner and the dock stay in step
     ========================================================================== */
  const planner = $('[data-planner]');
  const dock = $('[data-dock]');
  let setPlannerRoom = () => {};
  let setDockRoom = () => {};

  /* ==========================================================================
     STAY FINDER — three taps, a recommendation and a compare table
     ========================================================================== */
  const finder = $('[data-finder]');
  if (finder) {
    const SCORE = {
      who: { couple: [3, 1], family: [0, 3], friends: [1, 3], solo: [3, 1] },
      len: { short: [2, 1], mid: [1, 2], long: [0, 3] },
      want: { view: [3, 2], space: [0, 3], cook: [0, 3], price: [3, 0] }
    };
    const WHY = {
      deluxe: {
        couple: 'Cosy, great value and the best valley view for two.',
        solo: 'A calm room with a desk and a view to work by.',
        family: 'Fits two adults and a little one, for less.',
        friends: 'Good value if two of you share.'
      },
      studio: {
        family: 'Sleeps four, with a kitchenette for little appetites.',
        friends: 'Room for four and a lounge to gather in.',
        couple: 'More space, a lounge and a kitchenette for a slower stay.',
        solo: 'A whole suite to yourself, with space to cook and work.'
      }
    };
    const qs = $$('[data-q]', finder);
    const matches = $$('[data-match]', finder);
    const res = $('.rm-finder__res', finder);
    const wrap = $('.compare-wrap', finder);
    const cols = $$('[data-col]', finder);
    const shown = { deluxe: 0, studio: 0 };
    let first = true;

    const countTo = (el, from, to) => {
      if (reduce || from === to) { el.textContent = String(to); return; }
      const t0 = performance.now();
      const step = t => {
        const p = clamp((t - t0) / 900);
        el.textContent = String(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    const update = () => {
      const pick = {};
      qs.forEach(q => { pick[q.dataset.q] = ($('[aria-pressed="true"]', q) || {}).dataset?.v; });
      let d = 0;
      let s = 0;
      Object.keys(SCORE).forEach(k => { const v = SCORE[k][pick[k]]; if (v) { d += v[0]; s += v[1]; } });
      const pct = { deluxe: Math.round(40 + 60 * d / 9), studio: Math.round(40 + 60 * s / 9) };
      const best = s > d ? 'studio' : 'deluxe';

      /* FLIP: the winner slides to the top */
      const before = new Map(matches.map(m => [m, m.getBoundingClientRect().top]));
      matches.forEach(m => {
        const room = m.dataset.match;
        m.style.order = room === best ? '0' : '1';
        m.classList.toggle('is-best', room === best);
        m.style.setProperty('--pct', String(pct[room]));
        countTo($('[data-pct]', m), shown[room], pct[room]);
        shown[room] = pct[room];
        const why = WHY[room][pick.who];
        if (why) $('.match__why', m).textContent = why;
      });
      if (wrap) wrap.style.order = '2';
      if (!reduce && !first) {
        matches.forEach(m => {
          const dy = before.get(m) - m.getBoundingClientRect().top;
          if (dy) m.animate([{ translate: `0 ${dy}px` }, { translate: '0 0' }], { duration: 700, easing: 'cubic-bezier(.16,1,.3,1)' });
        });
      }
      cols.forEach(c => c.classList.toggle('is-best', c.dataset.col === best));
      first = false;
    };

    qs.forEach(q => {
      const chips = $$('.chip', q);
      chips.forEach(c => c.addEventListener('click', () => {
        chips.forEach(o => o.setAttribute('aria-pressed', String(o === c)));
        update();
      }));
    });

    /* fill the bars when the results first come into view */
    if (hasIO && !reduce) {
      matches.forEach(m => m.style.setProperty('--pct', '0'));
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        update();
      }, { threshold: .3 });
      io.observe(res);
    } else update();
  }

  /* ==========================================================================
     PLANNER — live estimate, then book or send it on WhatsApp
     ========================================================================== */
  if (planner) {
    const inEl = $('#pl-in', planner);
    const outEl = $('#pl-out', planner);
    const radios = $$('input[name="room"]', planner);
    const out = $('[data-guests-out]', planner);
    const hidden = $('input[name="guests"]', planner);
    const cap = $('[data-guest-cap]', planner);
    const minus = $('[data-step="-1"]', planner);
    const plus = $('[data-step="1"]', planner);
    const extras = $$('input[name="extras"]', planner);
    const lab = $('[data-sum-label]', planner);
    const roomEl = $('[data-sum-room]', planner);
    const exEl = $('[data-sum-extras]', planner);
    const totEl = $('[data-sum-total]', planner);
    const wa = $('[data-planner-wa]', planner);
    let guests = 2;
    let shownTotal = 0;
    let anim = 0;

    /* default to the coming weekend: Friday to Sunday */
    const today = new Date();
    const fri = new Date(today);
    fri.setDate(today.getDate() + (((5 - today.getDay() + 7) % 7) || 7));
    inEl.value = toISO(fri);
    outEl.value = addDays(inEl.value, 2);

    const room = () => (radios.find(r => r.checked) || radios[0]).value;
    const nights = () => {
      if (!inEl.value || !outEl.value) return 0;
      return Math.max(0, Math.round((new Date(outEl.value + 'T00:00') - new Date(inEl.value + 'T00:00')) / 864e5));
    };
    const fmtDate = iso => new Date(iso + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

    const tweenTotal = to => {
      cancelAnimationFrame(anim);
      if (reduce) { totEl.textContent = inr(to); shownTotal = to; return; }
      const from = shownTotal;
      const t0 = performance.now();
      const step = t => {
        const p = clamp((t - t0) / 650);
        const v = from + (to - from) * (1 - Math.pow(1 - p, 3));
        totEl.textContent = inr(v);
        shownTotal = v;
        if (p < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    };

    const update = () => {
      const r = ROOMS[room()];
      guests = clamp(guests, 1, r.max);
      out.textContent = String(guests);
      hidden.value = String(guests);
      minus.disabled = guests <= 1;
      plus.disabled = guests >= r.max;
      cap.textContent = `${r.short} sleeps up to ${r.max}`;
      const n = nights();
      const roomCost = n * r.rate;
      const chosen = extras.filter(x => x.checked);
      const exCost = chosen.reduce((a, x) => a + Number(x.dataset.price || 0), 0);
      lab.textContent = `${n} night${n === 1 ? '' : 's'} × ${inr(r.rate)}`;
      roomEl.textContent = inr(roomCost);
      exEl.textContent = inr(exCost);
      tweenTotal(roomCost + exCost);

      const lines = [`Hello The VSK Stays! I'd like to book the ${r.name}.`];
      if (n) lines.push(`Dates: ${fmtDate(inEl.value)} to ${fmtDate(outEl.value)} (${n} night${n === 1 ? '' : 's'})`);
      lines.push(`Guests: ${guests}`);
      if (chosen.length) lines.push(`Extras: ${chosen.map(x => x.closest('.extra').textContent.replace(/₹[\d,]+/, '').trim()).join(', ')}`);
      if (n) lines.push(`Estimate: ${inr(roomCost + exCost)} before taxes`);
      lines.push('Is it available?');
      wa.href = waLink(lines.join('\n'));
      setDockRoom(room(), true);
    };

    setPlannerRoom = id => {
      const r = radios.find(x => x.value === id);
      if (r && !r.checked) { r.checked = true; update(); }
    };

    linkDates(inEl, outEl, () => {
      $$('.planner__field', planner).forEach(f => f.classList.remove('is-invalid'));
      update();
    });
    radios.forEach(r => r.addEventListener('change', update));
    extras.forEach(x => x.addEventListener('change', update));
    [minus, plus].forEach(b => b.addEventListener('click', () => {
      guests += Number(b.dataset.step);
      update();
    }));

    planner.addEventListener('submit', e => {
      const bad = [inEl, outEl].filter(i => !i.value);
      if (!bad.length && nights() < 1) bad.push(outEl);
      if (bad.length) {
        e.preventDefault();
        bad.forEach(i => {
          const f = i.closest('.planner__field');
          f.classList.remove('is-invalid');
          void f.offsetWidth;
          f.classList.add('is-invalid');
        });
        toast('Please choose your check-in and check-out dates');
        bad[0].focus();
      }
    });

    /* "Check dates" on a room picks that room in the planner */
    $$('[data-pick-room]').forEach(a => a.addEventListener('click', () => setPlannerRoom(a.dataset.pickRoom)));
    update();
  }

  /* ==========================================================================
     DOCK — a booking bar that follows you between the hero and the planner
     ========================================================================== */
  if (dock) {
    const btns = $$('[data-dock-room]', dock);
    const book = $('[data-dock-book]', dock);
    const dates = $('.dock__dates', dock);
    const hero = $('[data-duo]');
    const plan = $('#plan');
    const footer = $('.footer');
    const roomSecs = $$('[data-room]');
    let current = 'deluxe';

    setDockRoom = (id, quiet) => {
      if (!ROOMS[id]) return;
      current = id;
      btns.forEach(b => {
        const on = b.dataset.dockRoom === id;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', String(on));
      });
      book.href = `booking.html?room=${id}`;
      book.setAttribute('aria-label', `Book the ${ROOMS[id].name}`);
      if (!quiet) setPlannerRoom(id);
    };

    btns.forEach(b => b.addEventListener('click', () => {
      setDockRoom(b.dataset.dockRoom);
      const sec = $(`#${b.dataset.dockRoom}`);
      if (sec) sec.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    }));
    dates.addEventListener('click', () => setPlannerRoom(current));

    let shown = false;
    VSK.onFrame(() => {
      const past = hero ? hero.getBoundingClientRect().bottom < VSK.vh * .35 : true;
      const hide = (plan && inView(plan, -VSK.vh * .15)) || (footer && footer.getBoundingClientRect().top < VSK.vh);
      const show = past && !hide;
      if (show !== shown) {
        shown = show;
        dock.classList.toggle('is-visible', show);
        if (show) dock.removeAttribute('inert'); else dock.setAttribute('inert', '');
      }
      /* the room you are reading about becomes the dock's choice */
      const mid = VSK.vh * .5;
      roomSecs.forEach(s => {
        const r = s.getBoundingClientRect();
        if (r.top < mid && r.bottom > mid && s.dataset.room !== current) setDockRoom(s.dataset.room, true);
      });
    });
  }

  /* ==========================================================================
     FAQ — one open at a time, with a smooth height change
     ========================================================================== */
  const faq = $('[data-faq]');
  if (faq) {
    const items = $$('.faq__item', faq);
    /* JS takes over the one-open-at-a-time rule so closing can animate too */
    items.forEach(d => d.removeAttribute('name'));
    const ease = 'cubic-bezier(.16,1,.3,1)';
    const close = d => {
      const a = $('.faq__a', d);
      if (reduce) { d.open = false; return; }
      const h = a.offsetHeight;
      d.classList.add('is-closing');
      a.animate([{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 450, easing: ease })
        .finished.then(() => { d.open = false; d.classList.remove('is-closing'); }).catch(() => {});
    };
    const open = d => {
      d.open = true;
      if (reduce) return;
      const a = $('.faq__a', d);
      const h = a.offsetHeight;
      a.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 550, easing: ease });
    };
    items.forEach(d => {
      $('summary', d).addEventListener('click', e => {
        e.preventDefault();
        if (d.classList.contains('is-closing')) return;
        if (d.open) { close(d); return; }
        items.forEach(o => { if (o !== d && o.open) close(o); });
        open(d);
      });
    });
  }
})();
