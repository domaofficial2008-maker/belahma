/* Belahma — brand application sheet, rendered out of the same 3D world as the intro.
   One WebGL context renders each panel, then each frame is composited into a 2D sheet. */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const TEX = {
  brick: ['assets/tex/brick_color.jpg', 'assets/tex/brick_normal.jpg'],
  wood: ['assets/tex/wood_color.jpg', 'assets/tex/wood_normal.jpg'],
  steel: ['assets/tex/steel_color.jpg', 'assets/tex/steel_normal.jpg'],
  coal: ['assets/tex/coal_color.jpg', 'assets/tex/coal_normal.jpg'],
  asphalt: ['assets/tex/asphalt_color.jpg', 'assets/tex/asphalt_normal.jpg'],
  meat: ['assets/tex/meat_seared_color.jpg', 'assets/tex/meat_seared_normal.jpg']
};

const W = 900, H = 700;

function loadTexture(path, srgb, rx, ry) {
  const t = new THREE.TextureLoader().load(path);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rx) t.repeat.set(rx, ry || rx);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function mat(name, opts = {}) {
  const [c, n] = TEX[name];
  return new THREE.MeshStandardMaterial(Object.assign({
    map: loadTexture(c, true, opts.rx || 1, opts.ry || opts.rx || 1),
    normalMap: loadTexture(n, false, opts.rx || 1, opts.ry || opts.rx || 1),
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.9, metalness: 0.05, envMapIntensity: 0.4
  }, opts.props || {}));
}

/* ---------- shared brand textures ---------- */
const emblemImg = new Image();
emblemImg.src = 'assets/brand/emblem.svg';

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// glowing sign face: emblem + wordmark, on charcoal
function signFace(word = 'بلحمة') {
  return canvasTex(1024, 384, (g, w, h) => {
    g.fillStyle = '#0b0806'; g.fillRect(0, 0, w, h);
    const s = h * 0.62;
    if (emblemImg.complete && emblemImg.naturalWidth) g.drawImage(emblemImg, 60, (h - s) / 2, s, s);
    const grd = g.createLinearGradient(0, h * 0.2, 0, h * 0.8);
    grd.addColorStop(0, '#ffe6b0'); grd.addColorStop(0.5, '#ffb055'); grd.addColorStop(1, '#ff6a1e');
    g.fillStyle = grd;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${Math.round(h * 0.46)}px "Noto Sans Arabic", sans-serif`;
    g.shadowColor = 'rgba(255,120,40,0.85)'; g.shadowBlur = 40;
    g.fillText(word, w * 0.63, h * 0.5);
    g.shadowBlur = 0;
  });
}

// wordmark on a transparent background, for bags and packaging
function wordDecal(word = 'بلحمة') {
  return canvasTex(1024, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, h * 0.2, 0, h * 0.8);
    grd.addColorStop(0, '#ffe6b0'); grd.addColorStop(0.5, '#ffb055'); grd.addColorStop(1, '#ff6a1e');
    g.fillStyle = grd;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${Math.round(h * 0.46)}px "Noto Sans Arabic", sans-serif`;
    g.shadowColor = 'rgba(255,120,40,0.85)'; g.shadowBlur = 40;
    g.fillText(word, w * 0.5, h * 0.5);
    g.shadowBlur = 0;
  });
}

// emblem on a transparent background, for chest prints, bags and boxes
function emblemDecal(color = '#ffb055') {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    if (emblemImg.complete && emblemImg.naturalWidth) {
      const s = w * 0.82;
      g.drawImage(emblemImg, (w - s) / 2, (h - s) / 2, s, s);
    }
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = color; g.fillRect(0, 0, w, h);
  });
}

