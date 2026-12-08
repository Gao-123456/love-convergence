/* 新年爱心环绕 — app.js（路线 1：照片高清居中 + 爱心光环）
 * 照片完整清晰显示，不抠图、不叠爱心
 * 爱心在照片四周形成环带，汇聚后照片淡入、爱心退到光环
 */
'use strict';

var IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 1 && window.innerWidth < 900);

var CFG = {
  heartCount: IS_MOBILE ? 600 : 900,
  heartSize: IS_MOBILE ? 3.2 : 3.0,
  spread: IS_MOBILE ? 520 : 600,       // 初始散开半径
  photoMaxW: IS_MOBILE ? 560 : 640,    // 照片在 3D 里的最大宽度
  photoMaxH: IS_MOBILE ? 560 : 640,    // 照片在 3D 里的最大高度
  photoRes: IS_MOBILE ? 900 : 1400,    // 照片纹理分辨率（清晰度关键）
  convergeDur: 3.0,
  scatterDur: 1.4,
  spinSpeed: 0.06,
  camDist: IS_MOBILE ? 900 : 820,
  camFov: 46,
  photoOpacity: 1.0,
  haloRadiusBase: 1.35,     // 光环半径 = 照片对角半径 × 该系数
  haloRadiusJitter: 0.18,   // 光环半径抖动
  poemInterval: 6000,
  msgShowDur: 6000,
  maxDPR: 2
};

document.addEventListener('DOMContentLoaded', function () {
  var cv = document.getElementById('cntVal');
  var cr = document.getElementById('cntRange');
  if (cv && cr) {
    cv.textContent = CFG.heartCount;
    cr.value = CFG.heartCount;
    cr.min = IS_MOBILE ? 300 : 300;
    cr.max = IS_MOBILE ? 2000 : 2500;
  }
  var ov = document.getElementById('opVal');
  var or = document.getElementById('opRange');
  if (ov && or) {
    ov.textContent = Math.round(CFG.photoOpacity * 100) + '%';
    or.value = Math.round(CFG.photoOpacity * 100);
  }
});

/* ============================================================
   0.5 祝福文案池
   ============================================================ */
var POEMS = {
  blessing: [
    { main: '新年快乐', sub: '岁岁平安' },
    { main: '愿新的一年', sub: '万事顺遂' },
    { main: '新年好', sub: '愿你所愿皆成真' },
    { main: '岁岁常欢愉', sub: '年年皆胜意' },
    { main: '新的一年', sub: '愿我们都被温柔以待' },
    { main: '愿新年', sub: '胜旧年' },
    { main: '新年伊始', sub: '喜乐安宁' },
    { main: '愿这一年的风', sub: '都吹向你' }
  ],
  sweet: [
    { main: '今年', sub: '也只想和你一起过' },
    { main: '你是我新年里', sub: '最想见的人' },
    { main: '跨年的钟声里', sub: '我只想牵你的手' },
    { main: '新年愿望', sub: '你，一直都在' },
    { main: '愿每一年跨年', sub: '身边都是你' },
    { main: '你一笑', sub: '我这一年就值了' },
    { main: '别人跨年看烟花', sub: '我只想看你' },
    { main: '新年第一句祝福', sub: '只想说给你听' },
    { main: '这一年最幸运的事', sub: '是遇见你' },
    { main: '往后每一年的零点', sub: '都想和你一起数' }
  ],
  combo: [
    { main: '新年快乐', sub: '也祝你，年年有我' },
    { main: '愿新年顺遂', sub: '也愿你，一直在我身边' },
    { main: '岁岁平安', sub: '更愿岁岁有你' },
    { main: '新年好', sub: '我最想说的，其实是想你' }
  ]
};

function heartPoint(t, s) {
  var x = 16 * Math.pow(Math.sin(t), 3);
  var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [x * s, y * s, 0];
}

/* ============================================================
   1. 渲染器 / 场景 / 相机
   ============================================================ */
var canvas = document.getElementById('c');
var renderer = new THREE.WebGLRenderer({
  canvas: canvas, antialias: true,
  powerPreference: 'high-performance', alpha: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.maxDPR));
renderer.setSize(window.innerWidth, window.innerHeight);
if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
if ('toneMapping' in renderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
}

var scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x12050e, 0.0012);

