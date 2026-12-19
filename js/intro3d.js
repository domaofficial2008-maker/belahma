/* Belahma — cinematic 3D intro (three.js). Charcoal landscape -> grill -> meat -> emblem -> word -> storefront. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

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
  vec2 uv = vUv*9.0;
  float n = fbm3(vec3(uv, uTime*0.06));
  float c = fbm3(vec3(uv*2.6 + n*0.7, uTime*0.10));
  float crack = smoothstep(0.035, 0.0, abs(c - 0.5));
  float glow = smoothstep(0.35, 0.9, n*0.6+c*0.6+0.5);
  vec3 col = vec3(0.045,0.038,0.034) * (0.5+n);
  vec3 hot = mix(vec3(1.0,0.22,0.03), vec3(1.0,0.72,0.26), pow(glow,1.6));
  col += hot * (crack*1.15 + glow*0.35) * uHeat;
  float edge = smoothstep(0.0,0.16,vUv.x)*smoothstep(1.0,0.84,vUv.x)*smoothstep(0.0,0.16,vUv.y)*smoothstep(1.0,0.84,vUv.y);
  gl_FragColor = vec4(col, 1.0);
}`;

/* ---------------- meat ---------------- */
const MEAT_FRAG = NOISE + `
uniform float uTime, uHeat;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  float crust = fbm3(vec3(uv*9.0, 1.7))*2.4;
  float charr = smoothstep(0.05, 0.45, abs(fbm3(vec3(uv*13.0, 4.2))));
  float marks = smoothstep(0.60, 0.90, abs(sin(uv.x*30.0))) * 0.9;
  vec3 meat = mix(vec3(0.030,0.016,0.010), vec3(0.115,0.048,0.024), clamp(crust*0.5+0.5,0.0,1.0));
  meat = mix(meat, vec3(0.020,0.016,0.014), clamp(marks*1.1 + charr*0.5, 0.0, 1.0));
  float spec = pow(max(0.0, fbm3(vec3(uv*13.0, uTime*0.15))), 3.0);
  meat += vec3(1.0,0.80,0.55) * spec * 0.22;
  float rim = smoothstep(0.42,0.0, min(min(uv.x,1.0-uv.x), min(uv.y,1.0-uv.y)));
  meat += vec3(1.0,0.36,0.08) * rim * (0.05 + uHeat*0.14);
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
    const r = g.createRadialGradient(W * 0.5, H * 0.95, 0, W * 0.5, H * 0.9, H * 1.05);
    r.addColorStop(0, 'rgba(255,206,140,.95)'); r.addColorStop(0.35, 'rgba(243,140,60,.55)');
    r.addColorStop(0.75, 'rgba(90,40,14,.35)'); r.addColorStop(1, 'rgba(10,9,8,.92)');
    g.fillStyle = r; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(8,8,7,.85)'; g.lineWidth = 10;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(W * i / 3, 0); g.lineTo(W * i / 3, H); g.stroke(); }
    for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(0, H * i / 4); g.lineTo(W, H * i / 4); g.stroke(); }
  }, 512, 512);
}

export function createIntro(opts) {
  const host = (opts.canvas && opts.canvas.parentNode) || document.body;
  const canvas = document.createElement('canvas');
  canvas.className = 'intro-fx intro-gl';
  if (opts.canvas) opts.canvas.style.display = 'none';
  host.insertBefore(canvas, opts.canvas || null);
  const mobile = !!opts.mobile;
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
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x050403, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x090605, 0.013);
  const cam = new THREE.PerspectiveCamera(52, W() / H(), 0.1, 500);
  const clock = new THREE.Clock();

  /* ---------- post ---------- */
  let composer = null, bloom = null, finalPass = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, cam));
    bloom = new UnrealBloomPass(new THREE.Vector2(W(), H()), mobile ? 0.62 : 0.85, 0.75, 0.58);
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
      uniforms: { uTime: { value: 0 }, uPix: { value: 1 }, uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) } },
      vertexShader: `attribute float aSeed; attribute float aSize; uniform float uTime,uPix; varying float vA;
        void main(){ vec3 p=position; p.y=mod(p.y+uTime*(1.2+aSeed*3.2),24.0);
          p.x+=sin(uTime*0.9+aSeed*6.283)*0.8+sin(uTime*0.31+aSeed*3.0)*0.4;
          p.z+=cos(uTime*0.7+aSeed*4.0)*0.6;
          vec4 mv=modelViewMatrix*vec4(p,1.0);
          gl_PointSize=aSize*uPix*(30.0/max(1.0,-mv.z));
          vA=smoothstep(24.0,3.0,p.y)*smoothstep(0.0,1.5,p.y);
          gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uColorA,uColorB; varying float vA;
        void main(){ vec2 d=gl_PointCoord-0.5; float r=length(d);
          float a=smoothstep(0.5,0.0,r); vec3 c=mix(uColorB,uColorA,smoothstep(0.0,0.45,r));
          gl_FragColor=vec4(c,a*a*vA); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }
  const embers = points(mobile ? 320 : 900, 13, 0xffd28a, 0xff4a08, 64);
  const sparks = points(mobile ? 120 : 340, 6, 0xfff0d0, 0xff7a1a, 42);
  scene.add(embers, sparks);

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
    fires.push(mesh); scene.add(mesh);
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
    smokes.push(mesh); scene.add(mesh);
  }

  /* ---------- grill: coal bed + bars + meat ---------- */
  const grill = new THREE.Group(); grill.position.set(0, 0, -10); scene.add(grill);
  const coalMat = new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } }, vertexShader: VS, fragmentShader: COAL_FRAG });
  const coal = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), coalMat);
  coal.rotation.x = -Math.PI / 2; coal.position.y = 0.05; grill.add(coal);

  const barMat = new THREE.MeshStandardMaterial({ color: 0x14120f, metalness: 0.85, roughness: 0.42 });
  const bars = [];
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.26, 15), barMat);
    b.position.set(-8 + i * 2, 1.15, 0); grill.add(b); bars.push(b);
  }
  const cross1 = new THREE.Mesh(new THREE.BoxGeometry(14, 0.2, 0.2), barMat);
  cross1.position.set(0, 1.18, -6); grill.add(cross1);
  const cross2 = cross1.clone(); cross2.position.z = 6; grill.add(cross2);

  const meatMat = () => new THREE.ShaderMaterial({ uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } }, vertexShader: VS, fragmentShader: MEAT_FRAG });
  const meats = [];
  [[-3.2, 0.4, 0.5], [0.6, -1.4, 0.6], [3.4, 1.2, 0.45]].forEach(([x, z, s]) => {
    const m = meatMat();
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.85, 28, 18), m);
    mesh.scale.set(1.6, 0.46, 1.15);
    mesh.position.set(x * 0.8, 1.42, z); mesh.userData = { ph: Math.random() * 6 };
    meats.push(mesh); grill.add(mesh);
  });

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
  const wallMat = new THREE.MeshStandardMaterial({ map: brickTexture(), color: 0x6a625a, roughness: 0.95, metalness: 0.02 });
  const wall = new THREE.Mesh(new THREE.BoxGeometry(48, 22, 1.2), wallMat);
  wall.position.set(0, 11, 0); facade.add(wall);
  const pil1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 22, 2.4), new THREE.MeshStandardMaterial({ color: 0x0d0c0b, roughness: 0.7, metalness: 0.3 }));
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
  const door = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 8.6), new THREE.MeshStandardMaterial({ color: 0x0b0a09, roughness: 0.5, metalness: 0.4, emissive: 0xff6a1e, emissiveIntensity: 0.12 }));
  door.position.set(0, 4.4, 0.76); facade.add(door);
  const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 7.6), new THREE.MeshBasicMaterial({ color: 0xffb066, transparent: true, opacity: 0.22 }));
  doorGlow.position.set(0, 4.2, 0.80); facade.add(doorGlow);

  const keyLight = new THREE.PointLight(0xffc08a, 90, 60, 2); keyLight.position.set(2.5, 8.0, -4.0); scene.add(keyLight);
  const signLight = new THREE.PointLight(0xff9a4a, 0, 90, 2);
  signLight.position.set(0, 9.5, -28); scene.add(signLight);
  const facadeLight = new THREE.PointLight(0xff7a2a, 0, 70, 2);
  facadeLight.position.set(0, 3.2, -30); scene.add(facadeLight);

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
    { t: 0.55, p: [1.6, 3.4, -6.6], l: [0, 1.4, -10.4] },
    { t: 0.64, p: [0.4, 3.0, -6.6], l: [0, 1.8, -10.4] },
    { t: 0.74, p: [0, 4.2, -6.2], l: [0, 5.6, -11.5] },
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
    });

    const fireI = seg(t, 0.10, 0.34) * (1 - seg(t, 0.80, 0.92));
    fires.forEach(f => {
      f.material.uniforms.uTime.value = el + f.userData.ph;
      f.material.uniforms.uInt.value = fireI * (0.75 + 0.25 * Math.sin(el * 2.3 + f.userData.ph));
      f.rotation.y = Math.atan2(cam.position.x - f.position.x, cam.position.z - f.position.z);
      f.position.y = f.userData.h / 2 - 0.2 + Math.sin(el * 2.0 + f.userData.ph) * 0.10;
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
    meats.forEach(m => { m.visible = t > 0.30; m.material.uniforms.uTime.value = el; m.material.uniforms.uHeat.value = heat; });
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
    if (mirror) { mirror.visible = fac > 0.4; }
    asphalt.visible = fac > 0.4;
    asphaltMat.uniforms.uTime.value = el;
    asphaltMat.uniforms.uInt.value = seg(t, 0.88, 1.0);

    if (finalPass) { finalPass.uniforms.uTime.value = el; }
    if (bloom) { bloom.strength = (mobile ? 0.62 : 0.85) * (0.6 + 0.4 * Math.max(fireI, fac)); }
    window.__i3t = t;
    if (composer) composer.render(); else renderer.render(scene, cam);
    if (t >= 1 && !ended && freeze == null) { ended = true; running = false; opts.onEnd && opts.onEnd(); return; }
    raf = requestAnimationFrame(frame);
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
