/* ==========================================================================
   The VSK Stays, Igatpuri — homepage scenes
   Hero parallax, the About colonnade, ribbon, rooms, the amenities flight,
   monsoon rain and the quick availability bar. Needs js/core.js first.
   ========================================================================== */
(() => {
  'use strict';
  const { $, $$, clamp, lerp, easeInOut, debounce, reduce, finePointer, hasIO } = window.VSK;
  let vw = VSK.vw;
  let vh = VSK.vh;

  /* ---------- Hero: layered parallax ---------- */
  const hero = $('.hero');
  const heroLayers = $$('[data-hero-layer]').map(el => ({
    el, speed: Number(el.dataset.speed) || 0, depth: Number(el.dataset.depth) || 0
  }));
  const heroContent = $('[data-hero-content]');
  const fogFront = $('[data-fog-front]');
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

  function updateHero(y) {
    if (!hero || y > vh * 1.3) return;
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

  /* ---------- About: a colonnade of arched windows onto one landscape ----------
     The windows drift apart as the section scrolls and line up when it is centred;
     under the cursor they rise like piano keys. */
  const colonnade = $('[data-colonnade]');
  const slats = colonnade ? $$('.slat', colonnade) : [];
  const drift = [1, -.55, .8, -.9, .45];
  function updateSlats() {
    if (!colonnade) return;
    const r = colonnade.getBoundingClientRect();
    if (r.bottom < -100 || r.top > vh + 100) return;
    const p = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);
    slats.forEach((s, i) => { s.style.translate = `0 ${(p * 70 * drift[i % drift.length]).toFixed(1)}px`; });
  }
  if (colonnade && finePointer && !reduce) {
    colonnade.addEventListener('pointermove', e => {
      slats.forEach(s => {
        const r = s.getBoundingClientRect();
        const d = (e.clientX - (r.left + r.width / 2)) / r.width;
        s.style.setProperty('--lift', (-20 * Math.exp(-d * d * .9)).toFixed(1) + 'px');
      });
    });
    colonnade.addEventListener('pointerleave', () => slats.forEach(s => s.style.setProperty('--lift', '0px')));
  }

  VSK.onFrame(y => { if (!reduce) { updateHero(y); updateSlats(); } });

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
  VSK.linkDates($('#qb-in'), $('#qb-out'));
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

  /* ---------- Resize ---------- */
  VSK.onResize(() => {
    vw = VSK.vw;
    vh = VSK.vh;
    if (roomsWrap) snapPad = parseFloat(getComputedStyle(roomsWrap).paddingLeft) || 0;
    measureRibbons();
    updateCoverflow();
    amenResize();
  });
  VSK.fontsReady.then(measureRibbons);
})();
