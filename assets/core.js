// STACK core: helpers, the basket, live data (Jupiter, Solana RPC) and wallets. Shared by every page.
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const short = a => a ? a.slice(0, 4) + '…' + a.slice(-4) : '';
const isAddr = s => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s || '');
const pct = (x, d = 2) => x == null || !isFinite(x) ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x).toFixed(d) + '%';
const cls = x => x == null || !isFinite(x) ? '' : x >= 0 ? 'up' : 'down';
const usd = (x, d) => {
  if (x == null || !isFinite(x)) return '—';
  const dd = d != null ? d : x >= 1000 ? 0 : x >= 1 ? 2 : 4;
  return '$' + x.toLocaleString('en-US', { minimumFractionDigits: dd, maximumFractionDigits: dd });
};
const big = x => x == null || !isFinite(x) ? '—' : x >= 1e9 ? '$' + (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? '$' + (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? '$' + (x / 1e3).toFixed(1) + 'K' : '$' + x.toFixed(0);
const amt = (x, k) => { if (x == null || !isFinite(x)) return '—'; const d = k === 'BTC' ? 6 : k === 'ETH' || k === 'GOLD' ? 5 : k === 'SOL' ? 4 : 2; return x.toLocaleString('en-US', { maximumFractionDigits: d }); };
const toastEl = $('#toast'); let toastT;
const toast = m => { if (!toastEl) return; toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2800); };
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58 = bytes => { let n = 0n; for (const b of bytes) n = n * 256n + BigInt(b); let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const b of bytes) { if (b) break; s = '1' + s; } return s; };
const b64ToBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const bytesToB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
document.documentElement.classList.add('js');

