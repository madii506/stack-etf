// STACK gate: the six asset cards orbit the name, priced live. Enter folds them into one stack and dives into the site.
import * as T from './three.module.min.js';
import { envMap, face, cardGeo } from './cards3d.js';
import { assetFace } from './faces.js';

const cv = document.getElementById('gate3d');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = () => innerWidth < 760;
const C = t => t < 0 ? 0 : t > 1 ? 1 : t;
const lerp = (a, b, t) => a + (b - a) * t;
const outQ = t => 1 - Math.pow(1 - t, 4);
const inOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// gold motes drifting up through the scene, each one twinkling on its own clock
function motes(n) {
  const g = new T.BufferGeometry(), pos = new Float32Array(n * 3), size = new Float32Array(n), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 26; pos[i * 3 + 1] = (Math.random() - .5) * 12; pos[i * 3 + 2] = -12 + Math.random() * 20; size[i] = .5 + Math.random() * 1.7; ph[i] = Math.random(); }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aSize', new T.BufferAttribute(size, 1)); g.setAttribute('aPh', new T.BufferAttribute(ph, 1));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uPR: { value: 1 }, uC: { value: new T.Color(0xf3d491) }, uA: { value: 0 } },
    vertexShader: `attribute float aSize; attribute float aPh; uniform float uT; uniform float uPR; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y + 6. + uT * (.16 + aPh * .32), 12.) - 6.; p.x += sin(uT * .23 + aPh * 6.283) * .5;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPR * 30. / max(1., -mv.z);
        vA = .2 + .8 * pow(abs(sin(uT * (.45 + aPh) + aPh * 20.)), 3.); }`,
    fragmentShader: `uniform vec3 uC; uniform float uA; varying float vA; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(uC, (1. - smoothstep(.12, .5, r)) * vA * uA); }` });
  return new T.Points(g, m);
}

