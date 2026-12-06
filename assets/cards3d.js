// shared by the hero and the scroll story: the studio light, the card shape and the printed faces
import * as T from './three.module.min.js';

export function envMap(R) {
  const env = new T.Scene();
  env.add(new T.Mesh(new T.SphereGeometry(10, 48, 24), new T.ShaderMaterial({ side: T.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD;
    float box(vec3 d, vec3 c, float w, float h){ vec3 z = normalize(c); vec3 x = normalize(cross(vec3(0.,1.,0.), z)); vec3 y = cross(z, x); float t = dot(d, z); if (t <= 0.) return 0.; vec2 p = vec2(dot(d, x), dot(d, y)) / t; return smoothstep(w, w * .55, abs(p.x)) * smoothstep(h, h * .55, abs(p.y)); }
    void main(){ vec3 d = normalize(vD); vec3 c = vec3(.012,.011,.011) + vec3(.05,.045,.04) * smoothstep(-.2, 1., d.y);
      c += vec3(2.4,2.25,2.05) * box(d, vec3(-.7,.8,.9), .8, .55);      // key, front left, high
      c += vec3(2.9,1.9,.9) * box(d, vec3(1.,.25,-.5), .35, 1.3);        // warm gold strip, behind right
      c += vec3(1.1,.75,.55) * box(d, vec3(-1.,.1,-.6), .3, 1.2);        // rose strip, behind left
      c += vec3(.9,.88,.86) * box(d, vec3(0.,1.,.15), 1.2, .9);          // top
      c += vec3(.35,.34,.36) * box(d, vec3(.3,-.2,1.), 1.4, .5);         // low front fill
      gl_FragColor = vec4(c, 1.); }` })));
  const pm = new T.PMREMGenerator(R); const tex = pm.fromScene(env, 0.02).texture; pm.dispose(); return tex;
}

export const CW = 2.0, CH = CW / 1.586, CD = 0.034, CR = 0.13;
export function cardShape() {
  const s = new T.Shape(), x = -CW / 2, y = -CH / 2, r = CR;
  s.moveTo(x + r, y); s.lineTo(x + CW - r, y); s.quadraticCurveTo(x + CW, y, x + CW, y + r); s.lineTo(x + CW, y + CH - r); s.quadraticCurveTo(x + CW, y + CH, x + CW - r, y + CH);
  s.lineTo(x + r, y + CH); s.quadraticCurveTo(x, y + CH, x, y + CH - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}
export function rr(x, X, Y, W, H, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + W, Y, X + W, Y + H, r); x.arcTo(X + W, Y + H, X, Y + H, r); x.arcTo(X, Y + H, X, Y, r); x.arcTo(X, Y, X + W, Y, r); x.closePath(); }
export function face(kind, R) {
  const W = 1024, H = Math.round(W / 1.586), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const pal = { black: ['#232327', '#101012', '#070708'], gold: ['#f6e0b0', '#d9b876', '#a98543'], rose: ['#f4d5cb', '#d6a093', '#a8705f'] }[kind];
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, pal[0]); g.addColorStop(.55, pal[1]); g.addColorStop(1, pal[2]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  x.globalAlpha = kind === 'black' ? .045 : .07; for (let i = 0; i < W; i += 3) { x.fillStyle = (i / 3) % 2 ? '#ffffff' : '#000000'; x.fillRect(i, 0, 1, H); } x.globalAlpha = 1;
  const ink = kind === 'black' ? '#ebe7df' : 'rgba(46,32,18,.74)';
  x.fillStyle = ink; x.font = '800 78px Manrope, sans-serif'; x.textBaseline = 'alphabetic'; x.fillText('stack', 74, 156);
  const cg = x.createLinearGradient(74, 268, 210, 372); cg.addColorStop(0, '#f8e2ac'); cg.addColorStop(.45, '#c9a15b'); cg.addColorStop(.7, '#f0d394'); cg.addColorStop(1, '#b88b45');
  x.fillStyle = cg; rr(x, 74, 270, 136, 102, 18); x.fill();
  x.strokeStyle = 'rgba(92,62,22,.55)'; x.lineWidth = 3; x.beginPath();
  for (const yy of [304, 338]) { x.moveTo(74, yy); x.lineTo(210, yy); } x.moveTo(142, 270); x.lineTo(142, 372); x.stroke();
  x.strokeStyle = ink; x.lineWidth = 7; x.lineCap = 'round';
  for (const [r, a] of [[20, .85], [38, .85], [56, .85]]) { x.beginPath(); x.arc(240, 321, r, -a, a); x.stroke(); }
  x.font = '700 31px Manrope, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '5px';
  x.fillStyle = kind === 'black' ? '#bcb7af' : ink; x.fillText('SOL   BTC   ETH   USDC   EURC   GOLD', 74, H - 78);
  if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.fillStyle = ink; x.font = '800 74px Manrope, sans-serif'; x.textAlign = 'right'; x.fillText('ETF', W - 74, H - 70);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy());
  t.repeat.set(1 / CW, 1 / CH); t.offset.set(0.5, 0.5); return t;
}


export function cardGeo() {
  const g = new T.ExtrudeGeometry(cardShape(), { depth: CD, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 4, curveSegments: 20 });
  g.translate(0, 0, -CD / 2); return g;
}
