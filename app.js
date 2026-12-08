/* 新年爱心环绕 — app.js（亮度修复版）
 * 照片强制正常亮度显示，不受雾/色调映射/灯光影响
 */
'use strict';

var IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 1 && window.innerWidth < 900);

var CFG = {
  heartCount: IS_MOBILE ? 600 : 900,
  heartSize: IS_MOBILE ? 3.2 : 3.0,
  spread: IS_MOBILE ? 520 : 600,
  photoMaxW: IS_MOBILE ? 560 : 640,
  photoMaxH: IS_MOBILE ? 560 : 640,
  photoRes: IS_MOBILE ? 900 : 1400,
  convergeDur: 3.0,
  scatterDur: 1.4,
  spinSpeed: 0.06,
  camDist: IS_MOBILE ? 900 : 820,
  camFov: 46,
  photoOpacity: 1.0,
  haloRadiusBase: 1.35,
  haloRadiusJitter: 0.18,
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
    cr.min = 300;
    cr.max = IS_MOBILE ? 2000 : 2500;
  }
  var ov = document.getElementById('opVal');
  var or = document.getElementById('opRange');
  if (ov && or) {
    ov.textContent = Math.round(CFG.photoOpacity * 100) + '%';
    or.value = Math.round(CFG.photoOpacity * 100);
  }
});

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
   渲染器 / 场景 / 相机
   ============================================================ */
var canvas = document.getElementById('c');
var renderer = new THREE.WebGLRenderer({
  canvas: canvas, antialias: true,
  powerPreference: 'high-performance', alpha: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, CFG.maxDPR));
renderer.setSize(window.innerWidth, window.innerHeight);
/* 兼容新旧版 three 的颜色空间设置 */
if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
} else if ('outputEncoding' in renderer && THREE.sRGBEncoding !== undefined) {
  renderer.outputEncoding = THREE.sRGBEncoding;
}
/* 关键：不做色调映射，避免照片被压暗 */
renderer.toneMapping = THREE.NoToneMapping;

var scene = new THREE.Scene();
/* 去掉雾，背景用纯色 */
scene.background = new THREE.Color(0x1a0a16);
scene.fog = null;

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
   灯光（爱心需要，照片不需要）
   ============================================================ */
scene.add(new THREE.AmbientLight(0xffb3d9, 0.9));
var key = new THREE.PointLight(0xff5f9e, 2.2, 3000, 2);
key.position.set(200, 260, 260); scene.add(key);
if (!IS_MOBILE) {
  var fill = new THREE.PointLight(0x9f6bff, 1.4, 2800, 2);
  fill.position.set(-260, -120, -180); scene.add(fill);
}
var rim = new THREE.DirectionalLight(0xffd6ea, 0.9);
rim.position.set(-120, 200, -300); scene.add(rim);

/* ============================================================
   爱心几何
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
   照片平面 + 光环
   ============================================================ */
var photoPlane = null;
var photoTexture = null;
var photoInfo = null;
var haloPoints = [];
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

function buildHaloPoints(count, planeW, planeH) {
  var pts = [];
  var baseRX = planeW / 2 * CFG.haloRadiusBase;
  var baseRY = planeH / 2 * CFG.haloRadiusBase;
  if (baseRX < baseRY) baseRX = baseRY;
  if (baseRY < baseRX) baseRY = baseRX;

  for (var i = 0; i < count; i++) {
    var a = (i / count) * Math.PI * 2 + Math.random() * 0.15;
    var jitter = 1 + (Math.random() - 0.5) * CFG.haloRadiusJitter;
    var rx = baseRX * jitter;
    var ry = baseRY * jitter;
    var x = Math.cos(a) * rx;
    var y = Math.sin(a) * ry;
    var z = (Math.random() - 0.5) * 60;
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
    heartState[k].delay = Math.random() * 1.2;
    heartState[k].scale = 0.55 + Math.random() * 0.8;
  }
}

function buildPhotoScene(img) {
  removePhotoPlane();

  var workImg = IS_MOBILE ? limitImageSize(img, 1800) : img;

  var texCanvas = buildPhotoTextureCanvas(workImg);
  photoTexture = new THREE.CanvasTexture(texCanvas);
  /* 兼容新旧版颜色空间 */
  if ('colorSpace' in photoTexture && THREE.SRGBColorSpace) {
    photoTexture.colorSpace = THREE.SRGBColorSpace;
  } else if ('encoding' in photoTexture && THREE.sRGBEncoding !== undefined) {
    photoTexture.encoding = THREE.sRGBEncoding;
  }
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
  photoTexture.anisotropy = maxAniso;
  photoTexture.minFilter = THREE.LinearFilter;
  photoTexture.magFilter = THREE.LinearFilter;
  photoTexture.generateMipmaps = false;
  photoTexture.needsUpdate = true;

  var size = computePlaneSize(workImg.width, workImg.height);
  photoInfo = { w: size.w, h: size.h };

  var geo = new THREE.PlaneGeometry(size.w, size.h);
  /* 关键：MeshBasicMaterial + fog:false + toneMapped:false，照片不受任何压暗 */
  var mat = new THREE.MeshBasicMaterial({
    map: photoTexture,
    transparent: false,        // 不透明，保证亮度
    opacity: 1,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
    depthTest: true,
    depthWrite: true
  });
  photoPlane = new THREE.Mesh(geo, mat);
  photoPlane.position.set(0, 0, 0);
  photoPlane.visible = true;
  photoPlane.renderOrder = 0;
  scene.add(photoPlane);

  haloPoints = buildHaloPoints(CFG.heartCount, size.w, size.h);
  assignHaloTargets(haloPoints);

  fitCamera(size.w, size.h);
  return true;
}

function fitCamera(planeW, planeH) {
  var aspect = window.innerWidth / window.innerHeight;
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
   汇聚 / 散开
   ============================================================ */
var anim = { mode: 'idle', t: 0, dur: 0 };
var poemEnabled = true;

function startGather() {
  stopPoemCycle();
  hideMsg();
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
  fitCamera(photoInfo ? photoInfo.w : 400, photoInfo ? photoInfo.h : 400);
}

/* ============================================================
   主循环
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
      if (anim.mode === 'gather') startPoemCycle(CFG.poemInterval);
      anim.mode = 'idle';
    }
  } else {
    applyIdle(t);
  }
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
   UI 绑定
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

bHalo.onclick = function () {
  var on = !bHalo.classList.contains('on');
  bHalo.classList.toggle('on', on);
  if (hearts) hearts.visible = on;
};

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
  if (photoPlane) {
    /* 不透明材质，用 visible 控制，不用 opacity 避免透明叠加变暗 */
    photoPlane.visible = photoVisible && CFG.photoOpacity > 0.05;
    if (photoPlane.material) {
      photoPlane.material.transparent = CFG.photoOpacity < 0.99;
      photoPlane.material.opacity = CFG.photoOpacity;
      photoPlane.material.needsUpdate = true;
    }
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
   启动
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