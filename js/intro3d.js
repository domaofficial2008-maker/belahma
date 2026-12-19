/* =====================================================================
   intro3d.js — المقدمة السينمائية ثلاثية الأبعاد (Three.js)
   جمرة → أرض فحم مولّعة → لهب وشرر → شبكة الشواية → بلحمة المعدنية
   → مدخل المطعم بالليل. كله مظلّل بالشيدر، مفيش فيديو ولا صور.
   لو WebGL مش متاح أو المستخدم طالب حركة أقل، intro.js بيرجع للنسخة 2D.
   ===================================================================== */
import * as THREE from 'three';

const V = `
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    float a=hash(i), b=hash(i+vec2(1.0,0.0)), c=hash(i+vec2(0.0,1.0)), d=hash(i+vec2(1.0,1.0));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }
  float fbm(vec2 p){ float s=0.0, a=0.5; for(int i=0;i<5;i++){ s+=a*noise(p); p*=2.02; a*=0.5; } return s; }
`;
const GROUND_FRAG = V + `
  uniform float uTime, uHeat;
  void main(){
    vec2 uv = vUv * 7.0;
    float n  = fbm(uv + vec2(uTime*0.03, uTime*0.01));
    float g  = fbm(uv*1.9 - vec2(uTime*0.02, 0.0));
    float cr = smoothstep(0.055, 0.0, abs(fbm(uv*2.6 + vec2(uTime*0.02,0.0)) - 0.5));
    float heat = smoothstep(0.46, 0.78, g) * uHeat;
    vec3 col = vec3(0.028,0.025,0.022) * (0.5 + n*1.2);
    vec3 ember = mix(vec3(1.0,0.22,0.03), vec3(1.0,0.66,0.18), pow(n,1.4));
    col += ember * heat * (0.45 + smoothstep(0.84,1.0,n)*1.5);
    col += ember * cr * uHeat * 0.85;
    float d = length(vUv - 0.5);
    col *= smoothstep(0.78, 0.14, d);
    gl_FragColor = vec4(col, 1.0);
  }`;
const FIRE_FRAG = V + `
  uniform float uTime, uInt;
  void main(){
    vec2 uv = vUv;
    float n = fbm(vec2(uv.x*3.2, uv.y*2.6 - uTime*1.9));
    float n2= fbm(vec2(uv.x*6.0, uv.y*4.0 - uTime*3.1));
    float body = smoothstep(0.0,0.28,uv.y) * smoothstep(1.0,0.52,uv.y);
    float edge = smoothstep(0.0,0.30,uv.x) * smoothstep(1.0,0.70,uv.x) * smoothstep(1.0,0.55,uv.y);
    float m = smoothstep(0.34, 0.86, (n*0.7+n2*0.45) * body * 1.7) * edge;
    vec3 c = mix(vec3(1.0,0.16,0.02), vec3(1.0,0.78,0.28), pow(n,1.6));
    gl_FragColor = vec4(c, m * uInt);
  }`;
const EMBER_VERT = `
  attribute float aSeed; attribute float aSize;
  uniform float uTime, uPix;
  varying float vA;
  void main(){
    vec3 p = position;
    p.y = mod(p.y + uTime*(1.4 + aSeed*3.4), 26.0);
    p.x += sin(uTime*0.9 + aSeed*6.283)*0.7;
    p.z += cos(uTime*0.7 + aSeed*4.0)*0.5;
    vec4 mv = modelViewMatrix * vec4(p,1.0);
    gl_PointSize = aSize * uPix * (26.0 / max(1.0, -mv.z));
    vA = smoothstep(26.0, 4.0, p.y);
    gl_Position = projectionMatrix * mv;
  }`;
const EMBER_FRAG = `
  uniform vec3 uColorA, uColorB;
  varying float vA;
  void main(){
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    float a = smoothstep(0.5, 0.0, r);
    vec3 c = mix(uColorB, uColorA, smoothstep(0.0,0.45,r));
    gl_FragColor = vec4(c, a*a*vA);
  }`;

