// Solana JSON-RPC proxy. Public RPCs refuse browser origins, so the site's pages talk to this function instead.
// Only read methods the site needs, plus sendTransaction for already-signed transactions. No keys, no state.
const UP = [process.env.RPC_URL, 'https://solana-rpc.publicnode.com', 'https://api.mainnet-beta.solana.com'].filter(Boolean);
const ALLOW = new Set(['getBalance', 'getTokenAccountsByOwner', 'getLatestBlockhash', 'getSignatureStatuses', 'getSignaturesForAddress', 'sendTransaction',
  'getSlot', 'getEpochInfo', 'getRecentPerformanceSamples', 'getRecentPrioritizationFees', 'getBlockHeight']);
module.exports = async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ error: 'bad json' }); } }
  if (!body || Array.isArray(body) || !ALLOW.has(body.method)) return res.status(400).json({ error: 'method not allowed' });
  const payload = JSON.stringify({ jsonrpc: '2.0', id: body.id || 1, method: body.method, params: Array.isArray(body.params) ? body.params : [] });
  if (payload.length > 200000) return res.status(413).json({ error: 'too large' });
  let last = null;
  for (const url of UP) {
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: payload, signal: ctl.signal });
      clearTimeout(t);
      const j = await r.json().catch(() => null);
      if (!j) { last = { error: { message: 'upstream ' + r.status } }; continue; }
      if (j.error && /rate|limit|429|too many/i.test(JSON.stringify(j.error))) { last = j; continue; }
      return res.status(200).json(j);
    } catch (e) { last = { error: { message: 'upstream unavailable' } }; }
  }
  return res.status(502).json(last || { error: { message: 'upstream unavailable' } });
};