function menuBoardTexture(menu) {
  return canvasTex(1400, 1800, (g, w, h) => {
    g.fillStyle = '#1c1510'; g.fillRect(0, 0, w, h);
    // header band
    g.fillStyle = '#20160e'; g.fillRect(0, 0, w, h * 0.15);
    g.fillStyle = 'rgba(255,138,60,0.55)'; g.fillRect(0, h * 0.15, w, 3);
    if (emblemImg.complete && emblemImg.naturalWidth) {
      const s2 = h * 0.095;
      g.drawImage(emblemImg, w - s2 - 46, h * 0.028, s2, s2);
    }
    g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillStyle = '#ffd79a';
    g.font = `bold ${Math.round(h * 0.048)}px "Noto Sans Arabic", sans-serif`;
    g.fillText('بلحمة', w - 46 - h * 0.105, h * 0.058);
    g.fillStyle = '#f0bd82';
    g.font = `${Math.round(h * 0.023)}px "Noto Sans Arabic", sans-serif`;
    g.fillText('من دنيا الفحم', w - 46 - h * 0.105, h * 0.108);

    // three columns, every category on the board, price beside each dish
    const colW = (w - 100) / 3;
    const cats = menu.categories.slice(0, 9);
    cats.forEach((cat, ci) => {
      const col = ci % 3, row = Math.floor(ci / 3);
      const cx = w - 50 - col * colW;
      let y = h * 0.205 + row * h * 0.255;
      g.textAlign = 'right';
      g.fillStyle = '#ffa257';
      g.font = `bold ${Math.round(h * 0.029)}px "Noto Sans Arabic", sans-serif`;
      g.fillText(cat.name_ar, cx, y);
      g.fillStyle = 'rgba(255,150,70,0.5)';
      g.fillRect(cx - colW + 34, y + h * 0.019, colW - 44, 3);
      y += h * 0.048;
      cat.items.slice(0, 4).forEach(it => {
        const price = String(it.price);
        g.fillStyle = '#fff6ec';
        g.font = `${Math.round(h * 0.0225)}px "Noto Sans Arabic", sans-serif`;
        const nameW = g.measureText(it.name_ar).width;
        g.fillText(it.name_ar, cx, y);
        g.fillStyle = '#ffd79c';
        g.font = `bold ${Math.round(h * 0.0215)}px "Noto Sans Arabic", sans-serif`;
        const priceW = g.measureText(price).width;
        g.fillText(price, cx - nameW - 22, y);
        g.fillStyle = 'rgba(255,215,156,0.32)';
        const from = cx - nameW - 14, to = cx - nameW - 20 - priceW;
        for (let dx = from; dx > to; dx -= 8) g.fillRect(dx, y + 3, 2.5, 2.5);
        y += h * 0.0395;
      });
    });
  });
}

/* ---------- scene helpers ---------- */
function baseScene(bg = 0x070504) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bg);
  scene.fog = new THREE.FogExp2(bg, 0.02);
  return scene;
}

function envFor(renderer) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, '#0a0705'); grd.addColorStop(0.45, '#2a1409');
  grd.addColorStop(0.62, '#7a3410'); grd.addColorStop(1, '#050302');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromEquirectangular(t); pm.dispose();
  return rt.texture;
}