function tex(fn, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
function glowTexture() {
  return tex((g, w, h) => {
    const r = g.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    r.addColorStop(0, 'rgba(255,220,170,1)'); r.addColorStop(.25, 'rgba(255,140,40,.55)');
    r.addColorStop(.6, 'rgba(200,60,10,.14)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  }, 256, 256);
}
function smokeTexture() {
  return tex((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save(); g.beginPath(); g.arc(w/2, h/2, w/2, 0, 6.2832); g.clip();
    for (let i = 0; i < 60; i++) {
      const x = Math.random()*w, y = Math.random()*h, r = 40 + Math.random()*90;
      const rad = g.createRadialGradient(x, y, 0, x, y, r);
      rad.addColorStop(0, 'rgba(120,116,110,' + (0.02 + Math.random()*0.05) + ')');
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rad; g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill();
    }
    g.restore();
    const mask = g.createRadialGradient(w/2, h/2, w*0.18, w/2, h/2, w/2);
    mask.addColorStop(0, 'rgba(0,0,0,0)'); mask.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = mask; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'source-over';
  }, 512, 512);
}
function metalTexture(text, size, weight) {
  return tex((g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = `${weight} ${size}px "Noto Kufi Arabic", "Cairo", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const grad = g.createLinearGradient(0, h*0.18, 0, h*0.86);
    grad.addColorStop(0, '#FFF7E6'); grad.addColorStop(.28, '#E5C99A');
    grad.addColorStop(.52, '#B78A48'); grad.addColorStop(.74, '#8A6329');
    grad.addColorStop(1, '#E8D2A6');
    g.shadowColor = 'rgba(255,140,40,.55)'; g.shadowBlur = 42;
    g.fillStyle = grad; g.fillText(text, w/2, h*0.52);
    g.shadowBlur = 0;
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,240,215,.5)'; g.strokeText(text, w/2, h*0.52);
  }, 2048, 768);
}
export const intro3d = { supported: true, run: null };

function buildEmblemTexture(size) {
  return tex((g, w, h) => {
    g.clearRect(0, 0, w, h);
    const bw = w*0.075, gap = w*0.055, n = 5, total = n*bw + (n-1)*gap, x0 = (w-total)/2;
    const grd = g.createLinearGradient(0, h*0.12, 0, h*0.9);
    grd.addColorStop(0, 'rgba(255,190,90,.9)'); grd.addColorStop(.5, 'rgba(243,107,37,.75)');
    grd.addColorStop(1, 'rgba(120,30,5,.2)');
    g.fillStyle = grd; g.shadowColor = 'rgba(255,120,30,.9)'; g.shadowBlur = w*0.06;
    g.beginPath();
    g.moveTo(w*0.5, h*0.08); g.bezierCurveTo(w*0.62, h*0.3, w*0.68, h*0.5, w*0.62, h*0.7);
    g.bezierCurveTo(w*0.58, h*0.84, w*0.42, h*0.84, w*0.38, h*0.7);
    g.bezierCurveTo(w*0.32, h*0.5, w*0.38, h*0.3, w*0.5, h*0.08);
    g.fill();
    g.shadowBlur = 0; g.fillStyle = 'rgba(6,7,6,.96)';
    for (let i = 0; i < n; i++) {
      const x = x0 + i*(bw+gap);
      g.beginPath(); g.roundRect(x, h*0.1, bw, h*0.8, bw*0.5); g.fill();
    }
  }, size, size);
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
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' }); }
  catch (e) { canvas.remove(); if (opts.canvas) opts.canvas.style.display = ''; return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.8));
  renderer.setSize(W(), H(), false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setClearColor(0x050403, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0705, 0.028);
  const cam = new THREE.PerspectiveCamera(54, W()/H(), 0.1, 400);
  const clock = new THREE.Clock();

  /* ---------- ground ---------- */
  const groundMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHeat: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: GROUND_FRAG
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(320, 320), groundMat);
  ground.rotation.x = -Math.PI/2; ground.position.y = -0.02;
  scene.add(ground);

  /* ---------- embers + sparks ---------- */
  function points(count, size, colorA, colorB, spread) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count*3), seed = new Float32Array(count), sz = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i*3]   = (Math.random()-0.5)*spread;
      pos[i*3+1] = Math.random()*26;
      pos[i*3+2] = -spread*0.5 + Math.random()*spread;
      seed[i] = Math.random(); sz[i] = size*(0.4+Math.random()*1.2);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPix: { value: 1 }, uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) } },
      vertexShader: EMBER_VERT, fragmentShader: EMBER_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
  }
  const embers = points(mobile ? 420 : 1100, 15, 0xffd28a, 0xff4a08, 60);
  const sparks = points(mobile ? 160 : 420, 7, 0xfff0d0, 0xff7a1a, 40);
  scene.add(embers, sparks);

  /* ---------- flames ---------- */
  const fireMat = i => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uInt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: FIRE_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const fires = [];
  for (let i = 0; i < 7; i++) {
    const m = fireMat(i);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6 + Math.random()*1.6, 4.2 + Math.random()*2.2), m);
    const depth = i < 3 ? -3.4 - i*0.9 : -9 - Math.random()*7;
    mesh.position.set((i-3)*(i<3?2.6:1.7), i<3 ? 2.4 : 1.9, depth);
    if (i < 3) { mesh.scale.set(1.9, 1.6, 1); }
    mesh.userData.ph = Math.random()*6.28;
    fires.push(mesh); scene.add(mesh);
  }

  /* ---------- smoke ---------- */
  const smokeTex = smokeTexture();
  const smokes = [];
  for (let i = 0; i < 0; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0, depthWrite: false, color: 0x8a857c }));
    s.scale.setScalar(22 + Math.random()*16);
    s.position.set((Math.random()-0.5)*34, 6 + Math.random()*10, -14 - Math.random()*16);
    s.userData.ph = Math.random()*6.28;
    smokes.push(s); scene.add(s);
  }

  /* ---------- the grate (emblem) ---------- */
  const grate = new THREE.Group();
  const barMat = new THREE.MeshBasicMaterial({ color: 0x0d0e0d });
  const edgeMat = new THREE.MeshBasicMaterial({ color: 0xff8a3c, transparent: true, opacity: 0 });
  for (let i = 0; i < 5; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 9.2, 0.62), barMat);
    bar.position.x = (i-2)*1.24;
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.56), edgeMat);
    edge.position.set(bar.position.x, 4.2, 0);
    grate.add(bar, edge);
    bar.userData.home = bar.position.x;
  }
  grate.position.set(0, 4.9, -6.6);
  scene.add(grate); grate.visible = false;

  /* ---------- wordmark ---------- */
  const wordTex = metalTexture('بلحمة', 330, 900);
  const wordMat = new THREE.MeshBasicMaterial({ map: wordTex, transparent: true, opacity: 0, depthWrite: false });
  const word = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 6.2), wordMat);
  word.position.set(0, 5.4, -6.4);
  scene.add(word); word.visible = false;
  const slogTex = metalTexture('من دنيا الفحم', 140, 700);
  const slogMat = new THREE.MeshBasicMaterial({ map: slogTex, transparent: true, opacity: 0, depthWrite: false });
  const slog = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 2.8), slogMat);
  slog.position.set(0, 1.5, -6.4);
  scene.add(slog); slog.visible = false;

  /* ---------- entrance arch + facade ---------- */
  const arch = new THREE.Group();
  const stone = new THREE.MeshBasicMaterial({ color: 0x0a0a09 });
  const lint = new THREE.Mesh(new THREE.BoxGeometry(13, 1.4, 1.6), stone); lint.position.set(0, 11, 0);
  const l = new THREE.Mesh(new THREE.BoxGeometry(1.6, 12, 1.6), stone); l.position.set(-5.7, 6, 0);
  const r = new THREE.Mesh(new THREE.BoxGeometry(1.6, 12, 1.6), stone); r.position.set(5.7, 6, 0);
  arch.add(lint, l, r);
  arch.position.set(0, 0, -13);
  scene.add(arch);

  const emblemTex = buildEmblemTexture(512);
  const signMat = new THREE.MeshBasicMaterial({ map: emblemTex, transparent: true, opacity: 0, depthWrite: false });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), signMat);
  sign.position.set(0, 6.4, -22);
  scene.add(sign); sign.visible = false;
  const facade = new THREE.Mesh(new THREE.BoxGeometry(30, 18, 1), new THREE.MeshBasicMaterial({ color: 0x070807 }));
  facade.position.set(0, 9, -24);
  scene.add(facade); facade.visible = false;
  const warm = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  warm.scale.set(26, 16, 1); warm.position.set(0, 4, -21.5);
  scene.add(warm); warm.visible = false;

  /* ---------- timeline ---------- */
  const DUR = mobile ? 12.5 : 15.5;
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (t, a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  const ease = t => t*t*(3-2*t);
  const camPath = [
    { t: 0.00, p: [0, 2.6, 17.0], l: [0, 0.4, 6] },
    { t: 0.22, p: [0, 1.9, 10.0], l: [0, 0.8, -1] },
    { t: 0.42, p: [0, 2.0, 3.0],  l: [0, 2.6, -7] },
    { t: 0.62, p: [0, 3.2, -1.4], l: [0, 4.6, -7] },
    { t: 0.80, p: [0, 4.4, -3.2], l: [0, 4.8, -9] },
    { t: 1.00, p: [0, 3.0, -18.5], l: [0, 5.2, -22] }
  ];
  function camAt(t) {
    let i = 0; while (i < camPath.length-2 && t > camPath[i+1].t) i++;
    const a = camPath[i], b = camPath[i+1];
    const k = ease(seg(t, a.t, b.t));
    cam.position.set(lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k));
    cam.lookAt(lerp(a.l[0], b.l[0], k), lerp(a.l[1], b.l[1], k), lerp(a.l[2], b.l[2], k));
  }

  let raf = 0, t0 = 0, running = false, ended = false;
  const root = document.getElementById('intro');
  const stage = (cls, at) => setTimeout(() => { if (root && running) root.classList.add(cls); }, at*1000);
  function stages() {
    if (freeze != null) {
      [['st-emblem',0.40],['st-word',0.58],['st-slogan',0.70],['st-facade',0.84]].forEach(([c,v]) => { if (freeze >= v) root.classList.add(c); });
      return;
    }
    stage('st-emblem', DUR*0.40);
    stage('st-word',   DUR*0.58);
    stage('st-slogan', DUR*0.70);
    stage('st-facade', DUR*0.84);
  }

  function frame() {
    if (!running) return;
    const t = freeze != null ? freeze : Math.min(1, (performance.now() - t0) / 1000 / DUR);
    const el = t * DUR;
    camAt(t);
    groundMat.uniforms.uTime.value = el;
    groundMat.uniforms.uHeat.value = seg(t, 0.02, 0.28) * (1 - seg(t, 0.86, 0.97)) * 0.8;
    [embers, sparks].forEach((p, i) => {
      p.material.uniforms.uTime.value = el * (i ? 1.9 : 1);
      p.material.uniforms.uPix.value = renderer.getPixelRatio() * (H() / 900);
    });
    fires.forEach((f, i) => {
      f.material.uniforms.uTime.value = el + f.userData.ph;
      f.material.uniforms.uInt.value = seg(t, 0.26, 0.42) * (1 - seg(t, 0.62, 0.78));
      f.position.y = 1.9 + Math.sin(el*3 + i)*0.12;
    });
    smokes.forEach((s, i) => {
      s.material.opacity = seg(t, 0.12, 0.34) * 0.34 * (0.6 + 0.4*Math.sin(el*0.5 + s.userData.ph));
      s.position.y += 0.012;
      s.position.x += Math.sin(el*0.3 + s.userData.ph) * 0.004;
    });
    // الشعار: الأعمدة بتطلع وتقف في مكانها
    grate.children.forEach((c, i) => {
      const k = ease(seg(t, 0.46 + (i%5)*0.012, 0.62));
      c.position.y = (c.userData.home !== undefined ? 4.6 : 0) + (1-k)*22;
      if (c.userData.home === undefined) c.position.y = 4.2 + (1-k)*22;
    });
    grate.rotation.y = (1 - seg(t, 0.5, 0.8)) * 0.5;
    grate.scale.setScalar(lerp(1.25, 1, seg(t, 0.5, 0.72)));
    grate.position.z = lerp(-7.2, -7.2, seg(t, 0.5, 0.72));
    edgeMat.opacity = seg(t, 0.6, 0.75) * (1 - seg(t, 0.86, 1)) * 0.9;
    // النص
    wordMat.opacity = seg(t, 0.66, 0.78) * (1 - seg(t, 0.92, 1));
    word.position.y = 5.4 + (1 - seg(t, 0.66, 0.84)) * -0.8;
    word.scale.setScalar(lerp(0.92, 1, seg(t, 0.66, 0.86)));
    slogMat.opacity = seg(t, 0.74, 0.86) * (1 - seg(t, 0.92, 1));
    // المدخل
    signMat.opacity = seg(t, 0.84, 0.95);
    warm.material.opacity = seg(t, 0.84, 0.96) * 0.55;
    window.__i3t = t;
    renderer.render(scene, cam);
    if (t >= 1 && !ended && freeze == null) { ended = true; running = false; opts.onEnd && opts.onEnd(); return; }
    raf = requestAnimationFrame(frame);
  }

  function resize() {
    renderer.setSize(W(), H(), false);
    cam.aspect = W()/H(); cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  return {
    start() { t0 = performance.now(); running = true; ended = false; stages(); raf = requestAnimationFrame(frame); },
    stop() {
      running = false; cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      try { renderer.dispose(); } catch (e) {}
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
