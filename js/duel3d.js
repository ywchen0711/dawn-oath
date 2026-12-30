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
      var p = W(u.x, u.y), lift = u.mvAnim > 0 ? Math.sin(u.mvAnim / .45 * Math.PI) * 5 / 30 / CA : 0;
      var mv = f.px != null ? Math.hypot(u.x - f.px, u.y - f.py) : 0; f.px = u.x; f.py = u.y;
      f.walk = Math.max(0, Math.min(1, (f.walk || 0) + (mv > .002 ? .2 : -.12)));
      f.obj.position.set(p.x, lift, p.z); f.ring.position.set(p.x, .19, p.z);
      var face = (u.face < 0 ? -1 : 1) * Math.PI / 2 * .72;
      f.face = f.face == null ? face : f.face + (face - f.face) * .25;
      f.obj.rotation.set(0, f.face, 0);
      if (u.hp > 0) {
        f.ring.visible = true;
        O.B3.animate(f.obj, t + f.obj.userData.t, f.walk);
        combatPose(f, u, Q);
      } else {
        f.ring.visible = false;
        deathSeq(f, u, Q);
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
  // ─── 戰鬥動作 ───
  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }
  function bump(x) { return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI); }
  function seg(x, a, b) { return ease((x - a) / (b - a)); }
  var ATKLEN = { greatsword: .5, axe: .46, lance: .4, spear: .36, sword: .34, rapier: .26, dagger: .26, claw: .3, bow: .5, staff: .45, tome: .45, stone: .45, branch: .45 };
  // 武器的揮擊：回傳右手、左手、武器、身體的角度與位移
  function swing(kind, x, big) {
    var o = { a0: null, a1: null, w: null, bx: 0, by: 0, bz: 0, lean: 0, twist: 0, step: 0, crouch: 0 }, k = big ? 1.25 : 1;
    if (kind === 'sword' || kind === 'greatsword') { // 舉到肩後 → 斜劈下去 → 收回
      var up = seg(x, 0, .38), dn = seg(x, .38, .55), back = seg(x, .7, 1);
      o.a0 = -.5 - 2.4 * up * k + (2.4 * k + 1.0) * dn - (-.5 + 1.0) * 0 + (.0 - .5) * 0; o.a0 = o.a0 * (1 - back) + -.5 * back;
      o.twist = (-.45 * up + .8 * dn) * (1 - back); o.lean = (-.12 * up + .32 * dn) * (1 - back) * k; o.step = (.25 * dn) * (1 - back) * k; o.crouch = .12 * dn * (1 - back);
      o.a1 = -.25 - .6 * up * (1 - dn);
    } else if (kind === 'rapier' || kind === 'dagger') { // 快速突刺（短劍刺兩下）
      var n = kind === 'dagger' ? 2 : 1, ph = (x * n) % 1, th = seg(ph, .3, .5) * (1 - seg(ph, .65, 1));
      o.a0 = -.6 - .9 * th; o.w = [Math.PI / 2 - .3 + 1.1 * th, 0, 0]; o.step = .35 * th * k; o.lean = .25 * th; o.a1 = -.25 + .5 * th;
    } else if (kind === 'lance' || kind === 'spear') { // 往後拉 → 往前刺
      var pull = seg(x, 0, .35), thr = seg(x, .35, .52), rec = seg(x, .65, 1), tw = (1 - rec);
      o.w = [.25 + (Math.PI / 2 - .25) * Math.min(1, pull * 2) * tw, 0, 0]; o.a0 = (-.6 - .4 * pull + -.8 * thr) * tw + -.6 * rec;
      o.step = (-.15 * pull + .55 * thr) * tw * k; o.lean = (-.1 * pull + .35 * thr) * tw; o.twist = (-.3 * pull + .35 * thr) * tw; o.crouch = .15 * thr * tw;
    } else if (kind === 'axe') { // 雙手高舉 → 重劈
      var up2 = seg(x, 0, .45), dn2 = seg(x, .45, .6), bk = seg(x, .72, 1);
      o.a0 = (-.5 - 2.7 * up2 + 3.3 * dn2) * (1 - bk) + -.5 * bk; o.a1 = (-.25 - 2.5 * up2 + 2.9 * dn2) * (1 - bk) + -.25 * bk;
      o.lean = (-.2 * up2 + .5 * dn2) * (1 - bk) * k; o.crouch = .25 * dn2 * (1 - bk); o.step = .2 * dn2 * (1 - bk);
    } else if (kind === 'bow') { // 舉弓 → 拉弦 → 放箭
      var raise = seg(x, 0, .25), draw = seg(x, .2, .6), rel = seg(x, .62, .7), down = seg(x, .8, 1);
      o.a1 = -1.3 - .3 * raise * (1 - down); o.a0 = (-.3 - 1.2 * draw + .9 * rel) * (1 - down) + -.5 * down; o.twist = -.25 * draw * (1 - rel); o.lean = -.08 * rel * (1 - down);
    } else if (kind === 'claw') { // 左右爪交替
      var s1 = bump(seg(x, 0, .5)), s2 = bump(seg(x, .45, .95));
      o.a0 = -.4 - 1.6 * s1; o.a1 = -.4 - 1.6 * s2; o.twist = .4 * (s1 - s2); o.step = .3 * (s1 + s2) * k; o.lean = .2 * (s1 + s2);
    } else { // 法杖、書、石：舉起來 → 往前推出法術
      var up3 = seg(x, 0, .45), push = seg(x, .45, .6), bk3 = seg(x, .75, 1);
      o.a0 = (-.9 - 1.6 * up3 + 1.2 * push) * (1 - bk3) + -.9 * bk3; o.a1 = (-.25 - 1.4 * up3 + .6 * push) * (1 - bk3) + -.25 * bk3;
      o.lean = (-.15 * up3 + .25 * push) * (1 - bk3); o.by = .12 * up3 * (1 - bk3);
    }
    return o;
  }
  function combatPose(f, u, Q) {
    var d = f.obj.userData, body = d.body, kind = d.weapon, t = Q.t;
    var a0 = d.arm0, a1 = body.parent ? d.arms[1].rotation.x : 0, wr = d.wpnR, lean = 0, twist = 0, step = 0, crouch = 0, side = 0, by = 0, head = 0;
    // 待戰：沒在走的時候武器舉在前面、身體微微起伏
    var idle = 1 - f.walk;
    a0 = a0 * (1 - idle * .4) + -.7 * idle * .4; crouch += .04 * idle * (1 + Math.sin(t * 5 + d.t));
    // 攻擊
    var at = u.atkT0 != null ? (t - u.atkT0) / (ATKLEN[kind] || .34) / (u.atkBig ? 1.15 : 1) : 9;
    var wset = null;
    if (at >= 0 && at < 1) { var o = swing(kind, at, u.atkBig); if (o.a0 != null) a0 = o.a0; if (o.a1 != null) a1 = o.a1; wset = o.w; lean += o.lean; twist += o.twist; step += o.step; crouch += o.crouch; by += o.by; }
    // 放招：舉起武器蓄力
    var ct = u.castT0 != null ? (t - u.castT0) / .55 : 9;
    if (ct >= 0 && ct < 1 && !(at >= 0 && at < 1)) { var c = bump(ct); a0 = a0 * (1 - c) + -2.6 * c; a1 = a1 * (1 - c) + -2.2 * c; lean -= .15 * c; by += .15 * c; }
    // 被打：往後仰、手甩開、退一步（大傷害退比較多、會小跳）
    var ht = u.hitT != null ? (t - u.hitT) / (u.hitBig ? .45 : .3) : 9;
    if (ht >= 0 && ht < 1) {
      var h = ht < .15 ? ht / .15 : Math.pow(1 - (ht - .15) / .85, 2), kb = u.hitBig ? 1 : .55;
      lean -= .5 * h * kb; head -= .4 * h * kb; a1 -= .9 * h * kb; a0 -= .5 * h * kb; step -= .35 * h * kb; crouch += .1 * h; by += u.hitBig ? .15 * bump(ht) : 0;
      side += (Math.random() - .5) * .04 * h;
    }
    // 閃避：側身閃開
    var dg = u.dodgeT != null ? (t - u.dodgeT) / .35 : 9;
    if (dg >= 0 && dg < 1) { var e = bump(dg); side += .7 * e; lean -= .15 * e; twist += .5 * e; }
    // 暈眩：搖晃
    if (u.st && u.st.stun > 0) { lean += Math.sin(t * 6) * .08; head += Math.sin(t * 9) * .2; }
    // 套用（人偶面向 +Z：往前 = +Z，往後仰 = rotation.x 負）
    var mounted = !!d.mount;
    d.arms[0].rotation.x = a0; d.arms[1].rotation.x = a1;
    if (d.wpn) { if (wset) d.wpn.rotation.set(wset[0], wset[1], wset[2]); else d.wpn.rotation.copy(wr); }
    var baseY = mounted ? d.mount.seatY - 1.15 : 0;
    body.rotation.x = lean * (mounted ? .6 : 1); body.rotation.y = twist; body.rotation.z = 0;
    body.position.z = (mounted ? d.mount.seatZ : 0) + step * (mounted ? .4 : 1);
    body.position.x = side;
    body.position.y = (mounted ? body.position.y : body.position.y) - crouch * .5 + by;
    d.head.rotation.x = head;
    if (mounted) { var rear = (at >= 0 && at < 1 ? bump(at) * .25 : 0) - (ht >= 0 && ht < 1 ? bump(ht) * .12 : 0); d.mount.group.rotation.x = -rear; d.mount.group.position.z = step * .6; }
    if (!mounted) d.legs.forEach(function (lg, i) { if (step > .05 || step < -.05) lg.rotation.x += (i ? -1 : 1) * step * .9; });
  }
  // ─── 倒下的連續動作 ───
  // 0～.3 秒：被打退、往後踉蹌；.3～.75：往後倒下（騎兵摔下馬、坐騎側倒）；.75～1.5：躺著、落地彈一下；
  // 1.5～2.3：零件鬆開、輕輕散開；2.3～3：零件縮小沉進地面
  function deathSeq(f, u, Q) {
    var d = f.obj.userData, body = d.body, tt = Math.max(0, (u.dead || 1) - 1), dir = u.dieDir || -(u.face || 1);
    var mounted = !!d.mount, sideSign = (dir > 0) === (f.face > 0) ? 1 : -1; // 被打的方向：從正面還是背面
    if (!f.dz) f.dz = { y0: body.position.y };
    // 整個人偶往被打的方向滑退
    var slide = (u.dieBig ? 1.3 : .9) * ease(Math.min(1, tt / .6));
    f.obj.position.x += dir * slide;
    if (tt < 1.5) {
      var stag = seg(tt, 0, .25), fall = seg(tt, .25, .75), land = tt > .75 ? Math.exp(-(tt - .75) * 9) * Math.sin((tt - .75) * 22) * .12 : 0;
      d.arms[0].rotation.x = d.arm0 - 1.6 * stag + .9 * fall; d.arms[1].rotation.x = -.25 - 1.9 * stag + 1.2 * fall;
      d.head.rotation.x = -.5 * stag + .2 * fall;
      var back = -sideSign * (Math.PI / 2 - .08);
      body.rotation.set(-.35 * stag * sideSign + (back + .35 * sideSign) * fall + land, 0, 0);
      body.position.y = f.dz.y0 * (1 - fall) + (mounted ? .3 : .25) * fall;
      body.position.z = (mounted ? d.mount.seatZ : 0) - sideSign * (.3 * stag + (mounted ? 1.6 : .6) * fall);
      if (!mounted) d.legs.forEach(function (lg, i) { lg.rotation.x = (i ? .4 : -.3) * stag * (1 - fall); });
      if (mounted) { d.mount.group.rotation.z = (Math.PI / 2 - .15) * seg(tt, .35, .9) * (u.face > 0 ? 1 : -1); d.mount.group.position.y = .4 * seg(tt, .35, .9); d.mount.legs.forEach(function (lg, i) { lg.rotation.x = Math.sin(tt * 12 + i) * .3 * (1 - seg(tt, .6, 1)); }); }
      return;
    }
    // 零件鬆開
    if (!f.parts) {
      f.parts = [];
      var root = f.obj;
      root.updateMatrixWorld(true);
      var list = body.children.slice(); if (mounted) list = list.concat(d.mount.group.children.slice());
      list.forEach(function (c) {
        root.attach(c);
        var a = Math.random() * 6.283, sp = .8 + Math.random() * 1.4;
        f.parts.push({ o: c, p0: c.position.clone(), r0: c.rotation.clone(), s0: c.scale.clone(), v: new T.Vector3(Math.cos(a) * sp, 1.5 + Math.random() * 2.5, Math.sin(a) * sp), w: new T.Vector3(Math.random() * 6 - 3, Math.random() * 6 - 3, Math.random() * 6 - 3) });
      });
    }
    var k = tt - 1.5, fl = Math.min(k, .8), shrink = 1 - seg(tt, 2.3, 3.0);
    f.parts.forEach(function (p) {
      var y = p.p0.y + p.v.y * fl - 7 * fl * fl, floor = .15;
      var landed = y <= floor;
      p.o.position.set(p.p0.x + p.v.x * fl, Math.max(floor, y) - (1 - shrink) * .6, p.p0.z + p.v.z * fl);
      if (!landed) p.o.rotation.set(p.r0.x + p.w.x * fl, p.r0.y + p.w.y * fl, p.r0.z + p.w.z * fl);
      p.o.scale.copy(p.s0).multiplyScalar(Math.max(.001, shrink));
    });
    f.obj.visible = tt < 3.0;
  }
})();