function panelFacade(menu) {
  const scene = baseScene();
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 400);
  cam.position.set(0, 9.5, 30); cam.lookAt(0, 8.0, 0);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 1.2), mat('brick', { rx: 8, ry: 4, props: { color: 0xa08d7c } }));
  wall.position.set(0, 10, -2); scene.add(wall);

  const woodMat = mat('wood', { rx: 1, ry: 6, props: { color: 0x4a3122 } });
  [-19, 19].forEach(x => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 20, 2.2), woodMat);
    p.position.set(x, 10, -1); scene.add(p);
  });

  const awning = new THREE.Mesh(new THREE.BoxGeometry(40, 1.0, 5.0),
    new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.85 }));
  awning.position.set(0, 13.6, 1.6); awning.rotation.x = -0.1; scene.add(awning);

  const signTex = signFace();
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(16, 5),
    new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 1.2, roughness: 0.5 }));
  sign.position.set(0, 9.6, -1.3); scene.add(sign);

  const winTex = canvasTex(512, 512, (g, w, h) => {
    // warm interior seen through glass: floor glow, a low horizon, two soft lamp pools
    const r = g.createLinearGradient(0, h, 0, 0);
    r.addColorStop(0, 'rgba(255,196,132,0.95)');
    r.addColorStop(0.45, 'rgba(226,124,52,0.72)');
    r.addColorStop(1, 'rgba(28,16,10,0.95)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    // soft lamp pools near the top of the room
    [0.26, 0.74].forEach(fx => {
      const lg = g.createRadialGradient(w * fx, h * 0.28, 0, w * fx, h * 0.28, h * 0.26);
      lg.addColorStop(0, 'rgba(255,238,208,0.85)');
      lg.addColorStop(1, 'rgba(255,180,110,0)');
      g.fillStyle = lg; g.beginPath(); g.arc(w * fx, h * 0.28, h * 0.26, 0, 6.29); g.fill();
    });
    // dark floor line so it reads as a room, not a lamp
    g.fillStyle = 'rgba(18,10,6,0.55)'; g.fillRect(0, h * 0.62, w, h * 0.38);
    // mullions
    g.strokeStyle = 'rgba(9,8,7,0.95)'; g.lineWidth = 12;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(w * i / 3, 0); g.lineTo(w * i / 3, h); g.stroke(); }
    g.beginPath(); g.moveTo(0, h * 0.34); g.lineTo(w, h * 0.34); g.stroke();
  });
  const winMat = new THREE.MeshStandardMaterial({ map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.15, roughness: 0.4 });
  [-12, 12].forEach(x => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 7.5), winMat);
    win.position.set(x, 5.0, -1.32); scene.add(win);
  });

  const door = new THREE.Mesh(new THREE.BoxGeometry(5.0, 8.0, 0.3),
    mat('wood', { rx: 1, ry: 3, props: { color: 0x5a3a24, roughness: 0.55 } }));
  door.position.set(0, 4.0, -1.2); scene.add(door);
  const doorLamp = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffc27a }));
  doorLamp.position.set(0, 8.6, 0.4); scene.add(doorLamp);
  const doorLight = new THREE.PointLight(0xffb46a, 420, 16, 2); doorLight.position.set(0, 8.4, 2.2); scene.add(doorLight);
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 7.6),
    new THREE.MeshBasicMaterial({ color: 0xffb877, transparent: true, opacity: 0.9 }));
  gap.position.set(0, 4.0, -1.04); scene.add(gap);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 90), mat('asphalt', { rx: 8, ry: 6, props: { color: 0x2a2724, roughness: 0.55, metalness: 0.25 } }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = 0; scene.add(ground);

  const poolTex = canvasTex(256, 256, (g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    rg.addColorStop(0, 'rgba(255,176,96,0.9)'); rg.addColorStop(0.5, 'rgba(255,132,52,0.4)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  });
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(46, 30),
    new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.02, 8); scene.add(pool);

  scene.add(new THREE.HemisphereLight(0xffd9b8, 0x120a06, 0.7));
  const key = new THREE.PointLight(0xffd9b8, 1200, 120, 2); key.position.set(0, 16, 10); scene.add(key);
  const signLight = new THREE.PointLight(0xffa561, 900, 90, 2); signLight.position.set(0, 9, 6); scene.add(signLight);
  return { scene, cam, bloom: 0.24 };
}

function panelInterior() {
  const scene = baseScene(0x0c0907);
  const cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 200);
  cam.position.set(0, 9.5, 34); cam.lookAt(0, 5.0, -8);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ color: 0x6b5340, roughness: 0.68 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const back = new THREE.Mesh(new THREE.BoxGeometry(46, 22, 1), mat('brick', { rx: 8, ry: 4, props: { color: 0xc9b096 } }));
  back.position.set(0, 11, -15); scene.add(back);
  [-23, 23].forEach(x => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(1, 22, 34), mat('wood', { rx: 4, ry: 6, props: { color: 0x5e4029 } }));
    side.position.set(x, 11, -3); scene.add(side);
  });
  // ceiling kept dark so it never becomes the brightest thing in frame
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshBasicMaterial({ color: 0x100b08 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 18; scene.add(ceiling);

  // ---- counter and grill at the back ----
  const counter = new THREE.Mesh(new THREE.BoxGeometry(26, 3.6, 4.6), mat('wood', { rx: 3, ry: 1, props: { color: 0x8a5f3c } }));
  counter.position.set(0, 1.8, -8.5); scene.add(counter);
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(26.6, 0.42, 5.0),
    new THREE.MeshStandardMaterial({ color: 0x6b5544, roughness: 0.65, metalness: 0.04 }));
  counterTop.position.set(0, 3.8, -8.5); scene.add(counterTop);

  const grill = new THREE.Mesh(new THREE.BoxGeometry(14, 3.0, 3.6), new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.55, metalness: 0.55 }));
  grill.position.set(0, 2.4, -12.4); scene.add(grill);
  const bedTex = canvasTex(512, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,150,50,0.5)'); gr.addColorStop(1, 'rgba(255,95,22,0.85)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      g.fillStyle = `rgba(255,${170 + Math.random() * 70 | 0},${80 + Math.random() * 90 | 0},${0.2 + Math.random() * 0.5})`;
      g.fillRect(Math.random() * w, Math.random() * h, 5 + Math.random() * 24, 3 + Math.random() * 10);
    }
  });
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(13, 3.2),
    new THREE.MeshBasicMaterial({ map: bedTex, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false }));
  bed.rotation.x = -Math.PI / 2; bed.position.set(0, 4.0, -12.4); scene.add(bed);
  const barMat = mat('steel', { rx: 4, ry: 1, props: { color: 0x8a847b, metalness: 0.9, roughness: 0.5 } });
  for (let i = 0; i < 10; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 13, 10), barMat);
    b.rotation.z = Math.PI / 2; b.position.set(0, 4.12, -13.6 + i * 0.28); scene.add(b);
  }
  const hood = new THREE.Mesh(new THREE.BoxGeometry(15, 2.4, 4.2), new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.7, metalness: 0.4 }));
  hood.position.set(0, 9.6, -12.4); scene.add(hood);
  const bedGlow = new THREE.PointLight(0xff7a22, 150, 15, 2); bedGlow.position.set(0, 3.6, -14.2); scene.add(bedGlow);

  // ---- tables, warm pools, seated silhouettes ----
  const tableMat = mat('wood', { rx: 2, ry: 2, props: { color: 0xa87a52 } });
  const poolTex = canvasTex(256, 256, (g, w, h) => {
    const rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    rg.addColorStop(0, 'rgba(255,200,140,0.75)'); rg.addColorStop(0.5, 'rgba(255,150,70,0.28)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  });
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false });
  const figureMat = new THREE.MeshStandardMaterial({ color: 0x0d0a09, roughness: 1.0 });

  function diner(x, z) {
    const g2 = new THREE.Group(); g2.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.58, 1.5, 6, 14), figureMat);
    body.position.set(0, 2.9, 0); g2.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), figureMat);
    head.position.set(0, 4.35, 0); g2.add(head);
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 0.5, 6, 14), figureMat);
    shoulders.rotation.z = Math.PI / 2; shoulders.position.set(0, 3.7, 0); g2.add(shoulders);
    scene.add(g2);
  }

  [[-11, 2], [11, 2], [0, 9]].forEach(([x, z]) => {
    const top = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.34, 28), tableMat);
    top.position.set(x, 3.1, z); scene.add(top);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 3.1, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.6, metalness: 0.4 }));
    stem.position.set(x, 1.55, z); scene.add(stem);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.4), poolMat);
    pool.rotation.x = -Math.PI / 2; pool.position.set(x, 3.3, z); scene.add(pool);
    diner(x - 2.0, z - 3.6);
    diner(x + 1.9, z - 3.8);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6, 6), new THREE.MeshStandardMaterial({ color: 0x1a1512 }));
    cord.position.set(x, 13.4, z); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.8, 1.6, 22, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.7, metalness: 0.35, side: THREE.DoubleSide }));
    shade.position.set(x, 10.4, z); scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffb877 }));
    bulb.position.set(x, 9.7, z); scene.add(bulb);
    const pl = new THREE.PointLight(0xffb46a, 260, 26, 2); pl.position.set(x, 9.4, z); scene.add(pl);
  });

  const cCord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6, 6), new THREE.MeshStandardMaterial({ color: 0x1a1512 }));
  cCord.position.set(0, 14.2, -5.5); scene.add(cCord);
  const cShade = new THREE.Mesh(new THREE.ConeGeometry(2.0, 1.7, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.7, metalness: 0.35, side: THREE.DoubleSide }));
  cShade.position.set(0, 11.1, -5.5); scene.add(cShade);
  const cBulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffb877 }));
  cBulb.position.set(0, 10.4, -5.5); scene.add(cBulb);
  const cPool = new THREE.PointLight(0xffb46a, 150, 22, 2); cPool.position.set(0, 10.4, -5.5); scene.add(cPool);

  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x5c3c26, 2.6));
  scene.add(new THREE.AmbientLight(0xffe6cc, 1.0));
  const dir = new THREE.DirectionalLight(0xfff0dc, 1.2); dir.position.set(3, 14, 22); scene.add(dir);
  const counterLight = new THREE.PointLight(0xffd9a8, 150, 18, 1.6); counterLight.position.set(0, 8.6, -3.5); scene.add(counterLight);
  const wash = new THREE.PointLight(0xffe0bc, 550, 34, 1.5); wash.position.set(0, 12, 8); scene.add(wash);
  return { scene, cam, bloom: 0.05, exp: 1.52 };
}

