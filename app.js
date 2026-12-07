/* 新年爱心汇聚 — app.js（移动端适配版）
 * 方案 B：爱心沿人像外轮廓分布 + 剪影内部半透明照片底图
 * 照片全程在浏览器本地 Canvas 处理，不上传
 */
'use strict';

/* ============================================================
   0. 设备检测 & 配置
   ============================================================ */
var IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile|HarmonyOS/i.test(navigator.userAgent)
  || (navigator.maxTouchPoints > 1 && window.innerWidth < 900);

var CFG = {
  heartCount: IS_MOBILE ? 700 : 1200,
  heartSize: IS_MOBILE ? 3.4 : 3.0,
  spread: IS_MOBILE ? 360 : 460,
  silhouetteRes: IS_MOBILE ? 200 : 260,
  silhouetteMax: IS_MOBILE ? 320 : 380,
  convergeDur: 2.6,
  scatterDur: 1.4,
  spinSpeed: 0.06,
  camDist: IS_MOBILE ? 820 : 760,
  camFov: 46,
  photoOpacity: 0.85,
  poemInterval: 6000,
  msgShowDur: 6000,
  maxDPR: IS_MOBILE ? 1.75 : 2
};

/* 同步默认值到 UI */
document.addEventListener('DOMContentLoaded', function () {
  var cv = document.getElementById('cntVal');
  var cr = document.getElementById('cntRange');
  if (cv && cr) {
    cv.textContent = CFG.heartCount;
    cr.value = CFG.heartCount;
    cr.min = IS_MOBILE ? 300 : 400;
    cr.max = IS_MOBILE ? 2000 : 3000;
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
  canvas: canvas, antialias: !IS_MOBILE,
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
scene.fog = new THREE.FogExp2(0x12050e, 0.0016);

var camera = new THREE.PerspectiveCamera(CFG.camFov, window.innerWidth / window.innerHeight, 1, 8000);
camera.position.set(0, 0, CFG.camDist);

var controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 120;
controls.maxDistance = 4000;
controls.maxPolarAngle = Math.PI * 0.92;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.5;
/* 移动端触摸：单指旋转、双指缩放 */
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.enablePan = false;   // 手机上禁平移，避免误触

/* ============================================================
   2. 灯光（移动端减一个点光，省性能）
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
   4. 爱心群（InstancedMesh）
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
   5. 照片底图 + 轮廓提取（移动端限制画布尺寸）
   ============================================================ */
var photoPlane = null;
var photoTexture = null;
var photoCanvas = null;
var silhouetteBounds = null;

function removePhotoPlane() {
  if (photoPlane) {
    scene.remove(photoPlane);
    if (photoPlane.geometry) photoPlane.geometry.dispose();
    if (photoPlane.material) photoPlane.material.dispose();
    photoPlane = null;
  }
  if (photoTexture) { photoTexture.dispose(); photoTexture = null; }
}

/* 移动端大图先降采样，避免 Canvas 内存溢出 */
function limitImageSize(img, maxSide) {
  maxSide = maxSide || 1200;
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

function buildCutoutCanvas(img) {
  var res = CFG.silhouetteRes;
  var cv = document.createElement('canvas');
  cv.width = res; cv.height = res;
  var ctx = cv.getContext('2d', { willReadFrequently: true });

  var iw = img.width, ih = img.height;
  var scale = res / Math.max(iw, ih);
  var dw = iw * scale, dh = ih * scale;
  var dx = (res - dw) / 2, dy = (res - dh) / 2;
  ctx.clearRect(0, 0, res, res);
  ctx.drawImage(img, dx, dy, dw, dh);

  var data = ctx.getImageData(0, 0, res, res).data;
  var W = res, H = res;

  var samples = [];
  function push(px, py) {
    var idx = (py * W + px) * 4;
    samples.push([data[idx], data[idx+1], data[idx+2]]);
  }
  for (var i = 0; i < 20; i++) {
    var t = i / 19;
    push(Math.floor(t * (W - 1)), 0);
    push(Math.floor(t * (W - 1)), H - 1);
    push(0, Math.floor(t * (H - 1)));
    push(W - 1, Math.floor(t * (H - 1)));
  }
  function median(arr) { arr.sort(function(a,b){return a-b;}); return arr[Math.floor(arr.length/2)]; }
  var bg = {
    r: median(samples.map(function(s){return s[0];})),
    g: median(samples.map(function(s){return s[1];})),
    b: median(samples.map(function(s){return s[2];}))
  };

  var diffs = [];
  for (var k = 0; k < W * H; k++) {
    var idx2 = k * 4;
    if (data[idx2 + 3] < 16) { diffs.push(-1); continue; }
    var dr = data[idx2] - bg.r, dg = data[idx2+1] - bg.g, db = data[idx2+2] - bg.b;
    diffs.push(Math.sqrt(dr*dr + dg*dg + db*db));
  }
  var valid = diffs.filter(function(v){return v >= 0;}).sort(function(a,b){return a-b;});
  var thr = valid.length ? valid[Math.floor(valid.length * 0.5)] * 1.1 : 50;
  thr = Math.max(thr, 35);

  var out = ctx.createImageData(W, H);
  var minX = W, maxX = 0, minY = H, maxY = 0, any = false;
  for (var y = 0; y < H; y++) {
    for (var x = 0; x < W; x++) {
      var p = y * W + x;
      var idx3 = p * 4;
      out.data[idx3] = data[idx3];
      out.data[idx3+1] = data[idx3+1];
      out.data[idx3+2] = data[idx3+2];
      if (diffs[p] >= 0 && diffs[p] > thr) {
        out.data[idx3+3] = data[idx3+3];
        any = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        out.data[idx3+3] = 0;
      }
    }
  }
  if (!any) return null;

  var cv2 = document.createElement('canvas');
  cv2.width = W; cv2.height = H;
  cv2.getContext('2d').putImageData(out, 0, 0);

  return { canvas: cv2, minX: minX, maxX: maxX, minY: minY, maxY: maxY, W: W, H: H };
}

function extractContourPoints(cut) {
  var W = cut.W, H = cut.H;
  var ctx = cut.canvas.getContext('2d', { willReadFrequently: true });
  var data = ctx.getImageData(0, 0, W, H).data;

  var isFg = new Uint8Array(W * H);
  for (var i = 0; i < W * H; i++) isFg[i] = data[i * 4 + 3] > 24 ? 1 : 0;

  var pts = [];
  for (var y = 1; y < H - 1; y++) {
    for (var x = 1; x < W - 1; x++) {
      if (!isFg[y * W + x]) continue;
      var isEdge = false;
      for (var dy = -1; dy <= 1 && !isEdge; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          if (!isFg[(y + dy) * W + (x + dx)]) { isEdge = true; break; }
        }
      }
      if (isEdge) pts.push([x, y]);
    }
  }
  if (pts.length < 200) {
    for (var iy = 2; iy < H - 2; iy += 3) {
      for (var ix = 2; ix < W - 2; ix += 3) {
        if (isFg[iy * W + ix]) pts.push([ix, iy]);
      }
    }
  }
  return { points: pts, isFg: isFg };
}

function buildPhotoScene(img) {
  removePhotoPlane();

  /* 移动端先把大图降到 1200px 以内，防 OOM */
  var workImg = IS_MOBILE ? limitImageSize(img, 1200) : img;

  var cut = buildCutoutCanvas(workImg);
  if (!cut) { alert('未能从照片中识别出人物，请换一张背景更干净的照片'); return false; }
  photoCanvas = cut;

  var bcx = (cut.minX + cut.maxX) / 2;
  var bcy = (cut.minY + cut.maxY) / 2;
  var bw = Math.max(cut.maxX - cut.minX, 1);
  var bh = Math.max(cut.maxY - cut.minY, 1);
  var maxSide = Math.max(bw, bh);
  var k = CFG.silhouetteMax / maxSide;

  var cont = extractContourPoints(cut);
  var rawPts = cont.points;
  var outPts = [];
  for (var i = 0; i < rawPts.length; i++) {
    outPts.push({
      x: (rawPts[i][0] - bcx) * k,
      y: -(rawPts[i][1] - bcy) * k
    });
  }
  silhouetteBounds = { w: bw * k, h: bh * k };

  photoTexture = new THREE.CanvasTexture(cut.canvas);
  if ('encoding' in photoTexture) photoTexture.encoding = THREE.sRGBEncoding;
  photoTexture.needsUpdate = true;

  var planeW = bw * k;
  var planeH = bh * k;
  var geo = new THREE.PlaneGeometry(planeW, planeH);
  var mat = new THREE.MeshBasicMaterial({
    map: photoTexture, transparent: true,
    opacity: CFG.photoOpacity, depthWrite: false, side: THREE.DoubleSide
  });
  photoPlane = new THREE.Mesh(geo, mat);
  photoPlane.position.set(0, 0, -2);
  photoPlane.renderOrder = -1;
  scene.add(photoPlane);

  assignContourTargets(outPts);
  return true;
}

function assignContourTargets(pts) {
  if (!pts.length) return;
  var pool = pts.slice();
  for (var i = pool.length - 1; i > 0; i--) {
    var j = (Math.random() * (i + 1)) | 0;
    var t = pool[i]; pool[i] = pool[j]; pool[j] = t;
  }
  for (var k = 0; k < heartState.length; k++) {
    var p = pool[k % pool.length];
    heartState[k].to = new THREE.Vector3(
      p.x + (Math.random() - 0.5) * 2.5,
      p.y + (Math.random() - 0.5) * 2.5,
      (Math.random() - 0.5) * 8
    );
    heartState[k].delay = Math.random() * 0.8;
    heartState[k].scale = 0.6 + Math.random() * 0.7;
  }
}

function fitCameraToSilhouette(bounds) {
  if (!bounds) return;
  var aspect = window.innerWidth / window.innerHeight;
  var halfH = bounds.h / 2 + 50;
  var halfW = bounds.w / 2 + 50;
  var vFov = CFG.camFov * Math.PI / 180;
  var distV = halfH / Math.tan(vFov / 2);
  var hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  var distH = halfW / Math.tan(hFov / 2);
  var dist = Math.max(distV, distH) * 1.2;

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
  anim.mode = 'idle'; anim.t = 0;
  hideMsg();
  camera.position.set(0, 0, CFG.camDist);
  controls.target.set(0, 0, 0);
  controls.update();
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
        fitCameraToSilhouette(silhouetteBounds);
        startPoemCycle(CFG.poemInterval);
      }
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
   8. UI 绑定
   ============================================================ */
var fileInput = document.getElementById('fileInput');
var bUpload = document.getElementById('bUpload');
var bContour = document.getElementById('bContour');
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
var currentImg = null;

/* ---------- 移动端面板抽屉 ---------- */
var panel = document.getElementById('panel');
var panelToggle = document.getElementById('panelToggle');
if (panelToggle) {
  panelToggle.addEventListener('click', function () {
    var open = panel.classList.toggle('open');
    panelToggle.classList.toggle('open', open);
  });
  /* 点击 canvas 收起面板 */
  canvas.addEventListener('pointerdown', function () {
    if (panel.classList.contains('open')) {
      panel.classList.remove('open');
      panelToggle.classList.remove('open');
    }
  });
}

/* ---------- 文案显示 & 轮播 ---------- */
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

/* ---------- 按钮绑定 ---------- */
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
    currentImg = img;
    hasPhoto = true;
    var ok = buildPhotoScene(img);
    if (ok) {
      startGather();
      bUpload.textContent = '已载入 · 重新选择';
      /* 手机上选完照片自动收起面板 */
      if (IS_MOBILE) {
        panel.classList.remove('open');
        panelToggle.classList.remove('open');
      }
    }
  });
};

