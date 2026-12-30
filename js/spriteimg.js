// 依點陣圖＋調色盤產生精靈圖（取自霸王之路 render.js）
(function () {
  'use strict';
  var S = window.Sango, cache = {};
  // 依點陣圖 + 調色盤產生 (並快取) 圖片；flip 左右翻轉；tint 受擊時的顏色
  function spriteImg(sprite, pal, frame, flip, tint) {
    var key = sprite + '|' + JSON.stringify(pal || {}) + '|' + frame + '|' + (flip ? 1 : 0) + '|' + (tint || '');
    if (cache[key]) return cache[key];
    var data = S.SPRITE_DATA[sprite] || S.SPRITE_DATA.spear;
    var rows = data[Math.min(frame, data.length - 1)];
    var base = S.ANIMAL_PALETTES[sprite]
      ? S.mergePal(S.ANIMAL_PALETTES[sprite], pal || {})
      : S.mergePal(S.SPRITE_COMMON, S.SIDE_PALETTES[1], sprite === 'general' ? { h: '#a07040', H: '#603010' } : {}, pal || {});
    var c = S.paintSprite(rows, base, tint || null);
    if (flip) {
      var f = document.createElement('canvas'); f.width = c.width; f.height = c.height;
      var g = f.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(c, 0, 0);
      c = f;
    }
    // 找出最下面一列有顏色的像素，讓腳踩在影子上
    var d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, foot = c.height;
    outer: for (var yy = c.height - 1; yy >= 0; yy--) for (var xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 0) { foot = yy + 1; break outer; }
    c.foot = foot / c.height;
    return (cache[key] = c);
  }
  S.spriteImg = spriteImg;
})();
