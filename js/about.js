/* ==========================================================================
   The VSK Stays — About page
   Doorway hero, chapter frame, stacking values, seasons dial, postcard.
   Needs js/core.js first.
   ========================================================================== */
(() => {
  'use strict';
  const { $, $$, clamp, easeInOut, reduce, finePointer, hasIO } = window.VSK;

  /* ---------- Hero: the doorway opens as you scroll ----------
     The photo is full-bleed underneath; clip-path narrows it to an arch and the
     scroll progress widens that arch until it fills the screen. */
  const door = $('[data-door]');
  if (door && !reduce) {
    door.classList.add('is-scene');
    const stage = $('.ab-hero__stage', door);
    const view = $('[data-door-view]', door);
    const img = $('.ab-hero__img', door);
    const title = $('.ab-hero__title', door);
    const wordL = $('[data-door-l]', door);
    const wordR = $('[data-door-r]', door);
    const cap = $('[data-door-cap]', door);
    let g = { vw: 0, vh: 0, ww: 0, wh: 0, mobile: false };

    const measure = () => {
      const vw = VSK.vw;
      const vh = stage.clientHeight;
      const mobile = vw < 768;
      const ww = mobile ? Math.min(vw * .52, 230) : clamp(vw * .2, 220, 330);
      const wh = Math.min(vh * (mobile ? .4 : .6), ww * 1.5);
      g = { vw, vh, ww, wh, mobile };
      title.style.setProperty('--gapw', `${(mobile ? wh : ww) + (mobile ? 36 : 64)}px`);
    };

    const render = () => {
      const r = door.getBoundingClientRect();
      if (r.bottom < 0 || r.top > g.vh) return;
      const total = Math.max(1, door.offsetHeight - g.vh);
      const e = easeInOut(clamp((-r.top / total) / .82));
      const { vw, vh, ww, wh, mobile } = g;
      const top0 = (vh - wh) / 2;
      const x = ((vw - ww) / 2) * (1 - e);
      const t = top0 * (1 - e);
      const b = (vh - top0 - wh) * (1 - e);
      const rad = (ww / 2) * (1 - e);
      const radB = 24 * (1 - e);
      view.style.clipPath = `inset(${t.toFixed(1)}px ${x.toFixed(1)}px ${b.toFixed(1)}px ${x.toFixed(1)}px round ${rad.toFixed(1)}px ${rad.toFixed(1)}px ${radB.toFixed(1)}px ${radB.toFixed(1)}px)`;
      img.style.setProperty('--zoom', (1.22 - .22 * e).toFixed(4));
      /* the words move out exactly as fast as the doorway widens, plus a little */
      const push = mobile ? ((vh - wh) / 2) * e + e * 40 : ((vw - ww) / 2) * e + e * 80;
      const o = clamp(1 - e * 1.7).toFixed(3);
      wordL.style.transform = mobile ? `translateY(${-push}px)` : `translateX(${-push}px)`;
      wordR.style.transform = mobile ? `translateY(${push}px)` : `translateX(${push}px)`;
      wordL.style.opacity = o;
      wordR.style.opacity = o;
      door.style.setProperty('--subo', clamp(1 - e * 3).toFixed(3));
      const c = clamp((e - .7) / .26);
      cap.style.opacity = c.toFixed(3);
      cap.style.transform = `translateY(${((1 - c) * 30).toFixed(1)}px)`;
    };

    VSK.onResize(() => { measure(); render(); });
    VSK.onFrame(render);

    /* the view inside the doorway drifts gently with the cursor */
    if (finePointer) {
      door.addEventListener('pointermove', e => {
        img.style.translate = `${((e.clientX / g.vw - .5) * -18).toFixed(1)}px ${((e.clientY / g.vh - .5) * -12).toFixed(1)}px`;
      });
      door.addEventListener('pointerleave', () => { img.style.translate = ''; });
    }
  }

  /* ---------- Story: the frame wipes to the photo of the chapter you are reading ---------- */
  const story = $('[data-story]');
  if (story) {
    const imgs = $$('.ab-story__frame img', story);
    const chapters = $$('.ab-ch', story);
    const num = $('[data-story-num]', story);
    const label = $('[data-story-label]', story);
    const fill = $('[data-story-fill]', story);
    const romans = ['I', 'II', 'III', 'IV'];
    const labels = chapters.map(c => $('.ab-ch__kicker', c).textContent.split('·').pop().trim());
    let cur = 0;

    const setChapter = i => {
      if (i === cur) return;
      cur = i;
      imgs.forEach((im, k) => { im.classList.toggle('is-on', k === i); im.classList.toggle('is-past', k < i); });
      chapters.forEach((c, k) => c.classList.toggle('is-on', k === i));
      const box = num.parentElement;
      box.classList.add('is-rolling');
      num.textContent = romans[i] || String(i + 1);
      label.textContent = labels[i];
      void box.offsetWidth;
      box.classList.remove('is-rolling');
    };

    VSK.onFrame(() => {
      if (VSK.vw <= 900) return;
      const r = story.getBoundingClientRect();
      if (r.bottom < 0 || r.top > VSK.vh) return;
      const mid = VSK.vh * .5;
      let best = 0;
      let bestD = Infinity;
      chapters.forEach((c, k) => {
        const cr = c.getBoundingClientRect();
        const d = Math.abs(cr.top + cr.height / 2 - mid);
        if (d < bestD) { bestD = d; best = k; }
      });
      setChapter(best);
      fill.parentElement.style.setProperty('--fill', clamp((mid - r.top) / r.height).toFixed(4));
    });
  }

  /* ---------- Values: each card settles back as the next one slides over it ---------- */
  const stack = $('[data-stack]');
  if (stack && !reduce) {
    const cards = $$('.vcard', stack);
    VSK.onFrame(() => {
      const r = stack.getBoundingClientRect();
      if (r.bottom < 0 || r.top > VSK.vh) return;
      const rects = cards.map(c => c.getBoundingClientRect());
      cards.forEach((c, i) => {
        let covered = 0;
        for (let j = i + 1; j < cards.length; j++) {
          covered += clamp((rects[i].top + rects[i].height - rects[j].top) / rects[i].height);
        }
        c.style.setProperty('--s', (1 - covered * .045).toFixed(4));
        c.style.setProperty('--b', (1 - covered * .14).toFixed(4));
      });
    });
  }

  /* ---------- Seasons: a dial you can turn, tap or drive with the arrow keys ---------- */
  const seasons = $('[data-seasons]');
  if (seasons) {
    const dial = $('[data-dial]', seasons);
    const ring = $('[data-dial-ring]', seasons);
    const marks = $$('.dial__mark', seasons);
    const panels = $$('.season', seasons);
    const bgs = $$('.ab-seasons__bg img', seasons);
    const months = $('[data-dial-months]', seasons);
    const M = ['Jun – Sep', 'Oct – Nov', 'Dec – Feb', 'Mar – May'];
    const n = marks.length;
    const step = 360 / n;
    let idx = 0;
    let rot = 0;
    let timer = 0;
    let userTouched = false;

    const setRot = deg => { rot = deg; ring.style.setProperty('--rot', `${deg}deg`); };
    const go = (i, focus) => {
      idx = ((i % n) + n) % n;
      let target = -idx * step;                          /* turn the short way round */
      while (target - rot > 180) target -= 360;
      while (target - rot < -180) target += 360;
      setRot(target);
      marks.forEach((m, k) => {
        const on = k === idx;
        m.setAttribute('aria-selected', String(on));
        m.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p, k) => { p.hidden = k !== idx; });
      bgs.forEach((b, k) => b.classList.toggle('is-on', k === idx));
      months.textContent = M[idx];
      if (focus) marks[idx].focus();
    };
    const stopAuto = () => { userTouched = true; clearInterval(timer); timer = 0; };

    marks.forEach((m, k) => m.addEventListener('click', () => { stopAuto(); go(k); }));
    ring.addEventListener('keydown', e => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (e.key === 'Home') { e.preventDefault(); stopAuto(); go(0, true); }
      else if (e.key === 'End') { e.preventDefault(); stopAuto(); go(n - 1, true); }
      else if (d) { e.preventDefault(); stopAuto(); go(idx + d, true); }
    });

    /* drag to turn, then snap to the nearest season */
    let drag = null;
    const angleAt = e => {
      const r = dial.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    };
    dial.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      drag = { a0: angleAt(e), r0: rot, moved: 0, id: e.pointerId };
    });
    dial.addEventListener('pointermove', e => {
      if (!drag) return;
      let d = angleAt(e) - drag.a0;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      drag.moved = Math.max(drag.moved, Math.abs(d));
      if (drag.moved < 4) return;
      if (!dial.classList.contains('is-dragging')) { dial.classList.add('is-dragging'); dial.setPointerCapture(drag.id); stopAuto(); }
      setRot(drag.r0 + d);
    });
    const endDrag = () => {
      if (!drag) return;
      const was = dial.classList.contains('is-dragging');
      dial.classList.remove('is-dragging');
      drag = null;
      if (!was) return;
      dial.dataset.justDragged = '1';
      setTimeout(() => { delete dial.dataset.justDragged; }, 60);
      go(Math.round(-rot / step));
    };
    dial.addEventListener('pointerup', endDrag);
    dial.addEventListener('pointercancel', endDrag);
    /* a drag that ends on a mark must not also count as a click on it */
    dial.addEventListener('click', e => { if (dial.dataset.justDragged) { e.stopPropagation(); delete dial.dataset.justDragged; } }, true);

    /* turns by itself while on screen, until someone touches it */
    if (!reduce && hasIO) {
      new IntersectionObserver(([entry]) => {
        clearInterval(timer);
        timer = 0;
        if (entry.isIntersecting && !userTouched) timer = setInterval(() => go(idx + 1), 6000);
      }, { threshold: .4 }).observe(seasons);
    }
    go(0);
  }

  /* ---------- Postcard: tap to turn it over (hover does it on desktop) ---------- */
  $$('.postcard__card').forEach(card => {
    card.addEventListener('click', () => card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true')));
  });
})();
