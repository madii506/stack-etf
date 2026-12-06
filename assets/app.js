// STACK app: your balance as a basket. Stack into it, rebalance it, send from it. Every transaction is signed in your wallet.
'use strict';
(() => {
  const gate = $('#gate'), dash = $('#dash');
  const RESERVE_SOL = 0.02, SLIP = 75, MIN_USD = 5;
  let H = null, preset = getPreset(), busy = false, owner = null;

  // ------------------------------------------------ before connecting: live prices and the card
  function glive() {
    const px = PX.data;
    $('#glive').innerHTML = ASSETS.map(a => { const p = px && px[a.k]; return `<div class="g" style="--c:${a.color}"><b><i></i>${a.k}</b><div class="v num">${p ? usd(p.usd) : '—'}</div><div class="num ${cls(p && p.ch)}">${p ? pct(p.ch) : '—'}</div></div>`; }).join('');
  }
  const loadPx = force => prices(force).then(() => { glive(); if (H) render(); }).catch(() => { glive(); });
  loadPx(); setInterval(() => { if (!document.hidden) loadPx(true); }, 20000);
  const gc = $('#gcard');
  if (gc && !RM) gc.addEventListener('pointermove', e => { const r = gc.getBoundingClientRect(); gc.style.setProperty('--mx', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%'); gc.style.setProperty('--my', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%'); });

  // ------------------------------------------------ connect / disconnect
  addEventListener('stack:wallet', e => { if (e.detail) open(); else shut(); });
  function open() { owner = WAL.acct.address; gate.hidden = true; dash.hidden = false; reveal(dash); load(); }
  function shut() { owner = null; H = null; gate.hidden = false; dash.hidden = true; }
  $('#copyAddr').addEventListener('click', async () => { try { await navigator.clipboard.writeText(owner); toast('Address copied'); } catch (e) { toast(owner); } });
  $('#refresh').addEventListener('click', () => load());

  async function load() {
    if (!owner) return;
    $('#copyAddr').textContent = short(owner); $('#scanAddr').href = 'https://solscan.io/account/' + owner;
    $('#hstate').textContent = 'reading your wallet…';
    try { const [h] = await Promise.all([holdings(owner), prices(true)]); H = h; render();
      $('#hstate').textContent = 'updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { $('#hstate').textContent = 'Could not read the wallet right now.'; toast(e.message || 'RPC unavailable'); }
    activity();
  }
  const values = () => { const px = PX.data || {}, v = {}; let tot = 0; for (const a of ASSETS) { const p = px[a.k]; v[a.k] = H && p ? H[a.k] * p.usd : 0; tot += v[a.k]; } return { v, tot }; };

  // ------------------------------------------------ the dashboard
  function render() {
    if (!H) return;
    const px = PX.data || {}, w = PRESETS[preset].w, { v, tot } = values();
    countTo($('#tv'), tot, x => usd(x, 2));
    let ch = 0, ok = true; for (const a of ASSETS) if (v[a.k] > 0) { const p = px[a.k]; if (!p || p.ch == null) ok = false; else ch += v[a.k] * p.ch; }
    const tc = $('#tch'); if (tot > 0 && ok) { tc.textContent = pct(ch / tot); tc.className = 'num ' + cls(ch); } else { tc.textContent = '—'; tc.className = 'num'; }
    $('#barNow').innerHTML = tot > 0 ? ASSETS.filter(a => v[a.k] > 0).map(a => `<i style="--c:${a.color};flex:0 0 calc(${(v[a.k] / tot * 100).toFixed(2)}% - 2px)" title="${a.k}"></i>`).join('') : '';
    $('#barTgt').innerHTML = ASSETS.filter(a => w[a.k] > 0).map(a => `<i style="--c:${a.color};flex:0 0 calc(${w[a.k]}% - 2px)" title="${a.k} ${w[a.k]}%"></i>`).join('');
    $$('#ptabs button').forEach(b => b.classList.toggle('on', b.dataset.p === preset));
    const on = $(`#ptabs button[data-p="${preset}"]`), bg = $('#ptabs .pillbg'); if (on && bg) { bg.style.left = on.offsetLeft + 'px'; bg.style.width = on.offsetWidth + 'px'; }
    $('#htable').innerHTML = `<div class="hr h"><span>Asset</span><span class="r">Amount</span><span class="r hm">Value</span><span class="r">Now</span><span class="r">Target</span><span class="r hm">Drift</span></div>` +
      ASSETS.map(a => { const now = tot > 0 ? v[a.k] / tot * 100 : 0, tg = w[a.k] || 0, dr = now - tg;
        return `<div class="hr" style="--c:${a.color}"><span class="a"><i></i>${a.k}</span><span class="r num ${H[a.k] ? '' : 'dim'}">${amt(H[a.k], a.k)}</span><span class="r num hm ${v[a.k] ? '' : 'dim'}">${usd(v[a.k], 2)}</span><span class="r num">${now.toFixed(0)}%</span><span class="r num dim">${tg}%</span><span class="r num hm ${tot > 0 && Math.abs(dr) >= 2 ? (dr > 0 ? 'up' : 'down') : 'dim'}">${tot > 0 ? (dr > 0 ? '+' : dr < 0 ? '−' : '') + Math.abs(dr).toFixed(0) + ' pt' : '—'}</span></div>`; }).join('');
    stackPlan(); rebalPlan(); sendUI();
  }
  $('#ptabs').addEventListener('click', e => { const b = e.target.closest('button[data-p]'); if (!b || busy) return; preset = b.dataset.p; setPreset(preset); render(); });
  addEventListener('resize', () => { if (H) render(); });

  // ------------------------------------------------ action tabs
  $('#atabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b || busy) return;
    $$('#atabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.abody').forEach(x => { x.hidden = x.dataset.b !== b.dataset.t; }); });
  const lock = on => { busy = on; $$('#sGo,#rGo,#dGo,#sMax,#dMax').forEach(b => { b.disabled = on || b.dataset.off === '1'; }); };
  const logLine = (el, html, cls2) => { const d = document.createElement('div'); d.innerHTML = html; if (cls2) d.className = cls2; el.appendChild(d); return d; };

  // sign several transactions with one approval when the wallet allows it; send and confirm them one after another
  async function signRun(txs, onStep) {
    const g = WAL.cur && WAL.cur.features['solana:signTransaction'];
    if (g && txs.length > 1) {
      const outs = await g.signTransaction(...txs.map(t => ({ account: WAL.acct, chain: 'solana:mainnet', transaction: t })));
      for (let i = 0; i < outs.length; i++) { const sig = await rpc('sendTransaction', [bytesToB64(outs[i].signedTransaction), { encoding: 'base64', skipPreflight: false, maxRetries: 3 }]); onStep(i, sig, 'sent'); onStep(i, sig, await confirm(sig) ? 'ok' : 'slow'); }
      return;
    }
    for (let i = 0; i < txs.length; i++) { const sig = await signAndSend(txs[i]); onStep(i, sig, 'sent'); onStep(i, sig, await confirm(sig) ? 'ok' : 'slow'); }
  }
  const stepText = (st, sig) => st === 'ok' ? `✓ confirmed · <a href="${solscan(sig)}" target="_blank" rel="noopener">view</a>` : st === 'slow' ? `sent, still confirming · <a href="${solscan(sig)}" target="_blank" rel="noopener">view</a>` : 'sent…';

  // ------------------------------------------------ stack: SOL or USDC in, the basket out
  const sAmt = $('#sAmt'); let sTok = 'USDC';
  const sAvail = () => !H ? 0 : sTok === 'SOL' ? Math.max(0, H.SOL - RESERVE_SOL) : H.USDC;
  $('#sTok').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || busy) return; sTok = b.dataset.k; $$('#sTok button').forEach(x => x.classList.toggle('on', x === b)); stackPlan(); });
  $('#sMax').addEventListener('click', () => { if (!H) return; sAmt.value = String(Math.floor(sAvail() * 1e6) / 1e6); stackPlan(); });
  sAmt.addEventListener('input', () => { sAmt.value = sAmt.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 14); stackPlan(); });
  function stackPlan() {
    if (!H) return;
    const px = PX.data || {}, w = PRESETS[preset].w, a = +sAmt.value || 0, p = px[sTok], usdIn = p ? a * p.usd : 0, go = $('#sGo');
    $('#sBal').textContent = 'Balance ' + amt(H[sTok], sTok) + ' ' + sTok + (sTok === 'SOL' ? ' (0.02 kept for fees)' : '');
    $('#sPlan').innerHTML = a > 0 ? ASSETS.filter(x => w[x.k] > 0).map(x => { const part = usdIn * w[x.k] / 100, q = px[x.k];
      return `<div class="pl" style="--c:${x.color}"><span class="a"><i></i>${x.k} · ${w[x.k]}%</span><span class="num">${x.k === sTok ? 'stays as ' + sTok : q ? '≈ ' + amt(part / q.usd, x.k) + ' ' + x.k : '—'}</span><span class="q num">${usd(part, 2)}</span></div>`; }).join('') : '';
    let err = '';
    if (a > sAvail() + 1e-9) err = 'More than your balance'; else if (a > 0 && usdIn < MIN_USD) err = `Minimum is ${usd(MIN_USD, 0)}`;
    go.dataset.off = (!a || err) ? '1' : '0'; go.disabled = busy || go.dataset.off === '1';
    go.textContent = err || (a ? `Stack ${usd(usdIn, 2)} into ${PRESETS[preset].name}` : 'Enter an amount');
  }
  $('#sGo').addEventListener('click', async () => {
    if (busy || !H) return;
    const inA = BY[sTok], a = +sAmt.value, w = PRESETS[preset].w, log = $('#sLog'); log.innerHTML = '';
    const legs = ASSETS.filter(x => w[x.k] > 0 && x.k !== sTok).map(x => ({ to: x, raw: Math.floor(a * w[x.k] / 100 * 10 ** inA.dec) })).filter(l => l.raw > 0);
    lock(true);
    try {
      const head = logLine(log, 'Getting fresh quotes from Jupiter…');
      for (const l of legs) { l.q = await quote(inA.mint, l.to.mint, l.raw, SLIP); l.tx = await swapTx(l.q, owner); }
      head.textContent = `${legs.length} swaps ready. Approve them in your wallet.`;
      const rows = legs.map(l => logLine(log, `${l.to.k}: ${amt(+l.q.outAmount / 10 ** l.to.dec, l.to.k)} via ${esc(routeLabel(l.q))} · waiting`));
      await signRun(legs.map(l => l.tx), (i, sig, st) => { rows[i].innerHTML = `${legs[i].to.k}: ${amt(+legs[i].q.outAmount / 10 ** legs[i].to.dec, legs[i].to.k)} · ${stepText(st, sig)}`; });
      logLine(log, 'Done. Your balance is updated below.', 'up'); toast('Stacked'); sAmt.value = '';
    } catch (e) { logLine(log, /reject|cancel|denied/i.test(e.message || '') ? 'Cancelled in your wallet. Nothing was sent.' : 'Stopped: ' + esc(e.message || 'something failed'), 'down'); }
    lock(false); await load();
  });

  // ------------------------------------------------ rebalance: overweight to USDC, then USDC to underweight
  let RB = null;
  function rebalPlan() {
    if (!H) return;
    const px = PX.data || {}, w = PRESETS[preset].w, { v, tot } = values(), go = $('#rGo'), el = $('#rPlan');
    RB = null;
    if (tot < MIN_USD) { el.innerHTML = `<div class="empty">Nothing to rebalance yet. Stack first.</div>`; go.dataset.off = '1'; go.disabled = true; go.textContent = 'Rebalance'; return; }
    const thr = Math.max(1, tot * 0.02), sells = [], buys = [];
    for (const a of ASSETS) {
      if (a.k === 'USDC' || !px[a.k]) continue;
      const d = tot * (w[a.k] || 0) / 100 - v[a.k];
      if (d < -thr) { let out = -d; if (a.k === 'SOL') out = Math.min(out, Math.max(0, H.SOL - RESERVE_SOL) * px.SOL.usd); if (out >= 1) sells.push({ a, usd: out }); }
      else if (d > thr) buys.push({ a, usd: d });
    }
    const usdcAfter = v.USDC + sells.reduce((s, x) => s + x.usd, 0), budget = Math.max(0, usdcAfter - tot * (w.USDC || 0) / 100 * 0.98), want = buys.reduce((s, x) => s + x.usd, 0);
    if (want > budget && want > 0) buys.forEach(b => { b.usd *= budget / want; });
    const bs = buys.filter(b => b.usd >= 1);
    if (!sells.length && !bs.length) { el.innerHTML = `<div class="empty">You're within 2 points of the ${PRESETS[preset].name} mix. Nothing to do.</div>`; go.dataset.off = '1'; go.disabled = true; go.textContent = 'Balanced'; return; }
    RB = { sells, buys: bs };
    el.innerHTML = sells.map(s => `<div class="pl" style="--c:${s.a.color}"><span class="a"><i></i>Sell ${s.a.k}</span><span class="num">${amt(s.usd / px[s.a.k].usd, s.a.k)} ${s.a.k} → USDC</span><span class="q num">${usd(s.usd, 2)}</span></div>`).join('') +
      bs.map(b => `<div class="pl" style="--c:${b.a.color}"><span class="a"><i></i>Buy ${b.a.k}</span><span class="num">USDC → ≈ ${amt(b.usd / px[b.a.k].usd, b.a.k)} ${b.a.k}</span><span class="q num">${usd(b.usd, 2)}</span></div>`).join('');
    go.dataset.off = '0'; go.disabled = busy; go.textContent = `Rebalance to ${PRESETS[preset].name}`;
  }
  $('#rGo').addEventListener('click', async () => {
    if (busy || !RB) return;
    const log = $('#rLog'), px = PX.data, usdc = BY.USDC; log.innerHTML = ''; lock(true);
    try {
      if (RB.sells.length) {
        const head = logLine(log, 'Step 1 of 2: quoting the sells…');
        const legs = [];
        for (const s of RB.sells) { const uiQty = s.usd / px[s.a.k].usd, uiHeld = H[s.a.k], rawHeld = H.raw[s.a.k];
          const raw = s.a.k === 'SOL' ? BigInt(Math.floor(uiQty * 1e9)) : uiHeld > 0 ? rawHeld * BigInt(Math.floor(Math.min(1, uiQty / uiHeld) * 1e6)) / 1000000n : 0n;
          if (raw <= 0n) continue; const q = await quote(s.a.mint, usdc.mint, raw.toString(), SLIP); legs.push({ s, q, tx: await swapTx(q, owner) }); }
        head.textContent = `Step 1 of 2: ${legs.length} sells ready. Approve them in your wallet.`;
        const rows = legs.map(l => logLine(log, `Sell ${l.s.a.k} → ${usd(+l.q.outAmount / 1e6, 2)} USDC · waiting`));
        await signRun(legs.map(l => l.tx), (i, sig, st) => { rows[i].innerHTML = `Sell ${legs[i].s.a.k} → ${usd(+legs[i].q.outAmount / 1e6, 2)} USDC · ${stepText(st, sig)}`; });
        H = await holdings(owner);
      }
      if (RB.buys.length) {
        const head = logLine(log, 'Step 2 of 2: quoting the buys…'), legs = [];
        let left = Math.floor(H.USDC * 1e6);
        for (const b of RB.buys) { const raw = Math.min(left, Math.floor(b.usd / px.USDC.usd * 1e6)); if (raw < 1e6) continue; left -= raw;
          const q = await quote(usdc.mint, b.a.mint, raw, SLIP); legs.push({ b, q, tx: await swapTx(q, owner) }); }
        head.textContent = `Step 2 of 2: ${legs.length} buys ready. Approve them in your wallet.`;
        const rows = legs.map(l => logLine(log, `Buy ${l.b.a.k}: ${amt(+l.q.outAmount / 10 ** l.b.a.dec, l.b.a.k)} · waiting`));
        await signRun(legs.map(l => l.tx), (i, sig, st) => { rows[i].innerHTML = `Buy ${legs[i].b.a.k}: ${amt(+legs[i].q.outAmount / 10 ** legs[i].b.a.dec, legs[i].b.a.k)} · ${stepText(st, sig)}`; });
      }
      logLine(log, 'Rebalanced.', 'up'); toast('Rebalanced');
    } catch (e) { logLine(log, /reject|cancel|denied/i.test(e.message || '') ? 'Cancelled in your wallet.' : 'Stopped: ' + esc(e.message || 'something failed'), 'down'); }
    lock(false); await load();
  });

  // ------------------------------------------------ send any of the six
  const dAmt = $('#dAmt'), dTo = $('#dTo'); let dK = 'USDC';
  $('#dTok').innerHTML = ASSETS.map(a => `<button data-k="${a.k}" class="${a.k === dK ? 'on' : ''}">${a.k}</button>`).join('');
  $('#dTok').addEventListener('click', e => { const b = e.target.closest('button[data-k]'); if (!b || busy) return; dK = b.dataset.k; $$('#dTok button').forEach(x => x.classList.toggle('on', x === b)); sendUI(); });
  const dAvail = () => !H ? 0 : dK === 'SOL' ? Math.max(0, H.SOL - 0.003) : H[dK];
  $('#dMax').addEventListener('click', () => { if (!H) return; dAmt.value = String(dK === 'SOL' ? Math.floor(dAvail() * 1e6) / 1e6 : dAvail()); dAmt.dataset.max = '1'; sendUI(); });
  dAmt.addEventListener('input', () => { dAmt.value = dAmt.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1').slice(0, 18); dAmt.dataset.max = ''; sendUI(); });
  dTo.addEventListener('input', sendUI);
  function sendUI() {
    if (!H) return;
    const a = +dAmt.value || 0, to = dTo.value.trim(), go = $('#dGo'), px = PX.data || {};
    $('#dBal').textContent = 'Balance ' + amt(H[dK], dK) + ' ' + dK;
    let err = '';
    if (a > dAvail() + 1e-12) err = 'More than your balance'; else if (to && !isAddr(to)) err = 'That address isn\'t valid'; else if (to === owner) err = 'That\'s your own address';
    go.dataset.off = (!a || !to || err) ? '1' : '0'; go.disabled = busy || go.dataset.off === '1';
    go.textContent = err || (a && to ? `Send ${amt(a, dK)} ${dK}${px[dK] ? ' (' + usd(a * px[dK].usd, 2) + ')' : ''}` : 'Send');
  }
  $('#dGo').addEventListener('click', async () => {
    if (busy || !H) return;
    const W3 = window.solanaWeb3, a = BY[dK], qty = +dAmt.value, to = dTo.value.trim(), log = $('#dLog'); log.innerHTML = '';
    if (!W3) { toast('Wallet library did not load'); return; }
    lock(true);
    try {
      const { PublicKey, SystemProgram, Transaction, TransactionInstruction } = W3;
      const from = new PublicKey(owner), dest = new PublicKey(to);
      const bh = await rpc('getLatestBlockhash', [{ commitment: 'confirmed' }]);
      const tx = new Transaction({ feePayer: from, recentBlockhash: bh.value.blockhash });
      if (a.k === 'SOL') tx.add(SystemProgram.transfer({ fromPubkey: from, toPubkey: dest, lamports: Math.floor(qty * 1e9) }));
      else {
        const prog = new PublicKey(a.t22 ? TOKEN22 : TOKEN), mint = new PublicKey(a.mint), ATA = new PublicKey('ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL');
        const ata = o => PublicKey.findProgramAddressSync([o.toBuffer(), prog.toBuffer(), mint.toBuffer()], ATA)[0];
        const src = ata(from), dst = ata(dest);
        tx.add(new TransactionInstruction({ programId: ATA, data: Uint8Array.from([1]), keys: [
          { pubkey: from, isSigner: true, isWritable: true }, { pubkey: dst, isSigner: false, isWritable: true }, { pubkey: dest, isSigner: false, isWritable: false },
          { pubkey: mint, isSigner: false, isWritable: false }, { pubkey: SystemProgram.programId, isSigner: false, isWritable: false }, { pubkey: prog, isSigner: false, isWritable: false }] }));
        const raw = dAmt.dataset.max === '1' ? H.raw[a.k] : H[a.k] > 0 ? H.raw[a.k] * BigInt(Math.floor(Math.min(1, qty / H[a.k]) * 1e9)) / 1000000000n : 0n;
        if (raw <= 0n) throw new Error('Amount too small');
        const data = new Uint8Array(10); data[0] = 12; new DataView(data.buffer).setBigUint64(1, raw, true); data[9] = a.dec;
        tx.add(new TransactionInstruction({ programId: prog, data, keys: [
          { pubkey: src, isSigner: false, isWritable: true }, { pubkey: mint, isSigner: false, isWritable: false },
          { pubkey: dst, isSigner: false, isWritable: true }, { pubkey: from, isSigner: true, isWritable: false }] }));
      }
      const bytes = tx.serialize({ requireAllSignatures: false, verifySignatures: false });
      const row = logLine(log, 'Approve the send in your wallet…');
      const sig = await signAndSend(new Uint8Array(bytes));
      row.innerHTML = 'Sent · confirming…';
      row.innerHTML = `${amt(qty, a.k)} ${a.k} to ${short(to)} · ${stepText(await confirm(sig) ? 'ok' : 'slow', sig)}`;
      toast('Sent'); dAmt.value = ''; dAmt.dataset.max = '';
    } catch (e) { logLine(log, /reject|cancel|denied/i.test(e.message || '') ? 'Cancelled in your wallet. Nothing was sent.' : 'Stopped: ' + esc(e.message || 'something failed'), 'down'); }
    lock(false); await load();
  });

  // ------------------------------------------------ activity, straight from the chain
  async function activity() {
    const el = $('#acts'); if (!owner) return;
    try { const list = await rpc('getSignaturesForAddress', [owner, { limit: 8 }]);
      if (!list || !list.length) { el.innerHTML = '<div class="empty">No transactions yet.</div>'; return; }
      const ago = t => { if (!t) return ''; const s = Date.now() / 1000 - t; return s < 90 ? 'just now' : s < 5400 ? Math.round(s / 60) + ' min ago' : s < 129600 ? Math.round(s / 3600) + ' h ago' : Math.round(s / 86400) + ' d ago'; };
      el.innerHTML = list.map(x => `<div class="ac"><a href="${solscan(x.signature)}" target="_blank" rel="noopener">${short(x.signature)} ↗</a><span class="${x.err ? 'down' : 'mute'}">${x.err ? 'failed' : ago(x.blockTime)}</span></div>`).join(''); }
    catch (e) { el.innerHTML = '<div class="empty">Activity is unavailable right now.</div>'; }
  }
  addEventListener('stack:prices', () => { glive(); });
})();
