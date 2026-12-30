// 《晨曦誓約》地圖物件：房子（四種樣式）。畫在已經縮放好的 context 上，座標以一格 40 為單位，可用 .5 的細節。
// 房子佔一格，屋頂會往上蓋到上一格約 14 單位，所以要在所有地塊畫完之後再畫。
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {};
  function sh(c, k) { return O.shade ? O.shade(c, k) : c; }
  O.HOUSES = [
    { id: 'home', n: '民家', roof: '#8a4a36', wall: '#cbbd9c', beam: '#4e3626', shutter: '#5a6e4a' },
    { id: 'inn', n: '旅店', roof: '#5a6070', wall: '#c8b898', beam: '#4a3424', shutter: '#7a4a3a', sign: 1 },
    { id: 'shop', n: '商店', roof: '#7a5a3a', wall: '#d0c2a2', beam: '#523a28', shutter: '#4e5e6e', awning: ['#8a4a40', '#d4c8a8'] },
    { id: 'blue', n: '藍屋頂', roof: '#4e6478', wall: '#c4b694', beam: '#4a3628', shutter: '#8a6a3a', ivy: 1 },
  ];
  // o: { style: 0~3 或 id, night, lamp（門口燈籠亮著＝可以拜訪）, rnd }
  O.drawHouse = function (f, X, Y, o) {
    o = o || {};
    var S = typeof o.style === 'string' ? O.HOUSES.filter(function (h) { return h.id === o.style; })[0] : O.HOUSES[(o.style || 0) % 4];
    var night = !!o.night, rnd = o.rnd || Math.random;
    function R(x, y, w, h, c) { f.fillStyle = c; f.fillRect(X + x, Y + y, w, h); }
    function P(pts, c) { f.fillStyle = c; f.beginPath(); pts.forEach(function (p, i) { if (i) f.lineTo(X + p[0], Y + p[1]); else f.moveTo(X + p[0], Y + p[1]); }); f.closePath(); f.fill(); }
    // 影子
    f.fillStyle = 'rgba(14,12,8,.35)'; f.beginPath(); f.ellipse(X + 22, Y + 37.5, 19, 3.5, 0, 0, 6.283); f.fill();
    // 側牆（右邊，較暗，表現立體）
    P([[35, 13], [39, 10], [39, 33], [35, 36]], sh(S.wall, -.32));
    R(35.5, 13, .5, 23, sh(S.beam, -.2));
    // 正面牆
    R(4, 13, 31, 20, S.wall);
    for (var k = 0; k < 9; k++) R(5 + rnd() * 28, 15 + rnd() * 16, 1.5, 1, sh(S.wall, -.08));
    R(4, 13, 31, 1, sh(S.wall, -.25));
    // 木骨架
    R(4, 13, 1.5, 20, S.beam); R(33.5, 13, 1.5, 20, S.beam); R(4, 21.5, 31, 1.5, S.beam);
    f.strokeStyle = S.beam; f.lineWidth = 1.2; f.beginPath(); f.moveTo(X + 5.5, Y + 21.5); f.lineTo(X + 12, Y + 14); f.moveTo(X + 33.5, Y + 21.5); f.lineTo(X + 27, Y + 14); f.stroke();
    if (S.ivy) { for (var iv = 0; iv < 26; iv++) { var ix = 4 + rnd() * 7, iy = 15 + rnd() * 18; R(ix, iy, 1.5, 1.5, iv % 3 ? '#4e6a3e' : '#5e7c4a'); } }
    // 石地基
    R(3, 32, 33, 4.5, '#6e675a');
    for (var st = 0; st < 5; st++) { R(3.5 + st * 6.6, 32.5, 6, 3.5, ['#857d6e', '#7c7466', '#8a8272'][st % 3]); R(3.5 + st * 6.6, 32.5, 6, .5, '#9a9284'); }
    P([[35, 36], [39, 33], [39, 35.5], [36, 37.5]], '#5a5448');
    // 門（拱形）＋台階
    var dx = 16.5;
    R(dx - 1, 22, 8, 11, sh(S.beam, -.25)); f.fillStyle = sh(S.beam, -.25); f.beginPath(); f.arc(X + dx + 3, Y + 22, 4, Math.PI, 0); f.fill();
    R(dx, 22.5, 6, 10.5, '#6a4630'); f.fillStyle = '#6a4630'; f.beginPath(); f.arc(X + dx + 3, Y + 22.5, 3, Math.PI, 0); f.fill();
    R(dx + 2.75, 20, .5, 13, '#4a2e1e'); R(dx, 26, 6, .5, '#3a3632'); R(dx + 4.5, 27, 1, 1, '#c8a858');
    R(dx - 2, 33, 10, 2, '#9a9284'); R(dx - 2, 33, 10, .5, '#b0a896');
    // 窗
    [[7, 15], [26.5, 15]].forEach(function (w, i) {
      var lit = night && (i === 0 || o.lamp);
      R(w[0] - .5, w[1] - .5, 7, 6.5, sh(S.beam, -.2)); R(w[0], w[1], 6, 5.5, lit ? '#e0a850' : '#3e4e58');
      if (!lit) R(w[0] + .5, w[1] + .5, 2, 1.5, '#6e8290');
      R(w[0] + 2.75, w[1], .5, 5.5, sh(S.beam, -.2)); R(w[0], w[1] + 2.5, 6, .5, sh(S.beam, -.2));
      R(w[0] - 2, w[1] - .5, 1.5, 6.5, S.shutter); R(w[0] + 6.5, w[1] - .5, 1.5, 6.5, S.shutter);
      R(w[0] - .5, w[1] + 6, 7, 1.5, '#5a3e28'); for (var fl = 0; fl < 4; fl++) R(w[0] + fl * 1.7, w[1] + 5, 1, 1, ['#b8687a', '#d8c070', '#c8c4d8', '#b87848'][(fl + i) % 4]);
      if (lit) { var gr = f.createRadialGradient(X + w[0] + 3, Y + w[1] + 3, 0, X + w[0] + 3, Y + w[1] + 3, 12); gr.addColorStop(0, 'rgba(230,160,80,.32)'); gr.addColorStop(1, 'rgba(230,160,80,0)'); f.fillStyle = gr; f.fillRect(X + w[0] - 9, Y + w[1] - 9, 24, 24); }
    });
    // 屋頂：前坡（梯形）一排排瓦片＋屋脊；右邊山牆一角
    var rf = S.roof;
    P([[35, 14], [39, 10.5], [39, 4], [34, -10]], sh(rf, -.3));
    P([[0, 15], [39.5, 15], [34, -12], [6, -12]], rf);
    for (var row = 0; row < 7; row++) {
      var yy = -11 + row * 3.8, t = (yy + 12) / 27, x0 = 6 - 6 * t, x1 = 34 + 5.5 * t, off = row % 2 ? 2 : 0;
      R(x0, yy + 2.8, x1 - x0, 1, sh(rf, -.28));
      for (var tx = x0 + off; tx < x1 - 1; tx += 4) { R(tx, yy + .5, 3.5, 2.3, row % 2 ? sh(rf, .06) : rf); R(tx, yy + .5, 3.5, .5, sh(rf, .2)); R(tx + 3.5, yy + .5, .5, 2.5, sh(rf, -.2)); }
    }
    R(5.5, -13, 29, 2, sh(rf, .28)); R(5.5, -11.2, 29, .5, sh(rf, -.3));
    R(0, 14.5, 39.5, 1.5, sh(rf, -.42)); R(1, 16, 37, 1.2, 'rgba(14,10,8,.35)');
    // 煙囪
    R(26, -17, 5, 9, '#7a7264'); R(26, -17, 5, 1.2, '#958d7e'); R(26, -15.5, 5, .5, '#5e584c'); R(30, -16, 1, 8, '#625c50');
    // 樣式專屬
    if (S.sign) { R(34, 17, 6, .8, '#3a2a1c'); R(35, 18, 4.5, 5, '#8a6440'); R(35, 18, 4.5, .5, '#a87c52'); R(36.2, 19.3, 2, 2.2, '#d8c8a0'); R(38.2, 19.8, .7, 1.2, '#d8c8a0'); }
    if (S.awning) { for (var a = 0; a < 8; a++) P([[dx - 4 + a * 1.75, 19], [dx - 4 + (a + 1) * 1.75, 19], [dx - 4.5 + (a + 1) * 1.9, 22.5], [dx - 4.5 + a * 1.9, 22.5]], S.awning[a % 2]); R(dx - 4.5, 22.3, 15, .8, sh(S.awning[0], -.3)); R(0.5, 30, 3.5, 3, '#6a4a30'); R(0.5, 30, 3.5, .6, '#8a6440'); R(36.5, 30, 3, 4, '#6a4a30'); }
    // 門口燈籠：可拜訪時亮著
    if (o.lamp !== undefined) {
      R(dx + 7.5, 19, .5, 3, '#2a2420'); R(dx + 6.5, 21.5, 2.5, 3, o.lamp ? '#e8b050' : '#4a4038'); R(dx + 6.5, 21.5, 2.5, .5, '#2a2420');
      if (o.lamp) { var gl = f.createRadialGradient(X + dx + 7.7, Y + 23, 0, X + dx + 7.7, Y + 23, 10); gl.addColorStop(0, 'rgba(240,180,90,.45)'); gl.addColorStop(1, 'rgba(240,180,90,0)'); f.fillStyle = gl; f.fillRect(X + dx - 3, Y + 13, 21, 21); }
    }
    return { smoke: [X + 28.5, Y - 17] };
  };
  // 煙（動畫）：t 秒
  O.drawSmoke = function (g, x, y, t, seed) {
    for (var k = 0; k < 5; k++) { var ph = (t * .35 + k / 5 + seed) % 1, r = 1.5 + ph * 4; g.fillStyle = 'rgba(150,146,140,' + (.42 * (1 - ph)) + ')'; g.beginPath(); g.arc(x + Math.sin(ph * 5 + seed * 9) * 3 + ph * 4, y - ph * 22, r, 0, 6.283); g.fill(); }
  };
})();
