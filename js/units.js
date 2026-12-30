// 《晨曦誓約》戰鬥資料：每位角色的兵種、能力、招式（招式模板見 duel.js 的 TPL）、特性。
// type：gen 近戰、cav 騎乘（近戰、快）、bow 弓、str 法術（遠程，用智力）
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {};
  // 奇幻版的特性名稱（效果沿用交戰引擎）
  O.TRB = {
    oath: { n: '晨曦誓約', d: '全軍兵力 +6%', team: { hp: 1.06 } },
    pray: { n: '祝禱', d: '全軍防禦 +6%', team: { def: 1.06 } },
    rune: { n: '符文學者', d: '自身招式冷卻 −12%', self: { cd: .88 } },
    wingb: { n: '羽翼', d: '自身速度 +18%', self: { spd: 1.18 } },
    grove: { n: '森之加護', d: '森林：自身攻擊 +20%、防禦 +10%（其他地形攻擊 +4%）', terr: 'forest', self: { atk: 1.2, def: 1.1 }, base: { atk: 1.04 } },
    empire: { n: '帝國軍令', d: '全軍攻擊 +6%', team: { atk: 1.06 } },
  };
  O.TRS = {};
  var look = {}; (O.CAST || []).forEach(function (c) { look[c.id] = c.look; });
  function U(id, name, type, st, moves, tb, ts, o) {
    var u = Object.assign({ id: id, name: name, type: type, str: st[0], lead: st[1], int: st[2], agi: st[3], moves: moves, tb: tb, ts: ts, tp: 1, look: look[id] }, o || {});
    return u;
  }
  O.UNITS = [
    U('tia', '緹雅', 'gen', [80, 78, 72, 90], [['st4', '晨曦刺'], ['ra2', '誓約之光'], ['sw1', '流星連刺'], ['be3', '疾風步']], 'oath', 'evade'),
    U('graham', '葛雷翰', 'gen', [76, 92, 58, 52], [['st3', '盾擊'], ['gu2', '堅守'], ['ta1', '挑釁'], ['ch1', '鐵壁衝鋒']], 'bi', 'guardian', { tp: 1.12 }),
    U('rowan', '羅文', 'cav', [82, 70, 45, 84], [['ch1', '疾風突擊'], ['pi1', '穿雲槍'], ['be3', '策馬'], ['st1', '迴旋槍']], 'qi', 'cavcharge'),
    U('sila', '席菈', 'cav', [76, 72, 66, 90], [['ch2', '俯衝'], ['pi2', '天槍'], ['ro2', '獅鷲咆哮'], ['be3', '乘風']], 'wingb', 'first'),
    U('banks', '班克斯', 'gen', [90, 66, 40, 70], [['st2', '碎甲斧'], ['sw2', '旋風斧'], ['be2', '狂戰'], ['st5', '掠奪斬']], 'yong', 'double'),
    U('mire', '米蕾', 'str', [30, 64, 84, 66], [['he1', '治癒祈禱'], ['gu2', '守護結界'], ['th2', '聖光審判'], ['ra1', '祝福']], 'pray', 'medic', { tp: .95 }),
    U('isaac', '伊薩克', 'bow', [78, 66, 60, 82], [['sn2', '穿心箭'], ['vo1', '箭雨'], ['sn1', '瞄準射擊'], ['vo3', '牽制射擊']], 'gong', 'archer'),
    U('victor', '維克多', 'str', [34, 68, 94, 62], [['fi1', '火球術'], ['th1', '雷擊術'], ['sl1', '時緩術'], ['cf1', '幻惑']], 'rune', 'strategist'),
    U('liun', '琉恩', 'cav', [74, 60, 62, 96], [['ch2', '疾風俯衝'], ['pi1', '風槍'], ['st4', '斷羽'], ['be3', '乘風']], 'wingb', 'evade'),
    U('tor', '拓爾', 'gen', [94, 62, 36, 82], [['be2', '化身・狼'], ['st5', '撕咬'], ['sw1', '爪擊亂舞'], ['ro1', '狼嚎']], 'yong', 'fury'),
    U('shiko', '希珂', 'gen', [74, 56, 70, 98], [['st4', '暗殺'], ['be3', '豹步'], ['st2', '破甲刃'], ['cf1', '煙霧彈']], 'wingb', 'crit'),
    U('balthar', '巴爾薩', 'gen', [88, 86, 88, 50], [['be2', '化龍'], ['fi1', '龍息'], ['gu2', '古岩之鱗'], ['ro1', '龍吼']], 'chang', 'iron', { tp: 1.15 }),
    U('ashlyn', '艾希琳', 'str', [44, 62, 86, 80], [['he1', '生命之歌'], ['ra2', '風之歌'], ['sl2', '荊棘纏繞'], ['cf1', '迷霧']], 'grove', 'regen'),
    U('valen', '瓦倫', 'cav', [92, 86, 70, 82], [['st4', '黑刃'], ['ch1', '黑騎突擊'], ['pi2', '貫甲槍'], ['be1', '戰意']], 'tongyu', 'execute', { tp: 1.1 }),
    U('sefran', '賽弗朗', 'gen', [98, 98, 90, 80], [['st4', '黑曜斬'], ['sw2', '帝王劍舞'], ['ro2', '王威'], ['be1', '絕對意志']], 'empire', 'press', { side: 'enemy', tp: 1.4 }),
    U('igris', '伊格莉絲', 'str', [40, 80, 99, 76], [['fi2', '星蝕'], ['th2', '紅雷'], ['sl2', '詛咒'], ['cf1', '魅惑']], 'rune', 'strategist', { side: 'enemy', tp: 1.2 }),
    U('gorm', '戈姆', 'gen', [92, 82, 50, 62], [['st2', '碎骨斧'], ['sw2', '血旋風'], ['be2', '屠戮'], ['ro2', '恐嚇']], 'empire', 'drain', { side: 'enemy', tp: 1.2 }),
  ];
  // ─── 雜兵（帝國軍）───
  var IMP = { expr: 'frown', skin: '#e0bc98', main: '#5a2e2e', sub: '#7a4a3a', metal: '#5e5a5e', pants: '#3a3034', boots: '#3a3236' };
  function G(id, name, type, st, moves, tb, ts, lk, o) { O.UNITS.push(Object.assign({ id: id, name: name, type: type, str: st[0], lead: st[1], int: st[2], agi: st[3], moves: moves, tb: tb, ts: ts, tp: .54, side: 'enemy', look: Object.assign({ sex: 'M' }, IMP, lk) }, o || {})); }
  G('imp_spear', '帝國槍兵', 'gen', [62, 56, 30, 58], [['pi1', '突刺'], ['st1', '重擊'], ['gu1', '列陣'], ['be1', '衝殺']], 'bi', 'counter', { hairStyle: 'helm', armor: 'plate', weapon: 'spear', shield: '#4a2a2a' });
  G('imp_sword', '帝國劍兵', 'gen', [66, 52, 30, 62], [['st2', '破甲斬'], ['st1', '重擊'], ['be1', '衝殺'], ['sw1', '橫掃']], 'yong', 'drain', { hairStyle: 'helm', armor: 'plate', weapon: 'sword' });
  G('imp_bow', '帝國弓兵', 'bow', [60, 50, 34, 62], [['vo1', '齊射'], ['sn1', '狙擊'], ['vo3', '牽制'], ['be3', '疾行']], 'gong', 'first', { hairStyle: 'hood', hood: '#4a2a2a', armor: 'leather', weapon: 'bow' }, { tp: .5 });
  G('imp_cav', '帝國騎兵', 'cav', [66, 54, 30, 72], [['ch1', '衝鋒'], ['pi1', '騎槍'], ['st1', '重擊'], ['be3', '奔馳']], 'qi', 'rush', { hairStyle: 'helm', armor: 'plate', weapon: 'lance', mount: 'horse', horse: '#4a3e36', mane: '#2a2220', barding: '#5a2e2e' });
  G('imp_mage', '帝國術士', 'str', [30, 54, 72, 58], [['fi1', '火球'], ['th1', '落雷'], ['sl2', '虛弱咒'], ['he1', '治療']], 'rune', 'strategist', { hairStyle: 'hood', hood: '#3a2a3a', main: '#3a2a3a', sub: '#6a3a3a', armor: 'robe', weapon: 'tome', cover: '#2a1e24', orb: '#9a5a5a' }, { tp: .5 });
  G('imp_heavy', '帝國重甲兵', 'gen', [70, 72, 26, 44], [['gu2', '鐵壁'], ['st3', '盾擊'], ['ta1', '挑釁'], ['st1', '重擊']], 'bi', 'iron', { hairStyle: 'helm', armor: 'plate', weapon: 'greatsword', shield: '#3a2a2a', main: '#3a3a40', metal: '#5a5a62' });
  G('imp_dark', '黑騎士團', 'cav', [76, 64, 40, 74], [['st4', '黑刃'], ['ch2', '黑騎衝鋒'], ['pi1', '騎槍'], ['be1', '戰意']], 'qi', 'execute', { hairStyle: 'helm', armor: 'plate', main: '#2e2e36', metal: '#4a4a54', weapon: 'sword', cape: '#3a2430', mount: 'horse', horse: '#2a2626', mane: '#1a1616', barding: '#3a2430' });
  G('imp_hunter', '帝國獵兵', 'bow', [66, 52, 40, 72], [['sn1', '狙射'], ['vo3', '亂箭'], ['sn2', '穿心箭'], ['be3', '疾行']], 'gong', 'first', { hairStyle: 'hood', hood: '#3a3a2a', main: '#4a4a3a', armor: 'leather', weapon: 'bow', scarf: '#5a3a2a' }, { tp: .52 });
  G('morg', '莫格', 'gen', [90, 70, 30, 60], [['st5', '飲血斬'], ['sw2', '鬥技亂舞'], ['ro2', '威嚇'], ['be2', '狂怒']], 'empire', 'drain', { hairStyle: 'bald', beard: '#3a2a20', skin: '#b08060', main: '#5a3a2a', armor: 'bare', belt: '#3a2a1a', weapon: 'greatsword', scarf: '#7a2a2a' }, { tp: .9 });
  G('raska', '拉斯卡', 'cav', [82, 72, 46, 84], [['ch2', '獵犬衝鋒'], ['st4', '斬首'], ['pi2', '穿陣刺'], ['be3', '追獵']], 'empire', 'rush', { hairStyle: 'short', hair: '#6a5a4a', main: '#4a3a2e', armor: 'leather', weapon: 'lance', cape: '#5a3a2a', mount: 'horse', horse: '#5a4a3a', mane: '#3a2a20' }, { tp: .9 });
  G('zhal', '札爾', 'gen', [86, 84, 50, 60], [['pi2', '屠龍槍'], ['gu2', '結陣'], ['st3', '震擊'], ['ro1', '怒喝']], 'empire', 'iron', { hairStyle: 'helmPlume', plume: '#8a7a5a', beard: '#5a4a3a', main: '#4a4038', metal: '#6a6058', armor: 'plate', weapon: 'spear', cape: '#4a3a2a', shield: '#4a3a2a' }, { tp: .95 });
  G('velka', '薇爾卡', 'str', [40, 72, 90, 66], [['th2', '骨雷'], ['fi2', '屍霧'], ['sl2', '凋零'], ['he1', '黑癒']], 'rune', 'strategist', { sex: 'F', hairStyle: 'hood', hood: '#2a2a2e', main: '#2e2a30', sub: '#5a4a5a', armor: 'robe', weapon: 'staff', gem: '#8a9a7a' }, { tp: .95 });
  G('brand', '布蘭德', 'str', [44, 70, 84, 62], [['fi1', '焚林術'], ['fi2', '烈焰風暴'], ['th1', '火雷'], ['sl2', '灼熱詛咒']], 'empire', 'strategist', { hairStyle: 'short', hair: '#8a3a26', beard: '#6a2a1e', main: '#4a2222', sub: '#8a4a2a', armor: 'robe', weapon: 'staff', gem: '#d0803a', cape: '#3a1a1a' }, { tp: .8 });
  G('kassel', '卡賽爾', 'bow', [72, 70, 50, 82], [['sn2', '穿羽箭'], ['vo2', '獵網齊射'], ['sn1', '狙擊'], ['be3', '追獵']], 'empire', 'first', { hairStyle: 'short', hair: '#c8c4b8', beard: '#a8a49a', main: '#3a3e44', sub: '#6a5a4a', armor: 'leather', weapon: 'bow', cape: '#5a4a3a', feather: '#c4c0b2', scarf: '#6a5a4a' }, { tp: .85 });
  G('drass', '德拉斯', 'gen', [88, 80, 38, 56], [['st3', '裂空斧'], ['sw2', '旋風斬'], ['gu2', '鋼鐵壁'], ['ro1', '怒吼']], 'empire', 'fury', { hairStyle: 'helmPlume', plume: '#4a4a54', beard: '#3a3028', main: '#3a3a42', metal: '#5a5a64', armor: 'plate', weapon: 'axe', cape: '#3a2a2e' }, { tp: .85 });
  G('hek', '赫克百夫長', 'gen', [80, 72, 40, 64], [['st2', '碎甲斧'], ['sw2', '旋風斬'], ['be2', '狂怒'], ['ro1', '怒吼']], 'empire', 'fury', { hairStyle: 'helmPlume', plume: '#7a2a2a', beard: '#4a3428', armor: 'plate', weapon: 'axe', cape: '#4a2424' }, { tp: .85 });
})();
