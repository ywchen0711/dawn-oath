// 《晨曦誓約》角色設定與點陣小人產生器（32×32，面向右；左右翻轉在繪製時處理）
// 每個角色用「部件」組合：種族特徵、髮型、服裝、武器、坐騎。先畫填色，再自動加陰影與外框。
(function () {
  'use strict';
  var H = window.Oath = window.Oath || {};
  var N = 32, OUT = '#21170f';

  // ════════════════ 顏色工具 ════════════════
  function hex(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function toHex(r, g, b) { return '#' + [r, g, b].map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function shade(c, k) { var a = hex(c); return k < 0 ? toHex(a[0] * (1 + k), a[1] * (1 + k), a[2] * (1 + k) * 1.04) : toHex(a[0] + (255 - a[0]) * k, a[1] + (255 - a[1]) * k, a[2] + (255 - a[2]) * k * .9); }

  // ════════════════ 畫布（格子） ════════════════
  function Grid(w, h, oy) { this.w = w; this.h = h; this.oy = oy || 0; this.c = new Array(w * h).fill(null); this.flat = new Array(w * h).fill(false); }
  Grid.prototype.px = function (x, y, c, flat) { x = Math.round(x); y = Math.round(y + this.oy); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.c[y * this.w + x] = c; this.flat[y * this.w + x] = !!flat; };
  Grid.prototype.rect = function (x, y, w, h, c, flat) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.px(x + i, y + j, c, flat); };
  Grid.prototype.get = function (x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y * this.w + x]; };
  Grid.prototype.clear = function (x, y) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = null; };
  // 多邊形填色（點列）
  Grid.prototype.poly = function (pts, c) {
    var ys = pts.map(function (p) { return p[1]; }), y0 = Math.floor(Math.min.apply(null, ys)), y1 = Math.ceil(Math.max.apply(null, ys));
    for (var y = y0; y <= y1; y++) {
      var xs = [];
      for (var i = 0; i < pts.length; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= y + .5 && b[1] > y + .5) || (b[1] <= y + .5 && a[1] > y + .5)) xs.push(a[0] + (y + .5 - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort(function (p, q) { return p - q; });
      for (var k = 0; k + 1 < xs.length; k += 2) for (var x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.px(x, y, c);
    }
  };
  Grid.prototype.line = function (x0, y0, x1, y1, c) { var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (var i = 0; i <= n; i++) this.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); };
  // 自動陰影（右下暗、左上亮）＋外框
  Grid.prototype.finish = function () {
    var w = this.w, h = this.h, src = this.c.slice(), out = this.c.slice();
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var c = src[y * w + x]; if (!c || this.flat[y * w + x]) continue;
      var r = x + 1 < w ? src[y * w + x + 1] : null, d = y + 1 < h ? src[(y + 1) * w + x] : null, l = x > 0 ? src[y * w + x - 1] : null, u = y > 0 ? src[(y - 1) * w + x] : null;
      if (r !== c || d !== c) out[y * w + x] = shade(c, -.2);
      else if (l !== c && u !== c) out[y * w + x] = shade(c, .16);
    }
    var fin = out.slice();
    for (var y2 = 0; y2 < h; y2++) for (var x2 = 0; x2 < w; x2++) {
      if (out[y2 * w + x2]) continue;
      var n4 = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(function (d) { var xx = x2 + d[0], yy = y2 + d[1]; return xx >= 0 && yy >= 0 && xx < w && yy < h && out[yy * w + xx] && out[yy * w + xx] !== OUT; });
      if (n4) fin[y2 * w + x2] = OUT;
    }
    this.c = fin; return this;
  };
  Grid.prototype.canvas = function (flip) {
    var cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h; var g = cv.getContext('2d');
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) { var c = this.c[y * this.w + x]; if (!c) continue; g.fillStyle = c; g.fillRect(flip ? this.w - 1 - x : x, y, 1, 1); }
    return cv;
  };

  // ════════════════ 部件 ════════════════
  // 座標：頭 x12–19 y5–11，身體 y13–20，腿 y21–28，腳 y29–30。坐騎時騎士整體上移 dy。
  function wings(G, L, dy, f) {
    var c = L.wing, lift = f ? -2 : 0;
    G.poly([[13, 12 + dy], [9, 7 + dy + lift], [3, 3 + dy + lift], [1, 6 + dy + lift], [3, 12 + dy], [6, 18 + dy], [10, 21 + dy], [13, 18 + dy]], c);
    for (var i = 0; i < 4; i++) G.line(4 + i * 2, 8 + i + dy + lift, 7 + i * 2, 17 + dy - i, shade(c, -.14));
  }
  function cape(G, L, dy, f) { G.poly([[12, 13 + dy], [9, 16 + dy], [7 - (f ? 1 : 0), 27 + dy], [12, 27 + dy], [13, 14 + dy]], L.cape); }
  function tail(G, L, dy, f) {
    var c = L.fur || L.hair;
    if (L.tail === 'wolf') { G.poly([[12, 20 + dy], [8, 19 + dy - (f ? 1 : 0)], [4, 21 + dy - (f ? 2 : 0)], [3, 24 + dy], [7, 24 + dy], [12, 23 + dy]], c); G.rect(3, 23 + dy, 2, 1, shade(c, .35)); }
    if (L.tail === 'cat') { G.line(12, 21 + dy, 9, 22 + dy, c); G.line(9, 22 + dy, 7, 19 + dy - (f ? 1 : 0), c); G.line(7, 19 + dy - (f ? 1 : 0), 7, 16 + dy, c); G.line(8, 22 + dy, 8, 21 + dy, c); G.px(7, 15 + dy, shade(c, -.35)); }
  }
  function hairBack(G, L, dy, f) {
    var c = L.hair;
    if (L.hairStyle === 'long') G.poly([[12, 6 + dy], [10, 9 + dy], [10, 18 + dy + (f ? 1 : 0)], [13, 19 + dy], [14, 8 + dy]], c);
    if (L.hairStyle === 'pony') { G.rect(9, 6 + dy, 3, 2, c); G.poly([[10, 7 + dy], [7, 10 + dy], [7 + (f ? 1 : 0), 16 + dy], [9, 15 + dy], [11, 9 + dy]], c); G.px(11, 6 + dy, L.sub || L.main); }
    if (L.hairStyle === 'braid') { G.rect(10, 8 + dy, 3, 3, c); for (var i = 0; i < 4; i++) G.rect(10 + (i % 2 ? 0 : 1), 11 + i * 2 + dy, 2, 2, i % 2 ? c : shade(c, -.12)); }
  }
  function legs(G, L, dy, f) {
    var p = L.pants || shade(L.main, -.3), b = L.boots || '#4a3628';
    var back = f ? 12 : 13, front = f ? 18 : 17;
    G.rect(back, 21 + dy, 3, 6, shade(p, -.14)); G.rect(back, 26 + dy, 3, 3, shade(b, -.12)); G.px(back + 3, 28 + dy, shade(b, -.12));
    G.rect(front, 21 + dy, 3, 6, p); G.rect(front, 26 + dy, 3, 3, b); G.px(front + 3, 28 + dy, b);
  }
  function torso(G, L, dy, f) {
    var m = L.main, s = L.sub || shade(m, .2), mt = L.metal || '#8a8e96';
    if (L.armor === 'robe' || L.armor === 'dress') {
      var hem = L.armor === 'robe' ? 29 : 27;
      G.poly([[12, 13 + dy], [20, 13 + dy], [21, 20 + dy], [22 + (f ? 1 : 0), hem + dy], [10 - (f ? 1 : 0), hem + dy], [11, 20 + dy]], m);
      G.rect(15, 13 + dy, 2, hem - 13, s); G.rect(10 - (f ? 1 : 0), hem - 1 + dy, 13 + (f ? 1 : 0), 1, s);
      if (L.armor === 'dress') { G.rect(13, 27 + dy, 2, 2, L.boots || '#4a3628'); G.rect(18, 27 + dy, 2, 2, L.boots || '#4a3628'); }
      G.rect(11, 19 + dy, 10, 1, L.belt || shade(s, -.2));
    } else if (L.armor === 'plate') {
      G.rect(11, 13 + dy, 10, 8, mt); G.rect(12, 15 + dy, 8, 4, m); G.rect(13, 16 + dy, 6, 1, shade(m, .25));
      G.rect(10, 13 + dy, 3, 3, shade(mt, .1)); G.rect(19, 13 + dy, 3, 3, shade(mt, .1));
      G.rect(11, 20 + dy, 10, 2, shade(mt, -.15));
    } else if (L.armor === 'bare') {
      G.rect(12, 13 + dy, 8, 6, L.skin); G.rect(12, 16 + dy, 8, 1, shade(L.skin, -.12)); G.rect(11, 13 + dy, 10, 2, m); G.rect(12, 19 + dy, 8, 2, L.belt || '#5a4030'); G.px(15, 19 + dy, L.metal || '#a89060', true);
    } else { // tunic / leather
      G.rect(12, 13 + dy, 8, 8, m); G.rect(12, 13 + dy, 8, 2, s); G.rect(15, 15 + dy, 2, 5, shade(m, .12));
      G.rect(12, 19 + dy, 8, 1, L.belt || '#5a4030'); G.px(16, 19 + dy, '#b8a060', true);
      if (L.armor === 'leather') { G.rect(11, 13 + dy, 3, 3, shade(m, -.1)); G.rect(18, 13 + dy, 3, 3, shade(m, -.1)); }
    }
    if (L.scarf) { G.rect(13, 12 + dy, 7, 2, L.scarf); G.poly([[13, 13 + dy], [10, 15 + dy + (f ? 1 : 0)], [9, 18 + dy + (f ? 1 : 0)], [12, 16 + dy], [14, 14 + dy]], L.scarf); }
  }
  function head(G, L, dy, f) {
    var sk = L.skin, hc = L.hair;
    G.rect(13, 5 + dy, 7, 7, sk); G.rect(12, 6 + dy, 1, 5, sk); G.px(20, 8 + dy, sk); G.px(20, 9 + dy, sk);
    G.rect(15, 12 + dy, 3, 1, shade(sk, -.18));
    // 眼睛、嘴
    G.rect(18, 7 + dy, 1, 2, L.eye || '#2a2430', true); G.px(18, 7 + dy, shade(L.eye || '#2a2430', .3), true);
    if (L.sex === 'F') G.px(19, 7 + dy, '#2a2430', true);
    if (L.beard) { G.rect(15, 9 + dy, 5, 3, L.beard); G.rect(16, 12 + dy, 3, L.longBeard ? 4 : 1, L.beard); G.px(19, 9 + dy, sk); } else G.px(19, 10 + dy, shade(sk, -.25), true);
    if (L.paint) { G.px(17, 9 + dy, L.paint, true); G.px(16, 9 + dy, L.paint, true); }
    if (L.mask) G.rect(15, 9 + dy, 6, 3, L.mask);
    // 頭髮
    var st = L.hairStyle;
    if (st === 'helm' || st === 'helmPlume' || st === 'crownHelm') {
      var mt = L.metal || '#8a8e96';
      G.rect(12, 4 + dy, 8, 4, mt); G.rect(11, 6 + dy, 2, 6, mt); G.rect(20, 6 + dy, 1, 3, mt); G.rect(13, 3 + dy, 6, 1, mt);
      G.rect(14, 8 + dy, 6, 1, shade(mt, -.35), true);
      if (st === 'helmPlume') { G.poly([[14, 3 + dy], [10, 1 + dy - (f ? 1 : 0)], [8, 3 + dy], [12, 5 + dy]], L.plume || '#8a3a32'); }
      if (st === 'crownHelm') { G.rect(13, 2 + dy, 7, 1, L.gold || '#b8963a', true); G.px(13, 1 + dy, L.gold || '#b8963a', true); G.px(16, 1 + dy, L.gold || '#b8963a', true); G.px(19, 1 + dy, L.gold || '#b8963a', true); }
    } else if (st === 'hood') {
      var hd = L.hood || L.main;
      G.rect(12, 4 + dy, 8, 3, hd); G.rect(11, 5 + dy, 3, 8, hd); G.rect(20, 5 + dy, 1, 3, hd); G.px(13, 3 + dy, hd); G.rect(14, 3 + dy, 5, 1, hd);
      if (hc) { G.rect(15, 7 + dy, 4, 1, hc); }
    } else if (st === 'bald') {
      G.rect(13, 4 + dy, 6, 1, sk); G.rect(12, 5 + dy, 2, 2, sk);
      if (hc) G.rect(12, 7 + dy, 2, 3, hc);
    } else {
      G.rect(13, 4 + dy, 6, 1, hc); G.rect(12, 5 + dy, 8, 2, hc); G.rect(12, 7 + dy, 3, 3, hc); G.px(19, 7 + dy, hc);
      if (st === 'spiky') { G.px(13, 3 + dy, hc); G.px(15, 2 + dy, hc); G.px(15, 3 + dy, hc); G.px(18, 3 + dy, hc); G.px(11, 5 + dy, hc); G.px(10, 6 + dy, hc); G.px(20, 6 + dy, hc); }
      if (st === 'long' || st === 'pony' || st === 'braid') { G.px(20, 6 + dy, hc); G.rect(19, 7 + dy, 1, 2, hc); }
      if (st === 'bob') { G.rect(12, 7 + dy, 3, 5, hc); G.rect(19, 7 + dy, 1, 3, hc); }
      if (st === 'messy') { G.px(14, 3 + dy, hc); G.px(17, 3 + dy, hc); G.px(11, 7 + dy, hc); G.px(20, 7 + dy, hc); G.px(19, 8 + dy, hc); }
      if (L.band) G.rect(13, 5 + dy, 7, 1, L.band, true);
      if (L.circlet) { G.rect(13, 5 + dy, 7, 1, L.circlet, true); G.px(19, 5 + dy, '#7aa0b0', true); }
      if (L.crown) { G.rect(13, 3 + dy, 6, 1, L.crown, true); G.px(13, 2 + dy, L.crown, true); G.px(16, 2 + dy, L.crown, true); G.px(18, 2 + dy, L.crown, true); }
    }
    if (L.glasses) { G.rect(17, 7 + dy, 3, 2, '#3a3630', true); G.px(18, 7 + dy, '#a8b8b8', true); }
    // 種族特徵
    if (L.ears === 'elf') { G.px(12, 7 + dy, sk); G.px(11, 6 + dy, sk); G.px(10, 5 + dy, sk); G.px(12, 8 + dy, sk); }
    if (L.ears === 'wolf') { var fc = L.fur || hc; G.poly([[13, 5 + dy], [13, 1 + dy], [16, 4 + dy]], fc); G.px(14, 3 + dy, shade(fc, .3)); G.poly([[16, 4 + dy], [17, 1 + dy], [19, 4 + dy]], fc); }
    if (L.ears === 'cat') { var cc = L.fur || hc; G.poly([[13, 5 + dy], [13, 2 + dy], [15, 4 + dy]], cc); G.poly([[16, 4 + dy], [18, 2 + dy], [19, 5 + dy]], cc); G.px(17, 3 + dy, shade(cc, .3)); }
    if (L.horns) { var hn = L.horns; G.px(13, 4 + dy, hn); G.px(12, 3 + dy, hn); G.px(11, 2 + dy, hn); G.px(10, 2 + dy, hn); G.px(9, 3 + dy, hn); G.px(16, 3 + dy, hn); G.px(15, 2 + dy, hn); G.px(14, 1 + dy, hn); }
    if (L.scales) { G.px(13, 9 + dy, L.scales, true); G.px(14, 10 + dy, L.scales, true); }
    if (L.feather) { G.px(13, 4 + dy, L.feather); G.px(12, 3 + dy, L.feather); G.px(11, 2 + dy, L.feather); }
  }
  function arm(G, L, dy, f, pose) {
    var sl = L.sleeve || (L.armor === 'plate' ? (L.metal || '#8a8e96') : L.armor === 'bare' ? L.skin : shade(L.main, -.08)), sk = L.glove || L.skin;
    if (pose === 'up') { G.rect(16, 14 + dy, 2, 3, sl); G.rect(18, 14 + dy, 2, 2, sl); G.rect(20, 13 + dy, 2, 2, sk); return [21, 13]; }
    if (pose === 'bow') { G.rect(16, 14 + dy, 2, 3, sl); G.rect(18, 15 + dy, 3, 2, sl); G.rect(21, 15 + dy, 2, 2, sk); return [22, 15]; }
    if (pose === 'cast') { G.rect(16, 14 + dy, 2, 3, sl); G.rect(18, 16 + dy, 2, 2, sl); G.rect(20, 15 + dy, 2, 2, sk); return [21, 15]; }
    G.rect(16, 14 + dy, 2, 4, sl); G.rect(17, 18 + dy, 3, 2, sl); G.rect(20, 18 + dy, 2, 2, sk); return [21, 18];
  }
  function weapon(G, L, dy, f, hand) {
    var w = L.weapon, hx = hand[0], hy = hand[1] + dy, st = L.steel || '#b4b8bc', wd = L.wood || '#7a5432', gd = L.gold || '#b8963a';
    if (w === 'sword' || w === 'rapier' || w === 'greatsword') {
      var len = w === 'greatsword' ? 15 : w === 'rapier' ? 13 : 11, bw = w === 'greatsword' ? 2 : 1;
      G.rect(hx + (w === 'greatsword' ? 0 : 1) - (bw - 1), hy - len, bw, len, st); G.px(hx + 1, hy - len - 1, st);
      G.rect(hx - 1, hy, 4, 1, gd); G.rect(hx + 1, hy + 1, 1, 2, '#4a3426'); G.px(hx + 1, hy + 3, gd);
      if (w === 'rapier') { G.px(hx - 1, hy - 1, gd); G.px(hx + 3, hy + 1, gd); }
      if (L.runeBlade) { for (var r = 2; r < len; r += 3) G.px(hx + 1, hy - r, L.runeBlade, true); }
    } else if (w === 'lance' || w === 'spear') {
      var top = w === 'lance' ? hy - 17 : hy - 14, bot = Math.min(hy + 11, 31);
      G.rect(hx, top, 1, bot - top, wd); G.poly([[hx - 1, top + 1], [hx + .5, top - 4], [hx + 2, top + 1]], st); G.rect(hx - 1, top + 1, 3, 1, gd);
      if (L.pennant) G.poly([[hx + 1, top + 2], [hx + 6, top + 3 + (f ? 1 : 0)], [hx + 1, top + 5]], L.pennant);
    } else if (w === 'axe') {
      G.rect(hx, hy - 11, 1, 15, wd); G.poly([[hx + 1, hy - 11], [hx + 5, hy - 13], [hx + 6, hy - 8], [hx + 5, hy - 4], [hx + 1, hy - 6]], st); G.px(hx - 1, hy - 10, st);
    } else if (w === 'bow') {
      var bx = hx + 1;
      for (var y = -9; y <= 9; y++) { var cx = bx + Math.round(2.2 * Math.cos(y / 9 * 1.4)); G.px(cx, hy + y, wd); }
      G.line(bx, hy - 9, bx, hy + 9, '#d0c8b0'); G.px(bx, hy - 9, gd); G.px(bx, hy + 9, gd);
      G.line(hx - 8, hy, hx + 2, hy, '#8a7a5a'); G.px(hx + 3, hy, st);
    } else if (w === 'staff' || w === 'branch') {
      G.rect(hx, hy - 12, 1, Math.min(31 - (hy - 12), 26), wd);
      if (w === 'staff') { G.rect(hx - 1, hy - 15, 3, 3, L.gem || '#7aa0b0'); G.px(hx - 2, hy - 13, gd); G.px(hx + 2, hy - 13, gd); G.px(hx, hy - 16, gd); }
      else { G.px(hx - 1, hy - 13, wd); G.px(hx - 2, hy - 14, wd); G.px(hx + 1, hy - 13, wd); G.px(hx + 2, hy - 15, wd); G.rect(hx - 3, hy - 17, 2, 2, L.leaf || '#6a8a4a'); G.rect(hx + 2, hy - 18, 2, 2, L.leaf || '#6a8a4a'); G.rect(hx, hy - 15, 1, 2, L.gem || '#c8c070'); }
    } else if (w === 'tome') {
      G.rect(hx - 1, hy - 1, 4, 4, L.cover || '#5a3a4a'); G.rect(hx, hy - 1, 3, 1, '#d8d0b8'); G.px(hx + 1, hy + 1, gd, true);
      if (L.orb) { G.rect(hx + 1, hy - 6, 2, 2, L.orb); G.px(hx + 3, hy - 7, shade(L.orb, .3)); }
    } else if (w === 'dagger') {
      G.rect(hx + 1, hy - 4, 1, 4, st); G.px(hx + 1, hy - 5, st); G.rect(hx, hy, 3, 1, gd);
    } else if (w === 'claw') {
      G.px(hx + 2, hy - 1, '#d8d0c0'); G.px(hx + 2, hy + 1, '#d8d0c0'); G.px(hx + 3, hy, '#d8d0c0');
    } else if (w === 'stone') {
      G.rect(hx, hy - 3, 3, 3, L.gem || '#8a6a4a'); G.px(hx + 1, hy - 4, shade(L.gem || '#8a6a4a', .3));
    }
    if (L.shield) { G.rect(10, 15 + dy, 4, 7, L.shield); G.rect(11, 16 + dy, 2, 5, shade(L.shield, .15)); G.px(11, 18 + dy, gd, true); }
  }
  function horse(G, L, f) {
    var c = L.horse || '#7a5a3e', d = shade(c, -.2), mane = L.mane || '#3a2a20';
    var l1 = f ? 1 : 0;
    G.poly([[4, 18], [2, 21 - l1], [2, 25], [5, 22]], mane);
    G.rect(6, 17, 18, 7, c); G.rect(7, 16, 15, 1, c);
    G.poly([[21, 18], [24, 10], [27, 9], [27, 14], [24, 19]], c);
    G.poly([[25, 8], [30, 10], [31, 13], [28, 14], [25, 12]], c); G.px(26, 7, c); G.px(29, 12, '#2a2020', true);
    G.poly([[23, 10], [21, 15], [22, 17], [25, 9]], mane);
    G.rect(7, 24, 2, 6 - l1, d); G.rect(10, 24, 2, 6, c); G.rect(19, 24, 2, 6, d); G.rect(22, 24, 2, 6 - (1 - l1), c);
    if (L.barding) { G.rect(8, 17, 14, 4, L.barding); G.rect(8, 21, 14, 1, shade(L.barding, .2)); }
    G.rect(12, 15, 6, 2, L.saddle || '#5a3a28');
  }
  function griffin(G, L, f) {
    var c = L.horse || '#a8885a', wh = L.mane || '#d0c8b0', d = shade(c, -.2);
    G.poly([[5, 19], [1, 17 - (f ? 1 : 0)], [0, 20], [4, 22]], c); G.px(0, 16, d);
    G.rect(6, 17, 16, 7, c);
    G.poly([[20, 15], [27, 11], [30, 14], [24, 20]], wh); G.poly([[27, 12], [31, 13], [29, 15]], '#c8a048'); G.px(27, 12, '#2a2020', true);
    G.poly([[9, 17], [4, 8 - (f ? 3 : 0)], [1, 4 - (f ? 3 : 0)], [8, 9], [14, 16]], wh);
    G.line(5, 9 - (f ? 3 : 0), 11, 16, shade(wh, -.15));
    G.rect(7, 24, 2, 6, d); G.rect(10, 24, 2, 5, c); G.rect(18, 24, 2, 6, d); G.rect(21, 24, 2, 5, wh); G.px(23, 28, '#c8a048'); G.px(12, 28, '#c8a048');
    G.rect(12, 15, 6, 2, L.saddle || '#5a3a28');
  }

  // 畫一位角色：frame 0 站立、1 走路
  H.paint = function (L, frame) {
    var f = frame === 1, G = new Grid(N, N + 8, 8), mounted = L.mount === 'horse' || L.mount === 'griffin', dy = mounted ? -8 : 0;
    var bob = !mounted && f ? 0 : 0;
    if (L.wing && !mounted) wings(G, L, dy, f);
    if (L.cape) cape(G, L, dy, f);
    if (L.tail) tail(G, L, dy, f);
    hairBack(G, L, dy + bob, f);
    if (mounted) { (L.mount === 'horse' ? horse : griffin)(G, L, f); G.rect(14, 21 + dy, 3, 6, L.pants || shade(L.main, -.3)); G.rect(14, 26 + dy, 3, 3, L.boots || '#4a3628'); }
    else if (L.armor !== 'robe') legs(G, L, dy, f);
    torso(G, L, dy, f);
    head(G, L, dy, f);
    var pose = { bow: 'bow', tome: 'cast', staff: 'up', branch: 'up', stone: 'cast' }[L.weapon] || (L.weapon === 'lance' || L.weapon === 'spear' ? 'mid' : 'mid');
    var hand = arm(G, L, dy, f, pose);
    weapon(G, L, dy, f, hand);
    // 手要蓋在武器柄上
    if (L.weapon !== 'bow') G.rect(hand[0] - 1, hand[1] + dy, 2, 2, L.glove || L.skin);
    return G.finish();
  };
  H.canvas = function (L, frame, flip) { return H.paint(L, frame).canvas(flip); };
  H.shade = shade;
})();
