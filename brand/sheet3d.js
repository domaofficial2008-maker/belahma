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
    g.fillStyle = '#100c09'; g.fillRect(0, 0, w, h);
    // header
    g.fillStyle = '#1a120c'; g.fillRect(0, 0, w, h * 0.16);
    if (emblemImg.complete && emblemImg.naturalWidth) {
      const s = h * 0.10;
      g.drawImage(emblemImg, w - s - 40, h * 0.03, s, s);
    }
    g.direction = 'rtl'; g.textAlign = 'right'; g.textBaseline = 'middle';
    g.fillStyle = '#ffc978';
    g.font = `bold ${Math.round(h * 0.045)}px "Noto Sans Arabic", sans-serif`;
    g.fillText('بلحمة', w - 40 - h * 0.11, h * 0.06);
    g.fillStyle = '#e8b478';
    g.font = `${Math.round(h * 0.022)}px "Noto Sans Arabic", sans-serif`;
    g.fillText('من دنيا الفحم', w - 40 - h * 0.11, h * 0.11);

    let y = h * 0.21;
    menu.categories.slice(0, 4).forEach(cat => {
      g.fillStyle = '#ff8a3c';
      g.font = `bold ${Math.round(h * 0.026)}px "Noto Sans Arabic", sans-serif`;
      g.fillText(cat.name_ar, w - 60, y);
      g.fillStyle = 'rgba(255,138,60,0.35)';
      g.fillRect(60, y + h * 0.018, w - 120, 2);
      y += h * 0.045;
      cat.items.slice(0, 4).forEach(it => {
        g.fillStyle = '#f2e6d8';
        g.font = `${Math.round(h * 0.021)}px "Noto Sans Arabic", sans-serif`;
        g.fillText(it.name_ar, w - 60, y);
        g.fillStyle = '#ffd08a';
        g.textAlign = 'left';
        g.fillText(it.price, 60, y);
        g.textAlign = 'right';
        y += h * 0.036;
      });
      y += h * 0.022;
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
    const r = g.createRadialGradient(w * 0.5, h * 1.0, 0, w * 0.5, h * 0.9, h * 1.1);
    r.addColorStop(0, 'rgba(255,206,150,1)'); r.addColorStop(0.4, 'rgba(240,138,58,0.85)'); r.addColorStop(1, 'rgba(20,12,8,1)');
    g.fillStyle = r; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(14,10,8,0.85)';
    for (let i = 0; i < 3; i++) {
      const x = w * (0.2 + i * 0.3), y = h * 0.7;
      g.beginPath(); g.arc(x, y - h * 0.10, h * 0.035, 0, 6.29); g.fill();
      g.beginPath(); g.ellipse(x, y, w * 0.05, h * 0.09, 0, 0, 6.29); g.fill();
    }
    g.strokeStyle = 'rgba(9,8,7,0.95)'; g.lineWidth = 10;
    for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(w * i / 3, 0); g.lineTo(w * i / 3, h); g.stroke(); }
    g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.stroke();
  });
  const winMat = new THREE.MeshStandardMaterial({ map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.0, roughness: 0.4 });
  [-12, 12].forEach(x => {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(9, 7.5), winMat);
    win.position.set(x, 5.0, -1.32); scene.add(win);
  });

  const door = new THREE.Mesh(new THREE.BoxGeometry(5.0, 8.0, 0.3),
    mat('wood', { rx: 1, ry: 3, props: { color: 0x3a2416, roughness: 0.6 } }));
  door.position.set(0, 4.0, -1.2); scene.add(door);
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
  const scene = baseScene();
  const cam = new THREE.PerspectiveCamera(45, W / H, 0.1, 200);
  cam.position.set(0, 6.5, 22); cam.lookAt(0, 5.0, 0);

  const back = new THREE.Mesh(new THREE.BoxGeometry(34, 14, 0.8), mat('brick', { rx: 7, ry: 3, props: { color: 0xc2ab92 } }));
  back.position.set(0, 7, -6); scene.add(back);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat('wood', { rx: 6, ry: 6, props: { color: 0xb0855a, roughness: 0.5 } }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 0.95 }));
  ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 13; scene.add(ceiling);

  // open grill at the back
  const grillGlow = new THREE.Mesh(new THREE.PlaneGeometry(11, 1.1),
    new THREE.MeshBasicMaterial({ color: 0xff7a22, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  grillGlow.position.set(0, 2.05, -5.35); scene.add(grillGlow);
  const grillBody = new THREE.Mesh(new THREE.BoxGeometry(14, 2.2, 3),
    new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.6, metalness: 0.6 }));
  grillBody.position.set(0, 1.1, -3.4); scene.add(grillBody);
  const barMat = mat('steel', { rx: 4, ry: 1, props: { color: 0x9a948c, metalness: 0.9, roughness: 0.5 } });
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 12, 10), barMat);
    b.rotation.z = Math.PI / 2; b.position.set(0, 2.25, -4.2 + i * 0.28); scene.add(b);
  }

  // tables, stools, lamps
  const tableTop = mat('wood', { rx: 2, ry: 2, props: { color: 0x9c7048 } });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.6, metalness: 0.4 });
  [[-9, 4], [0, 7], [9, 4]].forEach(([x, z]) => {
    const top = new THREE.Mesh(new THREE.BoxGeometry(6, 0.35, 4), tableTop);
    top.position.set(x, 3.0, z); scene.add(top);
    [[-2.4, -1.5], [2.4, -1.5], [-2.4, 1.5], [2.4, 1.5]].forEach(([dx, dz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 3.0, 8), legMat);
      leg.position.set(x + dx, 1.5, z + dz); scene.add(leg);
    });
    [0.0].forEach(dz => {
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.22, 18), tableTop);
      seat.position.set(x + 4.2, 1.9, z + dz); scene.add(seat);
    });
  });

  [[-9, 5], [0, 8], [9, 5]].forEach(([x, z]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5, 6), legMat);
    cord.position.set(x, 10.5, z); scene.add(cord);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.4, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x2a1c14, roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide }));
    shade.position.set(x, 7.8, z); scene.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffc078 }));
    bulb.position.set(x, 7.2, z); scene.add(bulb);
    const pl = new THREE.PointLight(0xffb46a, 420, 34, 2); pl.position.set(x, 7.0, z); scene.add(pl);
  });

  // menu board on the wall
  scene.add(new THREE.HemisphereLight(0xfff2e2, 0x4a3020, 4.2));
  scene.add(new THREE.AmbientLight(0xffe6cc, 0.9));
  const dir = new THREE.DirectionalLight(0xfff0dc, 1.6); dir.position.set(0, 14, 18); scene.add(dir);
  const key = new THREE.PointLight(0xffe8d0, 3400, 90, 2); key.position.set(0, 11, 10); scene.add(key);
  const front = new THREE.PointLight(0xffd9b8, 2200, 60, 2); front.position.set(0, 7, 18); scene.add(front);
  const grillFill = new THREE.PointLight(0xff6a1e, 700, 40, 2); grillFill.position.set(0, 3, -3); scene.add(grillFill);
  const wash = new THREE.PointLight(0xffe0bc, 5200, 50, 1.3); wash.position.set(0, 11, 4); scene.add(wash);
  return { scene, cam, bloom: 0.13, exp: 2.6 };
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
    new THREE.MeshStandardMaterial({ map: boardTex, emissive: 0xffffff, emissiveMap: boardTex, emissiveIntensity: 0.55, roughness: 0.75 }));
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
  const scene = baseScene(0x060504);
  const cam = new THREE.PerspectiveCamera(38, W / H, 0.1, 100);
  cam.position.set(5, 7.5, 27); cam.lookAt(0, 4.0, 0);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), mat('coal', { rx: 6, ry: 4, props: { color: 0x4a443e, roughness: 0.9 } }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);

  const kraft = new THREE.MeshStandardMaterial({ color: 0xc9b494, roughness: 0.93, metalness: 0.0 });
  const decal = emblemDecal('#2a1a0e');

  // box
  const box = new THREE.Mesh(new THREE.BoxGeometry(9, 5, 9), kraft);
  box.position.set(-6, 2.5, 0); scene.add(box);
  const boxLid = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.6, 9.4), new THREE.MeshStandardMaterial({ color: 0x8b7a5e, roughness: 0.92 }));
  boxLid.position.set(-6, 5.2, 0); scene.add(boxLid);
  const boxPrint = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.8 }));
  boxPrint.position.set(-6, 2.6, 4.55); scene.add(boxPrint);

  // paper bag
  const bag = new THREE.Mesh(new THREE.BoxGeometry(7, 10, 4.4), kraft);
  bag.position.set(5, 5, -1); scene.add(bag);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 0.8 }));
  handle.position.set(5, 10, -1); handle.rotation.y = Math.PI / 2; scene.add(handle);
  const bagPrint = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.85 }));
  bagPrint.position.set(5, 5.4, 1.25); scene.add(bagPrint);

  // cup
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.1, 3.4, 24), new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.6 }));
  cup.position.set(3.4, 1.7, 7.5); scene.add(cup);
  const cupBand = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.45, 1.1, 24), new THREE.MeshStandardMaterial({ color: 0xffa561, roughness: 0.7 }));
  cupBand.position.set(3.4, 1.9, 7.5); scene.add(cupBand);

  scene.add(new THREE.HemisphereLight(0xfff6ea, 0x3a2a1a, 3.0));
  scene.add(new THREE.AmbientLight(0xfff0dc, 0.32));
  const key = new THREE.PointLight(0xfff4e6, 1250, 90, 2); key.position.set(2, 18, 18); scene.add(key);
  const front = new THREE.PointLight(0xfff0dc, 1200, 60, 2); front.position.set(-8, 8, 20); scene.add(front);
  const rim = new THREE.PointLight(0xffd0a0, 300, 60, 2); rim.position.set(-12, 7, 12); scene.add(rim);
  return { scene, cam, bloom: 0.07, exp: 1.02 };
}

function panelUniform() {
  const scene = baseScene(0x060504);
  const cam = new THREE.PerspectiveCamera(32, W / H, 0.1, 100);
  cam.position.set(0, 9.2, 40); cam.lookAt(0, 9.0, 0);

  const wall = new THREE.Mesh(new THREE.BoxGeometry(50, 30, 0.6), mat('wood', { rx: 4, ry: 3, props: { color: 0x5a4130 } }));
  wall.position.set(0, 12, -5); scene.add(wall);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(24, 20), new THREE.MeshStandardMaterial({ color: 0x2a2019, roughness: 0.95 }));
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