var camera = new THREE.PerspectiveCamera(CFG.camFov, window.innerWidth / window.innerHeight, 1, 8000);
camera.position.set(0, 0, CFG.camDist);

var controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 200;
controls.maxDistance = 4000;
controls.maxPolarAngle = Math.PI * 0.92;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.5;
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.enablePan = false;

/* ============================================================
   2. 灯光
   ============================================================ */
scene.add(new THREE.AmbientLight(0xff9fc8, 0.6));
var key = new THREE.PointLight(0xff5f9e, 2.2, 3000, 2);
key.position.set(200, 260, 260); scene.add(key);
if (!IS_MOBILE) {
  var fill = new THREE.PointLight(0x9f6bff, 1.4, 2800, 2);
  fill.position.set(-260, -120, -180); scene.add(fill);
}
var rim = new THREE.DirectionalLight(0xffd6ea, 0.9);
rim.position.set(-120, 200, -300); scene.add(rim);

/* ============================================================
   3. 爱心几何
   ============================================================ */
function buildHeartGeometry(size) {
  var seg = IS_MOBILE ? 40 : 64;
  var shape = new THREE.Shape();
  for (var i = 0; i <= seg; i++) {
    var t = (i / seg) * Math.PI * 2;
    var p = heartPoint(t, size / 16);
    if (i === 0) shape.moveTo(p[0], p[1]);
    else shape.lineTo(p[0], p[1]);
  }
  shape.closePath();
  var geo = new THREE.ExtrudeGeometry(shape, {
    depth: size * 0.45, bevelEnabled: true,
    bevelThickness: size * 0.12, bevelSize: size * 0.12,
    bevelSegments: IS_MOBILE ? 1 : 2,
    curveSegments: IS_MOBILE ? 4 : 6
  });
  geo.translate(0, 0, -size * 0.225);
  geo.computeVertexNormals();
  return geo;
}

/* ============================================================
   4. 爱心群
   ============================================================ */
var heartGeo = buildHeartGeometry(CFG.heartSize);
var heartMat = new THREE.MeshStandardMaterial({
  color: 0xff4f8f, emissive: 0xff2f6f, emissiveIntensity: 0.9,
  metalness: 0.35, roughness: 0.28, transparent: true, opacity: 1
});

var hearts = null;
var heartState = [];

function rebuildHearts(count) {
  if (hearts) {
    scene.remove(hearts);
    hearts.geometry.dispose();
    hearts = null;
  }
  var inst = new THREE.InstancedMesh(heartGeo, heartMat, count);
  inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  inst.frustumCulled = false;
  scene.add(inst);
  hearts = inst;

  heartState = [];
  var colorArr = [];
  var c = new THREE.Color();
  for (var i = 0; i < count; i++) {
    var from = randSphere(CFG.spread);
    heartState.push({
      from: from, to: from.clone(),
      delay: Math.random() * 0.9,
      rotSpeed: (Math.random() - 0.5) * 1.6,
      rotPhase: Math.random() * Math.PI * 2,
      scale: 0.55 + Math.random() * 0.9
    });
    var h = 0.92 + Math.random() * 0.1;
    c.setHSL(h % 1, 0.7 + Math.random() * 0.3, 0.55 + Math.random() * 0.35);
    colorArr.push(c.r, c.g, c.b);
  }
  inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(colorArr), 3);
  inst.instanceColor.setUsage(THREE.DynamicDrawUsage);

  var m = new THREE.Matrix4(), q = new THREE.Quaternion();
  var s = new THREE.Vector3(), e = new THREE.Euler();
  for (var j = 0; j < count; j++) {
    var st = heartState[j];
    e.set(st.rotPhase, st.rotPhase * 1.3, st.rotPhase * 0.7);
    q.setFromEuler(e);
    s.setScalar(st.scale);
    m.compose(st.from, q, s);
    inst.setMatrixAt(j, m);
  }
  inst.instanceMatrix.needsUpdate = true;
}

function randSphere(r) {
  var u = Math.random(), v = Math.random();
  var theta = 2 * Math.PI * u, phi = Math.acos(2 * v - 1);
  var rr = r * (0.6 + Math.random() * 0.4);
  return new THREE.Vector3(
    rr * Math.sin(phi) * Math.cos(theta),
    rr * Math.sin(phi) * Math.sin(theta),
    rr * Math.cos(phi)
  );
}

/* ============================================================
   5. 照片平面 + 爱心光环目标点
   ============================================================ */
