/* Belahma — cinematic 3D intro (three.js). Charcoal landscape -> grill -> meat -> emblem -> word -> storefront. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';

const NOISE = `
vec3 hash3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return -1.0+2.0*fract(sin(p)*43758.5453123); }
float noise3(vec3 p){ vec3 i=floor(p), f=fract(p); vec3 u=f*f*(3.0-2.0*f);
  return mix(mix(mix(dot(hash3(i+vec3(0,0,0)),f-vec3(0,0,0)),dot(hash3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),
                 mix(dot(hash3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(hash3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
             mix(mix(dot(hash3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(hash3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),
                 mix(dot(hash3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(hash3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);
}
float fbm3(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*noise3(p); p*=2.03; a*=0.5; } return s; }
`;
const VS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`;

/* ---------------- fire ---------------- */
const FIRE_FRAG = NOISE + `
uniform float uTime, uInt, uSeed;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  float y = uv.y;
  vec3 p = vec3(uv.x*2.6 + uSeed*3.0, y*2.0 - uTime*1.25, uTime*0.20 + uSeed*2.0);
  float w1 = fbm3(p);
  float w2 = fbm3(p*2.1 + w1*1.6 + vec3(0.0, -uTime*0.5, 0.0));
  float n  = fbm3(vec3(uv.x*4.2 + w2*1.7, y*3.2 - uTime*2.05, uTime*0.33));
  float width = 0.34 + 0.10*sin(uTime*1.6 + uSeed*6.0);
  float shape = smoothstep(width+0.20, 0.02, abs(uv.x-0.5 + w2*0.10));
  float body  = smoothstep(0.0,0.09,y) * smoothstep(1.0,0.30,y);
  float f = clamp((n*0.62 + w2*0.48 + 0.42) * shape * body * 2.1, 0.0, 1.0);
  f = pow(f, 1.30);
  float temp = clamp(f*1.30 - y*0.50, 0.0, 1.0);
  vec3 c4 = vec3(0.40,0.05,0.01), c3 = vec3(1.0,0.28,0.04), c2 = vec3(1.0,0.70,0.22), c1 = vec3(1.0,0.96,0.84);
  vec3 col = mix(c4, c3, smoothstep(0.0,0.34,temp));
  col = mix(col, c2, smoothstep(0.30,0.66,temp));
  col = mix(col, c1, smoothstep(0.64,0.99,temp));
  gl_FragColor = vec4(col, f*uInt);
}`;

/* ---------------- smoke ---------------- */
const SMOKE_FRAG = NOISE + `
uniform float uTime, uInt, uSeed;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  float n  = fbm3(vec3(uv.x*2.2 + uSeed, uv.y*1.9 - uTime*0.30, uTime*0.10 + uSeed));
  float n2 = fbm3(vec3(uv.x*4.4 + uSeed*2.0, uv.y*3.5 - uTime*0.55, uTime*0.18));
  float d = smoothstep(0.10, 0.80, n*0.62 + n2*0.44 + 0.52);
  float r = length(uv-0.5)*2.0;
  d *= smoothstep(1.0, 0.18, r);
  float lit = smoothstep(0.85, 0.0, uv.y);
  vec3 col = mix(vec3(0.13,0.115,0.10), vec3(1.0,0.44,0.14), lit*0.85);
  col += vec3(1.0,0.34,0.06) * pow(lit,3.0) * 0.55;
  gl_FragColor = vec4(col, d*uInt*(0.13+0.30*lit));
}`;

