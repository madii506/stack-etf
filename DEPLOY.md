# STACK — deploy notes

- `/` is the gate (index.html): the stack name, Connect, Enter and the ring of six live asset cards (assets/gate3d.js).
  Enter folds the cards into one stack, dives in and opens `/home`, which lifts a curtain on arrival (assets/entry.js).
- `/home` is the site (home.html), `/app` the app, `/docs` the docs. `api/rpc.js` is the Solana RPC proxy.
- Optional env var: `RPC_URL` (a private Solana RPC). Set it in Vercel yourself; without it the proxy uses public nodes.
- Bump the `?v=` on any changed CSS/JS file so browsers fetch the new one (assets cache for 1 hour).