function panelMenuBoard(menu) {
  const scene = baseScene(0x050403);
  const cam = new THREE.PerspectiveCamera(35, W / H, 0.1, 100);
  cam.position.set(0, 0, 26); cam.lookAt(0, 0, 0);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 26, 0.6), mat('brick', { rx: 6, ry: 5, props: { color: 0x7a6a5c } }));
  wall.position.set(0, 0, -2); scene.add(wall);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(13.4, 17.4, 0.5), mat('wood', { rx: 1, ry: 2, props: { color: 0x2c1c12 } }));
  frame.position.set(0, 0, -0.6); scene.add(frame);

  const boardTex = menuBoardTexture(menu);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(12, 16),
    new THREE.MeshStandardMaterial({ map: boardTex, emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: 0.75, roughness: 0.7 }));
  board.position.set(0, 0, -0.3); scene.add(board);

  const strip = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xffa561 }));
  strip.position.set(0, 8.1, -0.25); scene.add(strip);

  scene.add(new THREE.HemisphereLight(0xffe4c8, 0x241608, 1.5));
  const l1 = new THREE.PointLight(0xffd9b8, 320, 40, 2); l1.position.set(-6, 10, 8); scene.add(l1);
  const l2 = new THREE.PointLight(0xffa060, 320, 40, 2); l2.position.set(6, 10, 8); scene.add(l2);
  return { scene, cam, bloom: 0.20 };
}

