// 《晨曦誓約》標題畫面：夜裡燃燒的王都一角（積木場景），夥伴們站在街上，鏡頭慢慢擺動。
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {}, T = window.THREE;
  O.Title3D = { start: function (sec) {
    if (!T || !O.B3 || O.view3d === false) return false;
    var R, cvs = document.createElement('canvas');
    try { R = new T.WebGLRenderer({ canvas: cvs, antialias: true }); } catch (e) { return false; }
    cvs.id = 'title-3d'; sec.parentNode.insertBefore(cvs, sec); sec.classList.add('t3d');
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.35;
    var S = new T.Scene(); S.background = new T.Color('#1a2030'); S.fog = new T.Fog('#1a2030', 40, 90);
    S.add(new T.HemisphereLight('#6a7aa8', '#2a2a34', 1.9));
    var moon = new T.DirectionalLight('#9aaad8', 1.4); moon.position.set(-14, 30, 18); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
    var sc = moon.shadow.camera; sc.left = -22; sc.right = 22; sc.top = 16; sc.bottom = -16; sc.far = 80; S.add(moon);
    var fill = new T.DirectionalLight('#d8c8b8', .9); fill.position.set(0, 15, 50); S.add(fill);
    var rows = ['##############', '#ff_V__V__V_f#', '#f___________#', '#____________#', '#____________#', '#f__________f#', '#ff________ff#', '.f..........f.'];
    var m = O.B3.buildMap(rows, { night: true, seed: 5, visits: [{ x: 4, y: 1, style: 'inn' }, { x: 7, y: 1, style: 'shop' }, { x: 10, y: 1, style: 'blue' }] });
    S.add(m.group);
    var fires = m.fires;
    var ft = O.B3.makeFires(S, fires, 7), st = O.B3.makeSmoke(S, m.smokes);
    m.lamps.forEach(function (p) { var L = new T.PointLight('#f0b860', 4, 6, 1.8); L.position.copy(p); S.add(L); });
    var ids = ['valen', 'rowan', 'graham', 'tia', 'mire', 'sila', 'liun'], figs = [];
    ids.forEach(function (id, i) {
      var c = (O.CAST || []).filter(function (q) { return q.id === id; })[0]; if (!c) return;
      var f = O.B3.figure(c.look, { yellow: O.yellowSkin !== false }), p = m.toWorld(4 + i, i === 3 ? 5 : 4);
      p.x += (i - 3) * .15; f.position.copy(p); f.scale.setScalar(.75); f.rotation.y = (3 - i) * .08; S.add(f); figs.push(f);
    });
    var cam = new T.PerspectiveCamera(34, 1, .5, 200);
    function size() { var w = innerWidth, h = innerHeight; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    addEventListener('resize', size); size();
    var t0 = performance.now();
    (function loop() {
      requestAnimationFrame(loop);
      cvs.style.display = sec.hidden ? 'none' : ''; if (sec.hidden) return;
      var t = (performance.now() - t0) / 1000, a = Math.sin(t * .12) * .45;
      var tgt = new T.Vector3(0, 1.8, 3.5);
      cam.position.set(Math.sin(a) * 22, 9 + Math.sin(t * .2) * 1.2, 3.5 + Math.cos(a) * 22); cam.lookAt(tgt);
      // 讓夥伴在畫面上半部（文字在下半部）
      cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .2, innerWidth, innerHeight);
      figs.forEach(function (f) { O.B3.animate(f, t + f.userData.t, 0); });
      ft(t); st(t);
      R.render(S, cam);
    })();
    return true;
  } };
})();
