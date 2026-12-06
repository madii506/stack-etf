// the printed face of one asset card: ticker, name, live price and today's move. Shared by the gate and the scroll story.
import * as T from './three.module.min.js';
import { rr, CW, CH } from './cards3d.js';

// a printed face per asset: ticker, name, live price, today's move
export function assetFace(a, px, R, tex) {
  const W = 1024, H = Math.round(W / 1.586);
  const c = tex ? tex.image : document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#1d1d21'); g.addColorStop(.6, '#0f0f11'); g.addColorStop(1, '#09090a'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  const rg = x.createRadialGradient(W * .86, H * .1, 10, W * .86, H * .1, W * .6); rg.addColorStop(0, a.color + '66'); rg.addColorStop(1, a.color + '00'); x.fillStyle = rg; x.fillRect(0, 0, W, H);
  x.globalAlpha = .04; for (let i = 0; i < W; i += 3) { x.fillStyle = (i / 3) % 2 ? '#fff' : '#000'; x.fillRect(i, 0, 1, H); } x.globalAlpha = 1;
  x.fillStyle = a.color; rr(x, 0, 0, 16, H, 0); x.fill();
  x.fillStyle = '#f2efe9'; x.font = '800 132px Manrope, sans-serif'; x.textBaseline = 'alphabetic'; x.fillText(a.k, 74, 190);
  x.fillStyle = '#8f8b84'; x.font = '600 38px Manrope, sans-serif'; x.fillText(`${a.name} · ${a.tok}`, 78, 250);
  x.fillStyle = '#bcb7af'; x.font = '800 40px Manrope, sans-serif'; x.textAlign = 'right'; x.fillText('stack', W - 70, 110); x.textAlign = 'left';
  const p = px && px[a.k];
  x.fillStyle = '#f2efe9'; x.font = '780 104px Manrope, sans-serif';
  const price = p ? '$' + (p.usd >= 1000 ? Math.round(p.usd).toLocaleString('en-US') : p.usd.toFixed(p.usd >= 1 ? 2 : 4)) : '—';
  x.fillText(price, 74, H - 96);
  if (p && p.ch != null) { x.fillStyle = p.ch >= 0 ? '#7fdcaa' : '#ff8f7e'; x.font = '800 46px Manrope, sans-serif'; x.textAlign = 'right'; x.fillText((p.ch >= 0 ? '+' : '−') + Math.abs(p.ch).toFixed(2) + '% today', W - 70, H - 100); x.textAlign = 'left'; }
  x.fillStyle = '#5d5a55'; x.font = '700 30px Manrope, sans-serif'; x.fillText('LIVE · JUPITER', 78, H - 44);
  if (tex) { tex.needsUpdate = true; return tex; }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
  t.repeat.set(1 / CW, 1 / CH); t.offset.set(0.5, 0.5); return t;
}