function panelPackaging() {
  const scene = baseScene(0x0a0806);
  const cam = new THREE.PerspectiveCamera(36, W / H, 0.1, 100);
  cam.position.set(5, 7.5, 27); cam.lookAt(0, 4.2, 0);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), mat('coal', { rx: 6, ry: 4, props: { color: 0x3a352f, roughness: 0.9 } }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  // one charcoal kraft stock for the whole set
  const kraftDark = new THREE.MeshStandardMaterial({ color: 0x2e2721, roughness: 0.94, metalness: 0.0 });
  const kraftEdge = new THREE.MeshStandardMaterial({ color: 0x241e19, roughness: 0.95 });
  const stamp = emblemDecal('#ff8f3c');
  const stampMat = new THREE.MeshStandardMaterial({ map: stamp, transparent: true, emissive: 0xff8f3c, emissiveMap: stamp, emissiveIntensity: 0.55, roughness: 0.7 });

  // box
  const box = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 9), kraftDark);
  box.position.set(-6, 2.5, 0); scene.add(box);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.5, 9.4), kraftEdge);
  lid.position.set(-6, 5.2, 0); scene.add(lid);
  const boxPrint = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), stampMat);
  boxPrint.position.set(-6, 2.6, 4.56); scene.add(boxPrint);
  // kraft band across the box front, the one warm paper note
  const band = new THREE.Mesh(new THREE.PlaneGeometry(9.05, 0.9), new THREE.MeshStandardMaterial({ color: 0x8a6f4e, roughness: 0.92 }));
  band.position.set(-6, 1.0, 4.55); scene.add(band);

  // paper bag, same stock
  const bag = new THREE.Mesh(new THREE.BoxGeometry(7, 10, 4.4), kraftDark);
  bag.position.set(5, 5, -1); scene.add(bag);
  const bagFold = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.9, 4.6), kraftEdge);
  bagFold.position.set(5, 10.1, -1); scene.add(bagFold);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.85 }));
  handle.position.set(5, 10.4, -1); handle.rotation.y = Math.PI / 2; scene.add(handle);
  const bagPrint = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.0), stampMat);
  bagPrint.position.set(5, 5.6, 1.26); scene.add(bagPrint);
  const bagBand = new THREE.Mesh(new THREE.PlaneGeometry(7.02, 0.8), new THREE.MeshStandardMaterial({ color: 0x8a6f4e, roughness: 0.92 }));
  bagBand.position.set(5, 3.1, 1.25); scene.add(bagBand);

  // cup, same family
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 3.4, 24), kraftDark);
  cup.position.set(3.4, 1.7, 7.5); scene.add(cup);
  const cupBand = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.45, 1.1, 24), new THREE.MeshStandardMaterial({ color: 0xff8f3c, roughness: 0.75 }));
  cupBand.position.set(3.4, 1.9, 7.5); scene.add(cupBand);

  scene.add(new THREE.HemisphereLight(0xfff2e4, 0x241a12, 2.0));
  scene.add(new THREE.AmbientLight(0xffe6cc, 0.3));
  const key = new THREE.PointLight(0xfff2e2, 1500, 90, 2); key.position.set(2, 18, 18); scene.add(key);
  const front = new THREE.PointLight(0xffd6ac, 900, 60, 2); front.position.set(-8, 8, 20); scene.add(front);
  const ember = new THREE.PointLight(0xff7a22, 150, 24, 2); ember.position.set(-6, 3, 7); scene.add(ember);
  return { scene, cam, bloom: 0.10, exp: 1.35 };
}