async function start() {
  if (!cv) return;
  let R;
  try { R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' }); if (!R.getContext()) throw 0; }
  catch (e) { document.body.classList.add('nogl'); return; }
  try { await Promise.race([Promise.all([document.fonts.load('800 132px Manrope'), document.fonts.load('800 78px Manrope')]), new Promise(r => setTimeout(r, 1500))]); } catch (e) { }
  R.setPixelRatio(Math.min(devicePixelRatio || 1, narrow() ? 1.5 : 2));
  R.outputColorSpace = T.SRGBColorSpace; R.toneMapping = T.ACESFilmicToneMapping;
  const S = new T.Scene(), cam = new T.PerspectiveCamera(32, 1, 0.1, 200);
  S.environment = envMap(R);
  const key = new T.DirectionalLight(0xfff0dc, 0.8); key.position.set(-3, 4, 6); S.add(key);
  const sweep = new T.PointLight(0xffc874, 40, 40, 2); S.add(sweep);

  const geo = cardGeo(), ASSETS = (window.STACK && window.STACK.ASSETS) || [];
  const side = new T.MeshPhysicalMaterial({ color: 0x17171a, metalness: 1, roughness: .3 });
  const texs = [];
  const cards = ASSETS.map(a => { const t = assetFace(a, window.STACK && window.STACK.PX && window.STACK.PX.data, R); texs.push(t);
    const m = new T.Mesh(geo, [new T.MeshPhysicalMaterial({ map: t, metalness: .45, roughness: .42, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .85 }), side]);
    m.userData = { hov: 0 }; return m; });
  addEventListener('stack:prices', e => ASSETS.forEach((a, i) => assetFace(a, e.detail, R, texs[i])));
  const top = new T.Mesh(geo, [new T.MeshPhysicalMaterial({ map: face('black', R), metalness: .55, roughness: .42, clearcoat: .6, clearcoatRoughness: .2, envMapIntensity: .8 }), side]);
  top.visible = false;
  const ring = new T.Group(); cards.forEach(c => ring.add(c)); ring.add(top); S.add(ring);
  const dust = motes(narrow() ? 220 : 480); S.add(dust);

  // the layout: a tilted ring around the name, smaller and tighter on a phone
  let L;
  const fit = () => {
    const w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h;
    L = narrow() ? { R: 1.85, Rz: 3.4, tilt: .78, s: .64, cz: 13.5, cy: .9, ly: -.3, y: -.15 } : { R: Math.min(5.3, 3.1 * cam.aspect), tilt: .34, s: 1, cz: 14, cy: .95, ly: -.05, y: -.1 }; if (!L.Rz) L.Rz = L.R;
    cam.fov = 32; cam.position.set(0, L.cy, L.cz); cam.lookAt(0, L.ly, 0); cam.updateProjectionMatrix();
    ring.position.y = L.y; ring.rotation.x = L.tilt; dust.material.uniforms.uPR.value = R.getPixelRatio();
  };
  fit(); addEventListener('resize', fit);

  // pointer: the ring leans toward it, and the card under it lifts out
  const ptr = { x: 0, y: 0, tx: 0, ty: 0, in: false }, ray = new T.Raycaster(), ndc = new T.Vector2();
  addEventListener('pointermove', e => { ptr.tx = (e.clientX / innerWidth - .5) * 2; ptr.ty = (e.clientY / innerHeight - .5) * 2; ndc.set(ptr.tx, -ptr.ty); ptr.in = true; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.in = false; });

  let run = !document.hidden; document.addEventListener('visibilitychange', () => { run = !document.hidden; });
  const t0 = performance.now(); let phi = 0, last = t0, spin = 1, exitAt = 0, exitCb = null, flashed = false, exitDone = null;

  const frame = now => {
    requestAnimationFrame(frame);
    if (!run) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const t = (now - t0) / 1000, e = exitAt ? (now - exitAt) / 1000 : 0;
    ptr.x += (ptr.tx - ptr.x) * .05; ptr.y += (ptr.ty - ptr.y) * .05;

    // hover (idle only)
    let hit = null;
    if (ptr.in && !exitAt && !RM) { ray.setFromCamera(ndc, cam); const h = ray.intersectObjects(cards, false)[0]; hit = h ? h.object : null; }
    spin += ((hit ? .25 : 1) * (exitAt ? 1 + e * 9 : 1) - spin) * .06;
    if (!RM) phi += dt * .13 * spin;

    cards.forEach((m, i) => {
      const u = m.userData; u.hov += ((m === hit ? 1 : 0) - u.hov) * .12;
      const p = RM ? 1 : outQ(C((t - .3 - i * .11) / 2.1));           // fly in
      const k = exitAt ? 1 - inOut(C((e - i * .035) / .8)) : 1;         // fold in
      const th = phi + i * Math.PI / 3 + (1 - p) * -2.4;
      const spread = 1 + (1 - p) * 1.6, rx = (L.R * spread + u.hov * .45) * k, rz = (L.Rz * spread + u.hov * .45) * k;
      const bob = RM ? 0 : Math.sin(t * .9 + i * 1.7) * .09 * k, fy = (1 - k) * i * .055, fz = -(1 - k) * i * .07;
      m.position.set(Math.sin(th) * rx, bob + u.hov * .18 - (1 - p) * 7 + fy, Math.cos(th) * rz - (1 - p) * 9 + fz);
      const yaw = Math.sin(th) * .62 * k + (1 - p) * 2.2, roll = (RM ? 0 : Math.sin(t * .6 + i) * .04) * k + (1 - p) * (i % 2 ? 1.4 : -1.4);
      m.rotation.set(lerp(-L.tilt, -L.tilt * .72, k) + (1 - p) * 1.3, yaw, roll);
      m.scale.setScalar(L.s * (1 + u.hov * .1));
    });

    // Enter: the black card drops onto the folded stack, then the camera dives into it
    if (exitAt) {
      const d = outQ(C((e - .38) / .5)); top.visible = e > .38;
      top.position.set(0, lerp(5.5, -.06, d), lerp(3.2, .08, d));
      top.rotation.set(-L.tilt + (1 - d) * -.9, (1 - d) * .5, (1 - d) * .35); top.scale.setScalar(L.s * 1.02);
      const dv = inOut(C((e - .85) / .75));
      cam.position.set(ptr.x * .55 * (1 - dv), lerp(L.cy, L.y, dv), lerp(L.cz, 1.35 * L.s + .1, dv)); cam.fov = lerp(32, 52, dv); cam.updateProjectionMatrix();
      cam.lookAt(0, lerp(L.ly, L.y - .05, dv), 0);
      ring.rotation.z *= .9;
      if (!flashed && e > 1.28) { flashed = true; exitCb && exitCb(); }
      if (e > 1.62 && exitDone) { const f = exitDone; exitDone = null; f(); }
    } else {
      cam.position.x = ptr.x * .55; cam.position.y = L.cy - ptr.y * .35; cam.lookAt(0, L.ly, 0);
      ring.rotation.z = RM ? 0 : -ptr.x * .05;
    }
    sweep.position.set(Math.sin(t * .5) * 7, 2.5, Math.cos(t * .5) * 7);
    if (S.environmentRotation && !RM) S.environmentRotation.y = t * .12;
    dust.material.uniforms.uT.value = RM ? 0 : t;
    dust.material.uniforms.uA.value = C((t - .4) / 2) * .9;
    R.render(S, cam);
  };
  requestAnimationFrame(frame);

  window.__gate = {
    ready: true,
    exit(onFlash) {
      if (exitAt) return Promise.resolve();
      if (RM) return Promise.resolve();
      exitCb = onFlash; exitAt = performance.now();
      return new Promise(res => { exitDone = res; });
    }
  };
}
start().catch(() => document.body.classList.add('nogl'));
