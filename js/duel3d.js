// 《晨曦誓約》交戰畫面的 3D 積木場景。
// 用斜俯視的正交鏡頭：地面上的 (x, y) 剛好對到 2D 畫面的 (x*30, y*30)，所以 duel.js 原本的血條、數字、特效都能直接疊在上面。
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {}, T = window.THREE;
  var D = O.D3 = {};
  var A = 40 * Math.PI / 180, SA = Math.sin(A), CA = Math.cos(A), FS = .68; // 鏡頭俯角、人偶大小
  var R = null, cam, scene, key = '', figs = new Map(), cvs, failed = false, fireTick = null, smokeTick = null;
  D.on = function () { return !failed && O.view3d !== false && !!T && !!O.B3; };
  function W(x, y) { return new T.Vector3(x - 16, 0, (y - 9) / SA); }
  D.W = W;
  // 人偶在畫面上的高度（像素），給血條定位
  D.figH = function (u) { return (u.g && u.g.look && u.g.look.mount ? 5.0 : 4.3) * FS * CA * 30; };
  function ensure(host, ref) {
    if (R) { if (cvs.parentNode !== host) host.insertBefore(cvs, ref); return true; }
    try {
      cvs = document.createElement('canvas'); cvs.id = 'duel-3d'; host.insertBefore(cvs, ref);
      R = new T.WebGLRenderer({ canvas: cvs, antialias: true });
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.setSize(960, 540, false);
      R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping;
      cam = new T.OrthographicCamera(-16, 16, 9, -9, .1, 300);
      return true;
    } catch (e) { failed = true; if (cvs && cvs.parentNode) cvs.parentNode.removeChild(cvs); return false; }
  }
  // 自動鏡頭：跟著戰況推近、平移；有人放招時再往他靠一點
  var view = { z: 1, cx: 16, cy: 9 }, eff = { z: 1, cx: 16, cy: 9 }, U = { zoom: 1, px: 0, py: 0 };
  D.view = function () { return D.on() && R && cvs && cvs.style.display !== 'none' ? eff : null; };
  D.resetUser = function () { U.zoom = 1; U.px = 0; U.py = 0; };
  // 玩家自己縮放（滾輪／雙指）、拖曳平移、雙擊重設
  function bind(el) {
    if (el._d3bound) return; el._d3bound = true; el.style.touchAction = 'none';
    var drag = null, pts = {};
    el.addEventListener('pointerdown', function (e) { pts[e.pointerId] = [e.clientX, e.clientY]; drag = { x: e.clientX, y: e.clientY, px: U.px, py: U.py }; });
    window.addEventListener('pointermove', function (e) {
      if (!pts[e.pointerId]) return;
      var ids = Object.keys(pts);
      if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pts[e.pointerId] = [e.clientX, e.clientY]; a = pts[ids[0]]; b = pts[ids[1]]; var d1 = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d0 > 0) U.zoom = Math.max(.6, Math.min(2.2, U.zoom * d1 / d0)); return; }
      pts[e.pointerId] = [e.clientX, e.clientY];
      if (!drag) return; var r = el.getBoundingClientRect(), k = 32 / r.width / eff.z;
      U.px = drag.px - (e.clientX - drag.x) * k; U.py = drag.py - (e.clientY - drag.y) * k;
    });
    function up(e) { delete pts[e.pointerId]; drag = null; }
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    el.addEventListener('wheel', function (e) { U.zoom = Math.max(.6, Math.min(2.2, U.zoom * (e.deltaY > 0 ? .9 : 1.1))); e.preventDefault(); }, { passive: false });
    el.addEventListener('dblclick', function () { D.resetUser(); });
  }
  function effView() {
    var z = Math.max(1, Math.min(2.6, view.z * U.zoom)), cx = view.cx + U.px, cy = view.cy + U.py;
    cx = Math.max(16 / z, Math.min(32 - 16 / z, cx)); cy = Math.max(9 / z, Math.min(18 - 9 / z, cy));
    eff.z = z; eff.cx = cx; eff.cy = cy;
  }
  function autoCam(Q, dt) {
    var al = Q.units.filter(function (u) { return u.hp > 0; });
    if (!al.length) return;
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    al.forEach(function (u) { x0 = Math.min(x0, u.x); x1 = Math.max(x1, u.x); y0 = Math.min(y0, u.y); y1 = Math.max(y1, u.y); });
    var cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 - 1.2, z = Math.min(32 / (x1 - x0 + 10), 18 / (y1 - y0 + 7));
    var caster = al.filter(function (u) { return u.say && u.say.t < .9; })[0];
    if (caster) { cx = cx * .6 + caster.x * .4; cy = cy * .6 + (caster.y - 1.2) * .4; z *= 1.12; }
    if (Q.phase !== 'battle') z = Math.min(z, 1.15);
    z = Math.max(1, Math.min(1.7, z));
    cx = Math.max(16 / z, Math.min(32 - 16 / z, cx)); cy = Math.max(9 / z, Math.min(18 - 9 / z, cy));
    var k = 1 - Math.exp(-dt * 2.2);
    view.z += (z - view.z) * k; view.cx += (cx - view.cx) * k; view.cy += (cy - view.cy) * k;
    view.cx = Math.max(16 / view.z, Math.min(32 - 16 / view.z, view.cx)); view.cy = Math.max(9 / view.z, Math.min(18 - 9 / view.z, view.cy));
  }
  D.resetView = function () { view.z = 1; view.cx = 16; view.cy = 9; };
  D.hide = function () { if (cvs) cvs.style.display = 'none'; };
  // ─── 場地 ───
  function buildField(terr, night, TERR) {
    var B = O.B3; scene = new T.Scene(); figs.forEach(function (f) { f.obj = null; }); figs = new Map();
    var gc = (TERR[terr] && TERR[terr].ground) || ['#6a7a48', '#64743f', '#70804c'];
    scene.background = new T.Color(night ? '#141a24' : '#6a7a88');
    scene.add(new T.HemisphereLight(night ? '#7a8ab8' : '#fff4e0', night ? '#3a3a44' : '#4a4436', night ? 2.2 : 1.35));
    var fill = new T.DirectionalLight(night ? '#d8c8b8' : '#ffffff', night ? 1.1 : .4); fill.position.set(0, 30, 80); scene.add(fill);
    var sun = new T.DirectionalLight(night ? '#9aaad8' : '#fff0d8', night ? 1.2 : 2.3); sun.position.set(-14, 30, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    var sc = sun.shadow.camera; sc.left = -26; sc.right = 26; sc.top = 22; sc.bottom = -22; sc.far = 90; sun.shadow.bias = -.0005; scene.add(sun);
    R.toneMappingExposure = night ? 1.3 : 1.2;
    var b = B.Builder(), seed = 9, r = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var fires = [], smokes = [];
    function at(x, y) { return W(x, y); }
    // 底板：凸點底板＋零散的平板磚
    var x0 = -19, x1 = 19, z0 = -15, z1 = 16;
    b.add('box', gc[0], 0, -.32, (z0 + z1) / 2, x1 - x0, .32, z1 - z0);
    var water = terr === 'river', city = terr === 'city';
    for (var X = x0 + .4; X < x1; X += .8) for (var Z = z0 + .4; Z < z1; Z += .8) {
      if (water && Math.abs(X) < 1.7) continue;
      var c = gc[(r() * gc.length) | 0];
      if (city) { if (((X * 1.25 + 100) | 0) % 2 === ((Z * 1.25 + 100) | 0) % 3 % 2) b.add('box', O.shade(c, (r() - .5) * .14), X, 0, Z, .76, .1, .76); else b.add('box', O.shade(c, -.1 + (r() - .5) * .1), X, 0, Z, .76, .08, .76); }
      else if (r() < .12) b.add('box', O.shade(c, .06), X, 0, Z, .76, .08, .76);
      else b.stud(c, X, 0, Z);
    }
    if (water) {
      b.add('box', '#2e4a5e', 0, -.3, (z0 + z1) / 2, 3.4, .25, z1 - z0);
      b.add('box', '#5a8aa8', 0, -.12, (z0 + z1) / 2, 3.4, .14, z1 - z0, 0, { op: .7 });
      for (var k = 0; k < 18; k++) b.add('box', '#c8dce4', (r() - .5) * 2.6, .04, z0 + r() * (z1 - z0), .5, .02, .08, 0, { op: .6 });
      for (var k2 = 0; k2 < 14; k2++) { var sx = (r() < .5 ? -1 : 1) * (1.8 + r() * .4); b.add('cyl', '#9a9484', sx, 0, z0 + r() * (z1 - z0), .5, .25, .5); }
    }
    function tree(p, s, pine, snow) {
      b.add('cyl', '#5a3e28', p.x, 0, p.z, .36 * s, 1.1 * s, .36 * s);
      if (pine) for (var i = 0; i < 3; i++) { b.add('cone', i % 2 ? '#3a5a32' : '#44663a', p.x, (.8 + i * .6) * s, p.z, (1.9 - i * .45) * s, 1.1 * s, (1.9 - i * .45) * s, r() * 6); if (snow) b.add('cone', '#e4e8ea', p.x, (1.35 + i * .6) * s, p.z, (1.1 - i * .3) * s, .55 * s, (1.1 - i * .3) * s); }
      else { b.add('sph', ['#3a5a32', '#44663a', '#4e7040'][(r() * 3) | 0], p.x, 1.7 * s, p.z, 1.9 * s, 1.6 * s, 1.9 * s); b.add('sph', '#4e7040', p.x + .4 * s, 2.2 * s, p.z - .2 * s, 1.1 * s, 1 * s, 1.1 * s); }
    }
    function rock(p, s, col) { col = col || '#7e7a70'; b.add('box', O.shade(col, -.1), p.x, 0, p.z, 1.0 * s, .5 * s, .8 * s, r()); b.add('box', col, p.x - .15 * s, .5 * s, p.z, .6 * s, .3 * s, .5 * s, r()); }
    function flower(p) { b.add('cyl', ['#c8a040', '#b85a4a', '#d8d0c0'][(r() * 3) | 0], p.x, .17, p.z, .4, .12, .4); }
    function edgeY() { return r() < .5 ? .3 + r() * 1.8 : 16.6 + r() * 1.2; }
    if (terr === 'plain') { for (var i = 0; i < 7; i++) tree(at(1 + r() * 30, .2 + r() * 1.4), 1.1, r() < .3); for (var i2 = 0; i2 < 5; i2++) rock(at(r() * 32, edgeY()), .8 + r() * .5); for (var i3 = 0; i3 < 30; i3++) flower(at(r() * 32, r() * 18)); }
    if (terr === 'forest') { for (var j = 0; j < 22; j++) tree(at(r() * 32, -.2 + r() * 2), 1.1 + r() * .3, r() < .5); for (var j2 = 0; j2 < 8; j2++) tree(at(r() < .5 ? r() * 2 : 30 + r() * 2, 4 + r() * 10), 1, r() < .5); for (var j3 = 0; j3 < 7; j3++) { var tx = r() * 32; if (Math.abs(tx - 16) > 4) tree(at(tx, 16.8 + r() * 1.2), 1, r() < .5); } for (var j4 = 0; j4 < 5; j4++) rock(at(r() * 32, r() * 18), .6, '#6a6a5a'); }
    if (terr === 'hill') { for (var h = 0; h < 6; h++) { var p = at(r() * 32, edgeY()); for (var l = 0; l < 3; l++) b.add('box', ['#6e6650', '#7a7258', '#847c60'][l], p.x - l * .3, l * .45, p.z, 4.5 - l * 1.3, .45, 3 - l * .8); } for (var h2 = 0; h2 < 12; h2++) rock(at(r() * 32, r() * 18), .7 + r() * .9); }
    if (terr === 'river') { for (var rv = 0; rv < 6; rv++) tree(at(r() < .5 ? r() * 10 : 22 + r() * 10, .3 + r() * 1.2), 1, false); for (var rv2 = 0; rv2 < 20; rv2++) flower(at(r() * 32, r() * 18)); }
    if (terr === 'snow') { for (var s = 0; s < 10; s++) tree(at(r() * 32, .2 + r() * 1.6), 1.1, true, true); for (var s2 = 0; s2 < 8; s2++) rock(at(r() * 32, r() * 18), .9, '#8a8e92'); }
    if (city) {
      // 後面一排房子（積木）
      var HS = [['#c8b896', '#8a4a36'], ['#d4c8aa', '#4e5e6e'], ['#bfae8c', '#5a6e48'], ['#c0c4c0', '#3e5470']];
      for (var hx = -15; hx < 16; hx += 4.6) {
        var hs = HS[(r() * 4) | 0], zc = W(0, 2.7).z - 1.35, hh = 2.6 + r() * .8;
        for (var hl = 0; hl < 4; hl++) b.add('box', hl % 2 ? hs[0] : O.shade(hs[0], -.06), hx, hl * hh / 4, zc, 4.0, hh / 4 - .02, 2.6);
        b.add('prism', hs[1], hx, hh, zc, 4.6, 1.5, 2.9);
        b.add('box', '#5a3a24', hx - .8, 0, zc + 1.31, .8, 1.4, .08);
        b.add('box', night ? '#f0c060' : '#8ab0c0', hx + .9, 1.1, zc + 1.31, .8, .7, .06, 0, night ? { glow: 1.1 } : { op: .75 });
        b.add('box', '#7a5a4a', hx - 1.2, hh + .5, zc - .5, .45, 1.2, .45); smokes.push(new T.Vector3(hx - 1.2, hh + 1.8, zc - .5));
      }
      // 前方矮牆
      var zf = W(0, 18.3).z;
      for (var wx = -18; wx < 18; wx += 1.2) b.add('box', ['#8a8680', '#949088', '#7e7a74'][(r() * 3) | 0], wx + .6, 0, zf, 1.16, .7, 1.0);
      for (var tq = -14; tq <= 14; tq += 7) { var tp = W(tq + 16, 2.9); b.add('box', '#4a3626', tp.x, 0, tp.z + .4, .2, 1.6, .2); fires.push(new T.Vector3(tp.x, 1.6, tp.z + .4)); }
    }
    if (night && !city) for (var nt = 0; nt < 3; nt++) { var np = at(4 + nt * 12, .9); b.add('box', '#4a3626', np.x, 0, np.z, .2, 1.6, .2); fires.push(new T.Vector3(np.x, 1.6, np.z)); }
    scene.add(b.build());
    fireTick = O.B3.makeFires(scene, fires, 4); smokeTick = O.B3.makeSmoke(scene, smokes);
  }
  // ─── 每格畫面 ───
  // Q：duel.js 的狀態；opt：{ terr, night, TERR, shake, t, host, ref }
  D.render = function (Q, opt) {
    if (!ensure(opt.host, opt.ref)) return false;
    cvs.style.display = '';
    var k = opt.terr + '|' + !!opt.night;
    if (k !== key || !scene) { key = k; buildField(opt.terr, opt.night, opt.TERR); }
    if (!figs.size) D.resetView();
    autoCam(Q, Math.min(.05, opt.rdt || .016)); effView(); bind(opt.ref);
    var t = opt.t, seen = new Set();
    Q.units.forEach(function (u) {
      if (!u.g || !u.g.look) return;
      seen.add(u);
      var f = figs.get(u);
      if (!f) {
        var obj = O.B3.figure(u.g.look, { yellow: O.yellowSkin !== false }); obj.scale.setScalar(FS); scene.add(obj);
        var ring = new T.Mesh(new T.CylinderGeometry(1.0, 1.0, .05, 24), O.B3.trans(u.side === 0 ? '#4a7ac0' : '#c0503a', .55)); scene.add(ring);
        f = { obj: obj, ring: ring, parts: null }; figs.set(u, f);
      }
      var p = W(u.x, u.y), lx = u.lunge > 0 ? u.face * 8 * Math.sin(u.lunge / .25 * Math.PI) / 30 : 0, lift = u.mvAnim > 0 ? Math.sin(u.mvAnim / .45 * Math.PI) * 8 / 30 / CA : 0;
      var jit = u.flash > 0 ? (Math.random() - .5) * .25 : 0;
      f.obj.position.set(p.x + lx + jit, lift, p.z); f.ring.position.set(p.x, .19, p.z);
      var face = (u.face < 0 ? -1 : 1) * Math.PI / 2 * .72;
      f.obj.rotation.set(0, face, 0);
      if (u.hp > 0) {
        f.ring.visible = true;
        if (u.st && u.st.stun > 0) f.obj.rotation.z = Math.sin(t * 20) * .08;
        O.B3.animate(f.obj, t + f.obj.userData.t, u.anim > 0 ? 1 : 0);
        if (f.obj.userData.arms) f.obj.userData.arms[0].rotation.x = f.obj.userData.arm0;
        if (u.anim > 0 && f.obj.userData.arms) f.obj.userData.arms[0].rotation.x = -.5 - Math.sin(t * 9) * .2;
        if (u.lunge > 0 && f.obj.userData.arms) f.obj.userData.arms[0].rotation.x = -1.6 + Math.sin(u.lunge / .25 * Math.PI) * 1.2;
      } else {
        f.ring.visible = false;
        breakApart(f, u);
      }
    });
    figs.forEach(function (f, u) { if (!seen.has(u)) { scene.remove(f.obj); scene.remove(f.ring); figs.delete(u); } });
    if (fireTick) fireTick(t); if (smokeTick) smokeTick(t);
    var sh = opt.shake || 0, sx = sh > .2 ? (Math.random() - .5) * sh / 15 : 0, sy = sh > .2 ? (Math.random() - .5) * sh / 20 : 0;
    // 視窗：畫面座標 x 對到 field x，畫面往下對到 field y
    cam.left = eff.cx - 16 - 16 / eff.z + sx; cam.right = eff.cx - 16 + 16 / eff.z + sx; cam.top = -(eff.cy - 9) + 9 / eff.z + sy; cam.bottom = -(eff.cy - 9) - 9 / eff.z + sy; cam.updateProjectionMatrix();
    cam.position.set(0, 100 * SA, 100 * CA); cam.lookAt(0, 0, 0);
    R.render(scene, cam);
    return true;
  };
  // 被打倒：人偶散成零件，彈開後落在地上
  function breakApart(f, u) {
    var body = f.obj.userData.body, tt = u.dead || 0;
    if (!f.parts) {
      f.parts = [];
      body.updateMatrixWorld(true);
      body.children.slice().forEach(function (c, i) {
        var a = Math.random() * 6.283, sp = 2 + Math.random() * 3;
        f.parts.push({ o: c, p0: c.position.clone(), r0: c.rotation.clone(), v: new T.Vector3(Math.cos(a) * sp, 4 + Math.random() * 4, Math.sin(a) * sp), w: new T.Vector3(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4) });
      });
    }
    var k = Math.min(tt, 1.2);
    f.parts.forEach(function (p) {
      var y = p.p0.y + p.v.y * k - 9 * k * k * .5 * 2; var land = y < .3;
      p.o.position.set(p.p0.x + p.v.x * Math.min(k, .7), Math.max(.3, y), p.p0.z + p.v.z * Math.min(k, .7));
      if (!land) p.o.rotation.set(p.r0.x + p.w.x * k, p.r0.y + p.w.y * k, p.r0.z + p.w.z * k);
    });
    f.obj.visible = tt < 2.6;
  }
})();