function panelUniform() {
  const scene = baseScene(0x060504);
  const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100);
  cam.position.set(0, 9.2, 40); cam.lookAt(0, 9.0, 0);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(50, 30, 0.6), mat('wood', { rx: 4, ry: 3, props: { color: 0x5a4130 } }));
  wall.position.set(0, 12, -5); scene.add(wall);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(26, 21), new THREE.MeshStandardMaterial({ color: 0x6d4c30, roughness: 0.95 }));
  panel.position.set(0, 9, -4.4); scene.add(panel);

  // hanging rail
  const railMat = new THREE.MeshStandardMaterial({ color: 0xb9b2a6, roughness: 0.35, metalness: 0.9 });
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 26, 14), railMat);
  rail.rotation.z = Math.PI / 2; rail.position.set(0, 18.6, -2.2); scene.add(rail);
  [-13, 13].forEach(x => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 12, 12), railMat);
    post.position.set(x, 13, -2.2); scene.add(post);
  });

  // --- charcoal apron (staff) ---
  const apronShape = new THREE.Shape();
  apronShape.moveTo(-2.6, 5.6);          // bib top left
  apronShape.lineTo(2.6, 5.6);           // bib top right
  apronShape.lineTo(2.6, 1.4);
  apronShape.lineTo(4.6, -7.2);          // skirt flare
  apronShape.lineTo(-4.6, -7.2);
  apronShape.lineTo(-2.6, 1.4);
  apronShape.closePath();
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x4f463b, roughness: 0.92, metalness: 0.02 });
  const apron = new THREE.Mesh(new THREE.ExtrudeGeometry(apronShape, { depth: 0.34, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), apronMat);
  apron.position.set(-5.6, 9.4, 0); scene.add(apron);
  // neck strap
  const strap = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.16, 8, 26, Math.PI * 1.05), apronMat);
  strap.position.set(-5.6, 15.1, 0.2); strap.rotation.z = -Math.PI * 0.02; scene.add(strap);
  // waist ties
  [-1, 1].forEach(sgn => {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 0.14), apronMat);
    tie.position.set(-5.6 + sgn * 3.4, 10.9, 0.24); tie.rotation.z = sgn * 0.12; scene.add(tie);
  });
  const apronDec = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9),
    new THREE.MeshStandardMaterial({ map: emblemDecal('#ffb055'), transparent: true, roughness: 0.8 }));
  apronDec.position.set(-5.6, 13.1, 0.44); scene.add(apronDec);

  // --- sand tee (front of house) ---
  const teeShape = new THREE.Shape();
  teeShape.moveTo(-2.4, 5.2);            // left shoulder
  teeShape.lineTo(-4.6, 3.9);            // sleeve out
  teeShape.lineTo(-4.9, 1.9);
  teeShape.lineTo(-3.3, 1.3);
  teeShape.lineTo(-3.3, -6.4);           // body side
  teeShape.lineTo(3.3, -6.4);
  teeShape.lineTo(3.3, 1.3);
  teeShape.lineTo(4.9, 1.9);
  teeShape.lineTo(4.6, 3.9);
  teeShape.lineTo(2.4, 5.2);
  teeShape.lineTo(1.1, 5.2);             // collar
  teeShape.quadraticCurveTo(0, 4.0, -1.1, 5.2);
  teeShape.closePath();
  const teeMat = new THREE.MeshStandardMaterial({ color: 0x9d8d76, roughness: 0.92, metalness: 0.0 });
  const tee = new THREE.Mesh(new THREE.ExtrudeGeometry(teeShape, { depth: 0.34, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }), teeMat);
  tee.position.set(5.6, 9.6, 0); scene.add(tee);
  const hanger = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.09, 8, 20, Math.PI), railMat);
  hanger.position.set(5.6, 15.2, 0); scene.add(hanger);
  const teeDec = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7),
    new THREE.MeshStandardMaterial({ map: emblemDecal('#3a2a1c'), transparent: true, roughness: 0.85 }));
  teeDec.position.set(5.6, 11.2, 0.44); scene.add(teeDec);

  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x3a2416, 2.9));
  scene.add(new THREE.AmbientLight(0xffe6cc, 0.45));
  const key = new THREE.PointLight(0xfff2e0, 2200, 90, 2); key.position.set(0, 22, 24); scene.add(key);
  const fillL = new THREE.PointLight(0xffc48c, 1100, 60, 2); fillL.position.set(-16, 10, 12); scene.add(fillL);
  const fillR = new THREE.PointLight(0xffc48c, 900, 60, 2); fillR.position.set(16, 10, 12); scene.add(fillR);
  const rim = new THREE.PointLight(0xffd9a8, 1400, 50, 2); rim.position.set(-12, 14, 8); scene.add(rim);
  return { scene, cam, bloom: 0.08, exp: 1.35 };
}

