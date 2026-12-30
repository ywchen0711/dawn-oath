// 《晨曦誓約》成長系統：沒有等級。8 項數值與武器熟練度，依照戰鬥中實際做的事累積成長點數。
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {};
  var G = O.G = {};
  G.STATS = [['hp', 'HP'], ['mp', 'MP'], ['pow', '力量'], ['mag', '魔力'], ['skl', '技巧'], ['spd', '速度'], ['def', '防禦'], ['res', '魔防']];
  G.SNAME = {}; G.STATS.forEach(function (s) { G.SNAME[s[0]] = s[1]; });
  G.WPN = { sword: '劍', lance: '槍', axe: '斧', bow: '弓', staff: '杖', tome: '魔導書', claw: '爪拳', stone: '龍石' };
  G.RANKS = ['E', 'D', 'C', 'B', 'A', 'S'];
  var LOOKW = { sword: 'sword', rapier: 'sword', greatsword: 'sword', dagger: 'sword', lance: 'lance', spear: 'lance', axe: 'axe', bow: 'bow', staff: 'staff', branch: 'staff', tome: 'tome', claw: 'claw', stone: 'stone' };
  // 起始熟練度（沒寫的是 25 = D）
  var WSTART = { graham: 45, victor: 45, balthar: 45, valen: 65, sefran: 95, igris: 85, gorm: 85, hek: 30, brand: 35, kassel: 40, drass: 45, morg: 45, raska: 50, zhal: 55, velka: 60 };
  G.rankIdx = function (p) { return Math.max(0, Math.min(5, Math.floor(p / 20))); };
  G.rank = function (p) { return G.RANKS[G.rankIdx(p)]; };
  G.weaponOf = function (def) { return def.wpn || LOOKW[def.look && def.look.weapon] || 'sword'; };
  G.startWp = function (def, lv) { return Math.min(99, (WSTART[def.id] || 25) + (lv ? Math.max(0, lv - 1) * 2 : 0)); };
  // 招式需要的熟練度：前兩招一開始就會，第三招要再升一級，第四招要再升兩級
  G.moveReq = function (def, i) { var s = G.rankIdx(G.startWp(def)); return Math.min(5, s + [0, 0, 1, 2][i]) * 20; };
  // 從舊的四項能力推出 8 項數值（hpBase = 交戰引擎算出的兵力）
  G.base8 = function (def, hpBase) {
    return {
      hp: Math.round(hpBase), mp: (def.type === 'str' ? 40 : 30) + Math.round(def.int / 10),
      pow: def.str, mag: def.int, skl: Math.round((def.str + def.agi) / 2), spd: def.agi, def: def.lead, res: Math.round((def.int * .35 + def.lead * .4) / .75),
    };
  };
  // 上限：依種族／職業的強項
  G.caps = function (def, b) {
    var c = {}; G.STATS.forEach(function (s) { c[s[0]] = s[0] === 'hp' ? Math.round(b.hp * 1.5) : s[0] === 'mp' ? b.mp + 24 : b[s[0]] + 18; });
    if (def.type === 'str') { c.mag += 10; c.pow -= 8; c.res += 6; } else { c.pow += 6; }
    if (def.type === 'cav') c.spd += 6;
    if (def.type === 'bow') c.skl += 10;
    return c;
  };
  // 每次 +多少
  G.step = function (k, b) { return k === 'hp' ? Math.max(40, Math.round(b.hp * .03 / 10) * 10) : 2; };
  // 把 8 項數值套到交戰引擎用的欄位上
  G.apply = function (g, s, wp) {
    g.str = s.pow; g.int = s.mag; g.lead = s.def; g.agi = s.spd; g.skl = s.skl; g.res = s.res; g.hpv = s.hp; g.mpMax = s.mp;
    var ri = G.rankIdx(wp); g.wmul = 1 + .05 * ri; g.wcrit = .015 * ri; g.wp = wp;
    return g;
  };
  G.power = function (s) { return s.hp / 40 + s.pow + s.mag + s.skl + s.spd + s.def + s.res; };
  // 交戰後的成長。r = 名冊資料 { s8, base, gp, gn, wp }；ev = 交戰中的紀錄；f = 對手強弱係數
  // 回傳 { gains: [[k, 增加量]], rankUp: [舊, 新] | null }
  G.grow = function (r, def, ev, ctx) {
    var f = ctx.f, mx = r.s8.hp, em = ctx.em || mx, pts = {};
    pts.pow = (ev.pdmg || 0) / em * 110 * f;
    pts.mag = ((ev.mdmg || 0) / em * 110 + (ev.heal || 0) / mx * 45) * f;
    pts.skl = ((ev.hits || 0) * 2.5 + (ev.crits || 0) * 14) * f;
    pts.spd = (ev.dodges || 0) * 14 * f + (ev.tiles || 0) * 2.5;
    pts.def = (ev.ptaken || 0) / mx * 160 * f;
    pts.res = (ev.mtaken || 0) / mx * 200 * f;
    pts.hp = (((ev.ptaken || 0) + (ev.mtaken || 0)) / mx * 120 + (ctx.low ? 40 : 0)) * f;
    pts.mp = (ev.mpUsed || 0) * 6 * f;
    var gains = [], caps = G.caps(def, r.base);
    G.STATS.forEach(function (s) {
      var k = s[0], T = 100 * (1 + .4 * (r.gn[k] || 0));
      r.gp[k] = Math.min(T * 1.5, (r.gp[k] || 0) + (pts[k] || 0));
      if (r.gp[k] >= T && r.s8[k] < caps[k]) { var n = Math.min(G.step(k, r.base), caps[k] - r.s8[k]); r.s8[k] += n; r.gp[k] -= T; r.gn[k] = (r.gn[k] || 0) + 1; gains.push([k, n]); }
    });
    var w0 = r.wp, wg = ((ev.hits || 0) * .2 + (ev.kills || 0) * 3 + (ev.casts || 0) * 1.5 + (ev.heals || 0) * .5) * f;
    wg /= 1 + G.rankIdx(r.wp) * .6; r.wp = Math.min(100, r.wp + wg);
    var rankUp = G.rankIdx(r.wp) > G.rankIdx(w0) ? [G.rank(w0), G.rank(r.wp)] : null;
    return { gains: gains, rankUp: rankUp, wg: wg };
  };
  // 每個招式要花的 MP
  G.mpCost = function (mv) { return Math.max(2, Math.min(7, Math.round((mv.cd || 10) * .18))); };
})();
