// STACK scroll story: one card opens into six asset cards, they fan out, line up with live prices, and stack back into one.
import * as T from './three.module.min.js';
import { envMap, face, cardGeo, rr, CW, CH } from './cards3d.js';

const sec = document.getElementById('story'), cv = document.getElementById('storyCanvas');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => innerWidth < 860;
const S0 = window.STACK || {};

// a printed face per asset: ticker, name, live price, today's move
function assetFace(a, px, R, tex) {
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

const smooth = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const lerp = (a, b, t) => a + (b - a) * t;

async function start() {
  if (!sec || !cv) return;
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); if (!R.getContext()) throw 0; }
  catch (e) { sec.classList.add('nogl'); return; }
  try { await Promise.race([document.fonts.load('800 132px Manrope'), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  R.setPixelRatio(Math.min(devicePixelRatio || 1, narrow() ? 1.5 : 2)); R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.1, 100);
  S.environment = envMap(R);
  const key = new T.DirectionalLight(0xfff0dc, 0.8); key.position.set(-3, 4, 6); S.add(key);
  const geo = cardGeo(), ASSETS = (window.STACK && window.STACK.ASSETS) || [];
  const side = new T.MeshPhysicalMaterial({ color: 0x17171a, metalness: 1, roughness: .3 });
  const texs = [], cards = ASSETS.map(a => { const t = assetFace(a, window.STACK && window.STACK.PX.data, R); texs.push(t);
    return new T.Mesh(geo, [new T.MeshPhysicalMaterial({ map: t, metalness: .45, roughness: .42, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .8 }), side]); });
  const top = new T.Mesh(geo, [new T.MeshPhysicalMaterial({ map: face('black', R), metalness: .55, roughness: .42, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .75 }), side]);
  const grp = new T.Group(); cards.forEach(c => grp.add(c)); grp.add(top); S.add(grp);
  addEventListener('stack:prices', e => { ASSETS.forEach((a, i) => assetFace(a, e.detail, R, texs[i])); });

  // the four poses: stacked, fanned, a grid of six, stacked again
  let L = null;
  const layout = () => {
    const n = narrow(), cx = n ? 0 : 2.45, cy = n ? 1.0 : 0;
    const stack = (i, k) => ({ p: [cx + i * 0.07, cy + i * 0.06 - 0.15, -i * 0.08 - 0.1], r: [-0.42, -0.5, 0.1], s: n ? 1 : 1.25 });
    const fan = i => { const a = (i - 2.5) * (n ? 0.2 : 0.24); return { p: [cx + Math.sin(a) * (n ? 2.1 : 2.9), cy - (n ? 0.9 : 1.5) + Math.cos(a) * (n ? 1.1 : 1.7), -Math.abs(i - 2.5) * 0.06], r: [-0.12, -0.08, -a * 1.1], s: n ? 0.78 : 0.95 }; };
    const grid = i => { const cols = n ? 2 : 3, c = i % cols, r = Math.floor(i / cols), rows = Math.ceil(6 / cols), sc = n ? 0.74 : 0.9, dx = (n ? 1.62 : 2.06), dy = (n ? 1.08 : 1.34);
      return { p: [cx + (c - (cols - 1) / 2) * dx, cy + ((rows - 1) / 2 - r) * dy, 0], r: [-0.04, -0.06, 0], s: sc }; };
    L = { stack, fan, grid, n };
  };
  const fit = () => { const r = cv.getBoundingClientRect(); R.setSize(r.width, r.height, false); cam.aspect = r.width / Math.max(1, r.height);
    cam.position.set(narrow() ? 0 : 0.9, 0, narrow() ? 16 : 11.6); cam.lookAt(narrow() ? 0 : 0.9, 0, 0); cam.updateProjectionMatrix(); layout(); };
  fit(); addEventListener('resize', fit);

  const phases = [...sec.querySelectorAll('.phase')], dots = [...document.querySelectorAll('#sdots i')], bar = document.getElementById('sbar');
  let shown = -1, vis = false;
  new IntersectionObserver(es => { vis = es[0].isIntersecting; }, { rootMargin: '100px' }).observe(sec);
  const progress = () => { const r = sec.getBoundingClientRect(), total = sec.offsetHeight - innerHeight; return Math.min(1, Math.max(0, -r.top / Math.max(1, total))); };
  const pose = (m, a, b, t, spin) => { m.position.set(lerp(a.p[0], b.p[0], t), lerp(a.p[1], b.p[1], t), lerp(a.p[2], b.p[2], t)); m.rotation.set(lerp(a.r[0], b.r[0], t), lerp(a.r[1], b.r[1], t) + (spin || 0), lerp(a.r[2], b.r[2], t)); const s = lerp(a.s, b.s, t); m.scale.setScalar(s); };
  const seg = (p, a, b) => smooth((p - a) / (b - a));
  const t0 = performance.now();
  const frame = now => {
    requestAnimationFrame(frame);
    if (!vis || document.hidden) return;
    const p = RM ? Math.round(progress() * 3) / 3 : progress(), t = (now - t0) / 1000;
    const ph = p < 0.2 ? 0 : p < 0.46 ? 1 : p < 0.73 ? 2 : 3;
    if (ph !== shown) { shown = ph; phases.forEach((e, i) => e.classList.toggle('on', i === ph)); dots.forEach((d, i) => d.classList.toggle('on', i === ph)); }
    bar.style.transform = `scaleX(${p})`;
    cards.forEach((m, i) => {
      const st = i * 0.018, A = L.stack(i), F = L.fan(i), G = L.grid(i);
      if (p < 0.47) pose(m, A, F, ease(seg(p - st, 0.17, 0.4)));
      else if (p < 0.74) pose(m, F, G, ease(seg(p - st, 0.47, 0.66)));
      else { const k = ease(seg(p - st, 0.74, 0.93)); pose(m, G, A, k, (1 - Math.abs(1 - 2 * k)) * 1.2 * (i % 2 ? 1 : -1)); }
      if (!RM) m.position.y += Math.sin(t * 1.1 + i) * 0.03 * (ph === 2 ? 1 : 0.4);
    });
    // the black balance card: on top at the start, lifts away while the six are out, and comes back to close the stack
    const A = L.stack(-1), up = { p: [A.p[0] + 0.4, A.p[1] + 5.5, A.p[2] + 1.5], r: [-0.9, -0.2, 0.4], s: 1 };
    A.p[2] += 0.12;
    const out = seg(p, 0.15, 0.34), back = seg(p, 0.78, 0.97);
    if (p < 0.6) pose(top, A, up, ease(out)); else pose(top, up, A, ease(back));
    grp.rotation.y = RM ? 0 : Math.sin(t * 0.35) * 0.04;
    R.render(S, cam);
  };
  requestAnimationFrame(frame);
}
start().catch(() => sec && sec.classList.add('nogl'));