function panelDelivery() {
  const scene = baseScene(0x060504);
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.1, 100);
  cam.position.set(-4.5, 6.4, 22); cam.lookAt(0, 5.2, 0);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), mat('asphalt', { rx: 6, ry: 5, props: { color: 0x3a3530, roughness: 0.65, metalness: 0.15 } }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  const shell = new THREE.MeshStandardMaterial({ color: 0x1b1611, roughness: 0.78, metalness: 0.08 });
  const bag = new THREE.Mesh(new THREE.BoxGeometry(11, 9, 6.5), shell);
  bag.position.set(0, 4.5, 0); scene.add(bag);
  // folded top edge, not a lid sitting over the print
  const fold = new THREE.Mesh(new THREE.BoxGeometry(11.3, 1.1, 6.8), new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 0.72 }));
  fold.position.set(0, 9.55, 0); scene.add(fold);
  // handles
  [-3.4, 3.4].forEach(x => {
    const h = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.11, 8, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0x120e0a, roughness: 0.85 }));
    h.position.set(x, 10.1, 0); h.rotation.y = Math.PI / 2; scene.add(h);
  });
  // printed lockup on the front face
  const lockup = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.85),
    new THREE.MeshStandardMaterial({ map: wordDecal(), transparent: true, roughness: 0.85, metalness: 0.05 }));
  lockup.position.set(0, 7.1, 3.29); scene.add(lockup);
  const print = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2),
    new THREE.MeshStandardMaterial({ map: emblemDecal('#ffb055'), transparent: true, roughness: 0.8 }));
  print.position.set(0, 3.4, 3.29); scene.add(print);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.06), new THREE.MeshBasicMaterial({ color: 0xffa561 }));
  line.position.set(0, 5.55, 3.3); scene.add(line);

  scene.add(new THREE.HemisphereLight(0xfff0dc, 0x2a1c12, 2.2));
  scene.add(new THREE.AmbientLight(0xffe6cc, 0.35));
  const key = new THREE.PointLight(0xfff0dc, 2200, 70, 2); key.position.set(-6, 16, 14); scene.add(key);
  const fill = new THREE.PointLight(0xffd2a0, 900, 50, 2); fill.position.set(9, 7, 14); scene.add(fill);
  const rim = new THREE.PointLight(0xff6a1e, 420, 40, 2); rim.position.set(9, 5, 3); scene.add(rim);
  return { scene, cam, bloom: 0.10, exp: 1.5 };
}

const CAPTIONS = [
  'الواجهة — FACADE',
  'الصالة من الداخل — INTERIOR',
  'لوحة المنيو — MENU BOARD',
  'التغليف — PACKAGING',
  'اليونيفورم — UNIFORMS',
  'شنطة الدليفري — DELIVERY BAG'
];