/* ---------------- charcoal ground ---------------- */
const GROUND_FRAG = NOISE + `
uniform float uTime, uHeat;
varying vec2 vUv;
void main(){
  vec2 uv = vUv*6.0;
  float n  = fbm3(vec3(uv, uTime*0.03));
  float g  = fbm3(vec3(uv*1.9 - vec2(uTime*0.02,0.0), uTime*0.02));
  float crack = smoothstep(0.040, 0.0, abs(fbm3(vec3(uv*2.4 + vec2(uTime*0.03,0.0), uTime*0.05)) - 0.5));
  float heat = smoothstep(0.50, 0.80, g) * uHeat;
  vec3 col = vec3(0.022,0.019,0.017) * (0.5 + n*1.1);
  vec3 ember = mix(vec3(1.0,0.18,0.02), vec3(1.0,0.62,0.16), pow(max(n,0.0),1.3));
  col += ember * heat * (0.30 + smoothstep(0.86,1.0,n)*1.6);
  col += ember * crack * uHeat * 0.75;
  float d = length(vUv-0.5);
  col *= smoothstep(0.72, 0.10, d);
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------------- coal bed ---------------- */
const COAL_FRAG = NOISE + `
uniform float uTime, uHeat;
varying vec2 vUv;
void main(){
  vec2 uv = vUv * 9.0;
  float n  = fbm3(vec3(uv, uTime*0.05));
  float n2 = fbm3(vec3(uv*2.1 + n*0.9, uTime*0.07));
  float ridge = abs(n2);
  float seam  = 1.0 - smoothstep(0.006, 0.038, ridge);      // thin glowing crack lines
  float chunk = smoothstep(0.03, 0.26, ridge);              // the faces of the chunks
  vec3 base = mix(vec3(0.010,0.009,0.008), vec3(0.052,0.040,0.034), chunk * (0.55 + n*0.8));
  // heat pools toward the middle of the bed and drops off at the edges
  float rad = length(vUv - 0.5) * 1.5;
  float heat = uHeat * (0.30 + 0.70 * smoothstep(1.0, 0.15, rad));
  vec3 hot = mix(vec3(1.0,0.16,0.02), vec3(1.0,0.62,0.20), pow(clamp(n*0.5+0.5,0.0,1.0), 1.6));
  vec3 col = base;
  float patch = smoothstep(0.30, 0.80, fbm3(vec3(uv*0.30, 3.0)));
  col += hot * (seam * 0.50 + pow(seam, 3.0) * 0.65) * heat * (0.25 + 0.95 * patch);
  col += hot * 0.03 * heat * clamp(0.55 + 0.45 * n, 0.0, 1.0);
  col += hot * 0.02 * heat * smoothstep(0.35, 1.0, n2);
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------------- meat ---------------- */
const MEAT_FRAG = NOISE + `
uniform float uTime, uHeat;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec2 c = uv - 0.5;
  float rad = length(c) * 2.0;

  float crust  = fbm3(vec3(uv*9.0, 1.7))*2.4;
  float blist  = fbm3(vec3(uv*34.0, 6.3));                 // char blisters
  float charr  = smoothstep(0.05, 0.45, abs(fbm3(vec3(uv*13.0, 4.2))));
  float speck  = smoothstep(0.55, 0.95, fbm3(vec3(uv*80.0, 2.1))); // fat / salt
  // sear bars: bars are along the grate, so only one axis, uneven width
  float bar    = sin(uv.y * 44.0 + fbm3(vec3(uv*6.0, 3.0)) * 2.2);
  float marks  = smoothstep(0.35, 0.85, bar) * smoothstep(0.95, 0.35, rad);

  vec3 raw    = vec3(0.075, 0.026, 0.016);   // inside / rare
  vec3 seared = vec3(0.155, 0.062, 0.026);   // crust
  vec3 char   = vec3(0.014, 0.011, 0.010);   // char

  vec3 meat = mix(raw, seared, clamp(crust*0.5+0.55, 0.0, 1.0));
  meat = mix(meat, char, clamp(marks*1.15 + charr*0.45, 0.0, 1.0));
  meat = mix(meat, char, smoothstep(0.80, 1.0, rad) * 0.75);        // burnt edge
  meat += vec3(0.9,0.82,0.70) * speck * 0.05;                       // salt/fat glints
  meat += vec3(0.20,0.10,0.06) * smoothstep(0.4,1.0,blist) * 0.5;

  // juices: broad wet highlight that catches the fire
  float spec = pow(max(0.0, fbm3(vec3(uv*7.0, uTime*0.12))), 2.0);
  meat += vec3(1.0,0.72,0.42) * spec * 0.10;
  // fire rim light from below
  meat += vec3(1.0,0.34,0.07) * smoothstep(0.55,1.0,rad) * (0.06 + uHeat*0.18);

  gl_FragColor = vec4(meat, 1.0);
}`;

/* ---------------- wet asphalt overlay ---------------- */
const ASPHALT_FRAG = NOISE + `
uniform float uTime, uInt;
varying vec2 vUv;
void main(){
  vec2 uv = vUv*14.0;
  float n = fbm3(vec3(uv, uTime*0.02));
  float wet = smoothstep(0.30, 0.85, n*0.7 + fbm3(vec3(uv*0.5, uTime*0.01))*0.6 + 0.45);
  float a = mix(0.94, 0.34, wet);
  vec3 col = mix(vec3(0.030,0.028,0.026), vec3(0.075,0.068,0.062), n*0.5+0.5);
  float d = length(vUv-0.5);
  a *= smoothstep(0.86, 0.30, d);
  gl_FragColor = vec4(col, a*uInt);
}`;

/* ---------------- helpers ---------------- */
function tex(fn, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
function glowTexture() {
  return tex((g, w, h) => {
    const r = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    r.addColorStop(0, 'rgba(255,240,220,1)'); r.addColorStop(0.18, 'rgba(255,180,90,.85)');
    r.addColorStop(0.45, 'rgba(255,90,20,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }, 256, 256);
}
function stripeTexture(a, b, w) {
  return tex((g, W, H) => {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    g.fillStyle = b; for (let x = 0; x < W; x += w * 2) g.fillRect(x, 0, w, H);
  }, 512, 64);
}
function brickTexture() {
  return tex((g, W, H) => {
    g.fillStyle = '#161311'; g.fillRect(0, 0, W, H);
    const bh = 34, bw = 78;
    for (let y = 0, r = 0; y < H; y += bh, r++) {
      for (let x = (r % 2 ? -bw / 2 : 0); x < W; x += bw) {
        const v = 14 + Math.random() * 16;
        g.fillStyle = `rgb(${v + 10},${v + 4},${v})`;
        g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
      }
    }
    g.fillStyle = 'rgba(0,0,0,.35)';
    for (let i = 0; i < 220; i++) g.fillRect(Math.random() * W, Math.random() * H, 40 + Math.random() * 90, 2);
  }, 1024, 512);
}
function signTexture(img) {
  return tex((g, W, H) => {
    g.fillStyle = '#07080a'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(183,138,72,.75)'; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20);
    const cy = H / 2, txt = 'بلحمة';
    g.font = '900 ' + Math.round(H * 0.50) + 'px "Noto Kufi Arabic","Cairo",sans-serif';
    g.textAlign = 'right'; g.textBaseline = 'middle';
    const grad = g.createLinearGradient(0, H * 0.2, 0, H * 0.82);
    grad.addColorStop(0, '#fff7e6'); grad.addColorStop(0.35, '#e5c99a'); grad.addColorStop(0.72, '#b78a48'); grad.addColorStop(1, '#f0dcb4');
    g.shadowColor = 'rgba(255,150,60,.85)'; g.shadowBlur = 44;
    g.fillStyle = grad; g.fillText(txt, W - 60, cy + 6);
    g.shadowBlur = 0;
    g.font = '400 ' + Math.round(H * 0.10) + 'px "Bebas Neue",sans-serif';
    g.textAlign = 'center'; g.fillStyle = 'rgba(183,138,72,.95)';
    g.fillText('CHARCOAL  GRILL', W * 0.5, H * 0.88);
    if (img && img.complete && img.naturalWidth) {
      const s = H * 0.62; g.drawImage(img, 34, cy - s / 2, s, s);
    }
  }, 1024, 320);
}
function windowTexture() {
  return tex((g, W, H) => {
    const r = g.createRadialGradient(W * 0.5, H * 1.02, 0, W * 0.5, H * 0.95, H * 1.15);
    r.addColorStop(0, 'rgba(255,214,150,.98)'); r.addColorStop(0.32, 'rgba(240,138,58,.72)');
    r.addColorStop(0.7, 'rgba(96,42,14,.5)'); r.addColorStop(1, 'rgba(12,10,8,.96)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 3; i++) {
      const x = W * (0.22 + i * 0.28), y = H * 0.30;
      const lg = g.createRadialGradient(x, y, 0, x, y, H * 0.16);
      lg.addColorStop(0, 'rgba(255,238,200,.95)'); lg.addColorStop(0.45, 'rgba(255,170,90,.45)'); lg.addColorStop(1, 'rgba(255,120,40,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(x, y, H * 0.16, 0, 6.29); g.fill();
      g.strokeStyle = 'rgba(20,14,10,.8)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, y); g.stroke();
    }
    g.fillStyle = 'rgba(14,10,8,.82)';
    for (let i = 0; i < 2; i++) {
      const x = W * (0.28 + i * 0.44), y = H * 0.78;
      g.fillRect(x - W * 0.055, y, W * 0.11, H * 0.035);
      g.fillRect(x - W * 0.012, y + H * 0.035, W * 0.024, H * 0.13);
      [-1, 1].forEach(sx => {
        const fx = x + sx * W * 0.075, fy = y - H * 0.055;
        g.beginPath(); g.arc(fx, fy, H * 0.030, 0, 6.29); g.fill();
        g.beginPath(); g.ellipse(fx, fy + H * 0.070, W * 0.024, H * 0.050, 0, 0, 6.29); g.fill();
      });
    }
    const gg = g.createLinearGradient(0, H * 0.52, 0, H * 0.64);
    gg.addColorStop(0, 'rgba(255,150,60,0)'); gg.addColorStop(0.5, 'rgba(255,132,44,.55)'); gg.addColorStop(1, 'rgba(255,90,20,0)');
    g.fillStyle = gg; g.fillRect(0, H * 0.52, W, H * 0.12);
    g.strokeStyle = 'rgba(9,8,7,.92)'; g.lineWidth = 12;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(W * i / 3, 0); g.lineTo(W * i / 3, H); g.stroke(); }
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke(); }
    g.strokeRect(3, 3, W - 6, H - 6);
  }, 512, 512);
}

export function createIntro(opts) {
  const host = (opts.canvas && opts.canvas.parentNode) || document.body;
  const canvas = document.createElement('canvas');
  canvas.className = 'intro-fx intro-gl';
  if (opts.canvas) opts.canvas.style.display = 'none';
  host.insertBefore(canvas, opts.canvas || null);
  const mobile = !!opts.mobile;
  const NO = (() => { const m = /[?&]no=([a-z,]+)/.exec(location.search); return m ? m[1].split(',') : []; })();
  const freeze = (() => { const m = /[?&]t=([0-9.]+)/.exec(location.search); return m ? Math.min(0.999, parseFloat(m[1])) : null; })();
  const W = () => canvas.clientWidth || window.innerWidth;
  const H = () => canvas.clientHeight || window.innerHeight;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { canvas.remove(); if (opts.canvas) opts.canvas.style.display = ''; return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.6));
  renderer.setSize(W(), H(), false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.setClearColor(0x050403, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090605, 0.013);
  const cam = new THREE.PerspectiveCamera(52, W() / H(), 0.1, 500);
  const clock = new THREE.Clock();

  /* ---------- real PBR textures (CC0) ---------- */
  const MAXA = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const TX = (path, srgb, rx, ry) => {
    const t = new THREE.TextureLoader().load(path);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = MAXA;
    return t;
  };
  const envMap = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createLinearGradient(0, 0, 0, 128);
    grd.addColorStop(0.0, '#0a0705'); grd.addColorStop(0.42, '#2a1409');
    grd.addColorStop(0.62, '#7a3410'); grd.addColorStop(0.78, '#1a0c06'); grd.addColorStop(1.0, '#050302');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
    g.fillStyle = 'rgba(255,150,70,0.55)'; g.beginPath(); g.ellipse(70, 84, 46, 12, 0, 0, 6.29); g.fill();
    g.fillStyle = 'rgba(255,190,120,0.30)'; g.beginPath(); g.ellipse(190, 92, 30, 8, 0, 0, 6.29); g.fill();
    const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace;
    const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromEquirectangular(t);
    pm.dispose(); return rt.texture;
  })();
  scene.environment = envMap;
  const fill = new THREE.HemisphereLight(0xffb070, 0x120a06, 0.55);
  fill.position.set(0, 12, -18); scene.add(fill);

  /* ---------- post ---------- */
  let composer = null, bloom = null, finalPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), mobile ? 0.45 : 0.56, 0.70, 0.64);
    composer.addPass(bloom);
    finalPass = new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uGrain: { value: 0.032 }, uVig: { value: 0.85 }, uAber: { value: 0.0016 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float uTime,uGrain,uVig,uAber; varying vec2 vUv;
        float rnd(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime)*43758.5453); }
        void main(){
          vec2 d = (vUv-0.5);
          float r2 = dot(d,d);
          vec2 off = d * uAber * (0.6 + r2*3.0);
          vec3 col;
          col.r = texture2D(tDiffuse, vUv + off).r;
          col.g = texture2D(tDiffuse, vUv).g;
          col.b = texture2D(tDiffuse, vUv - off).b;
          col *= 1.0 - uVig * smoothstep(0.18, 0.72, r2*1.6);
          col += (rnd(vUv*vec2(1.0,1.0)) - 0.5) * uGrain;
          gl_FragColor = vec4(col, 1.0);
        }`
    });
    composer.addPass(finalPass);
  } catch (e) { composer = null; }

  let bokeh = null;
  if (composer && !mobile) {
    try {
      bokeh = new BokehPass(scene, cam, { focus: 20.0, aperture: 0.0012, maxblur: 0.010 });
      composer.insertPass(bokeh, 1);
    } catch (e) { bokeh = null; }
  }

  /* ---------- ground ---------- */
  const groundMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } }, vertexShader: VS, fragmentShader: GROUND_FRAG
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; scene.add(ground);

  /* ---------- embers + sparks ---------- */
  function points(count, size, colorA, colorB, spread) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3), seed = new Float32Array(count), sz = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * 24;
      pos[i * 3 + 2] = -spread * 0.45 + Math.random() * spread * 0.7;
      seed[i] = Math.random(); sz[i] = size * (0.35 + Math.random() * 1.3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPix: { value: 1 }, uFade: { value: 1 }, uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) } },
      vertexShader: `attribute float aSeed; attribute float aSize; uniform float uTime,uPix; varying float vA;
        void main(){ vec3 p=position; p.y=mod(p.y+uTime*(1.2+aSeed*3.2),24.0);
          p.x+=sin(uTime*0.9+aSeed*6.283)*0.8+sin(uTime*0.31+aSeed*3.0)*0.4;
          p.z+=cos(uTime*0.7+aSeed*4.0)*0.6;
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          gl_PointSize=aSize*uPix*(30.0/max(1.0,-mv.z));
          vA=smoothstep(24.0,3.0,p.y)*smoothstep(0.0,1.5,p.y);
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uColorA,uColorB; uniform float uFade; varying float vA;
        void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d);
          float a=smoothstep(0.5,0.0,r); vec3 c=mix(uColorB,uColorA,smoothstep(0.0,0.45,r));
          gl_FragColor=vec4(c,a*a*vA*uFade); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }
  const embers = points(mobile ? 320 : 900, 13, 0xffd28a, 0xff4a08, 64);
  const sparks = points(mobile ? 120 : 340, 6, 0xfff0d0, 0xff7a1a, 42);
  scene.add(embers, sparks);
  if (NO.includes('embers')) { embers.visible = false; sparks.visible = false; }

  /* ---------- fire billboards ---------- */
  const fireMat = () => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uInt: { value: 0 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: VS, fragmentShader: FIRE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const fires = [];
  const NF = mobile ? 7 : 13;
  for (let i = 0; i < NF; i++) {
    const near = i < (mobile ? 2 : 4);
    const m = fireMat();
    const w = near ? 3.4 + Math.random() * 1.6 : 2.2 + Math.random() * 2.4;
    const h = near ? 6.0 + Math.random() * 2.4 : 4.4 + Math.random() * 3.4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    const z = near ? -2.6 - i * 1.5 : -9 - Math.random() * 16;
    mesh.position.set((Math.random() - 0.5) * (near ? 9 : 30), h / 2 - 0.2, z);
    mesh.userData = { ph: Math.random() * 6.28, h };
    fires.push(mesh); if (!NO.includes('fire')) scene.add(mesh);
  }

  // flames licking up between the bars (fixed: they are meant to be close to the lens at the grill beat)
  const grateFires = [];
  for (let i = 0; i < (mobile ? 3 : 5); i++) {
    const m = fireMat();
    const w = 2.2 + Math.random() * 1.6, h = 3.4 + Math.random() * 2.4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    mesh.position.set(-6 + i * 3.0 + (Math.random() - 0.5) * 1.2, 1.0 + h / 2, -12.6 - Math.random() * 2.0);
    mesh.userData = { ph: Math.random() * 6.28, h, fixed: true };
    grateFires.push(mesh); if (!NO.includes('fire')) scene.add(mesh);
  }

  /* ---------- smoke volume ---------- */
  const smokeMat = () => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uInt: { value: 0 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: VS, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false
  });
  const smokes = [];
  const NS = mobile ? 4 : 8;
  for (let i = 0; i < NS; i++) {
    const m = smokeMat();
    const s = 16 + Math.random() * 14;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m);
    mesh.position.set((Math.random() - 0.5) * 26, 7 + Math.random() * 9, -8 - Math.random() * 20);
    mesh.userData = { ph: Math.random() * 6.28 };
    smokes.push(mesh); if (!NO.includes('smoke')) scene.add(mesh);
  }

  /* ---------- grill: coal bed + bars + meat ---------- */
  const grill = new THREE.Group(); grill.position.set(0, 0, -10); scene.add(grill);
  const coalMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } }, vertexShader: VS, fragmentShader: COAL_FRAG });
  const coal = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), coalMat);
  coal.rotation.x = -Math.PI / 2; coal.position.y = 0.05; grill.add(coal);

  const NCOAL = mobile ? 90 : 170;
  const coalGeo = new THREE.IcosahedronGeometry(0.30, 1);
  const coalMatX = new THREE.ShaderMaterial({
    uniforms: { uHeat: { value: 0 }, uTime: { value: 0 } },
    vertexShader: `attribute float aHot; varying float vHot; varying vec3 vN; varying vec3 vV;
      void main(){ vHot = aHot; vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0);
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `uniform float uHeat, uTime; varying float vHot; varying vec3 vN; varying vec3 vV;
      void main(){
        float facing = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
        vec3 charcoal = mix(vec3(0.012,0.010,0.009), vec3(0.042,0.033,0.028), facing);
        vec3 emberCol = mix(vec3(0.85,0.10,0.02), vec3(1.0,0.55,0.14), vHot);
        // heat lives in the crevices (faces turned away from the camera) and on the hottest chunks
        float crevice = 1.0 - facing;
        float glow = (vHot * 0.85 + crevice * 0.35 * vHot) * uHeat;
        vec3 col = charcoal + emberCol * glow * (1.4 + 0.25 * sin(uTime * 3.1 + vHot * 40.0));
        gl_FragColor = vec4(col, 1.0);
      }`
  });
  const coalInst = new THREE.InstancedMesh(coalGeo, coalMatX, NCOAL);
  {
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
    const hot = new Float32Array(NCOAL);
    for (let i = 0; i < NCOAL; i++) {
      const x = (Math.random() - 0.5) * 26, z = (Math.random() - 0.5) * 16;
      sc.set(0.34 + Math.random() * 0.55, 0.16 + Math.random() * 0.3, 0.34 + Math.random() * 0.55);
      q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
      m4.compose(new THREE.Vector3(x, 0.04 + Math.random() * 0.10, z), q, sc);
      coalInst.setMatrixAt(i, m4);
      // most chunks are cold charcoal; the heat is carried by the seams in the bed shader
      const r = Math.random();
      hot[i] = r > 0.93 ? 0.70 + Math.random() * 0.25 : (r > 0.80 ? 0.14 + Math.random() * 0.16 : 0.0);
    }
    coalGeo.setAttribute('aHot', new THREE.InstancedBufferAttribute(hot, 1));
    coalInst.instanceMatrix.needsUpdate = true;
  }
  if (!NO.includes('coal')) grill.add(coalInst);

  const barTex = TX('assets/tex/steel_color.jpg', true, 1, 6);
  const barNrm = TX('assets/tex/steel_normal.jpg', false, 1, 6);
  const barRgh = TX('assets/tex/steel_rough.jpg', false, 1, 6);
  const barMat = new THREE.MeshStandardMaterial({
    map: barTex, normalMap: barNrm, roughnessMap: barRgh, normalScale: new THREE.Vector2(0.7, 0.7),
    color: 0xa8a29a, metalness: 0.92, roughness: 0.55,
    emissive: 0xff3c08, emissiveIntensity: 0.02
  });
  const barGeo = new THREE.CylinderGeometry(0.095, 0.095, 15, 12, 1, false);
  barGeo.rotateX(Math.PI / 2);
  const bars = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(barGeo, barMat);
    b.position.set(-8 + i * 2, 1.15, 0); grill.add(b); bars.push(b);
  }
  const crossGeo = new THREE.CylinderGeometry(0.085, 0.085, 14, 12, 1, false);
  crossGeo.rotateZ(Math.PI / 2);
  const cross1 = new THREE.Mesh(crossGeo, barMat);
  cross1.position.set(0, 1.26, -6); grill.add(cross1);
  const cross2 = cross1.clone(); cross2.position.z = 6; grill.add(cross2);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x1b1917, metalness: 0.9, roughness: 0.5 });
  [-7.9, 7.9].forEach(x => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 15, 12), railMat);
    r.rotation.x = Math.PI / 2; r.position.set(x, 1.05, 0); grill.add(r);
  });

  function makePatty() {
    const g = new THREE.CylinderGeometry(0.85, 0.85, 0.52, 48, 7, false);
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const r = Math.hypot(v.x, v.z), ang = Math.atan2(v.z, v.x);
      const rimF = Math.min(1, r / 0.85);
      // rounded, slightly sunken top and bottom instead of a dome
      const flat = 1 - Math.pow(rimF, 5.0);
      v.y *= 0.18 + 0.82 * Math.pow(flat, 0.6);
      // irregular hand-pressed outline
      const wob = 1 + 0.055 * Math.sin(ang * 5.0 + 0.7) + 0.035 * Math.sin(ang * 11.0 + 1.9);
      v.x *= wob; v.z *= wob;
      // surface lumps: pressed meat is uneven, not smooth
      const lump = 0.030 * Math.sin(v.x * 7.1) * Math.cos(v.z * 6.3)
                 + 0.018 * Math.sin(v.x * 13.0 + v.z * 9.0);
      v.y += (v.y >= 0 ? lump : -lump * 0.5);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }

  const meatTex = (name, rep) => ({
    map: TX('assets/tex/meat_' + name + '_color.jpg', true, rep),
    normalMap: TX('assets/tex/meat_' + name + '_normal.jpg', false, rep),
    roughnessMap: TX('assets/tex/meat_' + name + '_rough.jpg', false, rep)
  });
  const pattyMat = new THREE.MeshStandardMaterial(Object.assign({
    normalScale: new THREE.Vector2(1.1, 1.1), roughness: 1.0, metalness: 0.0, color: 0xd8c8b4, envMapIntensity: 0.55
  }, meatTex('seared', 1)));
  const koftaMat = new THREE.MeshStandardMaterial(Object.assign({
    normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1.0, metalness: 0.0, color: 0xc9a98e, envMapIntensity: 0.5
  }, meatTex('crust', 1)));
  const kebabMat = new THREE.MeshStandardMaterial(Object.assign({
    normalScale: new THREE.Vector2(1.0, 1.0), roughness: 1.0, metalness: 0.0, color: 0xbf9a80, envMapIntensity: 0.5
  }, meatTex('seared', 2)));

  const shadowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(0,0,0,0.85)'); grd.addColorStop(0.55, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const contact = (w, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: 0.62, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 1.29; return m;
  };

  function makeKofta() {
    const g = new THREE.CylinderGeometry(0.26, 0.30, 2.3, 16, 8, false);
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const ridge = 1 + 0.11 * Math.sin(v.y * 12.0) + 0.05 * Math.sin(v.y * 27.0 + 1.7);
      v.x *= ridge; v.z *= ridge;
      v.x += Math.sin(v.y * 3.1) * 0.05; v.z += Math.cos(v.y * 2.6) * 0.05;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  }
  function makeKebabCube(size) {
    const g = new THREE.BoxGeometry(size, size, size, 5, 5, 5);
    const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const n = 1 - 0.10 * Math.sin(v.x * 9.0) * Math.cos(v.z * 8.0) - 0.06 * Math.sin(v.y * 11.0);
      v.x *= n; v.z *= n;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals(); return g;
  }

  const meats = [];
  {
    const m = new THREE.Mesh(makePatty(), pattyMat);
    m.scale.set(1.5, 1.05, 1.2); m.position.set(-2.6, 1.5, 0.4);
    grill.add(m); meats.push(m);
    const cs = contact(3.0, 2.4); cs.position.set(-2.6, 1.29, 0.4); grill.add(cs);
  }
  {
    const grp = new THREE.Group(); grp.position.set(0.7, 1.62, -1.6);
    for (let i = 0; i < 3; i++) {
      const k = new THREE.Mesh(makeKofta(), koftaMat);
      k.rotation.z = Math.PI / 2; k.position.set(0, 0, i * 0.78 - 0.78);
      k.rotation.x = (Math.random() - 0.5) * 0.1; grp.add(k);
    }
    const skewer = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.4, 8), barMat);
    skewer.rotation.z = Math.PI / 2; grp.add(skewer);
    grill.add(grp); meats.push(grp);
    const cs = contact(3.2, 2.6); cs.position.set(0.7, 1.29, -1.6); grill.add(cs);
  }
  {
    const grp = new THREE.Group(); grp.position.set(3.3, 1.6, 1.0);
    for (let i = 0; i < 4; i++) {
      const k = new THREE.Mesh(makeKebabCube(0.62), kebabMat);
      k.position.set(0, 0, i * 0.74 - 1.1);
      k.rotation.set((Math.random() - 0.5) * 0.25, Math.random() * 3.1, (Math.random() - 0.5) * 0.25);
      grp.add(k);
    }
    const skewer = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 3.8, 8), barMat);
    skewer.rotation.z = Math.PI / 2; grp.add(skewer);
    grill.add(grp); meats.push(grp);
    const cs = contact(3.2, 2.4); cs.position.set(3.3, 1.29, 1.0); grill.add(cs);
  }

  const grillLight = new THREE.PointLight(0xff7a24, 0, 34, 2);
  grillLight.position.set(0, 2.4, -8); scene.add(grillLight);

  /* ---------- emblem grate (forms above the grill) ---------- */
  const emblem = new THREE.Group(); emblem.position.set(0, 5.4, -13.5); scene.add(emblem);
  const emblemBars = [];
  const embMat = new THREE.MeshStandardMaterial({ color: 0x0a0908, metalness: 0.88, roughness: 0.26, emissive: 0xff3d08, emissiveIntensity: 0 });
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 4.0, 0.34), embMat);
    b.position.set(-1.6 + i * 0.8, 0, 0);
    b.userData = { home: b.position.y, delay: i * 0.02 };
    emblem.add(b); emblemBars.push(b);
  }
  const embGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff8a3c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  embGlow.scale.setScalar(9); embGlow.position.set(0, 0.2, -0.4); emblem.add(embGlow);

  /* ---------- storefront ---------- */
  const facade = new THREE.Group(); facade.position.set(0, 0, -34); facade.visible = false; scene.add(facade);
  const emblemImg = new Image(); emblemImg.src = 'assets/brand/emblem-metal.svg';
  const wallMat = new THREE.MeshStandardMaterial({
    map: TX('assets/tex/brick_color.jpg', true, 9, 4),
    normalMap: TX('assets/tex/brick_normal.jpg', false, 9, 4),
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: 0xa08d7c, roughness: 0.94, metalness: 0.03, envMapIntensity: 0.6
  });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(48, 22, 1.2), wallMat);
  wall.position.set(0, 11, 0); facade.add(wall);
  const woodMat = new THREE.MeshStandardMaterial({
    map: TX('assets/tex/wood_color.jpg', true, 1, 6), normalMap: TX('assets/tex/wood_normal.jpg', false, 1, 6),
    normalScale: new THREE.Vector2(1.1, 1.1), color: 0x4a3122, roughness: 0.86, metalness: 0.05
  });
  const pil1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 22, 2.4), woodMat);
  pil1.position.set(-23, 11, 0.6); facade.add(pil1);
  const pil2 = pil1.clone(); pil2.position.x = 23; facade.add(pil2);

  const awning = new THREE.Mesh(new THREE.BoxGeometry(48, 1.1, 5.4), new THREE.MeshStandardMaterial({ map: stripeTexture('#141210', '#b78a48', 30), roughness: 0.85 }));
  awning.position.set(0, 14.2, 2.6); awning.rotation.x = -0.10; facade.add(awning);

  const signMat = new THREE.MeshStandardMaterial({ map: signTexture(emblemImg), emissive: 0xffffff, emissiveMap: signTexture(emblemImg), emissiveIntensity: 1.15, roughness: 0.5, metalness: 0.2 });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(17, 5.3), signMat);
  sign.position.set(0, 10.4, 0.75); facade.add(sign);

  const winTex = windowTexture();
  const winMat = new THREE.MeshStandardMaterial({ map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 0.85, roughness: 0.35, metalness: 0.1 });
  [-13.5, 13.5].forEach(x => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 8.2), winMat);
    w.position.set(x, 5.2, 0.72); facade.add(w);
  });
  const doorWood = new THREE.MeshStandardMaterial({
    map: TX('assets/tex/wood_color.jpg', true, 1.4, 3), normalMap: TX('assets/tex/wood_normal.jpg', false, 1.4, 3),
    normalScale: new THREE.Vector2(1.3, 1.3), color: 0x3a2416, roughness: 0.62, metalness: 0.12, envMapIntensity: 0.5
  });
  const doorGroup = new THREE.Group(); doorGroup.position.set(0, 4.4, 0.70); facade.add(doorGroup);
  // recess: a dark box behind the opening so the doorway has depth
  const recess = new THREE.Mesh(new THREE.BoxGeometry(6.2, 9.0, 0.9), new THREE.MeshStandardMaterial({ color: 0x120d09, roughness: 0.9 }));
  recess.position.set(0, 0, -0.55); doorGroup.add(recess);
  // two leaves with inset panels
  [-1, 1].forEach(side => {
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(2.55, 8.4, 0.16), doorWood);
    leaf.position.set(side * 1.32, 0, 0); doorGroup.add(leaf);
    [[2.3, 2.2, 1.6], [-0.2, 2.6, 1.2], [-2.6, 2.2, 1.6]].forEach(([y, ph, pw]) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.06), new THREE.MeshStandardMaterial({
        map: TX('assets/tex/wood_color.jpg', true, 0.8, 1.6), normalMap: TX('assets/tex/wood_normal.jpg', false, 0.8, 1.6),
        color: 0x2e1c11, roughness: 0.7, metalness: 0.1
      }));
      panel.position.set(side * 1.32, y, 0.10); doorGroup.add(panel);
    });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 10), new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 1.0, roughness: 0.3, envMapIntensity: 1.2 }));
    handle.position.set(side * 0.42, -0.2, 0.18); doorGroup.add(handle);
  });
  // light escaping through the door gap
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 8.2), new THREE.MeshBasicMaterial({ color: 0xffb877, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  gap.position.set(0, 0, 0.12); doorGroup.add(gap);
  const door = doorGroup;
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.6), new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.22 }));
  doorGlow.position.set(0, 4.2, 0.80); facade.add(doorGlow);

  const awnShadow = tex((g, W, H) => {
    const lg = g.createLinearGradient(0, 0, 0, H);
    lg.addColorStop(0, 'rgba(0,0,0,0.78)'); lg.addColorStop(0.45, 'rgba(0,0,0,0.38)'); lg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
  }, 64, 128);
  const awnSh = new THREE.Mesh(new THREE.PlaneGeometry(48, 5.0), new THREE.MeshBasicMaterial({ map: awnShadow, transparent: true, depthWrite: false, opacity: 0.9 }));
  awnSh.position.set(0, 11.6, 0.66); facade.add(awnSh);

  const poolTex = tex((g, W, H) => {
    const rg = g.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.5);
    rg.addColorStop(0, 'rgba(255,176,96,0.85)'); rg.addColorStop(0.4, 'rgba(255,132,52,0.42)');
    rg.addColorStop(0.75, 'rgba(180,70,20,0.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, W, H);
  }, 256, 256);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(60, 26), new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.06, -24); scene.add(spill);

  const smearTex = tex((g, W, H) => {
    g.clearRect(0, 0, W, H);
    [[0.12, 0.20], [0.42, 0.62], [0.80, 0.92]].forEach(([a, b]) => {
      const lg = g.createLinearGradient(0, 0, 0, H);
      lg.addColorStop(0, 'rgba(255,170,90,0.55)'); lg.addColorStop(0.5, 'rgba(255,120,44,0.22)'); lg.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = lg; g.fillRect(W * a, 0, W * (b - a), H);
    });
  }, 256, 256);
  const smear = new THREE.Mesh(new THREE.PlaneGeometry(52, 16), new THREE.MeshBasicMaterial({ map: smearTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  smear.rotation.x = -Math.PI / 2; smear.position.set(0, 0.05, -27); scene.add(smear);

  const keyLight = new THREE.PointLight(0xffc08a, 90, 60, 2); keyLight.position.set(2.5, 8.0, -4.0); scene.add(keyLight);
  const signLight = new THREE.PointLight(0xff9a4a, 0, 90, 2);
  signLight.position.set(0, 9.5, -28); scene.add(signLight);
  const facadeLight = new THREE.PointLight(0xff7a2a, 0, 70, 2);
  facadeLight.position.set(0, 3.2, -30); scene.add(facadeLight);
  const wallLight = new THREE.PointLight(0xffb070, 0, 90, 2);
  wallLight.position.set(0, 17.0, -26); scene.add(wallLight);
  const sideLight = new THREE.PointLight(0xffa060, 0, 60, 2);
  sideLight.position.set(-20, 6.0, -27); scene.add(sideLight);

  /* ---------- wet asphalt ---------- */
  let mirror = null;
  try {
    if (!mobile) {
      mirror = new Reflector(new THREE.PlaneGeometry(160, 120), { color: 0x8a8a8a, textureWidth: 512, textureHeight: 512, clipBias: 0.003 });
      mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0.01, -16);
      mirror.visible = false; scene.add(mirror);
    }
  } catch (e) { mirror = null; }
  const asphaltMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uInt: { value: 0 } }, vertexShader: VS, fragmentShader: ASPHALT_FRAG, transparent: true, depthWrite: false });
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(160, 120), asphaltMat);
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.set(0, 0.03, -16);
  asphalt.visible = false; scene.add(asphalt);

  /* ---------- timeline ---------- */
  const DUR = mobile ? 13.0 : 16.0;
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const ease = t => t * t * (3 - 2 * t);
  const camPath = [
    { t: 0.00, p: [0, 0.9, 15.0], l: [0, 0.7, 6.0] },
    { t: 0.16, p: [0, 1.5, 8.6], l: [0, 0.9, 0.0] },
    { t: 0.32, p: [0, 2.4, 1.4], l: [0, 1.6, -8.0] },
    { t: 0.44, p: [0, 4.6, -4.0], l: [0, 1.4, -10.0] },
    { t: 0.55, p: [1.9, 3.9, -7.2], l: [0, 1.6, -10.6] },
    { t: 0.64, p: [0.6, 3.7, -7.4], l: [0, 1.9, -10.6] },
    { t: 0.74, p: [0, 4.4, -7.0], l: [0, 5.6, -11.5] },
    { t: 0.86, p: [0, 4.6, -3.0], l: [0, 5.8, -12.0] },
    { t: 1.00, p: [0, 4.4, 8.5], l: [0, 8.4, -30.0] }
  ];
  function camAt(t) {
    let i = 0; while (i < camPath.length - 2 && t > camPath[i + 1].t) i++;
    const a = camPath[i], b = camPath[i + 1];
    const k = ease(seg(t, a.t, b.t));
    cam.position.set(lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k));
    cam.lookAt(lerp(a.l[0], b.l[0], k), lerp(a.l[1], b.l[1], k), lerp(a.l[2], b.l[2], k));
    if (mobile) cam.position.z += 3.0 + 2.2 * seg(t, 0.30, 0.50) * (1 - seg(t, 0.70, 0.86));
  }

  let raf = 0, t0 = 0, running = false, ended = false;
  const root = document.getElementById('intro');
  const stage = (cls, at) => setTimeout(() => { if (root && running) root.classList.add(cls); }, at * 1000);
  function stages() {
    if (freeze != null) {
      [['st-emblem', 0.72], ['st-word', 0.84], ['st-slogan', 0.90], ['st-clear', 0.94]].forEach(([c, v]) => { if (freeze >= v) root.classList.add(c); });
      return;
    }
    stage('st-emblem', DUR * 0.72);
    stage('st-word', DUR * 0.84);
    stage('st-slogan', DUR * 0.90);
    stage('st-clear', DUR * 0.94);
  }

  function frame() {
    if (!running) return;
    const t = freeze != null ? freeze : Math.min(1, (performance.now() - t0) / 1000 / DUR);
    const el = t * DUR;
    camAt(t);
    const heat = seg(t, 0.02, 0.30) * (1 - seg(t, 0.88, 1.0));
    groundMat.uniforms.uTime.value = el;
    groundMat.uniforms.uHeat.value = heat * 0.75;

    [embers, sparks].forEach((p, i) => {
      p.material.uniforms.uTime.value = el * (i ? 1.9 : 1);
      p.material.uniforms.uPix.value = renderer.getPixelRatio() * (H() / 900);
      p.material.uniforms.uFade.value = (i ? 1.0 : 0.75) * (1 - 0.72 * seg(t, 0.80, 0.95));
    });

    const fireI = seg(t, 0.10, 0.34) * (1 - seg(t, 0.80, 0.92));
    fires.forEach(f => {
      f.material.uniforms.uTime.value = el + f.userData.ph;
      const fdist = f.position.distanceTo(cam.position);
      const nearFade = seg(fdist, 5.0, 12.0);          // 0 when the plane is almost on the lens
      f.material.uniforms.uInt.value = fireI * (0.75 + 0.25 * Math.sin(el * 2.3 + f.userData.ph)) * nearFade;
      f.rotation.y = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z);
      f.position.y = f.userData.h / 2 - 0.2 + Math.sin(el * 2.0 + f.userData.ph) * 0.10;
    });

    grateFires.forEach(f => {
      f.material.uniforms.uTime.value = el + f.userData.ph;
      f.material.uniforms.uInt.value = seg(t, 0.26, 0.44) * (1 - seg(t, 0.80, 0.90)) * (0.55 + 0.45 * Math.sin(el * 3.1 + f.userData.ph));
      f.rotation.y = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z);
    });

    const smokeI = seg(t, 0.06, 0.30) * (1 - seg(t, 0.84, 0.96));
    smokes.forEach(s => {
      s.material.uniforms.uTime.value = el * 0.6 + s.userData.ph;
      s.material.uniforms.uInt.value = smokeI;
      s.rotation.y = Math.atan2(cam.position.x - s.position.x, cam.position.z - s.position.z);
    });

    // grill + meat
    coalMat.uniforms.uTime.value = el;
    coalMat.uniforms.uHeat.value = seg(t, 0.18, 0.40) * (1 - seg(t, 0.86, 0.97));
    meats.forEach(m => { m.visible = t > 0.30; });
    coalMatX.uniforms.uHeat.value = seg(t, 0.16, 0.38) * (1 - seg(t, 0.84, 0.96));
    coalMatX.uniforms.uTime.value = el;
    grillLight.intensity = 34 * seg(t, 0.18, 0.42) * (1 - seg(t, 0.86, 0.98)) * (0.9 + 0.1 * Math.sin(el * 7));

    // emblem assembly
    const form = seg(t, 0.58, 0.72);
    emblemBars.forEach((b, i) => {
      const k = ease(seg(t, 0.58 + b.userData.delay, 0.72));
      b.position.y = b.userData.home + (1 - k) * 16;
      b.rotation.z = (1 - k) * (i % 2 ? 0.6 : -0.6);
    });
    emblem.scale.setScalar(lerp(1.25, 1, ease(form)));
    embGlow.material.opacity = seg(t, 0.60, 0.72) * (1 - seg(t, 0.88, 0.99)) * 0.85;
    embMat.emissiveIntensity = seg(t, 0.62, 0.78) * 0.10;

    // clear the foreground before the storefront reveal
    const clear = ease(seg(t, 0.84, 0.92));
    grill.position.y = -7 * clear;
    emblem.position.y = 5.4 - 16 * clear;
    grillLight.intensity *= (1 - clear);
    keyLight.intensity = 90 * (1 - clear * 0.7);

    // storefront
    const fac = seg(t, 0.86, 0.98);
    facade.visible = fac > 0.001;
    signMat.emissiveIntensity = 1.15 * fac;
    winMat.emissiveIntensity = 0.85 * fac;
    signLight.intensity = 260 * fac;
    facadeLight.intensity = 120 * fac;
    wallLight.intensity = 900 * fac;
    sideLight.intensity = 260 * fac;
    spill.material.opacity = 0.85 * fac;
    smear.material.opacity = (mobile ? 0.75 : 0.45) * fac;
    if (mirror) { mirror.visible = fac > 0.4; }
    asphalt.visible = fac > 0.4;
    asphaltMat.uniforms.uTime.value = el;
    asphaltMat.uniforms.uInt.value = seg(t, 0.88, 1.0);

    if (bokeh && bokeh.uniforms) {
      const fFac = seg(t, 0.84, 0.95);
      bokeh.uniforms['focus'].value = lerp(9.0, 34.0, fFac);      // near the grill -> deep in the street
      bokeh.uniforms['aperture'].value = lerp(0.0022, 0.0011, fFac);
    }
    if (finalPass) { finalPass.uniforms.uTime.value = el; }
    if (bloom) { bloom.strength = (mobile ? 0.62 : 0.85) * (0.6 + 0.4 * Math.max(fireI, fac)); }
    window.__i3t = t;
    if (freeze == null) {
      const now = performance.now();
      if (lastT) { perfAcc += (now - lastT); perfN++; }
      lastT = now;
      if (perfN >= 36) {
        const avg = perfAcc / perfN;
        window.__i3avg = avg;
        if (avg > 42 && perfStage < 3) degrade('slow');
        perfAcc = 0; perfN = 0;
      }
    }
    if (composer) composer.render(); else renderer.render(scene, cam);
    if (t >= 1 && !ended && freeze == null) { ended = true; running = false; opts.onEnd && opts.onEnd(); return; }
    raf = requestAnimationFrame(frame);
  }

  /* ---------- quality tiers: degrade hard before a customer ever sees a stutter ---------- */
  const TIER = (() => {
    const q = (/[?&]q=(low|mid|high)/.exec(location.search) || [])[1];
    if (q === 'low') return 'low';
    if (q === 'mid') return 'mid';
    if (q === 'high') return 'high';
    return mobile ? 'mid' : 'high';
  })();
  let tier = TIER;
  let perfAcc = 0, perfN = 0, perfStage = 0, lastT = 0;
  window.__i3tier = tier;

  function degrade(why) {
    perfStage++;
    if (perfStage === 1) {
      // drop the most expensive effects first: bokeh, then bloom
      if (bokeh && composer) { try { composer.removePass(bokeh); } catch (e) { } bokeh = null; }
      if (bloom) bloom.strength *= 0.55;
      tier = 'mid';
    } else if (perfStage === 2) {
      if (bloom && composer) { try { composer.removePass(bloom); } catch (e) { } bloom = null; }
      if (finalPass && composer) { try { composer.removePass(finalPass); } catch (e) { } }
      composer = null;                       // plain renderer from here
      tier = 'low';
    } else if (perfStage >= 3) {
      running = false;
      if (opts.onFallback) { try { opts.onFallback(why); } catch (e) { } }
      else if (opts.onEnd) { try { opts.onEnd(); } catch (e) { } }
    }
    window.__i3tier = tier;
  }

  function resize() {
    renderer.setSize(W(), H(), false);
    cam.aspect = W() / H(); cam.updateProjectionMatrix();
    if (composer) composer.setSize(W(), H());
    if (bloom) bloom.setSize(W(), H());
  }
  window.addEventListener('resize', resize);

  return {
    start() { t0 = performance.now(); running = true; ended = false; stages(); raf = requestAnimationFrame(frame); },
    stop() {
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      try { renderer.dispose(); } catch (e) { }
      canvas.remove(); if (opts.canvas) opts.canvas.style.display = '';
    }
  };
}

window.BELAHMA = window.BELAHMA || {};
window.BELAHMA.intro3d = {
  supported() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  },
  create: createIntro
};
