// STACK gate: the name, Connect and Enter, and a live tape. Enter plays the fold-and-dive, then opens the site.
'use strict';
(() => {
  const body = document.body, enter = $('#enter'), tape = $('#gtape');
  requestAnimationFrame(() => requestAnimationFrame(() => body.classList.add('in')));

  // six live prices along the bottom
  const item = (a, p) => `<span class="gi"><i style="background:${a.color}"></i><b>${a.k}</b><span class="num" data-gp="${a.k}">${p ? usd(p.usd) : '—'}</span><span class="num ${cls(p && p.ch)}">${p ? pct(p.ch) : ''}</span></span>`;
  let last = null;
  const paint = px => {
    const row = ASSETS.map(a => item(a, px && px[a.k])).join('');
    tape.innerHTML = `<div class="gt">${row}${row}</div>`;
    if (last && px) for (const a of ASSETS) if (last[a.k] && px[a.k] && last[a.k].usd !== px[a.k].usd) $$(`[data-gp="${a.k}"]`).forEach(e => e.classList.add(px[a.k].usd > last[a.k].usd ? 'tk-up' : 'tk-dn'));
    if (px) last = px;
  };
  paint(null);
  const load = f => prices(f).then(paint).catch(() => { });
  load(); setInterval(() => { if (!document.hidden) load(true); }, 20000);

  // Enter: fold the cards, dive, flash, open the site (which lifts a curtain on arrival)
  let going = false;
  const go = e => {
    if (e) e.preventDefault();
    if (going) return; going = true;
    const href = enter.getAttribute('href') || '/home';
    try { sessionStorage.setItem('stack:gate', '1'); } catch (er) { }
    const open = () => { location.href = href; };
    body.classList.add('leaving');
    if (RM) return open();
    if (!window.__gate || !window.__gate.exit) { setTimeout(() => body.classList.add('flash'), 250); setTimeout(open, 750); return; }
    window.__gate.exit(() => body.classList.add('flash')).then(open);
    setTimeout(open, 2600);
  };
  enter.addEventListener('click', go);
  addEventListener('keydown', e => {
    if (e.key !== 'Enter' || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('a, button, input')) return;
    const p = $('#wpick'); if (p && !p.hidden) return;
    go(e);
  });
  // coming back with the back button: start fresh, not on a black frame
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
})();
