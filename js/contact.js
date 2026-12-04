/* ==========================================================================
   The VSK Stays — Contact page
   Contour-map hero · copy buttons · fill-in-the-blanks enquiry with a live
   chat preview · route planner that draws itself · map that loads on request
   Builds on window.VSK from core.js. Vanilla JavaScript, no dependencies.
   ========================================================================== */
(() => {
  'use strict';
  const V = window.VSK;
  if (!V) return;
  const { $, $$, clamp, lerp, easeInOut, easeOut, reduce, finePointer, hasIO } = V;

  /* ======================================================================
     HERO — live contour lines (marching squares over a drifting height
     field). The cursor raises a small hill under itself.
     ====================================================================== */
  const hero = $('[data-topo]');
  const canvas = hero && $('.ct-hero__topo', hero);
  if (hero && canvas && canvas.getContext) {
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, cell = 16, cols = 0, rows = 0, field = null;
    let t = Math.random() * 100;
    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, k: 0, tk: 0 };
    let visible = true, last = 0, raf = 0;

    const size = () => {
      const r = hero.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      cell = w < 768 ? 14 : 16;
      cols = Math.ceil(w / cell) + 1;
      rows = Math.ceil(h / cell) + 1;
      field = new Float32Array(cols * rows);
    };

    const sample = () => {
      const s = 1 / 260;
      const r2 = 170 * 170;
      for (let j = 0; j < rows; j++) {
        const y = j * cell, v = y * s;
        for (let i = 0; i < cols; i++) {
          const x = i * cell, u = x * s;
          let val = Math.sin(u * 1.3 + t * .13) * Math.cos(v * 1.1 - t * .09)
                  + .6 * Math.sin(u * .7 - v * 1.6 + t * .07 + 1.3)
                  + .45 * Math.cos(u * 2.1 + v * .6 - t * .11)
                  + .3 * Math.sin((u + v) * 2.7 + t * .05);
          if (mouse.k > .01) {
            const dx = x - mouse.x, dy = y - mouse.y;
            val += mouse.k * 1.5 * Math.exp(-(dx * dx + dy * dy) / r2);
          }
          field[j * cols + i] = val;
        }
      }
    };

    /* For one height, trace the contour through every grid cell */
    const trace = level => {
      for (let j = 0; j < rows - 1; j++) {
        for (let i = 0; i < cols - 1; i++) {
          const a = field[j * cols + i], b = field[j * cols + i + 1];
          const c = field[(j + 1) * cols + i + 1], d = field[(j + 1) * cols + i];
          const idx = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
          if (idx === 0 || idx === 15) continue;
          const x = i * cell, y = j * cell;
          const top = () => [x + cell * (level - a) / (b - a), y];
          const right = () => [x + cell, y + cell * (level - b) / (c - b)];
          const bottom = () => [x + cell * (level - d) / (c - d), y + cell];
          const left = () => [x, y + cell * (level - a) / (d - a)];
          const seg = (p, q) => { ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); };
          switch (idx) {
            case 1: case 14: seg(left(), bottom()); break;
            case 2: case 13: seg(bottom(), right()); break;
            case 3: case 12: seg(left(), right()); break;
            case 4: case 11: seg(top(), right()); break;
            case 6: case 9: seg(top(), bottom()); break;
            case 7: case 8: seg(left(), top()); break;
            case 5: seg(left(), top()); seg(bottom(), right()); break;
            case 10: seg(top(), right()); seg(left(), bottom()); break;
          }
        }
      }
    };

    const draw = () => {
      sample();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;
      let n = 0;
      for (let level = -2.2; level <= 2.6; level += .24, n++) {
        const major = n % 5 === 0;
        ctx.strokeStyle = major ? 'rgba(233, 207, 122, .26)' : 'rgba(157, 179, 162, .12)';
        ctx.beginPath();
        trace(level);
        ctx.stroke();
      }
    };

    const loop = now => {
      raf = 0;
      if (!visible || document.hidden) return;
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return; /* ~30 fps is plenty for drifting mist */
      const dt = last ? Math.min(now - last, 100) : 33;
      last = now;
      t += dt / 1000;
      mouse.x = lerp(mouse.x, mouse.tx, .12);
      mouse.y = lerp(mouse.y, mouse.ty, .12);
      mouse.k = lerp(mouse.k, mouse.tk, .06);
      draw();
    };
    const start = () => { if (!raf && !reduce) { last = 0; raf = requestAnimationFrame(loop); } };

    V.onResize(() => { size(); draw(); });
    if (!reduce) {
      if (hasIO) new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(hero);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
      start();
      if (finePointer) {
        hero.addEventListener('pointermove', e => {
          const r = hero.getBoundingClientRect();
          const x = e.clientX - r.left, y = e.clientY - r.top;
          if (mouse.tk === 0) { mouse.x = x; mouse.y = y; }
          mouse.tx = x; mouse.ty = y; mouse.tk = 1;
          hero.style.setProperty('--mx', x + 'px');
          hero.style.setProperty('--my', y + 'px');
        });
        hero.addEventListener('pointerleave', () => { mouse.tk = 0; });
      }
    }
  }

  /* Spotlight that follows the cursor across each contact tile */
  if (finePointer) {
    $$('.ct-tile').forEach(tile => {
      tile.addEventListener('pointermove', e => {
        const r = tile.getBoundingClientRect();
        tile.style.setProperty('--tx', (e.clientX - r.left) + 'px');
        tile.style.setProperty('--ty', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* Copy buttons (phone, email, address) */
  $$('[data-copy]').forEach(btn => {
    btn.addEventListener('click', async () => {
      await V.copy(btn.dataset.copy);
      btn.classList.add('is-done');
      setTimeout(() => btn.classList.remove('is-done'), 1600);
    });
  });

  /* ======================================================================
     ENQUIRY — fill in the blanks; the chat bubble writes itself as you type
     ====================================================================== */
  const form = $('[data-madlib]');
  const preview = $('[data-preview]');
  if (form) {
    const f = form.elements;
    const inEl = f.checkin, outEl = f.checkout;

    /* Default stay: the next Friday to Sunday at least two days away */
    const today = new Date();
    const toFri = ((5 - today.getDay() + 7) % 7) || 7;
    const fri = V.addDays(V.todayISO, toFri < 2 ? toFri + 7 : toFri);
    inEl.value = fri;
    outEl.value = V.addDays(fri, 2);

    const fmt = iso => {
      if (!iso) return '';
      return new Date(iso + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    };
    const nights = () => {
      if (!inEl.value || !outEl.value) return 0;
      return Math.round((new Date(outEl.value + 'T00:00') - new Date(inEl.value + 'T00:00')) / 864e5);
    };
    const val = name => (f[name].value || '').trim();

    /* The message as a list of parts: plain strings, or [value, placeholder] */
    const parts = () => {
      const n = nights();
      const g = parseInt(val('guests'), 10) || 0;
      const list = [
        'Hello! My name is ', [val('name'), 'your name'], ', and I’d love to stay in the ', [val('room'), 'room'],
        ' from ', [fmt(inEl.value), 'check-in'], ' to ', [fmt(outEl.value), 'check-out'],
        n > 0 ? ` (${n} night${n > 1 ? 's' : ''})` : '',
        ' for ', [g ? String(g) : '', 'how many'], g === 1 ? ' guest.' : ' guests.',
        '\nYou can reach me at ', [val('reach'), 'phone or email'], '.'
      ];
      if (val('extra')) list.push('\nOne more thing: ', [val('extra'), '']);
      return list;
    };
    const message = () => parts().map(p => (Array.isArray(p) ? (p[0] || p[1]) : p)).join('');

    let popTimer;
    const render = () => {
      if (!preview) return;
      preview.textContent = '';
      parts().forEach(p => {
        if (!Array.isArray(p)) { preview.appendChild(document.createTextNode(p)); return; }
        const s = document.createElement('span');
        s.className = p[0] ? 'fill' : 'gap';
        s.textContent = p[0] || p[1];
        preview.appendChild(s);
      });
      preview.classList.remove('is-pop');
      clearTimeout(popTimer);
      popTimer = setTimeout(() => { void preview.offsetWidth; preview.classList.add('is-pop'); }, 120);
    };

    /* Blanks grow with their text where the browser can't do it natively */
    const autosize = !CSS.supports('field-sizing', 'content');
    let mirror;
    const fit = input => {
      if (!autosize || input.type === 'date' || input.tagName === 'SELECT' || input.type === 'number') return;
      if (!mirror) {
        mirror = document.createElement('span');
        mirror.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:-9999px;top:0';
        document.body.appendChild(mirror);
      }
      const cs = getComputedStyle(input);
      mirror.style.font = cs.font;
      mirror.style.letterSpacing = cs.letterSpacing;
      mirror.textContent = input.value || input.placeholder || ' ';
      input.style.width = Math.ceil(mirror.getBoundingClientRect().width + parseFloat(cs.paddingLeft) * 2 + 4) + 'px';
    };

    V.linkDates(inEl, outEl, render);
    $$('input, select', form).forEach(el => {
      fit(el);
      el.addEventListener('input', () => { el.closest('.ml').classList.remove('is-bad'); fit(el); render(); });
      el.addEventListener('change', render);
    });
    V.fontsReady.then(() => $$('input', form).forEach(fit));
    render();

    const check = () => {
      const bad = [];
      const flag = (el, ok) => { el.closest('.ml').classList.toggle('is-bad', !ok); if (!ok) bad.push(el); };
      const reach = val('reach');
      const g = parseInt(val('guests'), 10);
      flag(f.name, val('name').length > 1);
      flag(inEl, !!inEl.value && inEl.value >= V.todayISO);
      flag(outEl, !!outEl.value && outEl.value > inEl.value);
      flag(f.guests, g >= 1 && g <= 8);
      flag(f.reach, /@.+\./.test(reach) || reach.replace(/\D/g, '').length >= 7);
      return bad;
    };

    form.addEventListener('submit', e => {
      e.preventDefault();
      const bad = check();
      if (bad.length) {
        bad[0].focus();
        V.toast(bad.length === 1 ? 'Please complete the highlighted blank' : 'Please complete the highlighted blanks');
        return;
      }
      const text = message();
      const via = e.submitter && e.submitter.value === 'email' ? 'email' : 'whatsapp';
      if (via === 'email') {
        const subject = `Stay enquiry: ${val('room')}, ${fmt(inEl.value)} to ${fmt(outEl.value)}`;
        location.href = `mailto:${V.CONFIG.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
      } else {
        window.open(V.waLink(text), '_blank', 'noopener');
      }
      V.toast(via === 'email' ? 'Opening your email app…' : 'Opening WhatsApp…');
    });
  }

  /* ======================================================================
     ROUTE — choose a starting point; the road draws itself on the map
     (distances and times are approximate)
     ====================================================================== */
  const ROUTES = {
    mumbai: {
      mode: 'By road', title: 'From Mumbai', places: ['mumbai'],
      stats: [['Distance', '~120 km'], ['Drive', '2.5 – 3 h']],
      steps: [
        'Head north-east out of the city on the Mumbai–Nashik Highway, past Thane and Bhiwandi.',
        'Climb the Kasara Ghat, with the valley opening up beside you.',
        'Take the Igatpuri exit at the top of the ghat. We are a short drive from town.'
      ],
      tip: 'Leave early on weekends to beat the traffic out of the city.'
    },
    pune: {
      mode: 'By road', title: 'From Pune', places: ['pune'],
      stats: [['Distance', '~230 km'], ['Drive', '4.5 – 5 h']],
      steps: [
        'Head north on the Pune–Nashik Highway through Chakan, Narayangaon and Sangamner.',
        'Near Sinnar, turn west on the road towards Ghoti.',
        'At Ghoti, join the Mumbai–Nashik Highway for the last few kilometres to Igatpuri.'
      ],
      tip: 'Plan a breakfast stop on the way; the drive is longer than the map suggests.'
    },
    nashik: {
      mode: 'By road', title: 'From Nashik', places: ['nashik'],
      stats: [['Distance', '~45 km'], ['Drive', 'About 1 h']],
      steps: [
        'Take the Mumbai–Nashik Highway south-west out of the city.',
        'Pass Ghoti, with the Sahyadri ranges rising ahead.',
        'Follow the signs for Igatpuri. We are a short drive from town.'
      ],
      tip: 'An easy hop, perfect for a last-minute weekend away.'
    },
    train: {
      mode: 'By rail', title: 'To Igatpuri station', places: ['mumbai'],
      stats: [['From Mumbai CSMT', '~135 km'], ['Journey', '2.5 – 3.5 h']],
      steps: [
        'Many long-distance trains from Mumbai CSMT and Dadar towards Nashik stop at Igatpuri.',
        'Or take a suburban local train to Kasara, then a short taxi ride up the ghat.',
        'Share your train details when you book and we will help you plan the last stretch.'
      ],
      tip: 'The climb up the ghat, through tunnels and past monsoon waterfalls, is a highlight of the trip.'
    },
    air: {
      mode: 'By air', title: 'Fly in', places: ['mumbai', 'ozar'],
      stats: [['Nashik (Ozar)', '~70 km'], ['Mumbai airport', '~130 km']],
      steps: [
        'Mumbai airport has the most flights; from there it is about a 3-hour drive up the Mumbai–Nashik Highway.',
        'Nashik’s Ozar airport is closer, with fewer domestic flights.',
        'Take a taxi from either airport, or ask us and we will help you arrange one.'
      ],
      tip: 'Landing late? Tell us your arrival time when you book.'
    }
  };

  const route = $('[data-route]');
  if (route) {
    const tabs = $$('[data-route-tab]', route);
    const panel = $('#route-panel', route);
    const paths = $$('[data-path]', route);
    const places = $$('[data-place]', route);
    const dot = $('[data-map-dot]', route);
    const el = {
      mode: $('[data-r-mode]', panel), title: $('[data-r-title]', panel), stats: $('[data-r-stats]', panel),
      steps: $('[data-r-steps]', panel), tip: $('[data-r-tip]', panel)
    };
    ['mode', 'title', 'stats', 'steps', 'tip'].forEach((k, i) => { el[k].setAttribute('data-swap', ''); el[k].style.setProperty('--d', i); });
    paths.forEach(p => p.style.setProperty('--len', Math.ceil(p.getTotalLength()) + 1));

    let current = 'mumbai';
    let shown = false;
    let dotPath = null, dotStart = 0, dotRaf = 0, inView = false;

    /* Numbers in the stats count up from zero */
    const countUp = (dd, text) => {
      const nums = text.match(/\d+(\.\d+)?/g);
      if (!nums || reduce) { dd.textContent = text; return; }
      const t0 = performance.now();
      const tick = now => {
        const p = easeOut(clamp((now - t0) / 900));
        let i = 0;
        dd.textContent = text.replace(/\d+(\.\d+)?/g, m => {
          const dec = (m.split('.')[1] || '').length;
          i++;
          return (parseFloat(m) * p).toFixed(dec);
        });
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const fill = key => {
      const r = ROUTES[key];
      el.mode.textContent = r.mode;
      el.title.textContent = r.title;
      el.stats.textContent = '';
      r.stats.forEach(([k, v]) => {
        const div = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = k;
        div.append(dt, dd);
        el.stats.appendChild(div);
        countUp(dd, v);
      });
      el.steps.textContent = '';
      r.steps.forEach(s => { const li = document.createElement('li'); li.textContent = s; el.steps.appendChild(li); });
      el.tip.textContent = r.tip;
    };

    /* The traveller dot runs along the active route, rests, then goes again */
    const runDot = now => {
      dotRaf = 0;
      if (!dotPath || !inView || reduce) return;
      const first = dotStart.first;
      const travel = first ? 1700 : 2800, hold = 1200;
      let e = now - dotStart.t;
      if (e > travel + hold) { dotStart = { t: now, first: false }; e = 0; }
      const p = easeInOut(clamp(e / (first ? 1700 : 2800)));
      const len = dotPath.getTotalLength();
      const pt = dotPath.getPointAtLength(len * p);
      dot.setAttribute('cx', pt.x.toFixed(1));
      dot.setAttribute('cy', pt.y.toFixed(1));
      dot.classList.toggle('is-on', e < travel + hold * .6);
      dotRaf = requestAnimationFrame(runDot);
    };
    const kickDot = () => { if (!dotRaf && inView && !reduce) dotRaf = requestAnimationFrame(runDot); };

    const showMap = key => {
      paths.forEach(p => p.classList.remove('is-on'));
      places.forEach(p => p.classList.toggle('is-on', ROUTES[key].places.includes(p.dataset.place)));
      const on = paths.filter(p => p.dataset.path === key);
      requestAnimationFrame(() => requestAnimationFrame(() => on.forEach(p => p.classList.add('is-on'))));
      dotPath = on[0] || null;
      dotStart = { t: performance.now() + 60, first: true };
      dot.classList.remove('is-on');
      kickDot();
    };

    let swapTimer;
    const select = (key, focus) => {
      if (!ROUTES[key]) return;
      tabs.forEach(t => {
        const on = t.dataset.routeTab === key;
        t.setAttribute('aria-selected', on);
        t.classList.toggle('is-on', on);
        t.tabIndex = on ? 0 : -1;
        if (on) {
          panel.setAttribute('aria-labelledby', t.id);
          if (focus) t.focus();
          if (t.scrollIntoView && t.parentElement.scrollWidth > t.parentElement.clientWidth) {
            t.parentElement.scrollTo({ left: t.offsetLeft - 24, behavior: reduce ? 'auto' : 'smooth' });
          }
        }
      });
      if (key === current && shown) return;
      current = key;
      showMap(key);
      clearTimeout(swapTimer);
      if (reduce) { fill(key); return; }
      panel.classList.add('is-out');
      swapTimer = setTimeout(() => { fill(key); panel.classList.remove('is-out'); }, 230);
    };

    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t.dataset.routeTab));
      t.addEventListener('keydown', e => {
        let n = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') n = 0;
        else if (e.key === 'End') n = tabs.length - 1;
        if (n === null) return;
        e.preventDefault();
        select(tabs[n].dataset.routeTab, true);
      });
    });

    /* The first route draws itself when the map scrolls into view */
    const map = $('.map', route);
    if (hasIO) {
      new IntersectionObserver(([e]) => {
        inView = e.isIntersecting;
        if (inView && !shown) { shown = true; showMap(current); }
        else if (inView) kickDot();
      }, { threshold: .25 }).observe(map);
    } else {
      inView = true; shown = true; showMap(current);
    }
  }

  /* ======================================================================
     MAP — Google Maps loads only when asked for (no third-party request
     until then).
     TODO: replace the query with the property's exact address or Place ID.
     ====================================================================== */
  const gmap = $('[data-gmap]');
  const loadBtn = gmap && $('[data-gmap-load]', gmap);
  if (gmap && loadBtn) {
    loadBtn.addEventListener('click', () => {
      if ($('iframe', gmap)) return;
      const frame = document.createElement('iframe');
      frame.title = 'Map showing Igatpuri, Maharashtra';
      frame.src = 'https://www.google.com/maps?q=' + encodeURIComponent('Igatpuri, Maharashtra 422403') + '&z=12&output=embed';
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.allowFullscreen = true;
      const live = () => {
        if (gmap.classList.contains('is-live')) return;
        gmap.classList.add('is-live');
        setTimeout(() => { $('.gmap__cover', gmap).hidden = true; frame.focus(); }, 650);
      };
      frame.addEventListener('load', live, { once: true });
      setTimeout(live, 4000);
      gmap.appendChild(frame);
      loadBtn.disabled = true;
      loadBtn.lastChild.textContent = 'Loading map…';
    });
  }
})();
