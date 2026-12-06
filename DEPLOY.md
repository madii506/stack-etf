# STACK site

Static pages plus one Vercel function. No secrets are needed.

- `/` home, `/app` the app, `/docs` docs (clean URLs via vercel.json)
- `api/rpc.js` Solana JSON-RPC proxy: read methods plus sendTransaction for already-signed transactions only. Optional env var `RPC_URL` (set it yourself in Vercel) puts a private RPC first; without it the proxy uses publicnode, then mainnet-beta.
- Live data in the browser: Jupiter `lite-api.jup.ag` (price v3, tokens v2, swap v1 quote/swap). Allowed in the CSP.
- After the first deploy, change `og:image` in index.html, app.html and docs.html from `/og.jpg` to the absolute URL (`https://<domain>/og.jpg`) so X shows the card.
- Changed a file? Bump its `?v=` in the HTML.