bContour.onclick = function () {
  var on = !bContour.classList.contains('on');
  bContour.classList.toggle('on', on);
  if (hearts) hearts.visible = on;
};

bPhoto.onclick = function () {
  var on = !bPhoto.classList.contains('on');
  bPhoto.classList.toggle('on', on);
  if (photoPlane) photoPlane.visible = on;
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
  if (hasPhoto && photoCanvas) {
    var bcx = (photoCanvas.minX + photoCanvas.maxX) / 2;
    var bcy = (photoCanvas.minY + photoCanvas.maxY) / 2;
    var bw = Math.max(photoCanvas.maxX - photoCanvas.minX, 1);
    var bh = Math.max(photoCanvas.maxY - photoCanvas.minY, 1);
    var k = CFG.silhouetteMax / Math.max(bw, bh);
    var cont = extractContourPoints(photoCanvas);
    var outPts = cont.points.map(function (p) {
      return { x: (p[0] - bcx) * k, y: -(p[1] - bcy) * k };
    });
    assignContourTargets(outPts);
    startGather();
  }
};

opRange.oninput = function () {
  CFG.photoOpacity = parseInt(opRange.value, 10) / 100;
  opVal.textContent = opRange.value + '%';
  if (photoPlane) photoPlane.material.opacity = CFG.photoOpacity;
};

/* ============================================================
   9. 工具
   ============================================================ */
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
  if (silhouetteBounds) fitCameraToSilhouette(silhouetteBounds);
});

/* 移动端地址栏伸缩时也重算 */
window.addEventListener('orientationchange', function () {
  setTimeout(function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (silhouetteBounds) fitCameraToSilhouette(silhouetteBounds);
  }, 300);
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}