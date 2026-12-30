// 晨曦誓約：原創奇幻戰棋（引擎取自群雄戰記）。在格子地圖上移動武將，接戰時進入「名將對決」式的自動交戰。
// 交戰：攻擊者＋相鄰的同伴（最多 2 人） vs 防守者＋相鄰的同伴；地形取防守者所在格。兵力在地圖上延續。
(function () {
  'use strict';
  var S = window.Sango, SL = S.SLG = {};
  function Du() { return S.Duel; }
  function $(id) { return document.getElementById(id); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, SL.fast ? 0 : ms); }); }
  var TW = 40, MW = 24, MH = 13;

  // ════════════════ 地形 ════════════════
  var A1 = { gen: 1, cav: 1, bow: 1, str: 1 };
  var TILES = {
    '.': { n: '平原', cost: A1, terr: 'plain', def: 0 },
    'r': { n: '道路', cost: A1, terr: 'plain', def: 0 },
    'f': { n: '森林', cost: { gen: 2, cav: 3, bow: 2, str: 2 }, terr: 'forest', def: 1 },
    'h': { n: '山丘', cost: { gen: 3, cav: 4, bow: 3, str: 3 }, terr: 'hill', def: 1 },
    'M': { n: '高山', cost: null, def: 0 },
    '~': { n: '河川', cost: null, def: 0 },
    's': { n: '淺灘', cost: { gen: 3, cav: 3, bow: 3, str: 3 }, terr: 'river', def: 0 },
    '=': { n: '橋', cost: A1, terr: 'river', def: 0 },
    '#': { n: '城牆', cost: null, def: 0 },
    '_': { n: '城內', cost: A1, terr: 'city', def: 1 },
    'C': { n: '城門', cost: A1, terr: 'city', def: 2, heal: .2 },
    'F': { n: '營寨', cost: A1, terr: 'city', def: 2, heal: .15 },
    'V': { n: '村莊', cost: A1, terr: 'plain', def: 0 },
    'o': { n: '雲海', cost: null, def: 0 },
    '*': { n: '雪地', cost: { gen: 2, cav: 3, bow: 2, str: 2 }, terr: 'snow', def: 0 },
  };
  var MOV = { gen: 5, cav: 7, bow: 5, str: 4 };
  var RANGE = { gen: [1, 1], cav: [1, 1], bow: [1, 2], str: [1, 2] };
  var TNAME = { gen: '步兵', cav: '騎兵', bow: '弓兵', str: '術士' }, LORD = 'tia', LORDN = '緹雅';
  var ITEMS = { yao: { n: '傷藥', heal: .4, d: '回復 40% HP' }, liang: { n: '乾糧', heal: 1, mp: .3, d: 'HP 全滿，MP 回復 30%' }, mana: { n: '魔力藥水', mp: .6, d: '回復 60% MP' } };
  var GROW = { gen: { str: .7, lead: .5, int: .2, agi: .4 }, cav: { str: .7, lead: .4, int: .2, agi: .6 }, bow: { str: .6, lead: .4, int: .3, agi: .5 }, str: { str: .2, lead: .45, int: .8, agi: .4 } };

  var GEN = {};
  function baseDef(id) { if (GEN[id]) return Object.assign({ id: id }, GEN[id]); var g = Du().GENS.filter(function (x) { return x.id === id; })[0]; if (!g) throw new Error('沒有這位武將：' + id); return g; }
  // 沒有等級：我方用名冊裡的 8 項數值；敵方用「強度」lv 從基本能力推算
  var GR = function () { return window.Oath.G; };
  function enemyG(id, lv) {
    var b = baseDef(id), g = Object.assign({}, b);
    g.tp = b.tp || 1;
    var auto = Math.floor((lv - 1) * .9);
    ['str', 'lead', 'int', 'agi'].forEach(function (k) { g[k] = Math.min(110, b[k] + (k === 'agi' ? auto >> 1 : auto)); });
    var s8 = GR().base8(g, Du().troops(g) * (1 + .04 * (lv - 1)));
    return GR().apply(g, s8, GR().startWp(b, lv));
  }
  function makeG(id, lv, r) {
    if (!r) return enemyG(id, lv);
    var b = baseDef(id), g = Object.assign({}, b); g.tp = b.tp || 1;
    return GR().apply(g, r.s8, r.wp);
  }
  function maxOf(u) { return Math.round(u.g.hpv); }
  function unlocked(r, id) { var b = baseDef(r.id), i = b.moves.indexOf(id); return i < 0 || GR().moveReq(b, i) <= r.wp; }

  // ════════════════ 章節 ════════════════
  var NAR = '　';
  var CH = [
    {
      name: '第一章　王都陷落', night: true, rreinf: { from: 5, chance: .2, max: 1 }, obj: { type: 'boss', boss: 'boss', txt: '擊破把守東門的赫克百夫長' },
      map: [
        '########################',
        '#F___#_____V____#______#',
        '#____#_###______#_ff___#',
        '#_ff___###__ff_____ff__#',
        '#_ff_#______ff__#______#',
        '##_###__V_______###__###',
        '#______~~=~~______rrrrrC',
        '##_###__________###__###',
        '#____#__##__ff__#______#',
        '#_ff_#__##__ff__#__V___#',
        '#____#__________#______#',
        '#F___#___V______F______#',
        '########################',
      ],
      deploy: [[2, 10], [1, 9], [1, 11]],
      enemies: [
        { id: 'imp_spear', x: 7, y: 9, lv: 1 }, { id: 'imp_sword', x: 7, y: 3, lv: 1 }, { id: 'imp_bow', x: 10, y: 10, lv: 1 },
        { id: 'imp_spear', x: 13, y: 6, lv: 2 }, { id: 'imp_cav', x: 14, y: 2, lv: 2 }, { id: 'imp_sword', x: 14, y: 10, lv: 2 },
        { id: 'banks', x: 12, y: 8, lv: 3, ai: 'wait' },
        { id: 'imp_mage', x: 19, y: 3, lv: 2, ai: 'wait' }, { id: 'imp_bow', x: 20, y: 9, lv: 2, ai: 'wait' }, { id: 'imp_spear', x: 21, y: 5, lv: 3, ai: 'guard' }, { id: 'imp_spear', x: 21, y: 7, lv: 3, ai: 'guard' },
        { id: 'hek', x: 22, y: 6, lv: 5, boss: 1, ai: 'guard', uid: 'boss' },
      ],
      visit: [
        { x: 11, y: 1, style: 'home', item: 'yao', say: [['老婦人', '王女殿下……！這是我家裡的傷藥，請帶著，一定要活下去。']] },
        { x: 8, y: 5, style: 'shop', item: 'mana', say: [['藥草店老闆', '帝國兵把店砸了，只剩這瓶魔力藥水……殿下，拿去吧！']] },
        { x: 19, y: 9, style: 'inn', item: 'liang', say: [['守門老兵', '殿下，我腿傷了跑不動。這袋乾糧請帶走，東門外還有很長的路。']] },
        { x: 9, y: 11, style: 'blue', item: 'yao', say: [['孩子', '米蕾姊姊！地窖裡的大家都平安喔，這個給妳！'], ['米蕾', '太好了……謝謝你，要躲好喔。']] },
      ],
      talk: [{ a: 'tia', b: 'banks', say: [['班克斯', '喲，這不是賞金最高的王女嗎？帝國出一百枚金幣買妳的人頭。'], ['緹雅', '我付你三百。'], ['班克斯', '……妳現在連一枚都拿不出來吧？'], ['緹雅', '等我奪回王國，加倍奉還。我說到做到。'], ['班克斯', '先欠著啊？哈！有意思，這筆生意我接了，老闆！'], [NAR, '【班克斯】加入了！']] }],
      turn: {
        2: [{ joinUnit: { id: 'rowan', x: 2, y: 1, lv: 2 } }, { say: [['羅文', '喂——！那邊的是王女殿下嗎？我是邊境來送馬的羅文！'], ['緹雅', '送馬？現在？'], ['羅文', '馬廄被燒了，栗子說要跟你們走！啊，栗子是我的馬。別看牠這樣，跑起來比誰都快！'], ['葛雷翰', '……多一把槍總是好的。小子，跟上。'], [NAR, '【羅文】加入了！騎兵移動力高，但在城裡的窄巷要小心被包圍。']] }],
        4: [{ spawn: [{ id: 'imp_spear', x: 22, y: 1, lv: 3 }, { id: 'imp_bow', x: 22, y: 11, lv: 3 }] }, { say: [['赫克', '王女就在城裡！增援部隊，給我搜！']] }],
      },
      intro: [
        [NAR, '艾爾瓦王都，深夜。'],
        [NAR, '城門被不知名的符文兵器轟開，黑曜帝國的軍隊湧進了沉睡的城市。'],
        ['葛雷翰', '殿下，國王陛下有令：無論如何都要帶您出城。東門是唯一的生路。'],
        ['緹雅', '父王他……'],
        ['緹雅', '……不，現在不是哭的時候。米蕾，跟緊我。'],
        ['米蕾', '是、是的！我、我會治好大家的！'],
        ['葛雷翰', '東門由帝國的百夫長赫克把守。擊倒他，我們就能衝出去。'],
        [NAR, '【玩法】點選角色會顯示可移動的範圍，移動後可以「攻擊」相鄰（弓兵、術士可隔一格）的敵人。點敵人可以看它的攻擊範圍。'],
        [NAR, '【交戰】雙方進入自動交戰；站在攻擊者、防守者旁邊的同伴（各最多兩人）也會一起參戰。站位很重要！'],
        [NAR, '【勝利條件】擊破赫克百夫長。緹雅被擊破就會失敗。路邊的民家可以「拜訪」。'],
      ],
      outro: [
        [NAR, '赫克倒下，東門大開。一行人衝出城外，奔進黑暗的森林。'],
        ['羅文', '呼……呼……總算出來了！栗子，你真是好樣的！'],
        ['班克斯', '老闆，記得啊，三百枚金幣。'],
        ['葛雷翰', '往東走，越過森林就是邊境的要塞。在那裡可以重整旗鼓。'],
        [NAR, '緹雅回頭望向燃燒的王都。火光映在她手背的印記上，印記微微發亮。'],
        ['緹雅', '……我一定會回來。我發誓。'],
        [NAR, '《晨曦誓約》第一章　完。（第二章製作中）'],
      ],
      boss: { hek: '王女就在這裡！抓住她，皇帝陛下重重有賞！', banks: '嘿，別怪我，我只是收錢辦事。' },
    },
  ];
  CH.push.apply(CH, CH2()); CH.push.apply(CH, CH3()); CH.push.apply(CH, CH4());
  function CH2() { return [
    {
      name: '第二章　邊境之森', burn: true, obj: { type: 'seize', at: [22, 6], txt: '緹雅抵達邊境要塞的城門並「佔領」' },
      map: [
        'fff.ffff.hh~~..hhh....#_',
        'ff..fff....~~.F...hh..#_',
        'f...ff..V..ss......f..#_',
        '..ff...ff..~~..ff.....#_',
        '.fff..ffff.~~.fff..hh.#_',
        '..f...ff...~~...f...rr#_',
        'rrrrrrrrrrr==rrrrrrrrrC_',
        '..ff..f....~~...f...rr#_',
        '.fff...ff..~~.ff...hh.#_',
        'ff...f.fff.~~..ff..F..#_',
        'f..ff......ss....fff..#_',
        'ff..fff..f.~~.hh......#_',
        'fffff..ff..~~..hhh..ff#_',
      ],
      deploy: [[1, 6], [0, 5], [0, 7], [2, 5], [2, 7]],
      enemies: [
        { id: 'imp_sword', x: 7, y: 3, lv: 2, pers: 'reckless' }, { id: 'imp_spear', x: 8, y: 8, lv: 2 }, { id: 'imp_bow', x: 9, y: 4, lv: 2 }, { id: 'imp_mage', x: 9, y: 10, lv: 2, ai: 'wait' },
        { id: 'imp_spear', x: 13, y: 6, lv: 3, ai: 'guard', pers: 'cautious' }, { id: 'imp_bow', x: 14, y: 4, lv: 3 }, { id: 'imp_sword', x: 14, y: 8, lv: 3 },
        { id: 'imp_cav', x: 16, y: 2, lv: 3, ai: 'wait', pers: 'hunter', iq: 3 }, { id: 'imp_cav', x: 16, y: 10, lv: 3, ai: 'wait', pers: 'reckless' },
        { id: 'imp_mage', x: 18, y: 5, lv: 4, ai: 'wait' }, { id: 'imp_bow', x: 19, y: 8, lv: 4, ai: 'wait' },
        { id: 'imp_spear', x: 20, y: 5, lv: 4, ai: 'guard' }, { id: 'imp_spear', x: 20, y: 7, lv: 4, ai: 'guard' },
        { id: 'brand', x: 21, y: 6, lv: 6, boss: 1, ai: 'guard', uid: 'boss', pers: 'tactician', iq: 3 },
      ],
      // 增援：帝國營寨每隔幾回合出兵；我方站在營寨上就能截斷
      reinf: [
        { at: [14, 1], from: 3, every: 3, max: 2, units: ['imp_sword', 'imp_bow'], lv: 4 },
        { at: [19, 9], from: 4, every: 3, max: 2, units: ['imp_spear', 'imp_cav'], lv: 4 },
      ],
      visit: [
        { x: 8, y: 2, style: 'home', join: { id: 'isaac', lv: 3 }, say: [['伊薩克', '……別過來。我只是個獵人。'], ['緹雅', '我們不是帝國的人。森林在燒，你得跟我們走。'], ['伊薩克', '帝國……'], ['伊薩克', '下令燒林的是那個紅髮的術士吧。我跟他有帳要算。我的弓借妳，王女。']] },
      ],
      boss: { brand: '燒吧，燒吧！把這片礙事的森林連同王女一起燒成灰！' },
      turn: {
        3: [{ joinUnit: { id: 'ashlyn', x: 3, y: 12, lv: 3 } }, { say: [['艾希琳', '……人類的戰爭，長老說不准插手。'], ['艾希琳', '可是，他們在燒樹。三百年的樹，一棵一棵地哭。'], ['緹雅', '妳是……森精？'], ['艾希琳', '我叫艾希琳。我不是來幫妳的，是來救森林的。……只是剛好方向一樣。']] }],
        5: [{ spawn: [{ id: 'imp_cav', x: 18, y: 0, lv: 4, pers: 'hunter' }, { id: 'imp_cav', x: 18, y: 12, lv: 4, pers: 'reckless' }] }, { say: [['布蘭德', '騎兵隊，從兩翼包抄！別讓他們靠近要塞！']] }],
      },
      intro: [
        [NAR, '逃出王都後的第三天清晨。艾爾瓦東方，邊境之森。'],
        ['葛雷翰', '穿過這片森林，就是東境要塞。守將是陛下的老友，一定會收留我們。'],
        ['羅文', '……葛雷翰大叔，那邊的天空怎麼是紅的？'],
        [NAR, '濃煙從森林西側升起。帝國軍放火燒林，要把逃亡的王女逼出來。'],
        ['米蕾', '要塞的城牆上……掛的是帝國的旗子！'],
        ['葛雷翰', '……要塞已經被拿下了。可惡，晚了一步。'],
        ['緹雅', '那就奪回來。我們沒有退路了——後面是火，前面是要塞。'],
        [NAR, '【勝利條件】緹雅走到東邊要塞的城門（發光的格子），選「佔領」。'],
        [NAR, '【提示】北邊的獵人小屋可以拜訪。河上有木橋，南北兩處淺灘也能涉水，但走得很慢。'],
      ],
      outro: [
        [NAR, '布蘭德的火焰熄滅，要塞城門上的帝國旗被扯了下來。'],
        ['伊薩克', '……結束了。燒林的人，倒下了。'],
        ['艾希琳', '火也滅了。樹會再長出來的，只是要很久。'],
        ['緹雅', '艾希琳，謝謝妳。……妳要回森林了嗎？'],
        ['艾希琳', '……長老一定會罵我。反正都要被罵，就多看一點人類的事吧。'],
        ['葛雷翰', '要塞的守將……不在這裡。地牢裡只找到這個。'],
        [NAR, '一封沾血的信。上面只寫著一句話：「北方的羽族，還記得天空的誓約。」'],
        ['緹雅', '羽族……北方的山。下一步，就往那裡去。'],
      ],
    },
  ]; }
  function CH3() { return [
    {
      name: '第三章　羽翼之峰', obj: { type: 'boss', boss: 'boss', txt: '擊破獵羽隊長卡賽爾' },
      map: [
        'MMMMMMMMhh***MMMMMhhMMMM',
        'MMM***ff***rrrr**hh*F*MM',
        'MM**f***rrr*V*rr*****r*M',
        'M**ff**rr**hh**rr**hh*rM',
        'M*****rr**ff**hhrr****rM',
        '**hh*rr****ff***rrrrrrrM',
        '***~~~=~~~~~~~=~~~~s***M',
        '**rrrr****ff****rr*hh**M',
        '*rr*****hh****ff****F**M',
        'rr**ff*****V****hh*****M',
        '*r**fff***hh***ff***hh*M',
        '**F**f*****ff*****MMMMMM',
        'MMMMMM**hhMMMMMMMMMMMMMM',
      ],
      deploy: [[0, 9], [1, 9], [1, 10], [2, 8], [1, 8], [0, 10]],
      rreinf: { from: 4, chance: .3, max: 2 },
      enemies: [
        { id: 'imp_spear', x: 5, y: 4, lv: 4 }, { id: 'imp_bow', x: 8, y: 2, lv: 4 }, { id: 'imp_sword', x: 4, y: 7, lv: 4, pers: 'reckless' },
        { id: 'imp_mage', x: 10, y: 8, lv: 4, ai: 'wait' }, { id: 'imp_cav', x: 9, y: 9, lv: 4, pers: 'hunter' },
        { id: 'imp_spear', x: 14, y: 6, lv: 5, ai: 'guard', pers: 'cautious' }, { id: 'imp_bow', x: 13, y: 3, lv: 5 }, { id: 'imp_spear', x: 12, y: 3, lv: 5, ai: 'guard' },
        { id: 'imp_sword', x: 16, y: 5, lv: 5 }, { id: 'imp_cav', x: 18, y: 4, lv: 5, ai: 'wait', pers: 'hunter', iq: 3 },
        { id: 'imp_mage', x: 19, y: 2, lv: 5, ai: 'wait' }, { id: 'imp_spear', x: 20, y: 3, lv: 5, ai: 'guard' }, { id: 'imp_bow', x: 22, y: 4, lv: 5, ai: 'guard' },
        { id: 'kassel', x: 21, y: 2, lv: 7, boss: 1, ai: 'guard', uid: 'boss', pers: 'hunter', iq: 3 },
      ],
      reinf: [{ at: [20, 8], from: 3, every: 3, max: 2, units: ['imp_sword', 'imp_bow'], lv: 5 }],
      visit: [
        { x: 12, y: 2, style: 'blue', join: { id: 'liun', lv: 4 }, say: [['琉恩', '……人類。又是人類。要殺就殺，羽族不會求饒。'], ['緹雅', '我不是來殺你的。籠子的鎖，我已經打開了。'], ['琉恩', '……為什麼？'], ['緹雅', '因為帝國奪走了我的國家。我知道被關起來、被追著跑是什麼感覺。'], ['琉恩', '……哼。我不相信人類。但我更想親手把那個獵羽的傢伙射下來。'], ['琉恩', '借妳的路走一段。別誤會，只是一段。']] },
        { x: 11, y: 9, style: 'home', item: 'mana', say: [['山村老人', '羽族的孩子被抓走好幾個了……我們只能躲著。這瓶藥，給你們。']] },
      ],
      boss: { kassel: '王女？無所謂。我只對羽毛有興趣——妳身邊那隻小鳥，我要定了。' },
      turn: {
        2: [{ joinUnit: { id: 'sila', x: 0, y: 5, lv: 5 } }, { say: [['席菈', '灰爪，降落——！'], ['羅文', '……席菈？！妳怎麼會在這裡！'], ['席菈', '囉嗦。帝國要我的部隊去獵羽族，我拒絕了，現在是逃兵。'], ['席菈', '卡賽爾那傢伙在山頂上。他手上的弓，射下過我三個同伴。'], ['緹雅', '和我們一起走吧。'], ['席菈', '……先說好，我記帳的。救命之恩，一筆一筆算。']] }],
        5: [{ spawn: [{ id: 'imp_cav', x: 17, y: 11, lv: 5, pers: 'hunter' }, { id: 'imp_bow', x: 10, y: 0, lv: 5 }] }, { say: [['卡賽爾', '別讓他們把籠子裡的貨帶走。包圍！']] }],
      },
      intro: [
        [NAR, '王都陷落後的第十天。艾爾瓦北方，羽翼之峰的山口。'],
        ['葛雷翰', '過了這座山，就是羽族的領地。信上說的「天空的誓約」，也許就在那裡。'],
        ['伊薩克', '……雪地上有腳印，還有羽毛。很多羽毛。'],
        ['艾希琳', '風在哭。山上有人被關起來了。'],
        [NAR, '帝國的「獵羽隊」佔據了山口。他們把抓到的羽族關進籠子，要送往南方的星脈熔爐。'],
        ['緹雅', '不能讓他們把人帶走。……要突破山口，也得先打倒那些獵人。'],
        [NAR, '【勝利條件】擊破山頂的獵羽隊長卡賽爾。緹雅被擊破就會失敗。'],
        [NAR, '【提示】雪地走起來很慢，盡量走山道。北邊有關著羽族的籠子（可以拜訪），山腳的村子也能拜訪。帝國的營寨會派增援，山裡也可能冒出零星的援軍。'],
      ],
      outro: [
        [NAR, '卡賽爾的弓斷成兩截，掉進雪裡。山口的帝國旗被風捲走。'],
        ['琉恩', '……射下來了。'],
        ['席菈', '我的三個同伴，算是有人替他們討回來了。'],
        ['緹雅', '琉恩，接下來你要回族裡吧？'],
        ['琉恩', '族裡的長老不會讓人類上山的。……不過，我可以帶路到雲門。剩下的，你們自己去說。'],
        [NAR, '雲門之後，是羽族的天空城。那裡藏著三百年前，人類與羽族立下的誓約。'],
        ['緹雅', '……晨曦誓約。手背上的印記，又在發燙了。'],
      ],
    },
  ]; }
  function CH4() { return [
    {
      name: '第四章　雲門之戰', obj: { type: 'defend', gate: [2, 6], turns: 8, txt: '守住雲門 8 回合（敵人踏上雲門就失敗）' },
      map: [
        'oooooooooooooooooooooooo',
        'oo#____f___oooooooo...oo',
        'oo#_V____f._rrrrrrr..F.o',
        'oo#___ff____ooooooo....o',
        'oo#_____hh__oooooooo..oo',
        'oo#___V_____ooooooo...oo',
        'ooC_____f___rrrrrrr..F.o',
        'oo#__f______ooooooo...oo',
        'oo#____hh___oooooooo..oo',
        'oo#__V___f__ooooooo....o',
        'oo#_______._rrrrrrr..F.o',
        'oo#__ff_____ooooooo...oo',
        'oooooooooooooooooooooooo',
      ],
      deploy: [[4, 6], [3, 5], [3, 7], [4, 4], [4, 8], [5, 6], [3, 3]],
      rreinf: false,
      enemies: [
        { id: 'imp_sword', x: 20, y: 1, lv: 5, pers: 'reckless' }, { id: 'imp_spear', x: 19, y: 3, lv: 5 }, { id: 'imp_cav', x: 20, y: 5, lv: 5, pers: 'hunter' },
        { id: 'imp_spear', x: 20, y: 7, lv: 5 }, { id: 'imp_sword', x: 19, y: 9, lv: 5 }, { id: 'imp_cav', x: 20, y: 11, lv: 5, pers: 'reckless' },
        { id: 'imp_bow', x: 22, y: 3, lv: 5 }, { id: 'imp_bow', x: 22, y: 9, lv: 5 }, { id: 'imp_mage', x: 21, y: 4, lv: 5, ai: 'wait' }, { id: 'imp_mage', x: 21, y: 8, lv: 5, ai: 'wait' },
        { id: 'drass', x: 22, y: 6, lv: 7, boss: 1, ai: 'wait', uid: 'boss', pers: 'reckless', iq: 3 },
      ],
      reinf: [
        { at: [21, 2], from: 2, every: 2, max: 2, units: ['imp_sword', 'imp_bow'], lv: 5 },
        { at: [21, 6], from: 3, every: 2, max: 2, units: ['imp_spear', 'imp_cav'], lv: 5 },
        { at: [21, 10], from: 2, every: 2, max: 2, units: ['imp_sword', 'imp_mage'], lv: 5 },
      ],
      visit: [
        { x: 4, y: 2, style: 'blue', join: { id: 'victor', lv: 5 }, say: [['維克多', '啊……人類的軍隊？不，不對，帝國不會帶著羽族的孩子一起走。'], ['琉恩', '他是熔爐那邊逃出來的人。長老收留了他。'], ['維克多', '維克多，前帝國星脈熔爐研究員。……也是幫兇。'], ['緹雅', '熔爐裡燒的是什麼？'], ['維克多', '羽族。活生生的羽族。'], ['維克多', '我知道熔爐的構造、知道帝國的祕密。……讓我跟你們走吧。總得做點什麼，才能晚上睡得著。']] },
        { x: 6, y: 5, style: 'shop', item: 'liang', say: [['羽族商人', '人類……算了，你們在守雲門，就是朋友。這袋雲麥麵包拿去！']] },
        { x: 5, y: 9, style: 'home', item: 'yao', say: [['羽族孩子', '姊姊，你們會把壞人趕走嗎？這是媽媽做的藥膏！']] },
      ],
      boss: { drass: '雲門後面就是天空城？很好。把礙事的全砍了，羽族一個都別放跑！' },
      turn: {
        2: [{ say: [['瓦倫', '（飛空船上）……德拉斯，命令是「帶回羽族」，不是屠城。'], ['德拉斯', '黑騎士大人管好您的劍就行了。這裡的仗，我來打。'], ['緹雅', '……那是瓦倫。攻破王都的黑騎士。']] }],
        4: [{ spawn: [{ id: 'imp_cav', x: 21, y: 1, lv: 6, pers: 'hunter' }, { id: 'imp_cav', x: 21, y: 11, lv: 6, pers: 'reckless' }] }, { say: [['德拉斯', '第二艘船靠岸！全軍，過橋！']] }],
        6: [{ say: [['瓦倫', '……'], ['瓦倫', '（為什麼那個王女，要為了羽族拚命？）']] }],
      },
      intro: [
        [NAR, '琉恩帶著一行人穿過雲層，來到浮在雲海上的羽族天空城。'],
        ['琉恩', '這裡就是雲門。門後面是長老們住的神殿。……人類，這是第一次有人類站在這裡。'],
        ['羽族長老', '王女，你們的來意我知道了。但「天空的誓約」，不是說給就給的東西。'],
        [NAR, '話還沒說完，東方的雲層被撕開。三艘帝國的飛空船靠上了天空城的碼頭。'],
        ['席菈', '是帝國的空運艦隊……他們跟著我們上來了！'],
        ['羽族長老', '……雲門若被攻破，神殿裡的孩子們就逃不掉了。'],
        ['緹雅', '那就由我們來守。長老，請相信我們一次。'],
        [NAR, '【勝利條件】守住雲門（西邊城牆上發光的門）8 回合。敵人踏上雲門、或緹雅被擊破就會失敗。'],
        [NAR, '【提示】敵人只能走三座天橋過來，在橋頭擋住最有利。城裡的三棟房子可以拜訪。碼頭每隔兩回合會再放下援兵。'],
      ],
      outro: [
        [NAR, '第八回合，羽族的戰士從神殿飛出，帝國的飛空船一艘接一艘退回雲層。'],
        ['德拉斯', '撤退……？不，是黑騎士下的命令。可惡！'],
        ['羽族長老', '……人類的王女，你守住了我們的孩子。'],
        ['羽族長老', '三百年前，人類的王與羽族的女王在這扇門前立誓：「當黑夜吞沒大地，晨曦會從誓約之手升起。」'],
        ['緹雅', '晨曦誓約……手背上的這個印記，就是它嗎？'],
        ['羽族長老', '誓約有三把鑰匙。羽族的那一把，從今天起交給你。另外兩把，在狼族的荒原和龍的山脈。'],
        ['維克多', '……而帝國的熔爐，正需要這三族的力量。我們得比皇帝先找到它們。'],
      ],
    },
  ]; }
  var DEATH = {
    graham: '殿下……請……活下去……', mire: '對不起……我……治不好自己……', rowan: '栗子……快跑……', banks: '哈……這下……收不到錢了……', isaac: '……還沒……射中他……', ashlyn: '森林……對不起……', sila: '灰爪……對不起……飛不動了……', liun: '天空……好遠……', victor: '……這樣……算是贖罪了嗎……',
  };

  // ════════════════ 存檔 ════════════════
  var KEY = 'oath-slg2', SUS = 'oath-slg2-sus';
  var SV = null, M = null;
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不下就算了 */ } }
  function newSave(mode) {
    return { ch: 0, mode: mode, anim: true, speed: 2, roster: [rosterEntry('tia', 1), rosterEntry('graham', 2), rosterEntry('mire', 1)] };
  }
  function rosterEntry(id, lv) {
    var g = enemyG(id, lv || 1), s8 = {}; GR().STATS.forEach(function (st) { s8[st[0]] = g.hpv && st[0] === 'hp' ? Math.round(g.hpv) : ({ mp: g.mpMax, pow: g.str, mag: g.int, skl: g.skl, spd: g.agi, def: g.lead, res: g.res })[st[0]]; });
    return { id: id, s8: s8, base: Object.assign({}, s8), gp: {}, gn: {}, wp: g.wp, load: g.moves.slice(0, 2), items: [], dead: false };
  }
  function rosterOf(id) { return SV.roster.filter(function (x) { return x.id === id; })[0]; }
  function saveCampaign() { store(KEY, SV); }

  // ════════════════ 單位 ════════════════
  var uidN = 1;
  function mkUnit(o, side) {
    var r = side === 0 ? SV.roster.filter(function (x) { return x.id === o.id; })[0] : null;
    var lv = r ? 1 : o.lv || 1;
    var g = makeG(o.id, lv, r);
    var u = { uid: o.uid || ('u' + uidN++), id: o.id, side: side, x: o.x, y: o.y, px: o.x, py: o.y, lv: lv, g: g, mp: o.mp != null ? o.mp : g.mpMax, tiles: 0, load: r ? r.load.slice() : g.moves.slice(0, 2), items: r ? r.items : (o.items || []), boss: !!o.boss, ai: o.ai || 'charge', moved: false };
    u.max = maxOf(u); u.hp = o.hp != null ? o.hp : u.max;
    if (side === 1) assignPers(u, o);
    return u;
  }
  function unitAt(x, y) { return M.units.filter(function (u) { return u.hp > 0 && u.x === x && u.y === y; })[0]; }
  function lord() { return M.units.filter(function (u) { return u.id === LORD && u.side === 0; })[0]; }
  function tileCh(x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? 'M' : M.map[y][x]; }
  function tile(x, y) { return TILES[tileCh(x, y)] || TILES['.']; }
  function cost(u, x, y) { var t = tile(x, y); return t.cost ? t.cost[u.g.type] : Infinity; }
  function man(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // 可移動範圍：可以穿過同伴、不能穿過敵人，不能停在有人的格子
  function reach(u) {
    var mv = MOV[u.g.type], best = {}, q = [[u.x, u.y, 0]], k0 = u.x + ',' + u.y; best[k0] = { c: 0, p: null };
    while (q.length) {
      q.sort(function (a, b) { return a[2] - b[2]; });
      var cur = q.shift(), kc = cur[0] + ',' + cur[1];
      if (cur[2] > best[kc].c) continue;
      DIRS.forEach(function (d) {
        var nx = cur[0] + d[0], ny = cur[1] + d[1], c = cur[2] + cost(u, nx, ny);
        if (c > mv) return;
        var o = unitAt(nx, ny); if (o && o.side !== u.side) return;
        var k = nx + ',' + ny; if (best[k] && best[k].c <= c) return;
        best[k] = { c: c, p: kc }; q.push([nx, ny, c]);
      });
    }
    var out = {}; for (var k in best) { var p = k.split(','), o = unitAt(+p[0], +p[1]); if (!o || o === u) out[k] = best[k]; }
    out._all = best; return out;
  }
  function pathTo(r, x, y) { var path = [], k = x + ',' + y; while (k) { var p = k.split(','); path.unshift([+p[0], +p[1]]); k = r._all[k] && r._all[k].p; } return path; }
  function inRange(u, fx, fy, t) { var d = Math.abs(fx - t.x) + Math.abs(fy - t.y), rg = RANGE[u.g.type]; return d >= rg[0] && d <= rg[1]; }
  function targetsFrom(u, fx, fy) { return M.units.filter(function (t) { return t.hp > 0 && t.side !== u.side && inRange(u, fx, fy, t); }); }
  function supporters(u, exclude) { return M.units.filter(function (v) { return v.hp > 0 && v.side === u.side && v !== u && v !== exclude && man(u, v) === 1; }).sort(function (a, b) { return b.hp - a.hp; }).slice(0, 2); }
  function hasHeal(u) { return u.load.some(function (id) { return Du().MV[id] && Du().MV[id].kind === 'heal'; }); }

  // ════════════════ 畫面 ════════════════
  var cv, g, base = null;
  function ensureDom() {
    if ($('slg')) return;
    var sec = document.createElement('section'); sec.id = 'slg'; sec.hidden = true;
    sec.innerHTML = '<div id="slg-wrap"><canvas id="slg-cv" width="1920" height="1040"></canvas><div id="slg-ui"></div></div>';
    document.body.appendChild(sec);
    cv = $('slg-cv'); g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    cv.addEventListener('click', onMapClick);
    cv.addEventListener('mousemove', onMapMove);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); var S3c = window.Oath.S3; if (S3c && S3c.on() && S3c.consumeClick()) return; cancel(); });
    $('slg-ui').addEventListener('click', onUiClick);
    document.addEventListener('keydown', function (e) { if ($('slg').hidden) return; if (e.key === 'Escape') cancel(); if (e.key === 'Enter' || e.key === ' ') { if (talkResolve) { e.preventDefault(); nextTalk(); } } });
  }
  function seeded(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  // 地圖底圖：2 倍解析度（每格 80 像素），用半格像素畫細節
  var FIRES = [], SMOKES = [];
  function buildBase() {
    var c = document.createElement('canvas'); c.width = MW * TW * 2; c.height = MH * TW * 2; var f = c.getContext('2d'), r = seeded(77 + SV.ch * 13);
    f.scale(2, 2);
    var night = !!CH[M.ch].night, sh = window.Oath.shade;
    function R(x, y, w, h, col) { f.fillStyle = col; f.fillRect(x, y, w, h); }
    function is(x, y, set) { return set.indexOf(tileCh(x, y)) >= 0; }
    function shadow(cx, cy, rx, ry, a) { f.fillStyle = 'rgba(14,12,8,' + (a || .3) + ')'; f.beginPath(); f.ellipse(cx, cy, rx, ry, 0, 0, 6.283); f.fill(); }
    function disc(cx, cy, rx, ry, col) { for (var yy = -ry; yy <= ry; yy += .5) { var w = Math.round(rx * Math.sqrt(Math.max(0, 1 - yy * yy / (ry * ry))) * 2) / 2; if (w > 0) R(cx - w, cy + yy, w * 2, .5, col); } }
    function cobbles(X, Y, base) {
      R(X, Y, TW, TW, sh(base, -.3));
      for (var ry = 0; ry < 4; ry++) { var off = (ry % 2) * 5 - 5; for (var rx = 0; rx < 5; rx++) { var col = sh(base, (r() - .5) * .16), w = 9 - (r() * 1.5 | 0) * .5; var sx = X + off + rx * 10, sy = Y + ry * 10; var x0 = Math.max(X, sx + .5), x1 = Math.min(X + TW, sx + w); if (x1 - x0 < 1) continue; R(x0, sy + .5, x1 - x0, 9, col); R(x0, sy + .5, x1 - x0, 1, sh(col, .16)); R(x0, sy + 8.5, x1 - x0, 1, sh(col, -.14)); if (r() < .1) R(x0 + 1, sy + 4, 2, 1.5, '#5e6a44'); } }
    }
    function tree(cx, cy, s) {
      shadow(cx + 4 * s, cy + 1, 13 * s, 4 * s); R(cx - 1.5 * s, cy - 8 * s, 3 * s, 9 * s, '#4a3626'); R(cx - 1.5 * s, cy - 8 * s, 1, 9 * s, '#5e4632');
      disc(cx + 1.5 * s, cy - 15 * s, 11 * s, 8 * s, '#28402a'); disc(cx - 1 * s, cy - 17.5 * s, 10 * s, 7.5 * s, '#33502f'); disc(cx - 3 * s, cy - 20 * s, 6 * s, 4.5 * s, '#3f6239'); disc(cx - 4.5 * s, cy - 21.5 * s, 2.5 * s, 1.5 * s, '#4e7246');
      for (var k = 0; k < 5; k++) R(cx - 9 * s + r() * 16 * s, cy - 24 * s + r() * 14 * s, 1, 1, '#5a7e4c');
    }
    var houses = [];
    for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
      var ch = M.map[y][x], X = x * TW, Y = y * TW;
      var grass = ['#6a7a48', '#66763f', '#6e7e4c'][(r() * 3) | 0];
      R(X, Y, TW, TW, grass);
      for (var k = 0; k < 6; k++) { var gx = X + r() * 37, gy = Y + r() * 36; R(gx, gy, 1, 2.5, '#7a8a52'); R(gx + 1.5, gy + 1, 1, 2, '#5e6e3e'); }
      if (ch === '_' || ch === 'C' || ch === 'V' || ch === 'F' || (ch === 'f' && is(x - 1, y, '_#') + is(x + 1, y, '_#') + is(x, y - 1, '_#') + is(x, y + 1, '_#') >= 2)) cobbles(X, Y, '#6e665a');
      if (ch === 'f') { disc(X + 20, Y + 24, 18, 13, '#56663c'); disc(X + 18, Y + 22, 14, 9, '#5e6e42'); tree(X + 13 + r() * 3, Y + 22, .95); tree(X + 28, Y + 36, .8); }
      if (ch === 'r') { R(X, Y, TW, TW, '#6a6458'); for (var sy = 0; sy < 2; sy++) for (var sx = 0; sx < 2; sx++) { var col = sh('#8a8272', (r() - .5) * .12), ox = (sy % 2) * 10; R(X + sx * 20 + ox - (ox && sx ? 20 : 0) + .5, Y + sy * 20 + .5, 19, 19, col); R(X + sx * 20 + ox - (ox && sx ? 20 : 0) + .5, Y + sy * 20 + .5, 19, 1, sh(col, .15)); } }
      if (ch === 'h') { shadow(X + 22, Y + 32, 19, 6, .25); disc(X + 20, Y + 26, 18, 11, '#5e6e3e'); disc(X + 18, Y + 23, 15, 9, '#6e7e48'); disc(X + 15, Y + 20, 9, 5, '#7e8e54'); disc(X + 13, Y + 18, 4, 2, '#8e9e62');
        disc(X + 27, Y + 27, 5, 3.5, '#6a6458'); disc(X + 26, Y + 26, 4, 2.5, '#827c6e'); R(X + 24, Y + 25, 2, 1, '#9a9486'); for (var hk = 0; hk < 4; hk++) R(X + 8 + r() * 22, Y + 18 + r() * 12, 1, 2.5, '#8a9a5a'); }
      if (ch === 'o') { for (var cy3 = 0; cy3 < TW; cy3 += 2) R(X, Y + cy3, TW, 2, cy3 < 20 ? '#8aa0b0' : '#94aaba'); for (var cc = 0; cc < 3; cc++) { var qx = X + 4 + r() * 30, qy = Y + 6 + r() * 26; disc(qx, qy, 9 + r() * 5, 4 + r() * 2, '#c8d2d8'); disc(qx - 2, qy - 1.5, 6, 3, '#dee4e8'); } }
      if (ch === 'M') { R(X, Y, TW, TW, '#5e584e'); f.fillStyle = '#6e685c'; f.beginPath(); f.moveTo(X, Y + TW); f.lineTo(X + 14, Y + 6); f.lineTo(X + 26, Y + TW); f.fill(); f.fillStyle = '#7e786a'; f.beginPath(); f.moveTo(X + 14, Y + TW); f.lineTo(X + 28, Y + 12); f.lineTo(X + TW, Y + TW); f.fill(); R(X + 12, Y + 6, 4, 4, '#9a968a'); }
      if (ch === '~' || ch === 's' || ch === '=') {
        for (var wy = 0; wy < TW; wy += 2) R(X, Y + wy, TW, 2, wy < 8 ? '#2e4a5a' : wy < 30 ? '#365666' : '#3e6070');
        for (var w2 = 0; w2 < 4; w2++) { var rx2 = X + r() * 30, ry2 = Y + 8 + r() * 26; R(rx2, ry2, 7, 1, '#7aa0ac'); R(rx2 + 2, ry2 + 1, 5, .5, '#4e7484'); }
        if (!is(x, y - 1, '~s=')) { R(X, Y, TW, 6, '#6a645a'); for (var bx = 0; bx < TW; bx += 10) { R(X + bx + .5, Y + .5, 9, 4.5, '#7e786c'); R(X + bx + .5, Y + .5, 9, 1, '#928c7e'); } R(X, Y + 6, TW, 2, 'rgba(10,14,18,.4)'); }
        if (!is(x, y + 1, '~s=')) { R(X, Y + TW - 5, TW, 5, '#6a645a'); for (var bx2 = 0; bx2 < TW; bx2 += 10) R(X + bx2 + .5, Y + TW - 4.5, 9, 4, '#7e786c'); }
        if (ch === 's') for (var st = 0; st < 4; st++) disc(X + 6 + r() * 28, Y + 10 + r() * 22, 3, 2, '#8a8470');
      }
      if (ch === '=') { shadow(X + 20, Y + 36, 22, 3, .35); R(X, Y + 7, TW, 26, '#6a4a2e'); for (var pl = 0; pl < TW; pl += 5) { R(X + pl, Y + 7, 4.5, 26, pl % 10 ? '#7e5a38' : '#86603c'); R(X + pl, Y + 7, .5, 26, '#4a3422'); }
        R(X, Y + 5, TW, 3, '#5a3e26'); R(X, Y + 5, TW, 1, '#7a5636'); R(X, Y + 32, TW, 3, '#5a3e26'); [2, 20, 36].forEach(function (p2) { R(X + p2, Y + 2, 3, 6, '#4a3422'); R(X + p2, Y + 30, 3, 6, '#4a3422'); }); }
      if (ch === '#') {
        var below = is(x, y + 1, '#'), above = is(x, y - 1, '#'), lw = is(x - 1, y, '#'), rw = is(x + 1, y, '#');
        R(X, Y, TW, TW, '#6e6656');
        for (var b = 0; b < 4; b++) for (var bc = 0; bc < 3; bc++) { var o3 = (b % 2) * 7, col2 = ['#9a9282', '#928a7a', '#a29a88'][(r() * 3) | 0], bx3 = X + bc * 14 + o3 - 7; var x0 = Math.max(X, bx3 + .5), x1 = Math.min(X + TW, bx3 + 13.5); R(x0, Y + b * 10 + .5, x1 - x0, 9, col2); R(x0, Y + b * 10 + .5, x1 - x0, 1, sh(col2, .16)); R(x0, Y + b * 10 + 8.5, x1 - x0, 1, sh(col2, -.12)); }
        if (!above) { R(X, Y, TW, 2, '#2a2620'); for (var mm = 0; mm < 4; mm++) { R(X + mm * 10 + 1, Y + 2, 7, 4, '#b0a896'); R(X + mm * 10 + 8, Y + 2, 2, 4, '#5a5446'); } }
        if (!lw) R(X, Y, 2, TW, '#2a2620'); if (!rw) { R(X + TW - 3, Y, 3, TW, '#2a2620'); R(X + TW - 5, Y, 2, TW, '#7a7262'); }
        if (!below) { R(X, Y + 24, TW, 16, '#4a443a'); for (var fb = 0; fb < 3; fb++) { R(X + fb * 14 + .5, Y + 25, 13, 6.5, '#575044'); R(X + fb * 14 + 7.5, Y + 32, 13, 6.5, '#524b40'); } R(X, Y + 24, TW, 1.5, '#c0b8a4'); R(X, Y + 38.5, TW, 1.5, '#221e18'); if (!lw) R(X, Y + 24, 2, 16, '#221e18'); if (!rw) R(X + TW - 3, Y + 24, 3, 16, '#221e18'); }
      }
      if (ch === 'C') { R(X, Y, TW, TW, '#5a5448'); R(X + 4, Y + 2, 32, 36, '#6e685c'); disc(X + 20, Y + 12, 13, 9, '#2a2018'); R(X + 7, Y + 12, 26, 26, '#2a2018'); R(X + 9, Y + 12, 22, 26, '#6a3a26'); disc(X + 20, Y + 13, 11, 7, '#6a3a26');
        for (var pk = 0; pk < 5; pk++) R(X + 10 + pk * 4.5, Y + 7, .5, 31, '#4a2a1c'); R(X + 9, Y + 19, 22, 2, '#3a3632'); R(X + 9, Y + 30, 22, 2, '#3a3632'); R(X + 19.5, Y + 8, 1, 30, '#2a1a12'); R(X + 17, Y + 24, 2, 2, '#c8a858'); R(X + 21, Y + 24, 2, 2, '#c8a858'); }
      if (ch === 'F') { shadow(X + 22, Y + 36, 17, 3); f.fillStyle = '#8a7452'; f.beginPath(); f.moveTo(X + 5, Y + 34); f.lineTo(X + 20, Y + 8); f.lineTo(X + 35, Y + 34); f.fill(); f.fillStyle = '#a08a62'; f.beginPath(); f.moveTo(X + 5, Y + 34); f.lineTo(X + 20, Y + 8); f.lineTo(X + 18, Y + 34); f.fill(); f.fillStyle = '#3a2a1c'; f.beginPath(); f.moveTo(X + 16, Y + 34); f.lineTo(X + 20, Y + 22); f.lineTo(X + 24, Y + 34); f.fill(); R(X + 19.5, Y + 2, 1, 8, '#4a3422'); R(X + 20.5, Y + 2, 7, 4, '#3a4e6a'); }
      if (ch === 'V') houses.push([x, y]);
      if (ch === '*') { R(X, Y, TW, TW, '#a8acb0'); for (var sn = 0; sn < 4; sn++) R(X + r() * 34, Y + r() * 34, 4, 2, '#b8bcc0'); }
    }
    // 房子最後畫（屋頂會蓋到上一格）
    SMOKES = [];
    houses.forEach(function (h) {
      var vs = (CH[M.ch].visit || []).filter(function (v) { return v.x === h[0] && v.y === h[1]; })[0], vk = h[0] + ',' + h[1];
      var st = vs && vs.style != null ? vs.style : (h[0] * 7 + h[1] * 3) % 4;
      var res = window.Oath.drawHouse(f, h[0] * TW, h[1] * TW, { style: st, night: night, lamp: vs ? M.visited.indexOf(vk) < 0 : undefined, rnd: r });
      SMOKES.push(res.smoke);
    });
    // 城牆往下投影
    for (var y2 = 0; y2 < MH; y2++) for (var x2 = 0; x2 < MW; x2++) if (M.map[y2][x2] !== '#' && is(x2, y2 - 1, '#')) { R(x2 * TW, y2 * TW, TW, 5, 'rgba(10,8,6,.32)'); R(x2 * TW, y2 * TW + 5, TW, 3, 'rgba(10,8,6,.15)'); }
    f.strokeStyle = 'rgba(0,0,0,.07)'; f.lineWidth = .5; for (var gx2 = 0; gx2 <= MW; gx2++) { f.beginPath(); f.moveTo(gx2 * TW, 0); f.lineTo(gx2 * TW, MH * TW); f.stroke(); } for (var gy = 0; gy <= MH; gy++) { f.beginPath(); f.moveTo(0, gy * TW); f.lineTo(MW * TW, gy * TW); f.stroke(); }
    FIRES = [];
    if (CH[M.ch].burn) {
      for (var nb = 0; nb < 400 && FIRES.length < 16; nb++) { var bx2 = (r() * 11) | 0, by2 = (r() * MH) | 0; if (M.map[by2][bx2] === 'f') { FIRES.push([bx2 * TW + 6 + r() * 28, by2 * TW + 14 + r() * 22]); f.fillStyle = 'rgba(30,24,20,.35)'; f.beginPath(); f.ellipse(FIRES[FIRES.length - 1][0], FIRES[FIRES.length - 1][1] + 2, 9, 3.5, 0, 0, 6.283); f.fill(); } }
      var smk = f.createLinearGradient(0, 0, 11 * TW, 0); smk.addColorStop(0, 'rgba(60,50,46,.28)'); smk.addColorStop(1, 'rgba(60,50,46,0)'); f.fillStyle = smk; f.fillRect(0, 0, 11 * TW, MH * TW);
      FIRES.forEach(function (p) { var gr = f.createRadialGradient(p[0], p[1], 0, p[0], p[1], 46); gr.addColorStop(0, 'rgba(230,140,60,.3)'); gr.addColorStop(1, 'rgba(230,140,60,0)'); f.fillStyle = gr; f.fillRect(p[0] - 46, p[1] - 46, 92, 92); });
    }
    if (night) {
      f.fillStyle = 'rgba(22,28,58,.36)'; f.fillRect(0, 0, MW * TW, MH * TW);
      // 燃燒中的城區：火堆放在城牆邊與空地，動畫在 draw() 裡畫
      for (var n = 0; n < 200 && FIRES.length < 14; n++) { var fx = 1 + (r() * (MW - 2) | 0), fy = 1 + (r() * (MH - 2) | 0); if (M.map[fy][fx] === '#' && is(fx, fy + 1, '_')) FIRES.push([fx * TW + 8 + r() * 24, fy * TW + 30]); }
      FIRES.forEach(function (p) { var gr = f.createRadialGradient(p[0], p[1], 0, p[0], p[1], 64); gr.addColorStop(0, 'rgba(220,130,60,.3)'); gr.addColorStop(1, 'rgba(220,130,60,0)'); f.fillStyle = gr; f.fillRect(p[0] - 64, p[1] - 64, 128, 128); });
    }
    base = c;
  }
  function drawFires(t) {
    FIRES.forEach(function (p, i) {
      for (var k = 0; k < 8; k++) { var ph = (t * 1.6 + k / 8 + i * .37) % 1, fx = p[0] + Math.sin(k * 2.1 + i) * 5 * (1 - ph * .6), fy = p[1] - ph * 16, s = 6 * (1 - ph) + 1.5; g.fillStyle = ph < .3 ? '#f0d890' : ph < .6 ? '#e0a050' : 'rgba(180,80,40,.7)'; g.fillRect(Math.round(fx * 2) / 2 - s / 2, Math.round(fy * 2) / 2 - s / 2, s, s); }
      if (Math.sin(t * 3 + i) > .7) { g.fillStyle = 'rgba(240,180,100,.8)'; g.fillRect(p[0] + Math.sin(t * 5 + i) * 6, p[1] - 20 - ((t * 20 + i * 7) % 14), 1, 1); }
    });
  }
  var imgCache = {};
  function uimg(u, frame) {
    var k = u.id + '|' + frame + '|' + u.side; if (imgCache[k]) return imgCache[k];
    var c = Du().oimg(u.g.look, frame, u.side === 1); c.sc1 = 1 / (window.Oath.RES || 1); return (imgCache[k] = c);
  }
  // 頭像：從小人身上裁出頭和肩膀，放大
  function portrait(id) {
    var key = 'p|' + id; if (imgCache[key]) return imgCache[key];
    var b; try { b = baseDef(id); } catch (e) { return ''; }
    var B3 = window.Oath.B3; if (B3 && B3.canSnap && B3.canSnap()) { var sn = B3.snap(b.look, { w: 96, h: 96, mode: 'head', yellow: window.Oath.yellowSkin !== false, bg: '#3a3428' }); if (sn) return (imgCache[key] = sn.toDataURL()); }
    var im = window.Oath.canvas(b.look, 0, false), RS = window.Oath.RES || 1, mounted = im.width > 32 * RS, c = document.createElement('canvas'); c.width = c.height = 48; var gg = c.getContext('2d'); gg.imageSmoothingEnabled = false;
    gg.fillStyle = '#2a241c'; gg.fillRect(0, 0, 48, 48);
    gg.drawImage(im, (mounted ? 18 : 8) * RS, (mounted ? 0 : 9) * RS, 20 * RS, 20 * RS, 2, 2, 44, 44);
    return (imgCache[key] = c.toDataURL());
  }
  function draw(now) {
    if (!M || !base) return;
    var t = now / 1000, S3 = window.Oath.S3;
    if (S3 && S3.on()) {
      var main = g; g = S3.overlay().getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 960, 520);
      marks(t); cursorMark(t);
      g = main;
      if (S3.render(M, CH[M.ch], t, $('slg-wrap'), cv)) { draw3dTop(now, t, S3); return; }
    } else if (S3) S3.hide();
    g.setTransform(2, 0, 0, 2, 0, 0); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, 960, 520);
    g.drawImage(base, 0, 0, 960, 520);
    drawFires(t); SMOKES.forEach(function (p, i) { window.Oath.drawSmoke(g, p[0], p[1], t, i * .37); });
    marks(t);
    drawUnits2d(t);
    cursorMark(t);
    drawFloats(function (f) { return [f.x * TW + TW / 2, f.y * TW]; });
    drawBanner(now);
  }
  // 3D 模式：2D 畫布只畫血條、將字、浮字、橫幅
  function draw3dTop(now, t, S3) {
    g.setTransform(2, 0, 0, 2, 0, 0); g.clearRect(0, 0, 960, 520);
    M.units.forEach(function (u) {
      if (u.hp <= 0) return;
      var p = S3.project(u.px + .5 - .5, u.py + .42), X = p[0], Y = p[1];
      g.fillStyle = 'rgba(16,12,8,.85)'; g.fillRect(X - 15, Y + 1, 30, 4); g.fillStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.fillRect(X - 14, Y + 2, 28 * u.hp / u.max, 2);
      if (u.boss) { var q = S3.unitTop(u); g.fillStyle = '#2a2018'; g.fillRect(q[0] + 6, q[1] - 6, 12, 12); g.fillStyle = '#d8b060'; g.font = 'bold 10px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillText('將', q[0] + 12, q[1] + 4); }
    });
    drawFloats(function (f) { var q = S3.project(f.x, f.y, null); return [q[0], q[1] - 40]; });
    drawBanner(now);
  }
  function marks(t) {
    function hl(k, col) { var p = k.split(','); g.fillStyle = col; g.fillRect(p[0] * TW + 1, p[1] * TW + 1, TW - 2, TW - 2); }
    if (M.threat) { Object.keys(M.threat.atk).forEach(function (k) { hl(k, 'rgba(180,90,70,.28)'); }); Object.keys(M.threat.mv).forEach(function (k) { if (k[0] !== '_') hl(k, 'rgba(170,110,80,.3)'); }); }
    if (M.range) { Object.keys(M.range.atk).forEach(function (k) { hl(k, 'rgba(190,90,70,.32)'); }); Object.keys(M.range.mv).forEach(function (k) { if (k[0] !== '_') hl(k, 'rgba(90,130,190,.38)'); }); }
    if (M.targets) M.targets.forEach(function (u) { g.strokeStyle = '#d8a088'; g.lineWidth = 3; g.strokeRect(u.x * TW + 2, u.y * TW + 2, TW - 4, TW - 4); });
    if (M.heals) M.heals.forEach(function (u) { g.strokeStyle = '#a8c890'; g.lineWidth = 3; g.strokeRect(u.x * TW + 2, u.y * TW + 2, TW - 4, TW - 4); });
    if (M.obj && (M.obj.at || M.obj.gate)) { var GA = M.obj.at || M.obj.gate; g.strokeStyle = 'rgba(220,190,110,' + (.5 + .35 * Math.sin(t * 4)) + ')'; g.lineWidth = 2.5; g.strokeRect(GA[0] * TW + 3, GA[1] * TW + 3, TW - 6, TW - 6); }
    if (M.obj && M.obj.gate) { g.strokeStyle = 'rgba(200,170,100,' + (.5 + .3 * Math.sin(t * 4)) + ')'; g.lineWidth = 2; g.strokeRect(M.obj.gate[0] * TW + 3, M.obj.gate[1] * TW + 3, TW - 6, TW - 6); }
    // 路徑
    if (M.path && M.path.length > 1) { g.strokeStyle = 'rgba(220,200,150,.8)'; g.lineWidth = 4; g.beginPath(); M.path.forEach(function (p, i) { var X = p[0] * TW + TW / 2, Y = p[1] * TW + TW / 2; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
  }
  function drawUnits2d(t) {
    M.units.filter(function (u) { return u.hp > 0; }).sort(function (a, b) { return a.py - b.py; }).forEach(function (u) {
      var X = u.px * TW + TW / 2, Y = u.py * TW + TW - 3, walking = u.walking;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(X, Y - 2, 14, 4, 0, 0, 6.283); g.fill();
      g.strokeStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.lineWidth = 2; g.beginPath(); g.ellipse(X, Y - 2, 14, 4, 0, 0, 6.283); g.stroke();
      var im = uimg(u, walking && (Math.floor(t * 8) % 2) ? 1 : 0), sc = im.sc1 || 2, w = im.width * sc, h = im.height * sc;
      var bob = !walking && !u.moved ? Math.round(Math.sin(t * 3 + u.x) * 1) : 0;
      g.save(); if (u.moved && u.side === M.phase) g.filter = 'grayscale(.85) brightness(.8)';
      g.drawImage(im, X - w / 2, Y - h * (im.foot || 1) - bob, w, h); g.restore();
      g.fillStyle = 'rgba(16,12,8,.85)'; g.fillRect(X - 15, Y + 1, 30, 4); g.fillStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.fillRect(X - 14, Y + 2, 28 * u.hp / u.max, 2);
      if (u.boss) { g.fillStyle = '#2a2018'; g.fillRect(X + 8, Y - 34, 12, 12); g.fillStyle = '#d8b060'; g.font = 'bold 10px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillText('將', X + 14, Y - 24); }
    });
  }
  function cursorMark(t) {
    if (M.cursor) { var cx = M.cursor[0] * TW, cy = M.cursor[1] * TW, a = 3 + Math.sin(t * 6) * 2; g.strokeStyle = '#e0c880'; g.lineWidth = 2; [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(function (c) { var x0 = cx + c[0] * TW - c[2] * a * -1, y0 = cy + c[1] * TW - c[3] * a * -1; g.beginPath(); g.moveTo(x0, y0 + c[3] * 8); g.lineTo(x0, y0); g.lineTo(x0 + c[2] * 8, y0); g.stroke(); }); }
  }
  function drawFloats(pos) {
    M.floats = M.floats.filter(function (f) { f.t += 1 / 60; if (f.t > 1.4) return false; var q = pos(f); g.globalAlpha = Math.min(1, 2.8 - f.t * 2); g.font = 'bold 15px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(16,12,8,.9)'; g.fillText(f.txt, q[0] + 1, q[1] - f.t * 20 + 1); g.fillStyle = f.col; g.fillText(f.txt, q[0], q[1] - f.t * 20); g.globalAlpha = 1; return true; });
  }
  function drawBanner(now) {
    if (M.banner) { var bk = (now - M.banner.at) / 1000; if (bk > 1.3) M.banner = null; else { var al = Math.min(1, bk * 5, (1.3 - bk) * 4); g.globalAlpha = al; g.fillStyle = 'rgba(16,12,8,.78)'; g.fillRect(0, 220, 960, 70); g.fillStyle = M.banner.col; g.fillRect(0, 220, 960, 2); g.fillRect(0, 288, 960, 2); g.font = 'bold 32px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = '#e8dcb8'; g.fillText(M.banner.txt, 480 + (1 - Math.min(1, bk * 4)) * -200, 266); g.globalAlpha = 1; } }
  }
  function loop(now) { if (!SL.isOpen) { SL.raf = 0; return; } draw(now); SL.raf = requestAnimationFrame(loop); }
  function floatTxt(u, txt, col) { M.floats.push({ x: u.x, y: u.y, txt: txt, col: col, t: 0 }); }
  function banner(txt, col) { M.banner = { txt: txt, col: col, at: performance.now() }; return sleep(1100); }

  // ════════════════ 介面（HTML）════════════════
  function hud() {
    if (!M) return '';
    var o = M.obj, tt = o.type === 'defend' ? '　（' + Math.min(M.turn, o.turns) + ' / ' + o.turns + ' 回合）' : '';
    return '<div id="slg-top"><b>' + esc(M.chName) + '</b>' + (M.turn ? '<span>第 ' + M.turn + ' 回合・' + (M.phase === 0 ? '我方' : '敵方') + '</span>' : '<span>出陣準備</span>') + '<span class="obj">🎯 ' + esc(o.txt) + tt + '</span></div>' +
      '<div id="slg-btns"><button data-a="end"' + (M.phase !== 0 || M.busy ? ' disabled' : '') + '>結束回合</button><button data-a="anim">戰鬥動畫：' + (SV.anim ? '開' : '關') + '</button><button data-a="cam">鏡頭：' + (window.Oath.camAuto === false ? '全景' : '自動') + '</button>' + (window.Oath.view3d === false ? '' : '<button data-a="vreset" title="左鍵拖曳平移、右鍵拖曳旋轉、滾輪縮放">重設視角</button>') + '<button data-a="v3d">畫面：' + (window.Oath.view3d === false ? '2D' : '3D') + '</button><button data-a="spd">速度 ×' + SV.speed + '</button><button data-a="menu">選單</button></div>';
  }
  var uiExtra = '', infoHtml = '';
  function render() { var u = $('slg-ui'); if (!u) return; u.innerHTML = hud() + '<div id="slg-info">' + infoHtml + '</div>' + uiExtra + talkHtml(); }
  function setExtra(h) { uiExtra = h; render(); }
  function unitCard(u) {
    var TRB = Du().TRB, TRS = Du().TRS, mv = Du().MV;
    return '<div class="sinfo ' + (u.side ? 'e' : 'p') + '"><img src="' + portrait(u.id) + '"><div><b>' + esc(u.g.name) + '</b> <small>' + TNAME[u.g.type] + '・' + GR().WPN[GR().weaponOf(u.g)] + ' ' + GR().rank(u.g.wp) + (u.boss ? '・將' : '') + '　移動 ' + MOV[u.g.type] + '</small>' +
      '<div class="hpbar"><i style="width:' + Math.round(100 * u.hp / u.max) + '%"></i></div><small>HP ' + Math.round(u.hp) + ' / ' + u.max + '</small>' +
      '<div class="mpbar"><i style="width:' + Math.round(100 * u.mp / u.g.mpMax) + '%"></i></div><small>MP ' + Math.round(u.mp) + ' / ' + u.g.mpMax + '</small>' +
      statGrid(u.g, u.side === 0 ? rosterOf(u.id) : null) + (u.side === 1 ? persTag(u) : "") +
      '<div class="mv">' + u.load.map(function (id) { return '<span title="' + esc(mv[id].desc) + '">' + mv[id].name + '</span>'; }).join('') + '</div>' +
      (TRB[u.g.tb] ? '<div class="tr"><span class="tb" title="' + esc(TRB[u.g.tb].d) + '">' + TRB[u.g.tb].n + '</span><span class="ts" title="' + esc(TRS[u.g.ts].d) + '">' + TRS[u.g.ts].n + '</span>' + (u.items.length ? '　道具：' + u.items.map(function (i) { return ITEMS[i].n; }).join('、') : '') + '</div>' : '') + '</div></div>';
  }
  // 8 項數值＋成長進度條＋武器熟練度
  function statGrid(g, r) {
    var G8 = GR(), v = { pow: g.str, mag: g.int, skl: g.skl, spd: g.agi, def: g.lead, res: g.res };
    var cells = ['pow', 'mag', 'skl', 'spd', 'def', 'res'].map(function (k) { var pr = r ? Math.min(1, (r.gp[k] || 0) / (100 * (1 + .4 * (r.gn[k] || 0)))) : 0; return '<span><em>' + G8.SNAME[k] + '</em>' + v[k] + (r ? '<i style="width:' + Math.round(pr * 100) + '%"></i>' : '') + '</span>'; }).join('');
    var w = G8.weaponOf(g), wp = r ? r.wp : g.wp, wr = wp % 20 / 20;
    return '<div class="st8">' + cells + '</div><div class="wpr">' + G8.WPN[w] + ' <b>' + G8.rank(wp) + '</b><span><i style="width:' + Math.round((G8.rankIdx(wp) >= 5 ? 1 : wr) * 100) + '%"></i></span></div>';
  }
  function terrCard(x, y) { var t = tile(x, y); return '<div class="sterr"><b>' + t.n + '</b>' + (t.cost ? '　防禦 ' + '★'.repeat(t.def) + (t.def ? '' : '－') + '　移動 步' + t.cost.gen + '／騎' + t.cost.cav + (t.heal ? '　每回合回復 ' + Math.round(t.heal * 100) + '%' : '') + (t.terr ? '　交戰地形：' + Du().TERR[t.terr].name : '') : '　無法通行') + '</div>'; }

  // ─── 對話框 ───
  var talkQ = null, talkResolve = null;
  function talkHtml() {
    if (!talkQ) return '';
    var sp = talkQ.sp, isN = sp === NAR, pid = isN ? null : nameToId(sp);
    return '<div id="slg-talk" data-a="talk">' + (pid ? '<img src="' + portrait(pid) + '">' : '') + '<div>' + (isN ? '' : '<b>' + esc(sp) + '</b>') + '<p class="' + (isN ? 'nar' : '') + '">' + esc(talkQ.txt) + '</p><small>點一下繼續 ▼</small></div></div>';
  }
  function nameToId(name) { var hit = Du().GENS.filter(function (x) { return x.name === name; })[0]; if (hit) return hit.id; for (var k in GEN) if (GEN[k].name === name) return k; return null; }
  function say(lines) {
    if (SL.fast) return Promise.resolve();
    return lines.reduce(function (p, l) { return p.then(function () { return new Promise(function (res) { talkQ = { sp: l[0], txt: l[1] }; talkResolve = res; render(); }); }); }, Promise.resolve()).then(function () { talkQ = null; talkResolve = null; render(); });
  }
  function nextTalk() { var r = talkResolve; talkResolve = null; talkQ = null; render(); if (r) r(); }

  // ════════════════ 進入／標題 ════════════════
  SL.open = function () {
    ensureDom(); $('title').hidden = true; $('slg').hidden = false; SL.isOpen = true;
    if (!SL.raf) SL.raf = requestAnimationFrame(loop);
    M = null; base = null; g.fillStyle = '#14110e'; g.fillRect(0, 0, cv.width, cv.height);
    titlePanel();
  };
  SL.close = function () { SL.isOpen = false; $('slg').hidden = true; $('title').hidden = false; M = null; };
  function titlePanel() {
    var sv = load(KEY), sus = load(SUS);
    infoHtml = '';
    setExtra('<div class="spanel stitle"><h2>晨曦誓約</h2><p>原創奇幻戰棋。亡國的王女緹雅帶著「晨曦誓約」的印記逃出王都，集結不同種族的夥伴對抗黑曜帝國。<br>在格子地圖上移動角色；與敵人接戰時，會進入自動交戰。</p>' +
      (sus ? '<button data-a="resume" class="big">繼續中斷的戰鬥（' + esc(CH[sus.ch].name) + ' 第 ' + sus.turn + ' 回合）</button>' : '') +
      (sv && sv.ch < CH.length ? '<button data-a="cont" class="big">從 ' + esc(CH[sv.ch].name) + ' 開始</button>' : '') +
      '<div class="snew"><button data-a="new-classic">新遊戲・經典<small>陣亡的武將不會再回來</small></button><button data-a="new-casual">新遊戲・休閒<small>陣亡改為撤退，下一章歸隊</small></button></div>' +
      '<button data-a="quit">回主選單</button></div>');
  }

  // ════════════════ 章節流程 ════════════════
  async function startChapter(i) {
    SV.ch = i; saveCampaign(); store(SUS, null);
    var C = CH[i];
    M = { ch: i, chName: C.name, map: C.map.map(function (r) { return (r + '........................').slice(0, MW); }), units: [], turn: 0, phase: 0, floats: [], obj: C.obj, visited: [], said: {}, flags: {}, busy: true };
    C.enemies.forEach(function (e) { M.units.push(mkUnit(e, 1)); });
    buildBase(); infoHtml = ''; setExtra('');
    await say(C.intro);
    (C.joinStart || []).forEach(function (j) { if (!SV.roster.some(function (r) { return r.id === j.id; })) SV.roster.push(rosterEntry(j.id, j.lv)); });
    saveCampaign();
    prepPanel();
  }
  function aliveRoster() { return SV.roster.filter(function (r) { return !r.dead; }); }
  function prepPanel() {
    var C = CH[SV.ch], slots = C.deploy.length;
    if (!M.pick) { M.pick = aliveRoster().slice(0, slots).map(function (r) { return r.id; }); if (M.pick.indexOf(LORD) < 0) M.pick[0] = LORD; }
    var mv = Du().MV, TRB = Du().TRB, TRS = Du().TRS;
    setExtra('<div class="spanel sprep"><h3>' + esc(C.name) + '　出陣準備</h3><p>可出陣 ' + slots + ' 人（已選 ' + M.pick.length + ' 人）。點武將切換出陣；每人帶兩招；武器熟練度升級會學會新招式。</p><div class="srost">' +
      aliveRoster().map(function (r) {
        var gg = makeG(r.id, 1, r), on = M.pick.indexOf(r.id) >= 0;
        return '<div class="srow ' + (on ? 'on' : '') + '"><button class="pick" data-pick="' + r.id + '">' + (on ? '✔ 出陣' : '待命') + '</button><img src="' + portrait(r.id) + '"><div class="nm"><b>' + gg.name + '</b><small>' + TNAME[gg.type] + '・HP ' + r.s8.hp + '・MP ' + r.s8.mp + '</small>' + statGrid(gg, r) + '</div>' +
          '<div class="tr"><span class="tb" title="' + esc(TRB[gg.tb].d) + '">' + TRB[gg.tb].n + '</span><span class="ts" title="' + esc(TRS[gg.ts].d) + '">' + TRS[gg.ts].n + '</span></div>' +
          '<div class="dmvs">' + gg.moves.map(function (id, i) { var ok = unlocked(r, id); return '<button data-ld="' + r.id + ':' + id + '" class="' + (r.load.indexOf(id) >= 0 ? 'on' : '') + (ok ? '' : ' lock') + '" title="' + esc(mv[id].desc + '（MP ' + GR().mpCost(mv[id]) + '）' + (ok ? '' : '　需要' + GR().WPN[GR().weaponOf(gg)] + ' ' + GR().rank(GR().moveReq(baseDef(r.id), i))) + '：熟練度不足') + '">' + (ok ? '' : '🔒') + mv[id].name + '</button>'; }).join('') + '</div></div>';
      }).join('') + '</div><div class="dbtns"><button data-a="deploy" class="big">出陣！</button><button data-a="quit">回主選單</button></div></div>');
  }
  function deploy() {
    var C = CH[SV.ch];
    M.pick.forEach(function (id, i) { var p = C.deploy[i]; M.units.push(mkUnit({ id: id, x: p[0], y: p[1] }, 0)); });
    M.pick = null; setExtra('');
    playerPhase();
  }
  async function runTurnEvents() {
    var ev = (CH[M.ch].turn || {})[M.turn]; if (!ev) return;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.say) await say(e.say);
      if (e.ai) M.units.forEach(function (u) { if (e.ai[u.uid]) u.ai = e.ai[u.uid]; });
      if (e.joinUnit) { var ju = e.joinUnit; if (!SV.roster.some(function (r) { return r.id === ju.id; })) SV.roster.push(rosterEntry(ju.id, ju.lv || 1)); var jx = ju.x, jy = ju.y; while (unitAt(jx, jy)) jx++; var nu2 = mkUnit({ id: ju.id, x: jx, y: jy }, 0); M.units.push(nu2); floatTxt(nu2, '加入', '#9ab8d0'); }
      if (e.spawn) e.spawn.forEach(function (s) { var x = s.x, y = s.y; while (unitAt(x, y)) y = (y + 1) % MH; M.units.push(mkUnit(Object.assign({}, s, { x: x, y: y }), 1)); floatTxt({ x: x, y: y }, '增援', '#d8a088'); });
    }
  }
  async function playerPhase() {
    M.turn++; M.phase = 0; M.busy = true; clearSel();
    var o = M.obj;
    if (o.type === 'defend' && M.turn > o.turns) return win();
    M.units.forEach(function (u) { u.moved = false; });
    // 地形回復；MP 每回合回 5，城門／營寨上回 10
    M.units.forEach(function (u) { if (u.hp > 0 && u.side === M.phase) { var t2 = tile(u.x, u.y), add = t2.heal ? 10 : 5; u.mp = Math.min(u.g.mpMax, u.mp + add); } });
    M.units.forEach(function (u) { var t = tile(u.x, u.y); if (u.hp > 0 && u.side === 0 && t.heal && u.hp < u.max) { var h = Math.round(u.max * t.heal); u.hp = Math.min(u.max, u.hp + h); floatTxt(u, '+' + h, '#a8c890'); } });
    render();
    await banner('第 ' + M.turn + ' 回合　我方', '#9ab8d0');
    await runTurnEvents();
    suspend();
    M.busy = false; render();
  }
  function suspend() {
    store(SUS, { ch: M.ch, turn: M.turn, visited: M.visited, said: M.said, flags: M.flags, roster: SV.roster, mode: SV.mode,
      units: M.units.filter(function (u) { return u.hp > 0; }).map(function (u) { return { uid: u.uid, id: u.id, side: u.side, x: u.x, y: u.y, hp: u.hp, mp: u.mp, tiles: u.tiles, lv: u.lv, pers: u.pers, iq: u.iq, load: u.load, items: u.items, boss: u.boss, ai: u.ai }; }) });
  }
  function resume() {
    var s = load(SUS); if (!s) return titlePanel();
    SV = load(KEY) || newSave(s.mode); SV.roster = s.roster; SV.ch = s.ch;
    var C = CH[s.ch];
    M = { ch: s.ch, chName: C.name, map: C.map.map(function (r) { return (r + '........................').slice(0, MW); }), units: [], turn: s.turn - 1, phase: 0, floats: [], obj: C.obj, visited: s.visited || [], said: s.said || {}, flags: s.flags || {}, busy: true };
    s.units.forEach(function (o) { var u = mkUnit(o, o.side); if (o.side === 1) { u.lv = o.lv; u.g = makeG(o.id, o.lv, null); u.max = maxOf(u); } u.hp = Math.min(o.hp, u.max); u.mp = o.mp != null ? Math.min(o.mp, u.g.mpMax) : u.g.mpMax; u.tiles = o.tiles || 0; u.load = o.load; u.items = o.items || []; M.units.push(u); });
    buildBase(); setExtra('');
    // 回到那個回合開始（不重跑事件）
    M.turn = s.turn; M.phase = 0; M.units.forEach(function (u) { u.moved = false; }); clearSel(); M.busy = false; render();
  }

  // ─── 選取與行動 ───
  function clearSel() { M.sel = null; M.range = null; M.targets = null; M.heals = null; M.path = null; M.threat = null; M.st = 'idle'; }
  function rangeOf(u) {
    var r = reach(u), atk = {};
    Object.keys(r).forEach(function (k) { if (k[0] === '_') return; var p = k.split(','), rg = RANGE[u.g.type]; for (var dx = -rg[1]; dx <= rg[1]; dx++) for (var dy = -rg[1]; dy <= rg[1]; dy++) { var d = Math.abs(dx) + Math.abs(dy); if (d < rg[0] || d > rg[1]) continue; var kk = (+p[0] + dx) + ',' + (+p[1] + dy); if (!r[kk]) atk[kk] = 1; } });
    return { mv: r, atk: atk };
  }
  function tileFromEvent(e) { var rc = cv.getBoundingClientRect(), S3 = window.Oath.S3; if (S3 && S3.on() && S3.project) { var pk = S3.pick(e.clientX, e.clientY, rc); if (pk) return pk; } return [Math.floor((e.clientX - rc.left) / rc.width * MW), Math.floor((e.clientY - rc.top) / rc.height * MH)]; }
  function onMapMove(e) {
    if (!M) return;
    var p = tileFromEvent(e); M.cursor = p;
    var u = unitAt(p[0], p[1]); var nh = u ? unitCard(u) + terrCard(p[0], p[1]) : terrCard(p[0], p[1]);
    var el = $('slg-info'); if (el) el.classList.toggle('right', p[0] < MW / 2);
    if (nh !== infoHtml) { infoHtml = nh; if (el) el.innerHTML = infoHtml; }
    if (M.st === 'move' && M.range.mv[p[0] + ',' + p[1]]) M.path = pathTo(M.range.mv, p[0], p[1]); else if (M.st === 'move') M.path = null;
  }
  function onMapClick(e) {
    var S3c = window.Oath.S3; if (S3c && S3c.on() && S3c.consumeClick()) return;
    if (!M || M.busy || talkQ) { if (talkQ) nextTalk(); return; }
    var p = tileFromEvent(e), x = p[0], y = p[1], u = unitAt(x, y);
    if (M.phase !== 0) return;
    if (M.st === 'idle') {
      if (u && u.side === 0 && !u.moved) { M.sel = u; M.range = rangeOf(u); M.st = 'move'; M.threat = null; return; }
      if (u && u.side === 1) { M.threat = M.threat && M.threat.u === u ? null : (function () { var r = rangeOf(u); return { u: u, mv: r.mv, atk: r.atk }; })(); return; }
      M.threat = null; return;
    }
    if (M.st === 'move') {
      var k = x + ',' + y;
      if (M.range.mv[k]) { moveSel(x, y); return; }
      cancel(); return;
    }
    if (M.st === 'target') {
      if (u && M.targets.indexOf(u) >= 0) { forecast(M.sel, u); return; }
      backToAct(); return;
    }
    if (M.st === 'heal') {
      if (u && M.heals.indexOf(u) >= 0) { doHeal(M.sel, u); return; }
      backToAct(); return;
    }
  }
  function cancel() {
    if (!M || M.busy) return;
    if (M.st === 'move') { clearSel(); return; }
    if (M.st === 'act') { var s = M.sel; s.x = s.px = M.from[0]; s.y = s.py = M.from[1]; setExtra(''); M.st = 'move'; M.range = rangeOf(s); return; }
    if (M.st === 'target' || M.st === 'heal' || M.st === 'fc') { backToAct(); return; }
    clearSel();
  }
  async function animMove(u, path) {
    if (path && path.length > 1) u.tiles = (u.tiles || 0) + path.length - 1;
    u.walking = true;
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i];
      if (SL.fast) { u.px = b[0]; u.py = b[1]; continue; }
      for (var s = 1; s <= 5; s++) { u.px = a[0] + (b[0] - a[0]) * s / 5; u.py = a[1] + (b[1] - a[1]) * s / 5; await sleep(14); }
    }
    u.walking = false; var e = path[path.length - 1]; u.x = u.px = e[0]; u.y = u.py = e[1];
  }
  async function moveSel(x, y) {
    var u = M.sel, path = pathTo(M.range.mv, x, y);
    M.from = [u.x, u.y]; M.range = null; M.path = null; M.busy = true;
    await animMove(u, path);
    M.busy = false; actMenu();
  }
  function actMenu() {
    var u = M.sel, C = CH[M.ch]; M.st = 'act';
    var acts = [];
    if (targetsFrom(u, u.x, u.y).length) acts.push(['attack', '攻擊']);
    if (hasHeal(u) && healTargets(u).length) acts.push(['heal', '治療']);
    var tk = talkable(u); if (tk) acts.push(['talk', '對話']);
    var vk = u.x + ',' + u.y; if (tileCh(u.x, u.y) === 'V' && M.visited.indexOf(vk) < 0 && (C.visit || []).some(function (v) { return v.x === u.x && v.y === u.y; })) acts.push(['visit', '拜訪']);
    if (M.obj.type === 'seize' && u.id === LORD && tileCh(u.x, u.y) === 'C') acts.push(['seize', '佔領']);
    if (u.items.length && (u.hp < u.max || u.mp < u.g.mpMax)) acts.push(['item', '道具']);
    acts.push(['wait', '待機']);
    var left = (u.x + 1.2) / MW * 100, top = Math.min(u.y, MH - acts.length * .9) / MH * 100;
    if (u.x > MW - 5) left = (u.x - 3.6) / MW * 100;
    var S3 = window.Oath.S3; if (S3 && S3.on()) { var pp = S3.project(u.x, u.y, null); left = Math.min(80, pp[0] / 960 * 100 + 5); top = Math.max(8, Math.min(70, pp[1] / 520 * 100 - 12)); if (window.Oath.camAuto !== false) { left = 57; top = 34; } }
    setExtra('<div class="sact" style="left:' + left + '%;top:' + top + '%">' + acts.map(function (a) { return '<button data-act="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '<button data-act="back" class="back">返回</button></div>');
  }
  function backToAct() { M.targets = null; M.heals = null; actMenu(); }
  function healTargets(u) { return M.units.filter(function (v) { return v.hp > 0 && v.side === u.side && v !== u && man(u, v) === 1 && v.hp < v.max; }); }
  function talkable(u) { var C = CH[M.ch]; return (C.talk || []).filter(function (t) { return !M.flags['talk_' + t.b] && t.a === u.id && M.units.some(function (v) { return v.hp > 0 && v.side === 1 && v.id === t.b && man(u, v) === 1; }); })[0]; }
  function finishUnit(u) { u.moved = true; setExtra(''); clearSel(); render(); afterAction(); }
  async function afterAction() {
    var r = checkEnd(); if (r === 'win') return win(); if (r === 'lose') return lose();
    if (M.units.every(function (u) { return u.side !== 0 || u.hp <= 0 || u.moved; })) { await sleep(300); enemyPhase(); }
  }
  function forecast(a, t) {
    M.st = 'fc';
    var As = [a].concat(supporters(a, t)), Bs = [t].concat(supporters(t, a)), tl = tile(t.x, t.y);
    function col(list) { return list.map(function (u, i) { return '<div class="fcu"><img src="' + portrait(u.id) + '"><div><b>' + esc(u.g.name) + '</b> <small>' + GR().WPN[GR().weaponOf(u.g)] + ' ' + GR().rank(u.g.wp) + (i ? '・支援' : '') + '</small><div class="hpbar"><i style="width:' + Math.round(100 * u.hp / u.max) + '%"></i></div><small>HP ' + Math.round(u.hp) + ' / ' + u.max + '　MP ' + Math.round(u.mp) + '</small></div></div>'; }).join(''); }
    setExtra('<div class="spanel sfc"><h3>交戰預覽</h3><div class="fcrow"><div class="fcs p">' + col(As) + '</div><div class="vs">VS</div><div class="fcs e">' + col(Bs) + '</div></div>' +
      '<p>交戰地形：' + Du().TERR[tl.terr || 'plain'].name + (tl.def ? '　防守方地形加成 ' + '★'.repeat(tl.def) : '') + '　限時 16 秒（打不完就保留剩下的 HP）</p><p class="hint">相鄰的同伴會加入交戰；被包圍的一方很吃虧。</p>' +
      '<div class="dbtns"><button data-a="fight" class="big">開戰！</button><button data-a="fcback">取消</button></div></div>');
    M.fcTarget = t;
  }
  async function engage(att, def) {
    M.busy = true; setExtra(''); render();
    var C = CH[M.ch], As = [att].concat(supporters(att, def)), Bs = [def].concat(supporters(def, att));
    var bossU = [att, def].filter(function (u) { return u.side === 1 && C.boss && C.boss[u.id] && !M.said[u.uid]; })[0];
    if (bossU) { M.said[bossU.uid] = 1; await say([[bossU.g.name, C.boss[bossU.id]]]); }
    var player = att.side === 0 ? As : Bs, enemy = att.side === 0 ? Bs : As, tl = tile(def.x, def.y);
    function pack(list) { return list.map(function (u) { return { g: u.g, load: u.load, hp: u.hp, max: u.max, mp: u.mp, mpMax: u.g.mpMax, ref: u }; }); }
    var res = await new Promise(function (resolve) {
      Du().skirmish({ A: pack(player), B: pack(enemy), terr: tl.terr || 'plain', title: att.g.name + ' 攻擊 ' + def.g.name, time: 16, defSide: def.side === 0 ? 0 : 1, defMul: 1 + .08 * tl.def, instant: !SV.anim || SL.fast, speed: SV.speed, night: !!CH[M.ch].night }, resolve);
    });
    if (Du().Q && Du().Q.speed && SV.anim) SV.speed = Du().Q.speed;
    // 套用結果
    var enemies = res.B.map(function (r) { return r.ref; }), dead = [], ups = [];
    res.A.concat(res.B).forEach(function (r) { var u = r.ref, lost = Math.round(u.hp - r.hp); u.hp = r.hp; if (r.mp != null) u.mp = Math.max(0, r.mp); if (lost > 0) floatTxt(u, '-' + lost, u.side === 0 ? '#e09078' : '#e8dcb8'); if (u.hp <= 0) dead.push(u); });
    var myRes = att.side === 0 ? res.A : res.B, foeRes = att.side === 0 ? res.B : res.A;
    var em = foeRes.reduce(function (s, r) { return s + r.ref.max; }, 0) / foeRes.length;
    var foeP = foeRes.reduce(function (s, r) { return s + GR().power(s8of(r.ref)); }, 0) / foeRes.length;
    myRes.forEach(function (r) { var u = r.ref; if (u.hp <= 0 || u.side !== 0) return; var e = r.ev || {}; growUnit(u, Object.assign({}, e, { tiles: u.tiles }), { em: em, foeP: foeP, low: u.hp < u.max * .3 }, ups); });
    for (var i = 0; i < dead.length; i++) await unitDown(dead[i]);
    if (ups.length) await showGrowth(ups);
    syncRoster();
    M.busy = false; render();
  }
  function s8of(u) { return { hp: u.max, pow: u.g.str, mag: u.g.int, skl: u.g.skl, spd: u.g.agi, def: u.g.lead, res: u.g.res }; }
  // 依照做過的事成長；有長東西就記到 ups 給成長報告
  function growUnit(u, ev, ctx, ups) {
    var r = rosterOf(u.id); if (!r) return;
    var f = ctx.foeP ? clamp(ctx.foeP / GR().power(r.s8), .3, 1.25) : 1;
    var out = GR().grow(r, baseDef(u.id), ev, { f: f, em: ctx.em, low: ctx.low });
    u.tiles = 0;
    var om = u.max, omp = u.g.mpMax; u.g = makeG(u.id, 1, r); u.max = maxOf(u); u.hp = Math.min(u.max, u.hp + (u.max - om)); u.mp = Math.min(u.g.mpMax, u.mp + (u.g.mpMax - omp));
    var learned = [];
    if (out.rankUp) baseDef(u.id).moves.forEach(function (id, i) { var need = GR().moveReq(baseDef(u.id), i); if (need > r.wp - out.wg && need <= r.wp) learned.push(Du().MV[id].name); });
    out.gains.forEach(function (gn, i) { setTimeout(function () { if (M) floatTxt({ x: u.x, y: u.y - .6 - i * .4 }, GR().SNAME[gn[0]] + ' +' + gn[1], '#c8d8a0'); }, SL.fast ? 0 : i * 260); });
    if (out.gains.length || out.rankUp) ups.push({ u: u, gains: out.gains, rankUp: out.rankUp, learned: learned, wp: r.wp, w0: r.wp - out.wg });
  }
  function showGrowth(ups) {
    if (SL.fast) return Promise.resolve();
    var G8 = GR();
    return new Promise(function (res) {
      M.lvRes = res;
      setExtra('<div class="spanel slv sgrow"><h3>成長報告</h3>' + ups.map(function (L) {
        var u = L.u, w = G8.WPN[G8.weaponOf(u.g)];
        return '<div class="grow"><img src="' + portrait(u.id) + '"><div><b>' + esc(u.g.name) + '</b><div class="lvst">' + L.gains.map(function (gn) { return '<span class="up">' + G8.SNAME[gn[0]] + ' +' + gn[1] + '</span>'; }).join('') +
          (L.rankUp ? '<span class="up rk">' + w + ' ' + L.rankUp[0] + ' → ' + L.rankUp[1] + '！</span>' : '') + (L.learned.length ? '<span class="up rk">習得：' + L.learned.map(esc).join('、') + '</span>' : '') + '</div></div></div>';
      }).join('') + '<button data-a="lvok" class="big">好</button></div>');
    });
  }
  async function unitDown(u) {
    if (u.side === 1) { floatTxt(u, '擊破', '#d8b060'); return; }
    var line = DEATH[u.id] || '……撤退了。';
    if (u.id === LORD) { await say([[LORDN, '父王……對不起……我……']]); return; }
    await say([[u.g.name, line]]);
    var r = SV.roster.filter(function (x) { return x.id === u.id; })[0];
    if (r && SV.mode === 'classic') r.dead = true;
  }
  function syncRoster() {
    M.units.forEach(function (u) { if (u.side !== 0) return; var r = SV.roster.filter(function (x) { return x.id === u.id; })[0]; if (!r) return; r.load = u.load.slice(); r.items = u.items; });
  }
  function checkEnd() {
    var L = lord(); if (!L || L.hp <= 0) return 'lose';
    var o = M.obj, foes = M.units.filter(function (u) { return u.side === 1 && u.hp > 0; });
    if (o.type === 'defend' && foes.some(function (u) { return u.x === o.gate[0] && u.y === o.gate[1]; })) return 'lose';
    if (o.type === 'boss' && !foes.some(function (u) { return u.uid === o.boss; })) return 'win';
    if (o.type === 'rout' && !foes.length) return 'win';
    if (o.type === 'seize' && M.flags.seized) return 'win';
    return null;
  }
  async function doHeal(u, t) {
    M.busy = true; setExtra('');
    var h = Math.round(t.max * .3); t.hp = Math.min(t.max, t.hp + h); floatTxt(t, '+' + h, '#a8c890');
    var ups = []; growUnit(u, { heal: h, heals: 1, tiles: u.tiles }, { em: t.max }, ups); if (ups.length) await showGrowth(ups);
    syncRoster(); M.busy = false; finishUnit(u);
  }

  // ════════════════ 敵方回合 ════════════════
  async function enemyPhase() {
    M.phase = 1; M.busy = true; clearSel(); render();
    M.units.forEach(function (u) { if (u.side === 1) { u.moved = false; if (u.hp > 0) u.mp = Math.min(u.g.mpMax, u.mp + (tile(u.x, u.y).heal ? 10 : 5)); } });
    await banner('第 ' + M.turn + ' 回合　敵方', '#d8a088');
    await reinforce(); await randomReinf();
    M.pthreat = playerThreat();
    var list = M.units.filter(function (u) { return u.side === 1 && u.hp > 0 && !u.moved; });
    var L = lord(); list.sort(function (a, b) { return man(a, L) - man(b, L); });
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (e.hp <= 0) continue;
      await enemyAct(e); e.moved = true;
      var r = checkEnd(); if (r === 'win') return win(); if (r === 'lose') return lose();
    }
    // 敵方回合結束：敵人站在營寨上也會回復
    M.units.forEach(function (u) { var t = tile(u.x, u.y); if (u.hp > 0 && u.side === 1 && t.heal) u.hp = Math.min(u.max, u.hp + Math.round(u.max * t.heal * .5)); });
    playerPhase();
  }
  function bestAttack(e, tiles) {
    var best = null;
    tiles.forEach(function (k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      M.units.forEach(function (t) {
        if (t.hp <= 0 || t.side === e.side || !inRange(e, x, y, t)) return;
        var sc = 100 - t.hp / t.max * 60 + (t.g.type === 'str' ? 12 : 0) + (t.id === LORD ? 10 : 0) + tile(x, y).def * 6 - supporters(t).length * 9 + (Math.abs(x - t.x) + Math.abs(y - t.y) === 2 && e.g.type !== 'gen' && e.g.type !== 'cav' ? 8 : 0);
        if (!best || sc > best.sc) best = { sc: sc, x: x, y: y, t: t };
      });
    });
    return best;
  }
  // ════════════════ 敵軍 AI：個性 × 智慧 ════════════════
  // 個性決定「想打誰、敢不敢冒險、要不要跟同伴一起行動」；智慧（1～3）越低，判斷越隨便。
  var PERS = {
    reckless: { n: '魯莽', d: '看到誰就衝誰，不管地形和包圍。', kill: .6, finish: .5, soft: 0, lord: .3, terrain: 0, team: 0, safety: 0, min: -999 },
    hunter: { n: '獵殺', d: '專挑打得死的、HP 低的、治療師和術士，也盯著王女。', kill: 1.6, finish: 1.3, soft: 1.3, lord: .8, terrain: .4, team: .3, safety: .2, min: -999 },
    cautious: { n: '謹慎', d: '只打有把握的仗，站好地形，HP 低就撤退到營寨或森林。', kill: 1, finish: .8, soft: .5, lord: .5, terrain: 1.3, team: 1, safety: 1.3, min: 55, retreat: .45 },
    tactician: { n: '軍師', d: '和同伴一起推進、爭取支援，避開包圍，優先打王女。', kill: 1.2, finish: 1, soft: 1, lord: 1.2, terrain: 1, team: 1.6, safety: .8, min: 35 },
  };
  var DEFPERS = { imp_sword: ['reckless', 'hunter'], imp_spear: ['cautious', 'tactician'], imp_bow: ['hunter', 'cautious'], imp_cav: ['reckless', 'hunter'], imp_mage: ['tactician', 'cautious'], hek: ['reckless'], brand: ['tactician'], kassel: ['hunter'], drass: ['reckless'] };
  function assignPers(u, o) {
    var list = DEFPERS[u.id] || ['reckless', 'hunter', 'cautious', 'tactician'];
    u.pers = o.pers || list[(Math.random() * list.length) | 0];
    u.iq = o.iq || (u.boss ? 3 : 1 + ((Math.random() * 2) | 0));
  }
  function persTag(u) { var P = PERS[u.pers]; return P ? '<div class="pers" title="' + esc(P.d) + '">個性：' + P.n + '　智慧 ' + '★'.repeat(u.iq) + '☆'.repeat(3 - u.iq) + '</div>' : ''; }
  // 我方下回合能打到的格子（每格幾個人）
  function playerThreat(side) {
    side = side || 0; var th = {};
    M.units.forEach(function (u) {
      if (u.side !== side || u.hp <= 0) return; var r = reach(u), rg = RANGE[u.g.type], seen = {};
      Object.keys(r).forEach(function (k) { if (k[0] === '_') return; var p = k.split(','), x = +p[0], y = +p[1];
        for (var dx = -rg[1]; dx <= rg[1]; dx++) for (var dy = -rg[1]; dy <= rg[1]; dy++) { var d = Math.abs(dx) + Math.abs(dy); if (d < rg[0] || d > rg[1]) continue; var kk = (x + dx) + ',' + (y + dy); if (!seen[kk]) { seen[kk] = 1; th[kk] = (th[kk] || 0) + 1; } } });
    });
    return th;
  }
  function allyAdj(e, x, y) { return M.units.filter(function (v) { return v.hp > 0 && v.side === e.side && v !== e && Math.abs(v.x - x) + Math.abs(v.y - y) === 1; }).length; }
  function atkOf(u) { return u.g.type === 'str' ? u.g.int : u.g.str; }
  function defOf(u, mag) { return mag ? (u.g.res || u.g.lead) : u.g.lead; }
  function estDmg(e, t) { return t.max * .32 * atkOf(e) / Math.max(20, defOf(t, e.g.type === 'str')) * (e.max / 2500); }
  function enemyChoose(e, tiles, th) {
    var P = PERS[e.pers] || PERS.reckless, noise = (3 - (e.iq || 1)) * 16, best = null;
    tiles.forEach(function (k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      M.units.forEach(function (t) {
        if (t.hp <= 0 || t.side === e.side || !inRange(e, x, y, t)) return;
        var sc = 50, est = estDmg(e, t) * (1 + .3 * allyAdj(e, x, y));
        if (est >= t.hp) sc += 60 * P.kill;
        sc += (1 - t.hp / t.max) * 40 * P.finish;
        if (t.g.type === 'str' || hasHeal(t)) sc += 15 * P.soft;
        if (t.id === LORD) sc += 25 * P.lord;
        sc += tile(x, y).def * 8 * P.terrain;
        sc += allyAdj(e, x, y) * 10 * P.team - supporters(t).length * 10 * P.team;
        if (Math.abs(x - t.x) + Math.abs(y - t.y) === 2) sc += 8 * P.terrain;
        sc -= (th[k] || 0) * 5 * P.safety;
        if (P.retreat && e.hp < e.max * .6) sc -= 15;
        sc += (Math.random() - .5) * noise;
        if (!best || sc > best.sc) best = { sc: sc, x: x, y: y, t: t };
      });
    });
    return best;
  }
  async function enemyAct(e) {
    var o = M.obj, P = PERS[e.pers] || PERS.reckless, th = M.pthreat || {};
    if (e.ai === 'wait') { var near = M.units.some(function (p) { return p.side === 0 && p.hp > 0 && man(p, e) <= MOV[e.g.type] + 3; }); if (!near) return; e.ai = 'charge'; }
    if (e.ai === 'guard') {
      var b0 = enemyChoose(e, [e.x + ',' + e.y], th);
      if (b0) await engage(e, b0.t);
      return;
    }
    var r = reach(e), tiles = Object.keys(r).filter(function (k) { return k[0] !== '_'; });
    var foes = M.units.filter(function (p) { return p.side === 0 && p.hp > 0; });
    // 謹慎：HP 低就撤退（往營寨、城門或森林，遠離我軍）
    if (P.retreat && e.hp < e.max * P.retreat) {
      var rk = null, rs = -Infinity;
      tiles.forEach(function (k) { var pp = k.split(','), x = +pp[0], y = +pp[1], t = tile(x, y), dmin = Math.min.apply(null, foes.map(function (f) { return Math.abs(f.x - x) + Math.abs(f.y - y); }));
        var sc = (t.heal ? 40 : 0) + t.def * 10 + Math.min(dmin, 8) * 4 - (th[k] || 0) * 12 + (Math.random() - .5) * (3 - e.iq) * 10; if (sc > rs) { rs = sc; rk = k; } });
      if (rk && rk !== e.x + ',' + e.y) { var rp = rk.split(','); floatTxt(e, '撤退', '#c8b8a0'); await animMove(e, pathTo(r, +rp[0], +rp[1])); }
      return;
    }
    var b = enemyChoose(e, tiles, th);
    if (b && b.sc >= P.min) {
      if (b.x !== e.x || b.y !== e.y) await animMove(e, pathTo(r, b.x, b.y));
      await sleep(120);
      await engage(e, b.t); return;
    }
    // 沒有好打的：往目標前進。獵殺型盯最弱的人，軍師盯王女；謹慎和軍師會避開我軍火力、靠著同伴走
    var goals;
    if (o.type === 'defend') goals = [o.gate];
    else if (e.pers === 'tactician' && lord()) goals = [[lord().x, lord().y]];
    else if (e.pers === 'hunter') { var weak = foes.slice().sort(function (a, c) { return (a.hp / a.max + (a.g.type === 'str' ? -.2 : 0)) - (c.hp / c.max + (c.g.type === 'str' ? -.2 : 0)); })[0]; goals = weak ? [[weak.x, weak.y]] : []; }
    else goals = foes.map(function (p) { return [p.x, p.y]; });
    var dm = distMap(e, goals), bestK = null, bd = Infinity, here = e.x + ',' + e.y;
    tiles.forEach(function (k) {
      var d = dm[k]; if (d == null) return; var pp = k.split(',');
      var sc = d + (th[k] || 0) * 3 * P.safety - allyAdj(e, +pp[0], +pp[1]) * 2 * P.team - tile(+pp[0], +pp[1]).def * P.terrain + (Math.random() - .5) * (3 - e.iq) * 2;
      if (sc < bd) { bd = sc; bestK = k; }
    });
    // 謹慎型：前進會被三個人以上打到就待在原地
    if (e.pers === 'cautious' && bestK && (th[bestK] || 0) >= 3 && (th[here] || 0) < 3) bestK = here;
    if (bestK && bestK !== here) { var pq = bestK.split(','); await animMove(e, pathTo(r, +pq[0], +pq[1])); }
  }
  // 增援：營寨出兵（我方站在營寨上，或營寨被我方佔住就不會出）
  async function reinforce() {
    var C = CH[M.ch]; if (!C.reinf) return;
    M.flags.rn = M.flags.rn || {};
    for (var i = 0; i < C.reinf.length; i++) {
      var rf = C.reinf[i], n = M.flags.rn[i] || 0;
      if (M.turn < rf.from || (M.turn - rf.from) % rf.every || n >= rf.max) continue;
      var occ = unitAt(rf.at[0], rf.at[1]);
      if (occ && occ.side === 0) { if (!M.said['cut' + i]) { M.said['cut' + i] = 1; floatTxt({ x: rf.at[0], y: rf.at[1] }, '增援被截斷', '#a8c890'); } continue; }
      var spot = [[0, 0], [0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(function (d) { return [rf.at[0] + d[0], rf.at[1] + d[1]]; }).filter(function (p) { return isFinite(cost({ g: { type: 'gen' } }, p[0], p[1])) && !unitAt(p[0], p[1]); })[0];
      if (!spot) continue;
      var id = rf.units[n % rf.units.length], nu = mkUnit({ id: id, x: spot[0], y: spot[1], lv: rf.lv }, 1);
      nu.moved = true; M.units.push(nu); M.flags.rn[i] = n + 1;
      floatTxt({ x: spot[0], y: spot[1] }, '增援', '#d8a088'); await sleep(350);
    }
  }
  // 隨機增援：從第 4 回合起，每個敵方回合有機會在地圖邊緣（離我方遠的地方）冒出 1～2 名帝國兵
  async function randomReinf() {
    var C = CH[M.ch], cfg = Object.assign({ from: 4, chance: .25, max: 2 }, C.rreinf || {});
    if (C.rreinf === false || M.turn < cfg.from) return;
    M.flags.rr = M.flags.rr || 0; if (M.flags.rr >= cfg.max || Math.random() > cfg.chance) return;
    var pool = cfg.units || C.enemies.filter(function (e) { return /^imp_/.test(e.id); }).map(function (e) { return e.id; });
    if (!pool.length) return;
    var lvs = C.enemies.filter(function (e) { return /^imp_/.test(e.id); }).map(function (e) { return e.lv || 1; }), lv = cfg.lv || Math.max(1, Math.round(lvs.reduce(function (a, b) { return a + b; }, 0) / lvs.length) - 1);
    var mine = M.units.filter(function (u) { return u.side === 0 && u.hp > 0; }), spots = [];
    for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
      if (!(x <= 1 || y <= 1 || x >= MW - 2 || y >= MH - 2) || x < MW / 2) continue;
      if (!isFinite(cost({ g: { type: 'gen' } }, x, y)) || unitAt(x, y)) continue;
      var dmin = Math.min.apply(null, mine.map(function (u) { return Math.abs(u.x - x) + Math.abs(u.y - y); }));
      if (dmin < 5) continue;
      spots.push([x, y, Math.min(dmin, 9) + Math.random() * 6]);
    }
    if (!spots.length) return;
    spots.sort(function (a, b) { return b[2] - a[2]; });
    var n = M.turn >= 5 && Math.random() < .5 ? 2 : 1, base = spots[0], got = [];
    spots.sort(function (a, b) { return Math.abs(a[0] - base[0]) + Math.abs(a[1] - base[1]) - Math.abs(b[0] - base[0]) - Math.abs(b[1] - base[1]); });
    for (var i = 0; i < n && i < spots.length; i++) {
      var nu = mkUnit({ id: pool[(Math.random() * pool.length) | 0], x: spots[i][0], y: spots[i][1], lv: lv }, 1);
      nu.moved = true; M.units.push(nu); got.push(nu);
    }
    M.flags.rr++;
    if (!SL.fast) await banner('敵軍增援！', '#b87a64');
    got.forEach(function (u) { floatTxt(u, '增援', '#d8a088'); });
    if (!SL.fast) await sleep(350);
  }
  function distMap(u, goals) {
    var d = {}, q = [];
    goals.forEach(function (g0) { var k = g0[0] + ',' + g0[1]; d[k] = 0; q.push([g0[0], g0[1], 0]); });
    while (q.length) {
      q.sort(function (a, b) { return a[2] - b[2]; });
      var c = q.shift();
      DIRS.forEach(function (dd) { var nx = c[0] + dd[0], ny = c[1] + dd[1], cc = cost(u, nx, ny); if (!isFinite(cc)) return; var nc = c[2] + cc, k = nx + ',' + ny; if (d[k] != null && d[k] <= nc) return; d[k] = nc; q.push([nx, ny, nc]); });
    }
    return d;
  }

  // ════════════════ 勝負 ════════════════
  async function win() {
    M.busy = true; store(SUS, null); syncRoster();
    await banner('勝利！', '#c8d8a0');
    var C = CH[M.ch];
    await say(C.outro);
    // 休閒模式：撤退的人歸隊
    SV.roster.forEach(function (r) { if (SV.mode !== 'classic') r.dead = false; });
    SV.ch = M.ch + 1; saveCampaign();
    var last = SV.ch >= CH.length;
    setExtra('<div class="spanel sres"><h2>' + esc(C.name) + '　完成</h2><p>回合數：' + M.turn + '　存活：' + aliveRoster().length + ' 人</p>' +
      (last ? '<p>目前的章節到此結束，後面的章節製作中。感謝遊玩！</p><div class="dbtns"><button data-a="quit" class="big">回主選單</button></div>' : '<div class="dbtns"><button data-a="next" class="big">下一章：' + esc(CH[SV.ch].name) + '</button><button data-a="quit">存檔並回主選單</button></div>') + '</div>');
  }
  async function lose() {
    M.busy = true;
    await banner('敗北……', '#d8a088');
    setExtra('<div class="spanel sres"><h2>敗北</h2><p>' + (lord() && lord().hp > 0 ? '防線失守了。' : LORDN + '被擊破了。') + '</p><div class="dbtns"><button data-a="retry" class="big">重新挑戰本章</button><button data-a="quit">回主選單</button></div></div>');
  }

  // ─── 按鈕 ───
  function onUiClick(ev) {
    if (ev.target.closest('#slg-talk')) { nextTalk(); return; }
    var b = ev.target.closest('button'); if (!b) return;
    var a = b.dataset.a;
    if (a === 'quit') { if (M && M.turn > 0 && !M.busy) suspend(); SL.close(); return; }
    if (a === 'new-classic' || a === 'new-casual') { if (load(KEY) && !confirm('開新遊戲會覆蓋原本的進度，確定嗎？')) return; SV = newSave(a === 'new-classic' ? 'classic' : 'casual'); store(SUS, null); startChapter(0); return; }
    if (a === 'cont') { SV = load(KEY); startChapter(SV.ch); return; }
    if (a === 'resume') { resume(); return; }
    if (a === 'next') { startChapter(SV.ch); return; }
    if (a === 'retry') { SV = load(KEY) || SV; SV.roster.forEach(function (r) { if (SV.mode !== 'classic') r.dead = false; }); startChapter(M.ch); return; }
    if (b.dataset.pick) {
      var id = b.dataset.pick, i = M.pick.indexOf(id), slots = CH[SV.ch].deploy.length;
      if (i >= 0) { if (id === LORD) return alert(LORDN + '必須出陣'); M.pick.splice(i, 1); } else { if (M.pick.length >= slots) return alert('最多出陣 ' + slots + ' 人'); M.pick.push(id); }
      prepPanel(); return;
    }
    if (b.dataset.ld) {
      var pr = b.dataset.ld.split(':'), r = SV.roster.filter(function (x) { return x.id === pr[0]; })[0], k = r.load.indexOf(pr[1]);
      if (k < 0 && !unlocked(r, pr[1])) return;
      if (k >= 0) { if (r.load.length > 1) r.load.splice(k, 1); } else { if (r.load.length >= 2) r.load.shift(); r.load.push(pr[1]); }
      saveCampaign(); prepPanel(); return;
    }
    if (a === 'deploy') { SV.roster.forEach(function (r) { var gg = baseDef(r.id); while (r.load.length < 2) r.load.push(gg.moves.filter(function (m) { return r.load.indexOf(m) < 0; })[0]); }); deploy(); return; }
    if (a === 'end') { if (M.phase === 0 && !M.busy) { clearSel(); setExtra(''); enemyPhase(); } return; }
    if (a === 'vreset') { if (window.Oath.S3) window.Oath.S3.resetView(); if (window.Oath.D3) window.Oath.D3.resetUser(); return; }
    if (a === 'cam') { window.Oath.camAuto = window.Oath.camAuto === false; try { localStorage.setItem('oath-cam', window.Oath.camAuto ? '1' : '0'); } catch (e) { /* 無 */ } render(); return; }
    if (a === 'v3d') { window.Oath.view3d = window.Oath.view3d === false; try { localStorage.setItem('oath-3d', window.Oath.view3d ? '1' : '0'); } catch (e) { /* 存不下就算了 */ } render(); return; }
    if (a === 'anim') { SV.anim = !SV.anim; saveCampaign(); render(); return; }
    if (a === 'spd') { SV.speed = SV.speed === 1 ? 2 : SV.speed === 2 ? 4 : 1; saveCampaign(); render(); return; }
    if (a === 'menu') { if (M && M.busy) return; setExtra('<div class="spanel smenu"><h3>選單</h3><div class="dbtns col"><button data-a="close">繼續作戰</button><button data-a="retry">重新開始本章</button><button data-a="quit">中斷存檔，回主選單</button></div></div>'); return; }
    if (a === 'close') { setExtra(''); return; }
    if (a === 'lvok') { var res = M.lvRes; M.lvRes = null; setExtra(''); if (res) res(); return; }
    if (a === 'fight') { var at = M.sel, tg = M.fcTarget; M.fcTarget = null; clearSel(); engage(at, tg).then(function () { at.moved = true; render(); afterAction(); }); return; }
    if (a === 'fcback') { backToAct(); return; }
    var act = b.dataset.act; if (!act) return;
    var u = M.sel;
    if (act === 'back') { cancel(); return; }
    if (act === 'wait') { finishUnit(u); return; }
    if (act === 'attack') { M.targets = targetsFrom(u, u.x, u.y); M.st = 'target'; setExtra('<div class="shint">點選要攻擊的敵人（右鍵取消）</div>'); return; }
    if (act === 'heal') { M.heals = healTargets(u); M.st = 'heal'; setExtra('<div class="shint">點選要治療的同伴（回復 30% 兵力）</div>'); return; }
    if (act === 'talk') {
      var tk = talkable(u); M.busy = true; setExtra('');
      say(tk.say).then(function () {
        M.flags['talk_' + tk.b] = 1;
        var v = M.units.filter(function (w) { return w.side === 1 && w.id === tk.b && w.hp > 0; })[0];
        if (v) { v.side = 0; v.boss = false; v.moved = true; delete imgCache[v.id + '|0|1']; if (!SV.roster.some(function (r) { return r.id === v.id; })) { var re = rosterEntry(v.id, v.lv); re.load = v.load.slice(); SV.roster.push(re); } }
        M.busy = false; finishUnit(u);
      });
      return;
    }
    if (act === 'visit') {
      var vs = (CH[M.ch].visit || []).filter(function (v) { return v.x === u.x && v.y === u.y; })[0]; M.visited.push(u.x + ',' + u.y); buildBase(); M.busy = true; setExtra('');
      say(vs.say || []).then(function () {
        if (vs.item) { if (u.items.length < 3) u.items.push(vs.item); floatTxt(u, '得到' + ITEMS[vs.item].n, '#c8b070'); }
        if (vs.join && !SV.roster.some(function (r) { return r.id === vs.join.id; })) {
          SV.roster.push(rosterEntry(vs.join.id, vs.join.lv));
          var spot = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1]].map(function (d) { return [u.x + d[0], u.y + d[1]]; }).filter(function (p) { return isFinite(cost({ g: { type: 'gen' } }, p[0], p[1])) && !unitAt(p[0], p[1]); })[0];
          if (spot) { var nu = mkUnit({ id: vs.join.id, x: spot[0], y: spot[1] }, 0); nu.moved = true; M.units.push(nu); floatTxt(nu, '加入', '#9ab8d0'); }
        }
        syncRoster(); M.busy = false; finishUnit(u);
      });
      return;
    }
    if (act === 'seize') { M.flags.seized = 1; finishUnit(u); return; }
    if (act === 'item') {
      setExtra('<div class="sact" style="left:40%;top:40%">' + u.items.map(function (it, i) { return '<button data-use="' + i + '" title="' + esc(ITEMS[it].d) + '">' + ITEMS[it].n + '</button>'; }).join('') + '<button data-act="back2" class="back">返回</button></div>');
      return;
    }
    if (act === 'back2') { actMenu(); return; }
  }
  // 道具按鈕（data-use）
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#slg-ui button[data-use]'); if (!b || !M || !M.sel) return;
    var u = M.sel, it = u.items.splice(+b.dataset.use, 1)[0], h = Math.round(u.max * (ITEMS[it].heal || 0)), mp = Math.round(u.g.mpMax * (ITEMS[it].mp || 0));
    if (h) { u.hp = Math.min(u.max, u.hp + h); floatTxt(u, '+' + h, '#a8c890'); } if (mp) { u.mp = Math.min(u.g.mpMax, u.mp + mp); floatTxt({ x: u.x, y: u.y - .5 }, 'MP +' + mp, '#9aaee0'); } syncRoster(); finishUnit(u);
  });

  // 測試用：我方自動行動一回合（簡單的 AI，跟敵軍一樣找最好打的目標）
  SL.botTurn = async function () {
    var mine = M.units.filter(function (u) { return u.side === 0 && u.hp > 0 && !u.moved; });
    for (var i = 0; i < mine.length; i++) {
      var u = mine[i]; if (u.hp <= 0 || M.phase !== 0 || checkEnd()) break;
      var r = reach(u), tiles = Object.keys(r).filter(function (k) { return k[0] !== '_'; });
      var cautious = (u.id === LORD && M.units.some(function (v) { return v.side === 0 && v.hp > 0 && v !== u; })) || M.obj.type === 'defend';
      var eth = u.id === LORD ? playerThreat(1) : null;
      if (eth) tiles = tiles.filter(function (k) { return (eth[k] || 0) <= 1; }).concat(tiles.filter(function (k) { return (eth[k] || 0) > 1; }).length && !tiles.some(function (k) { return (eth[k] || 0) <= 1; }) ? tiles : []);
      var b = bestAttack(u, tiles);
      if (b && (!cautious || b.t.hp / b.t.max < .5 && u.hp / u.max > .6)) {
        await animMove(u, pathTo(r, b.x, b.y)); await engage(u, b.t);
      } else {
        var goals;
        if (M.obj.type === 'seize' && u.id === LORD && !M.units.some(function (e) { return e.side === 1 && e.hp > 0 && e.uid === 'boss'; })) goals = [M.obj.at || [20, 2]];
        else if (u.id === LORD) goals = M.units.filter(function (v) { return v.side === 0 && v.hp > 0 && v !== u; }).map(function (v) { return [v.x, v.y]; });
        else if (M.obj.type === 'defend') goals = [[M.obj.gate[0] + 2, M.obj.gate[1]]];
        else goals = M.units.filter(function (e) { return e.side === 1 && e.hp > 0; }).map(function (e) { return [e.x, e.y]; });
        var dm = distMap(u, goals), bk = null, bd = Infinity;
        tiles.forEach(function (k) { if (dm[k] != null && dm[k] < bd) { bd = dm[k]; bk = k; } });
        if (u.id === LORD && M.obj.type !== 'seize' && M.turn < 8) bk = null;
        if (bk) { var pp = bk.split(','); await animMove(u, pathTo(r, +pp[0], +pp[1])); }
        if (M.obj.type === 'seize' && u.id === LORD && tileCh(u.x, u.y) === 'C') M.flags.seized = 1;
      }
      u.moved = true;
    }
    var e = checkEnd(); if (e === 'win') return win(); if (e === 'lose') return lose();
    return enemyPhase();
  };
  // 測試用
  SL.CH = CH; SL.TILES = TILES; SL.GEN = GEN; SL.state = function () { return M; }; SL.save = function () { return SV; };
  SL.retryChapter = function () { SV.roster.forEach(function (r) { if (SV.mode !== 'classic') r.dead = false; }); return startChapter(M.ch); };
  SL.reach = reach; SL.engage = engage; SL.enemyPhase = enemyPhase; SL.newGame = function (mode) { SV = newSave(mode || 'casual'); return SV; }; SL.startChapter = startChapter; SL.deploy = deploy; SL.MOV = MOV;
})();