async function main() {
  await new Promise(r => { if (emblemImg.complete) r(); else emblemImg.onload = r; });
  const menu = await fetch('assets/menu-snapshot.json').then(r => r.json());

  const glCanvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const env = envFor(renderer);

  const COLS = 2, ROWS = 3, PAD = 34, HEAD = 260, FOOT = 60;
  const sheetW = PAD + COLS * (W + PAD);
  const sheetH = HEAD + ROWS * (H + 74) + FOOT;
  const out = document.getElementById('sheet');
  out.width = sheetW; out.height = sheetH;
  const g = out.getContext('2d');

  // background
  g.fillStyle = '#0a0806'; g.fillRect(0, 0, sheetW, sheetH);
  const vg = g.createRadialGradient(sheetW / 2, sheetH * 0.3, 100, sheetW / 2, sheetH * 0.5, sheetH);
  vg.addColorStop(0, 'rgba(60,26,8,0.55)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = vg; g.fillRect(0, 0, sheetW, sheetH);

  // header
  g.textAlign = 'right'; g.textBaseline = 'middle';
  const embS = 150;
  g.drawImage(emblemImg, sheetW - PAD - embS, 60, embS, embS);
  g.fillStyle = '#ffd08a';
  g.font = 'bold 96px "Noto Sans Arabic", sans-serif';
  g.shadowColor = 'rgba(255,120,40,0.6)'; g.shadowBlur = 30;
  g.fillText('بلحمة', sheetW - PAD - embS - 40, 120);
  g.shadowBlur = 0;
  g.fillStyle = '#e0b183';
  g.font = '40px "Noto Sans Arabic", sans-serif';
  g.fillText('من دنيا الفحم', sheetW - PAD - embS - 40, 186);
  g.textAlign = 'left';
  g.fillStyle = '#f0e4d6';
  g.font = 'bold 44px "Noto Sans Arabic", sans-serif';
  g.fillText('تطبيقات الهوية — BRAND APPLICATIONS', PAD, 100);
  g.fillStyle = 'rgba(240,228,214,0.62)';
  g.font = '26px "Noto Sans Arabic", sans-serif';
  g.fillText('مطعم فحم حقيقي · القاهرة', PAD, 152);
  g.fillStyle = 'rgba(240,228,214,0.4)';
  g.font = '20px "Noto Sans Arabic", sans-serif';
  g.fillText('كل اللوحات مرسومة من نفس عالم المقدمة ثلاثية الأبعاد', PAD, 196);

  const panels = [
    panelFacade(menu), panelInterior(), panelMenuBoard(menu),
    panelPackaging(), panelUniform(), panelDelivery()
  ];

  panels.forEach((p, i) => {
    const col = i % COLS, row = Math.floor(i / COLS);
    const x = PAD + col * (W + PAD);
    const y = HEAD + row * (H + 74);
    p.scene.environment = env;
    renderer.toneMappingExposure = p.exp || 1.45;

    const composer = new EffectComposer(renderer);
    composer.setSize(W, H);
    composer.addPass(new RenderPass(p.scene, p.cam));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), p.bloom, 0.75, 0.62));
    composer.addPass(new ShaderPass({
      uniforms: { tDiffuse: { value: null }, uVig: { value: 0.8 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; uniform float uVig; varying vec2 vUv; void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 d=vUv-0.5; c*=1.0-uVig*smoothstep(0.18,0.75,dot(d,d)*1.7); gl_FragColor=vec4(c,1.0); }'
    }));
    composer.render();
    g.drawImage(glCanvas, x, y, W, H);
    g.strokeStyle = 'rgba(255,140,60,0.25)'; g.lineWidth = 2; g.strokeRect(x, y, W, H);
    g.fillStyle = 'rgba(240,228,214,0.85)';
    g.font = '24px "Noto Sans Arabic", sans-serif';
    g.textAlign = 'right';
    g.fillText(CAPTIONS[i], x + W - 6, y + H + 34);
    composer.dispose && composer.dispose();
  });

  g.textAlign = 'left';
  g.fillStyle = 'rgba(240,228,214,0.35)';
  g.font = '18px "Noto Sans Arabic", sans-serif';
  g.fillText('BELAHMA · brand applications · rendered from the 3D scene', PAD, sheetH - 26);
  window.__sheetReady = true;
}

main().catch(e => {
  document.body.innerHTML = '<pre style="color:#f88;font:14px monospace;padding:20px">' + (e && e.stack || e) + '</pre>';
  window.__sheetError = String(e && e.message || e);
});
