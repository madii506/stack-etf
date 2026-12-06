// STACK motion layer: gold dust, decoding labels, big section numbers, lines that draw, staggered entrances,
// tilting cards with a light streak, rolling nav links, a cursor ring, price ticks and a stack that rises letter by letter.
'use strict';
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = innerWidth < 760;
  const io = (els, cb, opt) => { if (!('IntersectionObserver' in window)) return els.forEach(e => cb(e)); const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cb(e.target); o.unobserve(e.target); } }), opt || { threshold: .15 }); els.forEach(e => o.observe(e)); };

  // ------------------------------------------------ gold dust drifting over the page, moving against the scroll
  const dc = $('#dust');
  if (dc && !RM) {
    const x = dc.getContext('2d'), D = Math.min(devicePixelRatio || 1, 2), N = small ? 30 : 66, P = [];
    let W = 0, H = 0; const size = () => { W = innerWidth; H = innerHeight; dc.width = W * D; dc.height = H * D; };
    size(); addEventListener('resize', size);
    for (let i = 0; i < N; i++) P.push({ x: Math.random(), y: Math.random(), z: .25 + Math.random() * .75, r: .5 + Math.random() * 1.2, s: .3 + Math.random() * .9, ph: Math.random() * 6.28 });
    let ly = scrollY, last = 0, on = !document.hidden;
    const tick = now => {
      if (!on) return; requestAnimationFrame(tick);
      if (now - last < 33) return; const dt = Math.min(.1, (now - last) / 1000); last = now;
      const dy = scrollY - ly; ly = scrollY;
      x.clearRect(0, 0, dc.width, dc.height); x.fillStyle = '#f3d491';
      for (const p of P) {
        p.y -= p.s * .03 * dt * p.z + dy / H * p.z * .55; p.x += Math.sin(now / 2600 + p.ph) * .00015;
        if (p.y < -.02) p.y += 1.04; else if (p.y > 1.02) p.y -= 1.04; if (p.x < 0) p.x += 1; else if (p.x > 1) p.x -= 1;
        x.globalAlpha = (.14 + .55 * Math.pow(Math.abs(Math.sin(now / 1500 * p.s + p.ph)), 3)) * p.z;
        x.beginPath(); x.arc(p.x * W * D, p.y * H * D, p.r * p.z * D * 1.5, 0, 6.283); x.fill();
      }
    };
    document.addEventListener('visibilitychange', () => { on = !document.hidden; if (on) requestAnimationFrame(tick); });
    requestAnimationFrame(tick);
  }

  // ------------------------------------------------ section labels decode from random glyphs when they come into view
  const GLY = '$€₿◆#%&0123456789ABCDEFGHJKLMNPRSTUVWXYZ';
  const decode = el => {
    if (RM || el.dataset.dc) return; el.dataset.dc = '1';
    const txt = el.textContent, ch = [...txt], dur = 520 + ch.length * 22, t0 = performance.now();
    const at = ch.map((c, i) => (i / ch.length) * dur * .7 + Math.random() * dur * .3);
    const step = now => { const e = now - t0; let out = '', done = true;
      ch.forEach((c, i) => { if (c === ' ' || c === '—' || e >= at[i]) out += c; else { done = false; out += GLY[(Math.random() * GLY.length) | 0]; } });
      el.textContent = done ? txt : out; if (!done) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  io($$('.band .eyebrow, .how .eyebrow, .pulse .eyebrow'), decode, { threshold: .6 });

  // ------------------------------------------------ a big outlined number behind every numbered section, on its own parallax
  const nums = [];
  $$('section.band').forEach(sec => { const eb = $('.eyebrow', sec), m = eb && /^(\d{2})\s/.exec(eb.textContent.trim()); if (!m) return;
    const b = document.createElement('span'); b.className = 'bignum'; b.setAttribute('aria-hidden', 'true'); b.textContent = m[1]; sec.prepend(b); nums.push(b); });
  // a gold line draws across the top of each section as it arrives
  io($$('section.band'), el => el.classList.add('inview'), { threshold: .05 });

  // ------------------------------------------------ rows and tiles that JS fills in pop in one after another, once
  const STG = ['#legend', '#slices', '#depthGrid', '#ttable', '#mcb', '#plist'];
  STG.map(s => $(s)).filter(Boolean).forEach(box => {
    box.classList.add('stg');
    const number = () => [...box.children].forEach((c, i) => c.style.setProperty('--i', Math.min(i, 16)));
    number(); const mo = new MutationObserver(number); mo.observe(box, { childList: true });
    io([box], () => { number(); box.classList.add('stg-on');
      const finish = () => setTimeout(() => { box.classList.add('stg-done'); mo.disconnect(); }, 1900);
      if (box.children.length) finish(); else { const w = new MutationObserver(() => { if (box.children.length) { w.disconnect(); finish(); } }); w.observe(box, { childList: true }); }
    }, { threshold: .08 });
  });

  // ------------------------------------------------ cards tilt toward the pointer with a light streak across them
  if (fine && !RM) {
    let cur = null;
    const SEL = '.mk, .keys .k, .solg > div, .six > *, .hp';
    const reset = () => { if (cur) { cur.style.transform = ''; cur.classList.remove('tlt'); cur = null; } };
    addEventListener('pointermove', e => {
      const el = e.target.closest ? e.target.closest(SEL) : null;
      if (cur && cur !== el) reset(); if (!el) return; cur = el; el.classList.add('tlt');
      const r = el.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      el.style.transform = `perspective(900px) rotateX(${((.5 - py) * 6).toFixed(2)}deg) rotateY(${((px - .5) * 8).toFixed(2)}deg) translateY(-4px)`;
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
    }, { passive: true });
    document.addEventListener('pointerleave', reset);
    addEventListener('scroll', reset, { passive: true });
  }

  // ------------------------------------------------ nav links roll over on hover
  $$('.nav .lk:not(.menu), .sheet a').forEach(a => { const t = a.textContent.trim(); a.innerHTML = `<span class="roll"><span>${esc(t)}</span><span aria-hidden="true">${esc(t)}</span></span>`; });

  // ------------------------------------------------ a ring that follows the pointer and opens up over anything you can press
  const ring = $('#cring');
  if (ring && fine && !RM) {
    let x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y, k = 0, tk = 0;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; tk = e.target.closest && e.target.closest('a, button, input, select, label, .mk, .keys .k, [data-k]') ? 1 : 0; ring.classList.add('on'); }, { passive: true });
    document.addEventListener('pointerleave', () => ring.classList.remove('on'));
    addEventListener('pointerdown', () => ring.classList.add('down')); addEventListener('pointerup', () => ring.classList.remove('down'));
    const loop = () => { x += (tx - x) * .22; y += (ty - y) * .22; k += (tk - k) * .16; ring.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${(1 + k * .95).toFixed(3)})`; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ------------------------------------------------ prices tick green or red when they move
  const mk = $('#mkts');
  if (mk) { const prev = new WeakMap();
    new MutationObserver(ms => { for (const m of ms) { const n = m.target.nodeType === 1 ? m.target : m.target.parentElement; const el = n && n.closest && n.closest('[data-p]'); if (!el) continue;
      const v = parseFloat(el.textContent.replace(/[^0-9.]/g, '')), o = prev.get(el); prev.set(el, v);
      if (o != null && isFinite(v) && isFinite(o) && v !== o) { el.classList.remove('tk-up', 'tk-dn'); void el.offsetWidth; el.classList.add(v > o ? 'tk-up' : 'tk-dn'); } } })
      .observe(mk, { subtree: true, childList: true, characterData: true }); }

  // ------------------------------------------------ the closing stack rises letter by letter
  const lw = $('.end .lock span');
  if (lw) lw.innerHTML = [...lw.textContent].map((c, i) => `<i class="ch" style="--d:${120 + i * 70}ms">${esc(c)}</i>`).join('');

  // ------------------------------------------------ scroll speed: bands lean, numbers drift
  if (!RM) {
    const kins = $$('.kin'); let ly = scrollY, v = 0, sv = null;
    const loop = () => {
      const d = scrollY - ly; ly = scrollY; v += (clamp(d * .4, -13, 13) - v) * .1;
      const s = v.toFixed(2); if (s !== sv) { sv = s; kins.forEach(k => k.style.setProperty('--vel', s)); }
      for (const b of nums) { const r = b.parentElement.getBoundingClientRect(); if (r.bottom < -100 || r.top > innerHeight + 100) continue; b.style.transform = `translate3d(0,${((r.top - innerHeight * .3) * -.16).toFixed(1)}px,0)`; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
})();
