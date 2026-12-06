// STACK home: nav and scroll motion, live tape, markets, basket, split, depth, tokens, Solana live, the card
'use strict';
(() => {
  const go = () => document.body.classList.add('ready');
  (document.fonts && document.fonts.ready ? Promise.race([document.fonts.ready, sleep(900)]) : sleep(100)).then(() => requestAnimationFrame(go));
  const fmtTime = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const visible = (el, cb, margin = '200px') => { if (!('IntersectionObserver' in window)) return cb(true); new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: margin }).observe(el); };

  // ------------------------------------------------ nav: every section, the one you're in, how far down you are
  const nav = $('#nav'), prog = $('#prog'), links = $$('#nav .lk[data-s]');
  const secs = links.map(l => document.getElementById(l.dataset.s)).filter(Boolean);
  const sheet = $('#sheet'), menuBtn = $('#menuBtn');
  const openSheet = on => { menuBtn.setAttribute('aria-expanded', on ? 'true' : 'false'); if (on) { sheet.hidden = false; requestAnimationFrame(() => sheet.classList.add('on')); } else { sheet.classList.remove('on'); setTimeout(() => { sheet.hidden = true; }, 250); } };
  menuBtn.addEventListener('click', () => openSheet(sheet.hidden));
  sheet.addEventListener('click', e => { if (e.target.closest('a')) openSheet(false); });

  // ------------------------------------------------ scroll-linked motion, one rAF per frame
  const kins = $$('.kin .kt'), how = $('#how'), track = $('#htrack'), hprog = $('#hprog'), panels = $$('.hp');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const y = scrollY, H = document.documentElement.scrollHeight - innerHeight;
    prog.style.transform = `scaleX(${H > 0 ? clamp(y / H, 0, 1) : 0})`;
    let cur = null; for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top < innerHeight * 0.45 && r.bottom > innerHeight * 0.45) cur = s.id; }
    links.forEach(l => l.classList.toggle('on', l.dataset.s === cur));
    if (!RM) for (const k of kins) { const r = k.parentElement.getBoundingClientRect(); if (r.bottom < -200 || r.top > innerHeight + 200) continue; k.style.setProperty('--x', `${((r.top - innerHeight) * (+k.dataset.speed || 0.3)).toFixed(1)}px`); }
    if (how && track) {
      const r = how.getBoundingClientRect(), total = how.offsetHeight - innerHeight, p = clamp(-r.top / Math.max(1, total), 0, 1);
      const max = Math.max(0, track.scrollWidth - innerWidth);
      track.style.transform = `translateX(${-max * p}px)`; hprog.style.transform = `scaleX(${p})`;
      panels.forEach(pn => { const b = pn.getBoundingClientRect(); if (b.left < innerWidth * 0.92 && b.right > 0) pn.classList.add('vis'); });
    }
  }
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll); onScroll();

  // ------------------------------------------------ the pointer leaves a soft light; headlines rise word by word
  const glow = $('#glow');
  if (glow && !RM && matchMedia('(hover: hover)').matches) {
    let gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy;
    addEventListener('pointermove', e => { tx = e.clientX; ty = e.clientY; glow.style.opacity = 1; }, { passive: true });
    const loop = () => { gx += (tx - gx) * 0.12; gy += (ty - gy) * 0.12; glow.style.transform = `translate(${gx}px,${gy}px)`; requestAnimationFrame(loop); }; loop();
  }
  $$('.words').forEach(h => { const t = h.textContent.trim().split(/\s+/); h.innerHTML = t.map((w, i) => `<span class="w" style="transition-delay:${(i * 0.06).toFixed(2)}s">${esc(w)}</span>`).join(' '); });
  reveal();

  // ------------------------------------------------ live prices: tape, basket, split
  const tape = $('#tape'), dot = $('#liveDot');
  let last = null;
  const tapeHTML = px => ASSETS.map(a => { const p = px && px[a.k]; return `<span class="it" style="color:${a.color}"><i></i><b style="color:#f2efe9">${a.k}</b><span class="p num" data-tp="${a.k}">${p ? usd(p.usd) : '—'}</span><span class="num ${cls(p && p.ch)}">${p ? pct(p.ch) : ''}</span></span>`; }).join('');
  function paint(px) {
    tape.innerHTML = tapeHTML(px) + tapeHTML(px);
    if (last) for (const a of ASSETS) if (last[a.k] && px[a.k] && last[a.k].usd !== px[a.k].usd) $$(`[data-tp="${a.k}"]`).forEach(e => { e.classList.add('flash'); });
    last = px;
  }
  async function loadPrices(force) {
    try { const px = await prices(force); dot.classList.remove('off'); $('#liveLbl').textContent = 'LIVE'; paint(px); basket(); split(); markets(); }
    catch (e) { dot.classList.add('off'); $('#liveLbl').textContent = 'OFFLINE'; if (!last) tape.innerHTML = tapeHTML(null) + tapeHTML(null); }
  }
  loadPrices(); setInterval(() => { if (!document.hidden) loadPrices(true); }, 20000);

  // ------------------------------------------------ 01 markets: deep stats from Jupiter's token API
  const mk = $('#mkts'); let tf = 'stats24h';
  const TFL = { stats5m: '5m', stats1h: '1h', stats6h: '6h', stats24h: '24h' };
  mk.innerHTML = ASSETS.map((a, i) => `<article class="mk rv d${(i % 3) + 1}" style="--c:${a.color}" data-k="${a.k}">
    <div class="hd"><span class="t"><i></i>${a.k}</span><small>${esc(a.name)} · ${esc(a.tok)}</small></div>
    <div class="pr"><b class="num" data-p>—</b><span class="num" data-c></span></div>
    <div class="press"><div class="lb"><span data-bl>Buys</span><span data-sl>Sells</span></div><div class="br"><i class="b" data-b style="flex-basis:50%"></i><i class="s" data-s style="flex-basis:50%"></i></div></div>
    <div class="gr"><div><small>Market cap</small><b class="num" data-mc>—</b></div><div><small>Holders</small><b class="num" data-ho>—</b></div>
      <div><small data-vl>Volume 24h</small><b class="num" data-vo>—</b></div><div><small data-tl>Traders 24h</small><b class="num" data-tr>—</b></div>
      <div><small>Liquidity</small><b class="num" data-lq>—</b></div><div><small data-nl>Net buyers 24h</small><b class="num" data-nb>—</b></div></div>
    <div class="org"><span>Organic score</span><span class="ob"><i data-os></i></span><b class="num" data-ov>—</b></div></article>`).join('');
  reveal(mk);
  function markets() {
    const tk = TK.data, px = PX.data;
    for (const a of ASSETS) {
      const el = mk.querySelector(`[data-k="${a.k}"]`), t = tk && tk[a.k], p = px && px[a.k], st = t && t[tf];
      const price = p ? p.usd : t ? t.usdPrice : null;
      countTo(el.querySelector('[data-p]'), price, v => usd(v));
      const ch = st ? st.priceChange : tf === 'stats24h' && p ? p.ch : null, c = el.querySelector('[data-c]');
      c.textContent = ch == null ? '' : pct(ch) + ' · ' + TFL[tf]; c.className = 'num ' + cls(ch);
      if (!t) continue;
      const bv = st ? st.buyVolume || 0 : 0, sv = st ? st.sellVolume || 0 : 0, tot = bv + sv;
      el.querySelector('[data-b]').style.flexBasis = (tot ? bv / tot * 100 : 50).toFixed(1) + '%'; el.querySelector('[data-s]').style.flexBasis = (tot ? sv / tot * 100 : 50).toFixed(1) + '%';
      el.querySelector('[data-bl]').textContent = 'Buys ' + (st ? num(st.numBuys) : '—'); el.querySelector('[data-sl]').textContent = (st ? num(st.numSells) : '—') + ' sells';
      el.querySelector('[data-mc]').textContent = big(t.mcap); el.querySelector('[data-ho]').textContent = num(t.holderCount);
      el.querySelector('[data-vl]').textContent = 'Volume ' + TFL[tf]; el.querySelector('[data-vo]').textContent = st ? big(tot) : '—';
      el.querySelector('[data-tl]').textContent = 'Traders ' + TFL[tf]; el.querySelector('[data-tr]').textContent = st ? num(st.numTraders) : '—';
      el.querySelector('[data-lq]').textContent = big(t.liquidity);
      el.querySelector('[data-nl]').textContent = 'Net buyers ' + TFL[tf]; el.querySelector('[data-nb]').textContent = st && st.numNetBuyers != null ? num(st.numNetBuyers) : '—';
      el.querySelector('[data-os]').style.width = (t.organicScore || 0) + '%'; el.querySelector('[data-ov]').textContent = t.organicScore != null ? Math.round(t.organicScore) : '—';
    }
    const ms = $('#mktState'); ms.textContent = tk ? 'Updated ' + fmtTime() + ' · source: Jupiter token and price APIs' : 'Loading market data…';
  }
  async function loadTokens(force) { try { await tokens(force); markets(); basket(); tokTable(); } catch (e) { $('#mktState').innerHTML = 'Market stats are unreachable right now. Prices above still update.'; } }
  loadTokens(); setInterval(() => { if (!document.hidden) loadTokens(true); }, 60000);
  $('#tfs').addEventListener('click', e => { const b = e.target.closest('button[data-tf]'); if (!b) return; tf = b.dataset.tf; $$('#tfs button').forEach(x => x.classList.toggle('on', x === b)); markets(); });

  // ------------------------------------------------ 02 the basket ring, over any timeframe
  const C = 2 * Math.PI * 80, segs = $('#segs');
  segs.innerHTML = ASSETS.map(a => `<circle class="seg" cx="100" cy="100" r="80" stroke="${a.color}" data-k="${a.k}" stroke-dasharray="0 ${C}"/>`).join('');
  let preset = getPreset(), btf = 'stats24h';
  function basket() {
    const P = PRESETS[preset], w = P.w, px = PX.data, tk = TK.data;
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.p === preset));
    const on = $(`#tabs button[data-p="${preset}"]`), bg = $('#pillbg'); if (on) { bg.style.left = on.offsetLeft + 'px'; bg.style.width = on.offsetWidth + 'px'; }
    let start = 0;
    for (const a of ASSETS) { const c = segs.querySelector(`[data-k="${a.k}"]`), len = (w[a.k] || 0) / 100 * C, g = len > 0 ? 1.6 : 0;
      c.setAttribute('stroke-dasharray', `${Math.max(0, len - g)} ${C}`); c.setAttribute('stroke-dashoffset', String(-start)); start += len; }
    const chOf = a => { const st = tk && tk[a.k] && tk[a.k][btf]; if (st && st.priceChange != null) return st.priceChange; return btf === 'stats24h' && px && px[a.k] ? px[a.k].ch : null; };
    $('#legend').innerHTML = ASSETS.map(a => { const c = chOf(a); return `<div class="row" style="--c:${a.color}"><span class="a"><i></i>${a.k}</span><span class="bar"><b data-w="${w[a.k] || 0}"></b></span><span class="w num">${w[a.k] || 0}%</span><span class="c num ${cls(c)}">${pct(c)}</span></div>`; }).join('');
    requestAnimationFrame(() => $$('#legend .bar b').forEach(b => { b.style.width = b.dataset.w + '%'; }));
    $('#bname').textContent = P.name; $('#btfl').textContent = 'Last ' + TFL[btf];
    $('#pnote').textContent = P.note + ' The right column is each asset\'s own move over the same window.';
    let ch = tk ? basketMoveTF(w, tk, btf) : null; if (ch == null && btf === 'stats24h') ch = basketChange(w, px);
    const el = $('#bchg'); if (ch == null) { el.textContent = '—'; el.className = 'num'; } else { el.className = 'num ' + cls(ch); countTo(el, ch, v => pct(v)); }
  }
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b) return; preset = b.dataset.p; setPreset(preset); basket(); split(); });
  $('#btfs').addEventListener('click', e => { const b = e.target.closest('button[data-tf]'); if (!b) return; btf = b.dataset.tf; $$('#btfs button').forEach(x => x.classList.toggle('on', x === b)); basket(); });
  addEventListener('resize', () => basket()); basket();

  // ------------------------------------------------ 03 split any amount, with real quotes and their routes
  const amtEl = $('#amt'), slices = $('#slices'), qst = $('#qst'), getq = $('#getq');
  let amount = 100, qrun = 0;
  slices.innerHTML = ASSETS.map(a => `<div class="slice" style="--c:${a.color}" data-k="${a.k}"><div class="k"><span><i></i>${a.k}</span><em data-w></em></div>
    <div class="o num" data-o>—</div><div class="u num" data-u></div><div class="q" data-q></div><span class="fill"></span></div>`).join('');
  function split() {
    const w = PRESETS[preset].w, px = PX.data;
    for (const a of ASSETS) {
      const s = slices.querySelector(`[data-k="${a.k}"]`), x = w[a.k] || 0, part = amount * x / 100, p = px && px[a.k];
      s.classList.toggle('zero', !x); s.querySelector('[data-w]').textContent = x + '%';
      s.querySelector('[data-o]').textContent = p && x ? amt(part / p.usd, a.k) + ' ' + a.k : x ? '—' : 'none';
      s.querySelector('[data-u]').textContent = x ? usd(part) + ' at ' + (p ? usd(p.usd) : '—') : 'not in this mix';
      s.querySelector('[data-q]').textContent = ''; s.querySelector('.fill').style.width = x ? Math.max(6, x * 2.2) + '%' : '0';
    }
    qst.innerHTML = 'Prices are live. Quotes come straight from Jupiter.'; getq.disabled = !(amount >= 1);
  }
  const hops = q => (q.routePlan || []).map(p => `${esc(p.swapInfo && p.swapInfo.label || '?')}${p.percent && p.percent < 100 ? ' ' + p.percent + '%' : ''}`).join(' → ');
  const setAmt = v => { amount = clamp(+v || 0, 0, 1e6); $$('#chips button').forEach(b => b.classList.toggle('on', +b.dataset.v === amount && !amtEl.value)); split(); };
  amtEl.addEventListener('input', () => { amtEl.value = amtEl.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 9); setAmt(amtEl.value === '' ? 100 : amtEl.value); });
  $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; amtEl.value = ''; amtEl.placeholder = b.dataset.v; setAmt(b.dataset.v); });
  getq.addEventListener('click', async () => {
    const run = ++qrun, w = PRESETS[preset].w, usdc = BY.USDC, t0 = performance.now();
    getq.disabled = true; qst.innerHTML = 'Asking Jupiter for live routes…';
    const jobs = ASSETS.filter(a => (w[a.k] || 0) > 0).map(async a => {
      const s = slices.querySelector(`[data-k="${a.k}"]`), q = s.querySelector('[data-q]'), part = amount * w[a.k] / 100;
      if (a.k === 'USDC') { q.innerHTML = 'Stays as <b>USDC</b>, no swap'; return 'hold'; }
      q.textContent = 'quoting…';
      try { const r = await quote(usdc.mint, a.mint, Math.round(part * 1e6)); if (run !== qrun) return;
        const out = +r.outAmount / 10 ** a.dec, imp = +r.priceImpactPct * 100;
        s.querySelector('[data-o]').textContent = amt(out, a.k) + ' ' + a.k;
        q.innerHTML = `<b>${hops(r)}</b> · impact ${imp < 0.01 ? '<0.01' : imp.toFixed(2)}% · ${r._ms} ms`; return routeLabel(r); }
      catch (e) { if (run === qrun) q.textContent = 'No route right now'; return null; }
    });
    const res = await Promise.all(jobs); if (run !== qrun) return;
    const ok = res.filter(x => x && x !== 'hold'), ms = Math.round(performance.now() - t0);
    qst.innerHTML = ok.length ? `<b>${ok.length} live routes</b> in ${(ms / 1000).toFixed(1)}s for ${usd(amount)}, starting from USDC.` : 'Jupiter didn\'t answer. Try again in a moment.';
    if (ok.length) $('#flowLbl').textContent = [...new Set(ok.join(' → ').split(' → '))].slice(0, 3).join(' · ');
    getq.disabled = false;
  });
  split();

  // ------------------------------------------------ 04 depth: price impact from $100 to $100,000, live
  const SIZES = [100, 1000, 10000, 100000], dg = $('#depthGrid'), dst = $('#dst'), drun = $('#drun');
  const DA = ASSETS.filter(a => a.k !== 'USDC');
  dg.innerHTML = `<div class="dr h"><div>Buy with USDC</div>${SIZES.map(s => `<div>${s >= 1000 ? '$' + s / 1000 + 'K' : '$' + s}</div>`).join('')}</div>` +
    DA.map(a => `<div class="dr" style="--c:${a.color}" data-k="${a.k}"><div class="a"><i></i>${a.k}</div>${SIZES.map(s => `<div class="dc wait" data-s="${s}"><b>…</b><span></span><span class="bar"><i></i></span></div>`).join('')}</div>`).join('');
  let drunning = false, ddone = false;
  async function depth() {
    if (drunning) return; drunning = true; drun.disabled = true; const t0 = performance.now(); let n = 0, ok = 0;
    $$('.dc', dg).forEach(c => { c.className = 'dc wait'; c.querySelector('b').textContent = '…'; c.querySelector('span').textContent = ''; c.querySelector('.bar i').style.width = '0'; });
    dst.textContent = 'Asking Jupiter for 20 live quotes…';
    const jobs = []; for (const a of DA) for (const s of SIZES) jobs.push({ a, s });
    const worker = async () => { while (jobs.length) { const { a, s } = jobs.shift(), c = dg.querySelector(`[data-k="${a.k}"] [data-s="${s}"]`);
      try { const r = await quote(BY.USDC.mint, a.mint, s * 1e6, 100), imp = Math.max(0, +r.priceImpactPct * 100), hp = (r.routePlan || []).length;
        c.className = 'dc ' + (imp < 0.1 ? 'g' : imp < 1 ? 'y' : 'r'); c.querySelector('b').textContent = imp < 0.01 ? '<0.01%' : imp.toFixed(2) + '%';
        c.querySelector('span').textContent = hp + (hp === 1 ? ' pool' : ' pools') + ' · ' + routeLabel(r).split(' → ')[0];
        c.querySelector('.bar i').style.width = Math.min(100, 8 + Math.log10(1 + imp * 100) * 40) + '%'; ok++; }
      catch (e) { c.className = 'dc n'; c.querySelector('b').textContent = 'no route'; c.querySelector('span').textContent = 'too large for the pools'; }
      n++; dst.textContent = `${n} of 20 quotes…`; } };
    await Promise.all([worker(), worker(), worker()]);
    dst.textContent = `${ok} of 20 live quotes in ${((performance.now() - t0) / 1000).toFixed(1)}s · ${fmtTime()} · green under 0.1%, amber under 1%`;
    drunning = false; drun.disabled = false; ddone = true;
  }
  visible($('#depth'), v => { if (v && !ddone) depth(); }, '0px');
  drun.addEventListener('click', depth);

  // ------------------------------------------------ 05 under the hood: tokens and their on-chain controls
  function tokTable() {
    const tk = TK.data, el = $('#ttable'); if (!el) return;
    const yes = (on, txt) => on ? `<span class="warn">${txt}</span>` : `<span class="ok">none</span>`;
    el.innerHTML = `<div class="tr h"><div>Asset</div><div>Token</div><div>Issuer</div><div>Program</div><div>Holders</div><div>Supply</div><div>Top 10</div><div>Can mint</div><div>Can freeze</div></div>` +
      ASSETS.map(a => { const t = tk && tk[a.k], au = t && t.audit || {};
        const canMint = a.k !== 'SOL' && !au.mintAuthorityDisabled && !!(t && t.mintAuthority), canFreeze = a.k !== 'SOL' && !au.freezeAuthorityDisabled && !!(t && t.freezeAuthority);
        return `<div class="tr" style="--c:${a.color}"><div class="a"><i></i>${a.k}</div><div><button class="cp" data-cp="${a.mint}" title="Copy mint address">${esc(a.tok)} · ${short(a.mint)}</button></div><div>${esc(ISSUER[a.k])}</div><div>${a.t22 ? 'Token-2022' : 'SPL Token'}</div>
          <div class="num">${t ? num(t.holderCount) : '—'}</div><div class="num">${t ? num(t.circSupply) : '—'}</div><div class="num">${au.topHoldersPercentage != null ? au.topHoldersPercentage.toFixed(1) + '%' : '—'}</div>
          <div>${a.k === 'SOL' ? '<span class="ok">protocol</span>' : t ? yes(canMint, 'issuer') : '—'}</div><div>${a.k === 'SOL' ? '<span class="ok">none</span>' : t ? yes(canFreeze, 'issuer') : '—'}</div></div>`; }).join('');
  }
  $('#ttable').addEventListener('click', async e => { const b = e.target.closest('[data-cp]'); if (!b) return; try { await navigator.clipboard.writeText(b.dataset.cp); toast('Mint address copied'); } catch (er) { toast(b.dataset.cp); } });
  tokTable();

  // ------------------------------------------------ 08 Solana, live from a node
  let solOn = false, slotT = null, slow = null, lastSlot = 0;
  const slotEl = $('#slot');
  async function slotTick() { try { const s = await rpc('getSlot', [{ commitment: 'confirmed' }]); if (s && s !== lastSlot) { slotEl.textContent = Number(s).toLocaleString('en-US'); slotEl.classList.add('tick'); setTimeout(() => slotEl.classList.remove('tick'), 300); lastSlot = s; } $('#solState').textContent = 'Live · ' + fmtTime(); } catch (e) { $('#solState').textContent = 'The Solana node isn\'t answering right now.'; } }
  async function solSlow() {
    try { const ps = await rpc('getRecentPerformanceSamples', [5]); const tps = ps.map(p => p.numTransactions / p.samplePeriodSecs), avg = tps.reduce((x, y) => x + y, 0) / (tps.length || 1);
      countTo($('#tps'), avg, v => Math.round(v).toLocaleString('en-US')); const mx = Math.max(...tps, 1);
      $('#tbars').innerHTML = tps.slice().reverse().map(t => `<i style="height:${Math.max(6, t / mx * 100).toFixed(0)}%"></i>`).join(''); } catch (e) { }
    try { const ei = await rpc('getEpochInfo', [{ commitment: 'confirmed' }]); const p = ei.slotIndex / ei.slotsInEpoch, left = (ei.slotsInEpoch - ei.slotIndex) * 0.4;
      $('#epoch').textContent = ei.epoch; $('#ering').style.strokeDasharray = `${(p * 2 * Math.PI * 50).toFixed(1)} 400`;
      $('#eleft').textContent = (p * 100).toFixed(1) + '% done · about ' + (left > 86400 ? (left / 86400).toFixed(1) + ' days' : Math.round(left / 3600) + ' h') + ' left'; } catch (e) { }
    try { const fs = await rpc('getRecentPrioritizationFees', [[]]); const v = fs.map(f => f.prioritizationFee).filter(x => x > 0).sort((a, b) => a - b);
      $('#pfee').textContent = v.length ? Number(v[Math.floor(v.length / 2)]).toLocaleString('en-US') : '0'; $('#pfeeN').textContent = `micro-lamports per compute unit · median of ${v.length} paying slots out of ${fs.length}`; } catch (e) { }
  }
  visible($('#solana'), v => {
    if (v && !solOn) { solOn = true; slotTick(); solSlow(); slotT = setInterval(() => { if (!document.hidden) slotTick(); }, 1600); slow = setInterval(() => { if (!document.hidden) solSlow(); }, 30000); }
    else if (!v && solOn) { solOn = false; clearInterval(slotT); clearInterval(slow); }
  });

  // ------------------------------------------------ 07 the card follows the pointer
  const card = $('#mcard');
  if (card && !RM) {
    card.addEventListener('pointermove', e => { const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', ((x - 0.5) * 22).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((0.5 - y) * 16).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); card.style.setProperty('--my', (y * 100).toFixed(1) + '%'); });
    card.addEventListener('pointerleave', () => { card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg'); });
    const cur = $$('#mcur span'); let i = 0;
    setInterval(() => { if (document.hidden) return; cur.forEach((s, j) => s.classList.toggle('hi', j === i)); i = (i + 1) % cur.length; }, 1300);
  }
})();

// ================================================ v3: pulse, routes, holders, hero parallax
(() => {
  const fmtT = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  // ------------------------------------------------ pulse: the six markets in the last 24 hours, one number per scroll step
  const sec = $('#pulse');
  if (sec) {
    const pns = $$('.pn', sec), list = $('#plist'), bar = $('#pbar'), pbg = $('.pbg', sec), keys = ['vol', 'trades', 'traders', 'holders', 'mcap'];
    const FMT = { vol: v => big(v), trades: v => num(v), traders: v => num(v), holders: v => num(v), mcap: v => big(v) };
    list.innerHTML = ASSETS.map(a => `<div class="pi" style="--c:${a.color}" data-k="${a.k}"><b><i></i>${a.k}</b><span data-v>—</span></div>`).join('');
    let D = null, cur = -1;
    const compute = () => { const tk = TK.data; if (!tk) return null; const tot = { vol: 0, trades: 0, traders: 0, holders: 0, mcap: 0 }, per = {};
      for (const a of ASSETS) { const t = tk[a.k]; if (!t) continue; const s = t.stats24h || {}, v = (s.buyVolume || 0) + (s.sellVolume || 0), tr = (s.numBuys || 0) + (s.numSells || 0);
        per[a.k] = { vol: v, trades: tr, traders: s.numTraders || 0, holders: t.holderCount || 0, mcap: t.mcap || 0 }; for (const k of keys) tot[k] += per[a.k][k]; }
      return { tot, per }; };
    const show = (i, force) => {
      if (i === cur && !force) return; cur = i;
      pns.forEach((p, j) => { p.classList.toggle('on', j === i); p.classList.toggle('out', j < i); });
      if (!D) return;
      const k = keys[i], el = pns[i].querySelector('b'); el.dataset.v = 0; countTo(el, D.tot[k], FMT[k], 1100);
      const vals = ASSETS.map(a => D.per[a.k] ? D.per[a.k][k] : 0), mx = Math.max(...vals, 1);
      ASSETS.forEach((a, j) => { const e = list.querySelector(`[data-k="${a.k}"]`); e.querySelector('[data-v]').textContent = FMT[k](vals[j]); e.classList.toggle('hot', vals[j] >= mx * 0.2); });
    };
    const onS = () => { const r = sec.getBoundingClientRect(), total = sec.offsetHeight - innerHeight, p = clamp(-r.top / Math.max(1, total), 0, 1);
      bar.style.transform = `scaleX(${p})`; pbg.style.setProperty('--px', (18 + p * 64).toFixed(1) + '%');
      if (r.bottom > 0 && r.top < innerHeight) show(Math.min(4, Math.floor(p * 5))); };
    addEventListener('scroll', () => requestAnimationFrame(onS), { passive: true });
    const fill = () => { D = compute(); if (D) { $('#pfn').textContent = 'Live from Jupiter\'s token API · ' + fmtT() + ' · trader and holder counts are added up per market'; show(Math.max(0, cur), true); } };
    addEventListener('stack:tokens', fill); if (TK.data) fill(); onS();
  }

  // ------------------------------------------------ routes: draw the exact path of a live Jupiter quote
  const rsvg = $('#rsvg');
  if (rsvg) {
    const A = ASSETS.filter(a => a.k !== 'USDC'), SZ = [100, 1000, 10000, 100000], NAMES = { Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT' };
    let ra = 'SOL', rs = 100000, run = 0, traced = false;
    $('#rA').innerHTML = A.map(a => `<button data-a="${a.k}" class="${a.k === ra ? 'on' : ''}">${a.k}</button>`).join('');
    $('#rS').innerHTML = SZ.map(s => `<button data-s="${s}" class="${s === rs ? 'on' : ''}">${s >= 1000 ? '$' + s / 1000 + 'K' : '$' + s}</button>`).join('');
    const nm = m => NAMES[m] || (BYMINT[m] ? (BYMINT[m].k === 'GOLD' ? 'GLDx' : BYMINT[m].k) : m.slice(0, 4) + '…');
    const draw = (q, a) => {
      const usdc = BY.USDC.mint, hops = q.routePlan || [], at = { [usdc]: 1 }, dep = { [usdc]: 0 }, edges = [];
      for (const h of hops) { const si = h.swapInfo || {}, i = si.inputMint || usdc, o = si.outputMint || a.mint, f = (at[i] || 0) * (h.percent == null ? 100 : h.percent) / 100;
        edges.push({ i, o, f, l: si.label || 'pool', pct: h.percent == null ? 100 : h.percent }); at[o] = (at[o] || 0) + f; dep[o] = Math.max(dep[o] || 0, (dep[i] || 0) + 1); }
      const D = Math.max(1, ...Object.values(dep)); dep[a.mint] = D;
      const cols = {}; for (const [m, d] of Object.entries(dep)) (cols[d] = cols[d] || []).push(m);
      const pos = {}, NW = 170, NH = 58;
      for (let d = 0; d <= D; d++) { const ms = cols[d] || [], x = 90 + d * (820 / D); ms.forEach((m, k) => { pos[m] = { x, y: 236 + (k - (ms.length - 1) / 2) * 110 }; }); }
      const pairN = {}, out = +q.outAmount / 10 ** a.dec;
      let h = `<defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#f3d491"/><stop offset="1" stop-color="#d9b26a"/></linearGradient></defs>`;
      for (const e of edges) { const A0 = pos[e.i], B0 = pos[e.o]; if (!A0 || !B0) continue; const key = e.i + e.o, n = pairN[key] = (pairN[key] || 0) + 1, sameN = edges.filter(x => x.i + x.o === key).length, off = (n - 1 - (sameN - 1) / 2) * 22;
        const skip = (dep[e.o] || 0) - (dep[e.i] || 0) > 1, w = (2 + e.f * 26).toFixed(1);
        let x1 = A0.x + NW / 2, y1 = A0.y + off, x2 = B0.x - NW / 2, y2 = B0.y + off, mx = (x1 + x2) / 2, ly = (y1 + y2) / 2 - 8, d;
        if (skip) { const arc = 120 + (n - 1) * 34; x1 = A0.x; y1 = A0.y - NH / 2; x2 = B0.x; y2 = B0.y - NH / 2; mx = (x1 + x2) / 2; ly = Math.min(y1, y2) - arc * 0.75 - 6;
          d = `M${x1} ${y1} C${x1} ${y1 - arc} ${x2} ${y2 - arc} ${x2} ${y2}`; }
        else d = `M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`;
        h += `<path class="edge" d="${d}" stroke-width="${w}"/><path class="edge f" d="${d}" stroke-width="${Math.max(1.5, e.f * 8).toFixed(1)}"/>`;
        h += `<text class="el bgt" x="${mx}" y="${ly}" text-anchor="middle">${esc(e.l)} · ${e.pct}%</text><text class="el" x="${mx}" y="${ly}" text-anchor="middle">${esc(e.l)} · ${e.pct}%</text>`; }
      for (const [m, p] of Object.entries(pos)) { const end = m === a.mint, start = m === usdc;
        const sub = start ? usd(rs, 0) + ' in' : end ? amt(out, a.k) + ' ' + a.k + ' out' : Math.round((at[m] || 0) * 100) + '% passes here';
        h += `<g class="node ${end ? 'end' : ''}"><rect x="${p.x - NW / 2}" y="${p.y - NH / 2}" width="${NW}" height="${NH}" rx="14"/><text x="${p.x}" y="${p.y - 3}" text-anchor="middle">${esc(nm(m))}</text><text class="s" x="${p.x}" y="${p.y + 16}" text-anchor="middle">${esc(sub)}</text></g>`; }
      rsvg.innerHTML = h;
    };
    const trace = async () => {
      const id = ++run, a = BY[ra]; traced = true;
      rsvg.innerHTML = `<text class="wait" x="500" y="190" text-anchor="middle">Asking Jupiter for the route…</text>`;
      try { const q = await quote(BY.USDC.mint, a.mint, rs * 1e6, 100); if (id !== run) return; draw(q, a);
        const imp = +q.priceImpactPct * 100, pools = (q.routePlan || []).length, mids = new Set((q.routePlan || []).map(h => h.swapInfo && h.swapInfo.outputMint).filter(m => m && m !== a.mint));
        $('#rsum').innerHTML = `<div><small>You'd get</small><b class="num">${amt(+q.outAmount / 10 ** a.dec, a.k)} ${a.k}</b></div><div><small>Price impact</small><b class="num ${imp < 0.1 ? 'up' : imp < 1 ? '' : 'down'}">${imp < 0.01 ? '<0.01' : imp.toFixed(2)}%</b></div>
          <div><small>Pools used</small><b class="num">${pools}${mids.size ? ' · via ' + [...mids].map(nm).join(', ') : ''}</b></div><div><small>Quote time</small><b class="num">${q._ms} ms · ${fmtT()}</b></div>`; }
      catch (e) { if (id !== run) return; rsvg.innerHTML = `<text class="wait" x="500" y="190" text-anchor="middle">No route at this size right now. The pools are too small for it.</text>`; $('#rsum').innerHTML = ''; }
    };
    $('#rA').addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; ra = b.dataset.a; $$('#rA button').forEach(x => x.classList.toggle('on', x === b)); trace(); });
    $('#rS').addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (!b) return; rs = +b.dataset.s; $$('#rS button').forEach(x => x.classList.toggle('on', x === b)); trace(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { if (es[0].isIntersecting && !traced) trace(); }).observe(rsvg); else trace();
  }

  // ------------------------------------------------ holders: bubbles sized by holder accounts, bars by market value on Solana
  const bub = $('#bub'), mcb = $('#mcb');
  if (bub) {
    let nodes = [], shown = false;
    const render = () => {
      const tk = TK.data; if (!tk) return;
      const caps = ASSETS.map(a => ({ a, v: (tk[a.k] && tk[a.k].mcap) || 0 })).sort((x, y) => y.v - x.v), pos = caps.map(c => c.v).filter(v => v > 0);
      const lmin = Math.log10(Math.min(...pos)) - 0.6, lmax = Math.log10(Math.max(...pos));
      mcb.innerHTML = caps.map(c => `<div class="r" style="--c:${c.a.color}"><b><i></i>${c.a.k}</b><span class="t"><i data-w="${c.v ? ((Math.log10(c.v) - lmin) / (lmax - lmin) * 100).toFixed(1) : 0}"></i></span><span class="v num">${big(c.v)}</span></div>`).join('');
      const W = bub.clientWidth || 400, maxH = Math.max(...ASSETS.map(a => (tk[a.k] && tk[a.k].holderCount) || 0), 1);
      nodes = ASSETS.map((a, i) => { const h = (tk[a.k] && tk[a.k].holderCount) || 0; return { a, h, r: Math.max(W * 0.06, Math.sqrt(h / maxH) * W * 0.25), x: W / 2 + Math.cos(i * 1.7) * W * 0.18, y: W / 2 + Math.sin(i * 1.7) * W * 0.18, ph: i * 1.3 }; });
      for (let it = 0; it < 400; it++) {
        for (const n of nodes) { n.x += (W / 2 - n.x) * 0.015; n.y += (W / 2 - n.y) * 0.015; }
        for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const A = nodes[i], B = nodes[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, m = A.r + B.r + 8; if (d < m) { const k = (m - d) / d / 2; A.x -= dx * k; A.y -= dy * k; B.x += dx * k; B.y += dy * k; } }
        for (const n of nodes) { n.x = clamp(n.x, n.r + 4, W - n.r - 4); n.y = clamp(n.y, n.r + 4, W - n.r - 4); }
      }
      bub.innerHTML = nodes.map((n, i) => `<div class="b ${n.r < W * 0.085 ? 'sm' : ''}" style="--c:${n.a.color};left:${(n.x - n.r).toFixed(1)}px;top:${(n.y - n.r).toFixed(1)}px;width:${(2 * n.r).toFixed(1)}px;height:${(2 * n.r).toFixed(1)}px;transition-delay:${(i * 0.09).toFixed(2)}s"><b>${n.a.k}</b><span>${num(n.h)}</span></div>`).join('');
      if (shown) requestAnimationFrame(() => $$('i[data-w]', mcb).forEach(e => { e.style.width = e.dataset.w + '%'; }));
    };
    if ('IntersectionObserver' in window) new IntersectionObserver(es => { if (es[0].isIntersecting && !shown) { shown = true; bub.classList.add('vis'); $$('i[data-w]', mcb).forEach(e => { e.style.width = e.dataset.w + '%'; }); } }, { threshold: 0.2 }).observe(bub);
    else { shown = true; bub.classList.add('vis'); }
    addEventListener('stack:tokens', render); if (TK.data) render();
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 200); });
    if (!RM) { const t0 = performance.now(); const float = now => { requestAnimationFrame(float); if (!shown || document.hidden) return; const t = (now - t0) / 1000;
      $$('.b', bub).forEach((b, i) => { b.style.translate = `${(Math.sin(t * 0.6 + i * 1.3) * 5).toFixed(1)}px ${(Math.cos(t * 0.5 + i * 0.9) * 6).toFixed(1)}px`; }); }; requestAnimationFrame(float); }
  }

  // ------------------------------------------------ the hero copy drifts up and fades as you leave it
  const copy = $('.hero .copy');
  if (copy && !RM) addEventListener('scroll', () => { const y = scrollY; if (y > innerHeight * 1.2) return; copy.style.transform = `translateY(${(y * 0.28).toFixed(1)}px)`; copy.style.opacity = String(clamp(1 - y / (innerHeight * 0.75), 0, 1)); }, { passive: true });
})();