var photoPlane = null;
var photoTexture = null;
var photoInfo = null;         // { w, h, radiusX, radiusY }
var haloPoints = [];          // 光环目标点（Vector3）
var photoVisible = true;

function removePhotoPlane() {
  if (photoPlane) {
    scene.remove(photoPlane);
    if (photoPlane.geometry) photoPlane.geometry.dispose();
    if (photoPlane.material) photoPlane.material.dispose();
    photoPlane = null;
  }
  if (photoTexture) { photoTexture.dispose(); photoTexture = null; }
}

function limitImageSize(img, maxSide) {
  var iw = img.width, ih = img.height;
  var m = Math.max(iw, ih);
  if (m <= maxSide) return img;
  var scale = maxSide / m;
  var cv = document.createElement('canvas');
  cv.width = Math.round(iw * scale);
  cv.height = Math.round(ih * scale);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  return cv;
}

/* 生成照片贴图画布（保持宽高比，最长边 = photoRes） */
function buildPhotoTextureCanvas(img) {
  var res = CFG.photoRes;
  var iw = img.width, ih = img.height;
  var scale = res / Math.max(iw, ih);
  var w = Math.round(iw * scale);
  var h = Math.round(ih * scale);
  var cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  cv.getContext('2d').drawImage(img, 0, 0, w, h);
  return cv;
}

/* 根据照片宽高比，计算 3D 平面尺寸 */
function computePlaneSize(iw, ih) {
  var aspect = iw / ih;
  var w, h;
  if (iw >= ih) {
    w = CFG.photoMaxW;
    h = w / aspect;
    if (h > CFG.photoMaxH) { h = CFG.photoMaxH; w = h * aspect; }
  } else {
    h = CFG.photoMaxH;
    w = h * aspect;
    if (w > CFG.photoMaxW) { w = CFG.photoMaxW; h = w / aspect; }
  }
  return { w: w, h: h };
}

