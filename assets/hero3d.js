// STACK hero: three metal cards (black, gold, rose) in a studio light. They fly in, stack, follow the pointer and fan out on scroll.
import * as T from './three.module.min.js';
import { envMap, face, cardGeo, CW, CH } from './cards3d.js';

const host = document.getElementById('hero3d');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = () => matchMedia('(max-width: 860px)').matches;

async function start() {
  let R;
  try { R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); if (!R.getContext()) throw new Error('no gl'); }
  catch (e) { host.classList.add('nogl'); return; }
  try { await Promise.race([Promise.all([document.fonts.load('800 78px Manrope'), document.fonts.load('700 31px Manrope')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  R.setPixelRatio(Math.min(devicePixelRatio || 1, small() ? 1.5 : 2));
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.0;
  host.appendChild(R.domElement);
  const S = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 100);
  S.environment = envMap(R);
  const key = new T.DirectionalLight(0xfff0dc, 0.9); key.position.set(-3, 4, 6); S.add(key);
  const geo = cardGeo();
  const side = { black: 0x1a1a1d, gold: 0xd4b06a, rose: 0xcf9b8c };
  const make = kind => new T.Mesh(geo, [
    new T.MeshPhysicalMaterial({ map: face(kind, R), metalness: kind === 'black' ? 0.55 : 1, roughness: kind === 'black' ? 0.42 : 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: kind === 'black' ? 0.75 : 1.1 }),
    new T.MeshPhysicalMaterial({ color: side[kind], metalness: 1, roughness: 0.28, envMapIntensity: 1.2 })]);
  const grp = new T.Group(); S.add(grp);
  const cards = ['black', 'gold', 'rose'].map(make);
  cards.forEach((m, k) => { m.userData.home = new T.Vector3(k * 0.19, k * 0.17, -k * 0.11); m.position.copy(m.userData.home); grp.add(m); });
  const BASE = { rx: -0.3, ry: -0.46, rz: 0.12 };
  grp.rotation.set(BASE.rx, BASE.ry, BASE.rz);

  let W = 1, H = 1;
  const fit = () => { const r = host.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); R.setSize(W, H, false); cam.aspect = W / H;
    const d = small() ? 7.4 : 8.4; cam.position.set(small() ? 0.2 : 0.35, 0.18, d / Math.min(1, cam.aspect / 0.95)); cam.lookAt(small() ? 0.2 : 0.3, 0.1, 0); cam.updateProjectionMatrix(); };
  fit(); addEventListener('resize', fit);

  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', e => { ptr.tx = (e.clientX / innerWidth - 0.5) * 2; ptr.ty = (e.clientY / innerHeight - 0.5) * 2; }, { passive: true });
  let run = true, visible = true;
  new IntersectionObserver(es => { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(host);
  document.addEventListener('visibilitychange', () => { run = !document.hidden; });

  const t0 = performance.now(), ease = t => 1 - Math.pow(1 - t, 4);
  const frame = now => {
    requestAnimationFrame(frame);
    if (!run || !visible) return;
    const t = (now - t0) / 1000, fan = Math.min(1, Math.max(0, scrollY / (innerHeight * 0.9)));
    ptr.x += (ptr.tx - ptr.x) * 0.05; ptr.y += (ptr.ty - ptr.y) * 0.05;
    cards.forEach((m, k) => {
      const delay = (2 - k) * 0.16, p = RM ? 1 : ease(Math.min(1, Math.max(0, (t - 0.25 - delay) / 1.5)));
      const h = m.userData.home, spread = 1 + fan * 2.4;
      m.position.set(h.x * spread + (1 - p) * (0.6 - k * 0.3), h.y * spread - (1 - p) * 4.2, h.z * spread + (1 - p) * 1.2);
      m.rotation.set((1 - p) * 0.9, (1 - p) * -0.5, (1 - p) * (k - 1) * 0.6 + fan * (k * 0.09));
    });
    const bob = RM ? 0 : Math.sin(t * 0.9) * 0.05;
    grp.rotation.set(BASE.rx + ptr.y * 0.12 + fan * 0.25, BASE.ry + ptr.x * 0.22 - fan * 0.15, BASE.rz + Math.sin(t * 0.6) * 0.015);
    grp.position.y = bob - fan * 0.4;
    R.render(S, cam);
  };
  requestAnimationFrame(frame);
  window.__hero = { ready: true };
}
if (host) start().catch(() => host.classList.add('nogl'));
