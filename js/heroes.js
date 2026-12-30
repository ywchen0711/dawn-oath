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
  function Grid(w, h, oy, ox) { this.w = w; this.h = h; this.oy = oy || 0; this.ox = ox || 0; this.c = new Array(w * h).fill(null); this.flat = new Array(w * h).fill(false); }
  Grid.prototype.px = function (x, y, c, flat) { x = Math.round(x + this.ox); y = Math.round(y + this.oy); if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.c[y * this.w + x] = c; this.flat[y * this.w + x] = !!flat; };
  Grid.prototype.rect = function (x, y, w, h, c, flat) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) this.px(x + i, y + j, c, flat); };
  Grid.prototype.get = function (x, y) { x += this.ox; y += this.oy; return x < 0 || y < 0 || x >= this.w || y >= this.h ? null : this.c[y * this.w + x]; };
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
  // 細節（2 倍解析度）：座標用原本的格子單位，可以用 .5
  Grid.prototype.f = function (x, y, c, flat) { (this.fine || (this.fine = [])).push([Math.round((x + this.ox) * 2), Math.round((y + this.oy) * 2), c, flat !== false]); };
  Grid.prototype.fl = function (x0, y0, x1, y1, c, flat) { var n = Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) || 1; for (var i = 0; i <= n; i++) this.f(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c, flat); };
  Grid.prototype.fr = function (x, y, w, h, c, flat) { for (var j = 0; j < h * 2; j++) for (var i = 0; i < w * 2; i++) this.f(x + i / 2, y + j / 2, c, flat); };
  // 收尾：2 倍平滑放大（EPX）→ 兩層陰影＋邊緣高光 → 細節 → 選色外框（亮面用深色同色系，暗面用黑褐）
  Grid.prototype.finish = function () {
    var w = this.w, h = this.h, W = w * 2, HH = h * 2, src = this.c, sf = this.flat;
    function at(x, y) { return x < 0 || y < 0 || x >= w || y >= h ? null : src[y * w + x]; }
    var c2 = new Array(W * HH).fill(null), f2 = new Array(W * HH).fill(false);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var P = at(x, y), A = at(x, y - 1), B = at(x + 1, y), C = at(x - 1, y), D = at(x, y + 1), fl = sf[y * w + x];
      var q = [P, P, P, P];
      if (C === A && C !== D && A !== B) q[0] = A;
      if (A === B && A !== C && B !== D) q[1] = B;
      if (D === C && D !== B && C !== A) q[2] = C;
      if (B === D && B !== A && D !== C) q[3] = D;
      for (var k = 0; k < 4; k++) { var i2 = (y * 2 + (k >> 1)) * W + x * 2 + (k & 1); c2[i2] = q[k]; f2[i2] = q[k] === P ? fl : false; }
    }
    function g2(x, y) { return x < 0 || y < 0 || x >= W || y >= HH ? null : c2[y * W + x]; }
    var out = c2.slice(), HC = {};
    function rgb(c) { return HC[c] || (HC[c] = hex(c)); }
    function diff(a, b) { if (a === b) return false; if (!a || !b) return true; var p = rgb(a), q = rgb(b); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > 48; }
    for (var y2 = 0; y2 < HH; y2++) for (var x2 = 0; x2 < W; x2++) {
      var c = c2[y2 * W + x2]; if (!c || f2[y2 * W + x2]) continue;
      if (diff(g2(x2 + 1, y2), c) || diff(g2(x2, y2 + 1), c)) out[y2 * W + x2] = shade(c, -.24);
      else if (g2(x2 + 2, y2) === null || g2(x2, y2 + 2) === null || g2(x2 + 1, y2 + 1) === null) out[y2 * W + x2] = shade(c, -.11);
      else if (g2(x2 - 1, y2) === null || g2(x2, y2 - 1) === null) out[y2 * W + x2] = shade(c, .2);
      else if (diff(g2(x2 - 1, y2), c) || diff(g2(x2, y2 - 1), c)) out[y2 * W + x2] = shade(c, .1);
    }
    (this.fine || []).forEach(function (p) { if (p[0] >= 0 && p[1] >= 0 && p[0] < W && p[1] < HH) out[p[1] * W + p[0]] = p[2] === null ? null : p[2]; });
    var fin = out.slice();
    for (var y3 = 0; y3 < HH; y3++) for (var x3 = 0; x3 < W; x3++) {
      if (out[y3 * W + x3]) continue;
      var nb = null, dark = false;
      [[-1, 0, 1], [0, -1, 1], [1, 0, 0], [0, 1, 0]].forEach(function (d) { var xx = x3 + d[0], yy = y3 + d[1]; if (xx < 0 || yy < 0 || xx >= W || yy >= HH) return; var v = out[yy * W + xx]; if (v && v !== OUT) { if (d[2]) dark = true; if (!nb) nb = v; } });
      if (nb) fin[y3 * W + x3] = dark ? OUT : shade(nb, -.62);
    }
    this.c = fin; this.w = W; this.h = HH; return this;
  };
  Grid.prototype.canvas = function (flip) {
    var cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h; var g = cv.getContext('2d');
    for (var y = 0; y < this.h; y++) for (var x = 0; x < this.w; x++) { var c = this.c[y * this.w + x]; if (!c) continue; g.fillStyle = c; g.fillRect(flip ? this.w - 1 - x : x, y, 1, 1); }
    return cv;
  };

  // ════════════════ 部件 ════════════════
  // 座標：頭 x12–19 y5–11，身體 y13–20，腿 y21–28，腳 y29–30。坐騎時騎士整體上移 dy。
  function wings(G, L, dy, f) {
    // 細長的翅膀：骨架斜向後上，飛羽細細垂下
    var c = L.wing, k = f ? -2 : 0, d = shade(c, -.16);
    G.poly([[14, 13 + dy], [10, 7 + dy + k * .5], [6, 2 + dy + k], [1, 0 + dy + k], [3, 3 + dy + k], [6, 8 + dy + k * .5], [8, 13 + dy], [10, 18 + dy], [12, 19 + dy], [13, 16 + dy]], c);
    G.line(13, 13 + dy, 6, 3 + dy + k, shade(c, .18));
    G.line(5, 4 + dy + k, 6, 10 + dy + k * .5, d); G.line(8, 8 + dy + k * .5, 9, 15 + dy, d); G.line(11, 12 + dy, 11, 18 + dy, d);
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
  // 坐騎畫在 48×40 的畫布上（座標已平移 10 格，騎士維持原座標）
  function horse(G, L, f) {
    var c = L.horse || '#7a5a3e', d = shade(c, -.22), mane = L.mane || '#3a2a20', hoof = '#241c18', sock = L.socks;
    var s1 = f ? 1 : 0;
    G.poly([[3, 14], [0, 14], [-4, 17 - s1], [-6, 23 - s1], [-5, 28], [-3, 24], [-1, 19], [2, 17]], mane);
    G.line(-3, 18 - s1, -5, 25, shade(mane, .2)); G.line(-1, 17, -3, 22, shade(mane, .12));
    function rear(x, sw, col) { G.poly([[x - 1, 17], [x + 3, 17], [x + 3, 23], [x + 1 + sw, 26], [x + 1 + sw, 28], [x - 1 + sw, 28], [x - 1 + sw, 25], [x, 22]], col); G.rect(x - 1 + sw, 28, 2, 1, sock || col, !!sock); G.rect(x - 1 + sw, 29, 3, 1, hoof, true); }
    function front(x, sw, col) { G.rect(x, 19, 3, 3, col); G.poly([[x, 21], [x + 2, 21], [x + 2 + sw, 28], [x + sw, 28]], col); G.rect(x + sw, 28, 2, 1, sock || col, !!sock); G.rect(x + sw, 29, 3, 1, hoof, true); }
    rear(5, f ? 2 : -1, d); front(22, f ? -2 : 1, d);
    G.poly([[2, 15], [5, 12], [12, 11], [22, 11], [26, 13], [27, 18], [25, 21], [6, 21], [2, 19]], c);
    G.poly([[4, 15], [7, 13], [10, 15], [9, 19], [5, 19]], shade(c, .07)); G.line(23, 14, 25, 19, shade(c, .1));
    G.poly([[22, 12], [25, 6], [29, 1], [32, 0], [33, 3], [30, 8], [28, 14], [26, 17]], c);
    G.poly([[30, 0], [32, -1], [36, 3], [38, 6], [37, 8], [34, 8], [31, 4]], c);
    G.px(31, -2, c); G.px(32, -3, d); G.px(32, -2, c);
    G.px(33, 2, '#1a1410', true); G.px(37, 6, shade(c, -.45), true); G.line(34, 7, 37, 7, shade(c, -.12));
    if (L.blaze) G.line(33, 0, 37, 5, L.blaze);
    G.poly([[29, -2], [31, -1], [28, 5], [25, 11], [22, 14], [19, 14], [23, 8], [26, 2]], mane);
    G.line(27, 2, 22, 11, shade(mane, .18)); G.px(32, -1, mane); G.px(33, 0, mane);
    rear(9, f ? -1 : 2, c); front(25, f ? 1 : -2, c);
    if (L.barding) { G.poly([[5, 12], [23, 12], [26, 18], [5, 18]], L.barding); G.rect(5, 18, 21, 1, shade(L.barding, .22)); G.poly([[24, 9], [29, 4], [30, 7], [27, 12]], L.barding); }
    G.rect(12, 10, 8, 2, L.saddle || '#4a3024'); G.rect(14, 12, 3, 4, L.saddle || '#4a3024');
    G.line(36, 6, 33, 5, '#3e2c22'); G.line(33, 5, 22, 8, '#3e2c22');
    // 細部：眼睛反光、鬃毛髮絲、肌肉線、鼻孔
    G.f(33, 2, '#e8e2d4'); G.f(33.5, 2.5, '#1a1410');
    G.fl(28.5, -1, 23.5, 9.5, shade(mane, .32)); G.fl(26.5, 3, 21.5, 12, shade(mane, -.25)); G.fl(-1.5, 16, -4.5, 24, shade(mane, .3)); G.fl(1, 15.5, -2, 21, shade(mane, -.2));
    G.fl(6, 15, 9, 14, shade(c, .2)); G.fl(13, 19.5, 21, 19.5, shade(c, -.14)); G.fl(31, 3, 28.5, 9, shade(c, .18)); G.f(37.5, 6, '#1a1410');
  }
  function griffin(G, L, f) {
    var c = L.horse || '#a8885a', wh = L.mane || '#d4ccb4', d = shade(c, -.22), beak = '#c8a040', claw = '#c4ac6a', dk = '#30281e';
    var k = f ? -3 : 0;
    G.poly([[20, 12], [21, 2 + k], [19, -6 + k], [17, -8 + k], [16, -2 + k], [17, 6], [18, 12]], shade(wh, -.14));
    G.line(2, 16, -2, 18, c); G.line(-2, 18, -5, 21, c); G.line(-5, 21, -6, 24, c); G.rect(-8, 24, 3, 4, shade(c, -.4));
    G.rect(5, 20, 3, 8, d); G.rect(5, 28, 4, 1, shade(d, -.2), true);
    G.poly([[21, 19], [23, 19], [23, 27], [21, 27]], shade(claw, -.15)); G.px(24, 28, dk, true); G.px(20, 28, dk, true); G.rect(21, 28, 3, 1, dk, true);
    G.poly([[2, 16], [5, 12], [20, 11], [24, 13], [25, 19], [22, 22], [6, 22], [2, 19]], c);
    G.poly([[3, 16], [6, 14], [9, 16], [8, 20], [4, 20]], shade(c, .07));
    G.poly([[19, 11], [26, 8], [29, 13], [27, 20], [23, 22], [20, 16]], wh);
    for (var q = 0; q < 4; q++) { G.px(22 + q, 14 + q * 2, shade(wh, -.14)); G.px(21 + q, 12 + q * 2, shade(wh, -.08)); }
    G.poly([[24, 10], [26, 4], [29, 1], [33, 0], [35, 3], [34, 7], [31, 9], [28, 13]], wh);
    G.poly([[34, 2], [38, 3], [39, 6], [38, 8], [36, 6], [34, 6]], beak); G.px(38, 8, shade(beak, -.5), true); G.line(35, 5, 37, 5, shade(beak, -.3));
    G.px(32, 2, '#1a1410', true); G.px(31, 1, shade(wh, -.35), true); G.px(32, 1, shade(wh, -.35), true); G.px(33, 1, shade(wh, -.35), true);
    G.poly([[29, 1], [24, -3], [22, -1], [27, 3]], shade(wh, -.05)); G.poly([[28, 4], [22, 2], [23, 5], [27, 6]], shade(wh, -.13));
    G.rect(9, 20, 3, 7, c); G.rect(9, 27, 4, 2, shade(c, -.08));
    G.rect(25, 19, 2, 8, claw); G.px(27, 27, dk, true); G.px(27, 28, dk, true); G.px(24, 28, dk, true); G.rect(25, 27, 2, 2, claw);
    // 大翅膀：從肩膀往後上方展開，前緣覆羽較亮，飛羽一片片分開
    G.poly([[17, 13], [13, 5], [8, -3 + k], [2, -7 + k], [-6, -8 + k], [-4, -5 + k], [-5, -2 + k * .8], [-2, 0 + k * .7], [-3, 3 + k * .5], [1, 4 + k * .4], [1, 7 + k * .2], [5, 8], [6, 11], [10, 11], [12, 14], [15, 15]], wh);
    G.poly([[17, 13], [13, 5], [8, -3 + k], [2, -7 + k], [-6, -8 + k], [0, -4 + k], [6, -1 + k * .6], [11, 5], [14, 11]], shade(wh, .14));
    [[-4, -5, .9], [-3, -1, .75], [-1, 2, .6], [2, 5, .35], [6, 8, .15], [10, 11, 0]].forEach(function (p) { G.line(p[0] + 1, p[1] + k * p[2], p[0] + 6, p[1] - 3 + k * p[2], shade(wh, -.24)); });
    G.line(-5, -8 + k, 16, 12, shade(c, .12));
    G.rect(12, 10, 7, 2, L.saddle || '#4a3024'); G.rect(14, 12, 3, 3, L.saddle || '#4a3024');
    // 細部：胸前鱗狀羽毛、眼睛反光、喙的亮面
    for (var ry = 0; ry < 4; ry++) for (var rx = 0; rx < 3; rx++) { var X = 22 + rx * 1.5 + ry * .5, Y = 13 + ry * 2; G.f(X, Y, shade(wh, -.2)); G.f(X + .5, Y + .5, shade(wh, -.2)); G.f(X + 1, Y, shade(wh, -.2)); }
    G.f(32, 2, '#f0e8c8'); G.fl(34.5, 3, 37.5, 3.5, shade(beak, .35)); G.fl(10, 21, 10, 26, shade(c, .18)); G.fl(5.5, 21, 5.5, 27, shade(d, .14));
  }
  // 2 倍解析度的細部：眼睛、嘴、頭髮光澤、衣服皺褶、金屬鉚釘
  function mix(a, b, t) { var x = hex(a), y = hex(b); return toHex(x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t); }
  function detail(G, L, dy, f, mounted) {
    var sk = L.skin, hc = L.hair, st = L.hairStyle, ey = L.eye || '#2a2430', m = L.main, mt = L.metal || '#8a8e96';
    var helm = st === 'helm' || st === 'helmPlume' || st === 'crownHelm', oy0 = G.oy; G.oy += dy;
    // 臉（積木人偶風）：圓柱形的頭、沒有鼻子；圓點眼睛＋反光、短眉毛、印上去的笑嘴。表情看 L.expr（smile／grin／smirk／frown／calm）
    var F = L.sex === 'F', ink = '#1c1a1e', ex = L.expr || (F ? 'smile' : 'grin');
    var open = !helm && st !== 'hood' && st !== 'bald' && hc;
    if (open || st === 'hood') G.fr(16.5, 6.5, 3, .5, sk);
    if (!helm && !L.mask) { [8, 8.5, 9, 9.5].forEach(function (yy) { G.f(20, yy, null); G.f(20.5, yy, null); }); G.f(19.5, 8, sk); G.f(19.5, 9, sk); }
    // 眉毛
    var bc = F ? shade(hc || ink, -.15) : ink;
    if (!helm || st === 'crownHelm') { if (ex === 'frown') { G.f(16.5, 6.5, bc); G.f(17, 7, bc); G.f(19, 6.5, bc); G.f(18.5, 7, bc); } else { G.f(16.5, 6.5, bc); G.f(17, 6.5, bc); G.f(18.5, 6.5, bc); G.f(19, 6.5, bc); } }
    // 眼睛：遠的那隻窄一點
    if (!L.glasses) {
      G.fr(16.5, 7, 3, 2, sk);
      G.f(17, 7.5, ink); G.f(17, 8, ink);
      G.fr(18.5, 7.5, 1, 1, ink); G.f(18.5, 7.5, '#f4f0e8');
      if (F) { G.f(19.5, 7.5, ink); G.f(17, 7, ink); }
    } else { G.fr(16.5, 7, 3, 2, sk); G.fl(16.5, 7, 19.5, 7, '#3a3630'); G.f(17, 7.5, ink); G.fr(18.5, 7.5, 1, 1, ink); G.f(18.5, 7.5, '#cfd8d4'); G.f(16.5, 7.5, '#3a3630'); G.f(19.5, 7.5, '#3a3630'); G.f(19.5, 8, '#3a3630'); }
    // 嘴（印刷線條）
    if (!L.beard && !L.mask) {
      G.fr(16.5, 9.5, 3, 1.5, sk);
      var mc = F ? '#8a3a36' : ink, M = {
        smile: [[17, 9.5], [17.5, 10], [18, 10], [18.5, 10], [19, 9.5]],
        grin: [[17, 9.5], [17.5, 10], [18, 10], [18.5, 10], [19, 10], [19.5, 9.5]],
        smirk: [[17.5, 10], [18, 10], [18.5, 10], [19, 9.5]],
        frown: [[17, 10], [17.5, 9.5], [18, 9.5], [18.5, 9.5], [19, 10]],
        calm: [[17.5, 10], [18, 10], [18.5, 10]],
      }[ex] || [];
      M.forEach(function (p) { G.f(p[0], p[1], mc); });
      if (ex === 'grin') { G.f(18, 9.5, '#f4f0e8'); G.f(18.5, 9.5, '#f4f0e8'); }
      if (F) { G.f(16.5, 9, mix(sk, '#c86a6a', .45)); G.f(19.5, 9, mix(sk, '#c86a6a', .35)); }
    }
    if (L.beard) { G.fl(16, 10, 16, 11.5, shade(L.beard, .22)); G.fl(18, 10.5, 18, 12, shade(L.beard, -.2)); var bm = ex === 'frown' ? [[17.5, 10], [18, 9.5], [18.5, 9.5], [19, 10]] : [[17.5, 9.5], [18, 10], [18.5, 10], [19, 9.5]]; bm.forEach(function (p) { G.f(p[0], p[1], ink); }); }
    // 頭的亮面（塑膠光澤）與脖子接縫
    if (!helm) { G.f(15.5, 7.5, shade(sk, .25)); G.f(15.5, 8, shade(sk, .18)); }
    if (!L.beard && !L.mask && !helm) G.fl(14.5, 11.5, 19.5, 11.5, shade(sk, -.14));
    if (L.paint) { G.fl(15.5, 8.5, 16.5, 9, L.paint); G.fl(15.5, 9.5, 16, 10, L.paint); }
    // 耳朵（人類）
    // 頭髮：光澤帶＋髮絲
    if (hc && !helm && st !== 'hood' && st !== 'bald') {
      G.fl(14, 4.5, 16.5, 4.5, shade(hc, .3)); G.fl(13, 5.5, 14, 5, shade(hc, .2));
      G.f(15.5, 6.5, shade(hc, -.22)); G.f(17, 6, shade(hc, -.22)); G.f(13, 7, shade(hc, -.2)); G.f(13.5, 8, shade(hc, -.2));
      if (st === 'long' || st === 'pony') { G.fl(11, 10, 11, 16, shade(hc, .18)); G.fl(12, 11, 12.5, 17, shade(hc, -.18)); }
    }
    if (helm) { G.fl(13, 3.5, 18, 3.5, shade(mt, .4)); G.fl(12, 5, 12, 10, shade(mt, .25)); G.f(12, 11, shade(mt, .45)); G.f(19.5, 6.5, shade(mt, .45)); G.f(16, 4.5, shade(mt, .5)); }
    if (st === 'hood') { var hd = L.hood || m; G.fl(12, 5, 12, 11, shade(hd, .18)); G.fl(13.5, 4, 18, 4, shade(hd, .22)); G.fl(13, 7, 13, 12, shade(hd, -.28)); }
    // 身體
    var a = L.armor;
    if (a === 'plate') { G.fl(11, 13, 20.5, 13, shade(mt, .38)); G.f(11.5, 14.5, shade(mt, .5)); G.f(20, 14.5, shade(mt, .5)); G.f(11.5, 19.5, shade(mt, .4)); G.f(20, 19.5, shade(mt, .4)); G.fl(16, 15, 16, 18.5, shade(m, .3)); G.fl(12, 18.5, 19.5, 18.5, shade(m, -.22)); }
    else if (a === 'robe' || a === 'dress') {
      var hem = a === 'robe' ? 29 : 27;
      G.fl(13, 21, 12, hem - 1.5, shade(m, -.16)); G.fl(19, 21, 20, hem - 1.5, shade(m, -.16)); G.fl(14, 22, 13.5, hem - 2, shade(m, .1));
      for (var i = 0; i < 6; i++) G.f(11 + i * 2, hem - .5, shade(L.sub || m, .3));
      G.fl(15, 14, 15, 18, shade(L.sub || m, .2)); G.fl(16.5, 14, 16.5, 18, shade(L.sub || m, -.2));
    } else if (a === 'bare') { G.fl(13, 15, 15, 15, shade(sk, -.2)); G.fl(16.5, 15, 18.5, 15, shade(sk, -.2)); G.f(16, 17, shade(sk, -.2)); G.f(16, 18, shade(sk, -.2)); }
    else { G.fl(13.5, 16, 13.5, 18.5, shade(m, -.16)); G.fl(18.5, 16, 18.5, 18.5, shade(m, -.16)); G.fl(12, 14.5, 19.5, 14.5, shade(L.sub || m, -.25)); }
    if (a !== 'robe' && a !== 'dress' && a !== 'plate') { var bk = a === 'bare' ? 15 : 16; G.fr(bk - .5, 19, 1.5, 1, '#c8b070'); G.f(bk - .5, 19, '#e8d8a0'); }
    // 腿與靴
    if (!mounted && a !== 'robe') { var b = L.boots || '#4a3628', bx = f ? 18 : 17, bb = f ? 12 : 13; if (a !== 'dress') { G.fl(bx, 26, bx + 2.5, 26, shade(b, .3)); G.fl(bb, 26, bb + 2.5, 26, shade(b, .1)); G.f(bx + .5, 23, shade(L.pants || shade(m, -.3), .22)); } }
    if (L.cape) { G.fl(10, 17, 9, 26, shade(L.cape, -.2)); G.fl(11.5, 16, 11, 26, shade(L.cape, .16)); }
    if (L.shield) { G.fl(10, 15, 13.5, 15, shade(L.shield, .35)); G.fl(10, 15, 10, 21.5, shade(L.shield, .2)); G.f(11.5, 18, '#ecd890'); }
    G.oy = oy0;
  }
  // 畫一位角色：frame 0 站立、1 走路
  H.paint = function (L, frame) {
    var f = frame === 1, mounted = L.mount === 'horse' || L.mount === 'griffin', G = mounted ? new Grid(48, 40, 8, 10) : new Grid(N, N + 8, 8), dy = mounted ? -9 : 0;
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
    detail(G, L, dy, f, mounted);
    return G.finish();
  };
  H.canvas = function (L, frame, flip) { return H.paint(L, frame).canvas(flip); };
  H.shade = shade; H.RES = 2;
})();
