// STACK docs: the asset and mix tables come from the same config the app uses, so they can't drift apart
'use strict';
(() => {
  $('#atable').innerHTML = `<table><thead><tr><th>Asset</th><th>Token</th><th>Issuer</th><th>Program</th><th>Decimals</th><th>Mint address</th></tr></thead><tbody>` +
    ASSETS.map(a => `<tr style="--c:${a.color}"><td><span class="a"><i></i>${a.k}</span></td><td>${esc(a.tok)}</td><td>${esc(ISSUER[a.k])}</td><td>${a.t22 ? 'Token-2022' : 'SPL Token'}</td><td>${a.dec}</td><td><code>${a.mint}</code></td></tr>`).join('') + '</tbody></table>';
  const P = Object.values(PRESETS);
  $('#mtable').innerHTML = `<table><thead><tr><th>Asset</th>${P.map(p => `<th>${p.name}</th>`).join('')}</tr></thead><tbody>` +
    ASSETS.map(a => `<tr style="--c:${a.color}"><td><span class="a"><i></i>${a.k}</span></td>${P.map(p => `<td>${p.w[a.k] || 0}%</td>`).join('')}</tr>`).join('') + '</tbody></table>';
  const links = $$('#toc a'), secs = links.map(l => document.querySelector(l.getAttribute('href')));
  addEventListener('scroll', () => { let cur = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < 160) cur = i; }); links.forEach((l, i) => l.classList.toggle('on', i === cur)); }, { passive: true });
})();