// ---------------------------------------------------------------- the basket
// six assets, all real Solana tokens that Jupiter routes (mints checked 2026-12-06)
const ASSETS = [
  { k: 'SOL', name: 'Solana', tok: 'SOL', mint: 'So11111111111111111111111111111111111111112', dec: 9, color: '#a48cff' },
  { k: 'BTC', name: 'Bitcoin', tok: 'cbBTC', mint: 'cbbtcf3aa214zXHbiAZQwf4122FBYbraNdFqgw4iMij', dec: 8, color: '#f2a650' },
  { k: 'ETH', name: 'Ether', tok: 'ETH (Portal)', mint: '7vfCXTUXx5WJV5JADk17DUJ4ksgau7utNKj4b963voxs', dec: 8, color: '#9fb2ff' },
  { k: 'USDC', name: 'US dollar', tok: 'USDC', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', dec: 6, color: '#5d93ff' },
  { k: 'EURC', name: 'Euro', tok: 'EURC', mint: 'HzwqbKZw8HxMN6bF2yFZNrht3c2iXXzpKcFu7uBEDKtr', dec: 6, color: '#56d4bd' },
  { k: 'GOLD', name: 'Gold', tok: 'GLDx', mint: 'Xsv9hRk1z5ystj9MhnA7Lq4vjSsLwzL2nxrwmwtD3re', dec: 8, color: '#e4c27a', t22: true },
];
const BY = Object.fromEntries(ASSETS.map(a => [a.k, a])), BYMINT = Object.fromEntries(ASSETS.map(a => [a.mint, a]));
const PRESETS = {
  steady: { name: 'Steady', note: 'Mostly dollars, euros and gold.', w: { SOL: 7, BTC: 16, ETH: 7, USDC: 35, EURC: 15, GOLD: 20 } },
  balanced: { name: 'Balanced', note: 'Half crypto, half dollars and gold.', w: { SOL: 20, BTC: 25, ETH: 15, USDC: 15, EURC: 5, GOLD: 20 } },
  bold: { name: 'Bold', note: 'Crypto first, gold as ballast.', w: { SOL: 30, BTC: 35, ETH: 25, USDC: 0, EURC: 0, GOLD: 10 } },
};
const PKEY = 'stack:preset';
const getPreset = () => { try { const p = localStorage.getItem(PKEY); return PRESETS[p] ? p : 'balanced'; } catch (e) { return 'balanced'; } };
const setPreset = p => { try { localStorage.setItem(PKEY, p); } catch (e) { } };

// ---------------------------------------------------------------- live data
const JUP = 'https://lite-api.jup.ag';
const PX = { at: 0, data: null };
async function prices(force) {
  if (!force && PX.data && Date.now() - PX.at < 15000) return PX.data;
  const r = await fetch(`${JUP}/price/v3?ids=${ASSETS.map(a => a.mint).join(',')}`);
  if (!r.ok) throw new Error('prices unavailable');
  const j = await r.json(), out = {};
  for (const a of ASSETS) { const p = j[a.mint]; out[a.k] = p ? { usd: +p.usdPrice, ch: p.priceChange24h == null ? null : +p.priceChange24h, liq: p.liquidity == null ? null : +p.liquidity } : null; }
  PX.data = out; PX.at = Date.now(); dispatchEvent(new CustomEvent('stack:prices', { detail: out }));
  return out;
}
// the basket's real move today: each asset's 24h change, weighted
const basketChange = (w, px) => { let s = 0, t = 0; for (const a of ASSETS) { const x = w[a.k] || 0, p = px && px[a.k]; if (!x) continue; if (!p || p.ch == null) return null; s += x * p.ch; t += x; } return t ? s / t : null; };
async function quote(inMint, outMint, raw, slippageBps = 50) {
  const t0 = performance.now();
  const r = await fetch(`${JUP}/swap/v1/quote?inputMint=${inMint}&outputMint=${outMint}&amount=${raw}&slippageBps=${slippageBps}&restrictIntermediateTokens=true`);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error || !j.outAmount) throw new Error(j.error || 'no route');
  j._ms = Math.round(performance.now() - t0);
  return j;
}
async function swapTx(q, user) {
  const r = await fetch(`${JUP}/swap/v1/swap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    quoteResponse: q, userPublicKey: user, wrapAndUnwrapSol: true, dynamicComputeUnitLimit: true,
    prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 800000, priorityLevel: 'high' } } }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.swapTransaction) throw new Error(j.error || 'swap unavailable');
  return b64ToBytes(j.swapTransaction);
}
// deep stats per asset (holders, volume, buys and sells, traders, market cap) from Jupiter's token API
const TK = { at: 0, data: null };
async function tokens(force) {
  if (!force && TK.data && Date.now() - TK.at < 60000) return TK.data;
  const r = await fetch(`${JUP}/tokens/v2/search?query=${ASSETS.map(a => a.mint).join(',')}`);
  if (!r.ok) throw new Error('token stats unavailable');
  const j = await r.json(), out = {};
  for (const t of j || []) { const a = BYMINT[t.id]; if (a) out[a.k] = t; }
  TK.data = out; TK.at = Date.now(); dispatchEvent(new CustomEvent('stack:tokens', { detail: out }));
  return out;
}
const TFS = [['5m', 'stats5m'], ['1h', 'stats1h'], ['6h', 'stats6h'], ['24h', 'stats24h']];
// each asset's move over a timeframe, weighted into the basket's move
const basketMoveTF = (w, tk, key) => { let s = 0, t = 0; for (const a of ASSETS) { const x = w[a.k] || 0; if (!x) continue; const st = tk && tk[a.k] && tk[a.k][key]; if (!st || st.priceChange == null) return null; s += x * st.priceChange; t += x; } return t ? s / t : null; };
const ISSUER = { SOL: 'Native to Solana', BTC: 'Coinbase', ETH: 'Wormhole Portal', USDC: 'Circle', EURC: 'Circle', GOLD: 'Backed (xStocks)' };
const num = (x, d = 0) => x == null || !isFinite(x) ? '—' : x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e4 ? (x / 1e3).toFixed(1) + 'K' : x.toLocaleString('en-US', { maximumFractionDigits: d });
const routeLabel = q => [...new Set((q.routePlan || []).map(p => p.swapInfo && p.swapInfo.label).filter(Boolean))].join(' → ') || 'Jupiter';
let rpcId = 0;
async function rpc(method, params = []) {
  const r = await fetch('/api/rpc', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++rpcId, method, params }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error((j.error && (j.error.message || j.error)) || 'Solana RPC unavailable');
  return j.result;
}
const TOKEN = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA', TOKEN22 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
// what a wallet holds, for the six basket assets (other tokens are left out)
async function holdings(owner) {
  const [bal, t1, t2] = await Promise.all([
    rpc('getBalance', [owner, { commitment: 'confirmed' }]),
    rpc('getTokenAccountsByOwner', [owner, { programId: TOKEN }, { encoding: 'jsonParsed', commitment: 'confirmed' }]),
    rpc('getTokenAccountsByOwner', [owner, { programId: TOKEN22 }, { encoding: 'jsonParsed', commitment: 'confirmed' }])]);
  const out = Object.fromEntries(ASSETS.map(a => [a.k, 0])), raw = Object.fromEntries(ASSETS.map(a => [a.k, 0n]));
  out.SOL = (bal && bal.value || 0) / 1e9; raw.SOL = BigInt(bal && bal.value || 0);
  for (const acc of [...(t1.value || []), ...(t2.value || [])]) {
    const info = acc.account.data.parsed.info, a = BYMINT[info.mint];
    if (!a || a.k === 'SOL') continue;
    out[a.k] += +info.tokenAmount.uiAmountString || 0;
    try { raw[a.k] += BigInt(info.tokenAmount.amount || 0); } catch (e) { }
  }
  out.raw = raw;
  return out;
}
async function confirm(sig, timeout = 75000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    await sleep(1600);
    try { const r = await rpc('getSignatureStatuses', [[sig], { searchTransactionHistory: false }]); const s = r && r.value && r.value[0];
      if (s) { if (s.err) throw new Error('Transaction failed on chain'); if (s.confirmationStatus === 'confirmed' || s.confirmationStatus === 'finalized') return true; } }
    catch (e) { if (/failed on chain/.test(e.message)) throw e; }
  }
  return false;
}
const solscan = s => `https://solscan.io/tx/${s}`;

// ---------------------------------------------------------------- wallets (Wallet Standard: Phantom, Solflare, Backpack and the rest)
const WAL = { list: [], cur: null, acct: null };
(() => { const reg = (...ws) => { for (const w of ws) if (!WAL.list.includes(w)) WAL.list.push(w); };
  addEventListener('wallet-standard:register-wallet', e => { try { e.detail({ register: reg }); } catch (er) { } });
  try { dispatchEvent(new CustomEvent('wallet-standard:app-ready', { detail: { register: reg } })); } catch (e) { } })();
const solWallets = () => WAL.list.filter(w => w.features && w.features['standard:connect'] && (w.chains || []).some(c => c.startsWith('solana:')));
const KNOWN = [['Phantom', 'https://phantom.app/download', u => `https://phantom.app/ul/browse/${encodeURIComponent(u)}?ref=${encodeURIComponent(location.origin)}`],
  ['Solflare', 'https://solflare.com/download', u => `https://solflare.com/ul/v1/browse/${encodeURIComponent(u)}?ref=${encodeURIComponent(location.origin)}`],
  ['Backpack', 'https://backpack.app/download', null]];
const phone = () => /Android|iPhone|iPad/i.test(navigator.userAgent);
const WKEY = 'stack:wallet', remember = n => { try { n ? localStorage.setItem(WKEY, n) : localStorage.removeItem(WKEY); } catch (e) { } }, remembered = () => { try { return localStorage.getItem(WKEY); } catch (e) { return null; } };
const setWalletUI = () => {
  $$('[data-connect]').forEach(b => { b.classList.toggle('on', !!WAL.acct); const l = b.querySelector('.wlbl'); if (l) l.textContent = WAL.acct ? short(WAL.acct.address) : (b.dataset.label || 'Connect'); });
  dispatchEvent(new CustomEvent('stack:wallet', { detail: WAL.acct }));
};
function pickWallet() {
  return new Promise(resolve => {
    const box = $('#wpick'), list = $('#wpList'), ws = solWallets(); if (!box) return resolve(null); box.hidden = false;
    const have = ws.map((w, i) => `<button data-i="${i}">${w.icon ? `<img src="${esc(w.icon)}" alt="">` : `<i>${esc(w.name[0])}</i>`}<span>${esc(w.name)}</span><small>Detected</small></button>`);
    const miss = KNOWN.filter(([n]) => !ws.some(w => w.name.toLowerCase().includes(n.toLowerCase()))).map(([n, dl, deep]) => `<a href="${esc(phone() && deep ? deep(location.href) : dl)}" target="_blank" rel="noopener"><i>${n[0]}</i><span>${n}</span><small>${phone() && deep ? 'Open in app' : 'Install'}</small></a>`);
    list.innerHTML = have.join('') + miss.join('');
    requestAnimationFrame(() => box.classList.add('on'));
    const close = v => { box.classList.remove('on'); setTimeout(() => { box.hidden = true; }, 200); box.onclick = null; resolve(v); };
    box.onclick = async e => {
      if (e.target === box || e.target.closest('[data-close]')) return close(null);
      const b = e.target.closest('button[data-i]'); if (!b) return;
      const w = ws[+b.dataset.i];
      try { const r = await w.features['standard:connect'].connect(); const a = (r && r.accounts && r.accounts[0]) || w.accounts[0]; if (!a) throw new Error('no account');
        WAL.cur = w; WAL.acct = a; remember(w.name); setWalletUI(); toast('Connected ' + short(a.address)); close(a); }
      catch (er) { toast('Connection cancelled'); }
    };
  });
}
async function disconnect() { try { WAL.cur && WAL.cur.features['standard:disconnect'] && await WAL.cur.features['standard:disconnect'].disconnect(); } catch (e) { } WAL.cur = null; WAL.acct = null; remember(null); setWalletUI(); toast('Disconnected'); }
addEventListener('keydown', e => { if (e.key === 'Escape') { const b = $('#wpick'); if (b && !b.hidden) b.click(); } });
$$('[data-connect]').forEach(b => b.addEventListener('click', () => WAL.acct ? disconnect() : pickWallet()));
// the wallet picked on one page comes along to the next, without a new prompt
(() => { const name = remembered(); if (!name) return; let tried = false;
  const scan = async () => { if (tried || WAL.acct) return; const w = solWallets().find(x => x.name === name); if (!w) return; tried = true;
    try { const r = await w.features['standard:connect'].connect({ silent: true }); const a = (r && r.accounts && r.accounts[0]) || w.accounts[0]; if (a) { WAL.cur = w; WAL.acct = a; setWalletUI(); } } catch (e) { } };
  scan(); addEventListener('wallet-standard:register-wallet', () => setTimeout(scan, 0)); setTimeout(scan, 700); })();
// sign in the wallet and send; wallets without signAndSend sign, and the RPC sends
async function signAndSend(bytes) {
  if (!WAL.cur || !WAL.acct) throw new Error('Connect a wallet first');
  const f = WAL.cur.features['solana:signAndSendTransaction'];
  if (f) { const [r] = await f.signAndSendTransaction({ account: WAL.acct, chain: 'solana:mainnet', transaction: bytes, options: { skipPreflight: false, maxRetries: 3 } }); return b58(r.signature); }
  const g = WAL.cur.features['solana:signTransaction'];
  if (!g) throw new Error('This wallet cannot sign transactions');
  const [r] = await g.signTransaction({ account: WAL.acct, chain: 'solana:mainnet', transaction: bytes });
  return await rpc('sendTransaction', [bytesToB64(r.signedTransaction), { encoding: 'base64', skipPreflight: false, maxRetries: 3 }]);
}

// ---------------------------------------------------------------- motion helpers
function reveal(root = document) {
  const els = $$('.rv:not(.vis)', root); if (!els.length) return;
  if (RM || !('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('vis')); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  els.forEach(e => io.observe(e));
  setTimeout(() => els.forEach(e => { const r = e.getBoundingClientRect(); if (r.top < innerHeight) e.classList.add('vis'); }), 1600);
}
// count a number up to its value (only ever for real values)
function countTo(el, to, fmt, ms = 900) {
  if (to == null || !isFinite(to)) { el.textContent = '—'; return; }
  const from = +el.dataset.v || 0; el.dataset.v = to;
  if (RM) { el.textContent = fmt(to); return; }
  const t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 3);
  const step = now => { const t = clamp((now - t0) / ms, 0, 1); el.textContent = fmt(from + (to - from) * ease(t)); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step); setTimeout(() => { el.textContent = fmt(to); }, ms + 200);
}
// buttons lean toward the pointer
function magnets() {
  if (RM || matchMedia('(hover: none)').matches) return;
  $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); const x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height; b.style.transform = `translate(${x * 8}px,${y * 6}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
}
document.addEventListener('DOMContentLoaded', () => { reveal(); magnets(); });
window.STACK = { ASSETS, PX, TK, prices, tokens, BY };