/* 生成环绕照片的光环目标点 */
function buildHaloPoints(count, planeW, planeH) {
  var pts = [];
  /* 椭圆环：沿照片外缘再外扩一圈 */
  var baseRX = planeW / 2 * CFG.haloRadiusBase;
  var baseRY = planeH / 2 * CFG.haloRadiusBase;
  /* 保证是椭圆而不是被压扁 */
  if (baseRX < baseRY) baseRX = baseRY;
  if (baseRY < baseRX) baseRY = baseRX;

  for (var i = 0; i < count; i++) {
    var a = (i / count) * Math.PI * 2 + Math.random() * 0.15;
    var jitter = 1 + (Math.random() - 0.5) * CFG.haloRadiusJitter;
    var rx = baseRX * jitter;
    var ry = baseRY * jitter;
    var x = Math.cos(a) * rx;
    var y = Math.sin(a) * ry;
    var z = (Math.random() - 0.5) * 60;   // 前后错落，形成立体环
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

function assignHaloTargets(pts) {
  if (!pts.length) return;
  var pool = pts.slice();
  for (var i = pool.length - 1; i > 0; i--) {
    var j = (Math.random() * (i + 1)) | 0;
    var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
  }
  for (var k = 0; k < heartState.length; k++) {
    var p = pool[k % pool.length];
    heartState[k].to = p.clone().add(new THREE.Vector3(
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 6,
      (Math.random() - 0.5) * 10
    ));
    heartState[k].delay = Math.random() * 1.2;   // 延迟错落，光环慢慢成形
    heartState[k].scale = 0.55 + Math.random() * 0.8;
  }
}

function buildPhotoScene(img) {
  removePhotoPlane();

  var workImg = IS_MOBILE ? limitImageSize(img, 1800) : img;

  /* 照片纹理 */
  var texCanvas = buildPhotoTextureCanvas(workImg);
  photoTexture = new THREE.CanvasTexture(texCanvas);
  if ('encoding' in photoTexture) photoTexture.encoding = THREE.sRGBEncoding;
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
  photoTexture.anisotropy = maxAniso;
  photoTexture.minFilter = THREE.LinearFilter;
  photoTexture.magFilter = THREE.LinearFilter;
  photoTexture.generateMipmaps = false;
  photoTexture.needsUpdate = true;

  var size = computePlaneSize(workImg.width, workImg.height);
  photoInfo = { w: size.w, h: size.h, aspect: workImg.width / workImg.height };

  var geo = new THREE.PlaneGeometry(size.w, size.h);
  var mat = new THREE.MeshBasicMaterial({
    map: photoTexture,
    transparent: true,
    opacity: CFG.photoOpacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,           // 不受雾压暗
    toneMapped: false     // 不参与色调映射压暗
  });
  photoPlane = new THREE.Mesh(geo, mat);
  photoPlane.position.set(0, 0, 0);
  photoPlane.visible = photoVisible;
  photoPlane.renderOrder = 1;
  scene.add(photoPlane);

  /* 光环目标点 */
  haloPoints = buildHaloPoints(CFG.heartCount, size.w, size.h);
  assignHaloTargets(haloPoints);

  /* 相机适配：保证照片 + 光环都在视野内 */
  fitCamera(size.w, size.h);

  return true;
}

function fitCamera(planeW, planeH) {
  var aspect = window.innerWidth / window.innerHeight;
  /* 需要容纳的范围：照片 + 光环外圈 */
  var spanW = planeW * CFG.haloRadiusBase * 2 + 120;
  var spanH = planeH * CFG.haloRadiusBase * 2 + 120;
  var vFov = CFG.camFov * Math.PI / 180;
  var distV = (spanH / 2) / Math.tan(vFov / 2);
  var hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  var distH = (spanW / 2) / Math.tan(hFov / 2);
  var dist = Math.max(distV, distH) * 1.15;

  controls.target.set(0, 0, 0);
  var dir = new THREE.Vector3().subVectors(camera.position, controls.target).normalize();
  camera.position.copy(dir.multiplyScalar(dist));
  controls.update();
}

/* ============================================================
   6. 汇聚 / 散开
   ============================================================ */
var anim = { mode: 'idle', t: 0, dur: 0 };
var poemEnabled = true;

function startGather() {
  stopPoemCycle();
  hideMsg();
  /* 照片先隐藏，汇聚完成后再淡入 */
  if (photoPlane) {
    photoPlane.material.opacity = 0;
    photoPlane.visible = photoVisible;
  }
  anim.mode = 'gather'; anim.t = 0; anim.dur = CFG.convergeDur;
  controls.autoRotate = true;
}
function startScatter() {
  stopPoemCycle();
  for (var i = 0; i < heartState.length; i++) {
    var st = heartState[i];
    st.from = st.to.clone();
    st.to = randSphere(CFG.spread);
  }
  anim.mode = 'scatter'; anim.t = 0; anim.dur = CFG.scatterDur;
  if (photoPlane) {
    /* 散开时照片淡出 */
    fadePhoto(0, CFG.scatterDur * 0.8);
  }
}
function resetAll() {
  stopPoemCycle();
  rebuildHearts(CFG.heartCount);
  if (photoInfo) {
    haloPoints = buildHaloPoints(CFG.heartCount, photoInfo.w, photoInfo.h);
    assignHaloTargets(haloPoints);
  }
  anim.mode = 'idle'; anim.t = 0;
  hideMsg();
  if (photoPlane) {
    photoPlane.material.opacity = 0;
    photoPlane.visible = photoVisible;
  }
  fitCamera(photoInfo ? photoInfo.w : 400, photoInfo ? photoInfo.h : 400);
}

/* 照片透明度补间 */
var photoFade = { from: 0, to: 0, t: 0, dur: 0, active: false };
function fadePhoto(to, dur) {
  if (!photoPlane) return;
  photoFade.from = photoPlane.material.opacity;
  photoFade.to = to;
  photoFade.t = 0;
  photoFade.dur = dur || 1;
  photoFade.active = true;
}
function updatePhotoFade(dt) {
  if (!photoFade.active || !photoPlane) return;
  photoFade.t += dt;
  var p = Math.min(photoFade.t / photoFade.dur, 1);
  photoPlane.material.opacity = photoFade.from + (photoFade.to - photoFade.from) * easeInOutCubic(p);
  if (p >= 1) photoFade.active = false;
}

/* ============================================================
   7. 主循环
   ============================================================ */
var clock = new THREE.Clock();
var tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion();
var tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
var tmpE = new THREE.Euler();

var lastPoemKey = '';
function pickPoem() {
  var pools = ['blessing', 'sweet', 'combo'];
  var tries = 0, item = null, key = '';
  do {
    var poolName = pools[(Math.random() * pools.length) | 0];
    var pool = POEMS[poolName];
    var idx = (Math.random() * pool.length) | 0;
    item = pool[idx];
    key = poolName + ':' + idx;
    tries++;
  } while (key === lastPoemKey && tries < 10);
  lastPoemKey = key;
  return item;
}

function showRandomPoem() {
  if (!poemEnabled) return;
  var item = pickPoem();
  showMsg(item.main, item.sub);
}

function animate() {
  requestAnimationFrame(animate);
  var dt = Math.min(clock.getDelta(), 0.05);
  var t = clock.elapsedTime;
  controls.update();

  if (anim.mode !== 'idle') {
    anim.t += dt;
    var p = Math.min(anim.t / anim.dur, 1);
    if (anim.mode === 'gather') applyConverge(p, t, false);
    else applyConverge(p, t, true);
    if (p >= 1) {
      if (anim.mode === 'gather') {
        /* 汇聚完成：照片淡入 */
        if (photoPlane && photoVisible) fadePhoto(CFG.photoOpacity, 1.2);
        startPoemCycle(CFG.poemInterval);
      }
      anim.mode = 'idle';
    }
  } else {
    applyIdle(t);
  }
  updatePhotoFade(dt);
  renderer.render(scene, camera);
}

function applyConverge(p, t, scatter) {
  var e = easeInOutCubic(p);
  for (var i = 0; i < heartState.length; i++) {
    var st = heartState[i];
    var lp = clamp((e - st.delay) / (1 - st.delay), 0, 1);
    var le = easeInOutCubic(lp);
    tmpP.copy(st.from).lerp(st.to, le);
    var rot = st.rotPhase + t * st.rotSpeed * (scatter ? 1 : 0.6);
    tmpE.set(rot * 0.8, rot, rot * 0.5);
    tmpQ.setFromEuler(tmpE);
    tmpS.setScalar(st.scale * (0.6 + 0.4 * le));
    tmpM.compose(tmpP, tmpQ, tmpS);
    hearts.setMatrixAt(i, tmpM);
  }
  hearts.instanceMatrix.needsUpdate = true;
}

function applyIdle(t) {
  for (var i = 0; i < heartState.length; i++) {
    var st = heartState[i];
    var breathe = 0.9 + 0.1 * Math.sin(t * 1.6 + st.rotPhase);
    var rot = st.rotPhase + t * st.rotSpeed * 0.35;
    tmpE.set(rot * 0.8, rot, rot * 0.5);
    tmpQ.setFromEuler(tmpE);
    tmpS.setScalar(st.scale * breathe);
    tmpM.compose(st.to, tmpQ, tmpS);
    hearts.setMatrixAt(i, tmpM);
  }
  hearts.instanceMatrix.needsUpdate = true;
}

/* ============================================================
   8. UI 绑定
   ============================================================ */
var fileInput = document.getElementById('fileInput');
var bUpload = document.getElementById('bUpload');
var bHalo = document.getElementById('bHalo');
var bPhoto = document.getElementById('bPhoto');
var bGather = document.getElementById('bGather');
var bScatter = document.getElementById('bScatter');
var bSpin = document.getElementById('bSpin');
var bBloom = document.getElementById('bBloom');
var bReset = document.getElementById('bReset');
var cntRange = document.getElementById('cntRange');
var cntVal = document.getElementById('cntVal');
var opRange = document.getElementById('opRange');
var opVal = document.getElementById('opVal');
var bPoem = document.getElementById('bPoem');
var bPoemOff = document.getElementById('bPoemOff');
var msgEl = document.getElementById('msg');
var hasPhoto = false;

var panel = document.getElementById('panel');
var panelToggle = document.getElementById('panelToggle');
if (panelToggle) {
  panelToggle.addEventListener('click', function () {
    var open = panel.classList.toggle('open');
    panelToggle.classList.toggle('open', open);
  });
  canvas.addEventListener('pointerdown', function () {
    if (panel.classList.contains('open')) {
      panel.classList.remove('open');
      panelToggle.classList.remove('open');
    }
  });
}

var msgTimer = null;
var poemCycleTimer = null;

function showMsg(big, small) {
  msgEl.querySelector('.big').textContent = big || '';
  msgEl.querySelector('.small').textContent = small || '';
  msgEl.classList.add('on');
  if (msgTimer) clearTimeout(msgTimer);
  msgTimer = setTimeout(function () {
    msgEl.classList.remove('on');
    msgTimer = null;
  }, CFG.msgShowDur);
}
function hideMsg() {
  if (msgTimer) { clearTimeout(msgTimer); msgTimer = null; }
  msgEl.classList.remove('on');
}
function startPoemCycle(intervalMs) {
  stopPoemCycle();
  if (!poemEnabled) return;
  showRandomPoem();
  poemCycleTimer = setInterval(function () {
    if (!poemEnabled) return;
    showRandomPoem();
  }, intervalMs || CFG.poemInterval);
}
function stopPoemCycle() {
  if (poemCycleTimer) { clearInterval(poemCycleTimer); poemCycleTimer = null; }
}

bPoem.onclick = function () {
  poemEnabled = true;
  bPoem.classList.add('on'); bPoemOff.classList.remove('on');
  if (anim.mode === 'idle' && hasPhoto) startPoemCycle(CFG.poemInterval);
};
bPoemOff.onclick = function () {
  poemEnabled = false;
  bPoem.classList.remove('on'); bPoemOff.classList.add('on');
  stopPoemCycle();
  hideMsg();
};

bUpload.onclick = function () { fileInput.click(); };
fileInput.onchange = function (e) {
  var f = e.target.files && e.target.files[0];
  if (!f) return;
  loadPhotoFromFile(f, function (img) {
    hasPhoto = true;
    buildPhotoScene(img);
    startGather();
    bUpload.textContent = '已载入 · 重新选择';
    if (IS_MOBILE) {
      panel.classList.remove('open');
      panelToggle.classList.remove('open');
    }
  });
};

/* 爱心光环：显示/隐藏爱心 */
bHalo.onclick = function () {
  var on = !bHalo.classList.contains('on');
  bHalo.classList.toggle('on', on);
  if (hearts) hearts.visible = on;
};

/* 照片显示：显示/隐藏照片 */
bPhoto.onclick = function () {
  photoVisible = !bPhoto.classList.contains('on');
  bPhoto.classList.toggle('on', photoVisible);
  if (photoPlane) photoPlane.visible = photoVisible;
};

bGather.onclick = function () { startGather(); };
bScatter.onclick = function () { startScatter(); };
bSpin.onclick = function () {
  controls.autoRotate = !controls.autoRotate;
  bSpin.classList.toggle('on', controls.autoRotate);
};
bBloom.onclick = function () {
  var on = !bBloom.classList.contains('on');
  bBloom.classList.toggle('on', on);
  heartMat.emissiveIntensity = on ? 0.9 : 0.35;
};
bReset.onclick = function () { resetAll(); };

cntRange.oninput = function () {
  CFG.heartCount = parseInt(cntRange.value, 10);
  cntVal.textContent = CFG.heartCount;
  rebuildHearts(CFG.heartCount);
  if (photoInfo) {
    haloPoints = buildHaloPoints(CFG.heartCount, photoInfo.w, photoInfo.h);
    assignHaloTargets(haloPoints);
    startGather();
  }
};

opRange.oninput = function () {
  CFG.photoOpacity = parseInt(opRange.value, 10) / 100;
  opVal.textContent = opRange.value + '%';
  if (photoPlane && !photoFade.active) {
    photoPlane.material.opacity = photoVisible ? CFG.photoOpacity : 0;
  }
};

function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}
function loadPhotoFromFile(file, cb) {
  var url = URL.createObjectURL(file);
  var img = new Image();
  img.onload = function () { URL.revokeObjectURL(url); cb(img); };
  img.onerror = function () { URL.revokeObjectURL(url); alert('图片加载失败'); };
  img.src = url;
}

/* ============================================================
   10. 启动
   ============================================================ */
function boot() {
  rebuildHearts(CFG.heartCount);
  var mask = document.getElementById('bootMask');
  if (mask) {
    mask.style.opacity = '0';
    setTimeout(function () { mask.style.display = 'none'; }, 620);
  }
  animate();
}

window.addEventListener('resize', function () {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.maxDPR));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (photoInfo) fitCamera(photoInfo.w, photoInfo.h);
});

window.addEventListener('orientationchange', function () {
  setTimeout(function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (photoInfo) fitCamera(photoInfo.w, photoInfo.h);
  }, 300);
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}