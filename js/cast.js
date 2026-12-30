// 《晨曦誓約》世界觀、種族、角色（全部原創）
(function () {
  'use strict';
  var O = window.Oath = window.Oath || {};
  O.TITLE = '晨曦誓約';
  O.STORY = [
    '艾爾瓦王國在一夜之間被黑曜帝國攻陷。帝國用「星脈熔爐」抽取大地的力量，驅動符文兵器，並把羽族、獸族這些古老種族當成奴隸與燃料。',
    '王女緹雅在老騎士葛雷翰的護送下逃出王都。她手背上有一道王家世代相傳的印記「晨曦誓約」，只會回應真心立下的誓言：誰與她立誓並肩，誰就能在戰場上得到印記的庇護。',
    '為了奪回家園、解放各族，緹雅必須讓彼此仇視了數百年的種族重新站在一起。而黑曜皇帝真正想喚醒的，是沉睡在星脈最深處、連龍裔都不敢提起名字的東西。',
  ];
  O.RACES = [
    { id: 'human', name: '人類', d: '數量最多，職業最多樣。各職業都能轉職，成長平均。', trait: '可轉職；騎乘馬或獅鷲。' },
    { id: 'wing', name: '羽族', d: '背生灰白羽翼的山地民族，曾是天空的主人。被帝國剪羽奴役，倖存者對人類又恨又怕。', trait: '飛行：無視地形移動；但被弓箭打中傷害加倍。' },
    { id: 'beast', name: '獸族', d: '狼族與豹族的部落，平時是人形，戰意高漲時化為獸形。重視血盟與承諾。', trait: '化身：戰鬥中累積戰意後變身，攻速大增，數回合後解除。' },
    { id: 'dragon', name: '龍裔', d: '遠古巨龍的後代，壽命近千年，幾乎已經絕跡。擁有化為龍形的力量，但每次化龍都會消耗生命。', trait: '化龍：需要龍晶，化龍時能力大幅提升；龍晶有使用次數。' },
    { id: 'elf', name: '森精', d: '住在古森林深處、與樹木共生的長耳民族。不輕易離開森林，精通歌詠治療與弓術。', trait: '林中迴避大增；歌詠能讓相鄰同伴再行動一次（每章限次）。' },
  ];
  // look 欄位說明見 heroes.js：skin 膚色、hair 髮色、hairStyle 髮型、main/sub 衣服主色/副色、armor 服裝、weapon 武器、mount 坐騎、wing 翅膀、ears 耳朵、tail 尾巴、horns 角…
  var SK = { light: '#e8c4a0', fair: '#f0d0b0', tan: '#c8946a', brown: '#a87048', pale: '#e8d8c8', dusk: '#b88c7a' };
  O.CAST = [
    { no: 1, id: 'tia', name: '緹雅・艾爾瓦', en: 'Tia Elvarre', race: 'human', cls: '王女（細劍士）', promo: '晨曦領主', age: 17, side: 'ally',
      bio: '艾爾瓦王國的王女，手背上有「晨曦誓約」的印記。從小被當成外交的籌碼養大，劍術是偷偷跟葛雷翰學的。逃亡途中第一次殺人之後，她決定不再讓別人替她背負選擇。',
      personality: '倔強、溫柔，講話直接；不擅長說謊。', look: { sex: 'F', skin: SK.fair, hair: '#c4c0b8', hairStyle: 'pony', eye: '#3a5a6a', main: '#3e5470', sub: '#5a7090', cape: '#7a3434', armor: 'tunic', pants: '#38404e', boots: '#4a3628', weapon: 'rapier', circlet: '#b8963a' } },
    { no: 2, id: 'graham', name: '葛雷翰', en: 'Graham', race: 'human', cls: '重甲騎士', promo: '城塞守護者', age: 52, side: 'ally',
      bio: '王家近衛隊長，緹雅的劍術老師。王都陷落那晚，他選擇保護王女而不是國王，這件事他從沒原諒自己。腳步慢、嘴巴更硬，但總是站在最前面。',
      personality: '嚴厲、沉默寡言，私下會偷偷替大家補襪子。', look: { sex: 'M', skin: SK.light, hair: '#8a8a88', hairStyle: 'helmPlume', plume: '#6a3a34', beard: '#9a9890', main: '#3e4c5e', metal: '#7e848c', armor: 'plate', pants: '#4a4e56', boots: '#5a5e66', weapon: 'lance', shield: '#4a5a6e' } },
    { no: 3, id: 'rowan', name: '羅文', en: 'Rowan', race: 'human', cls: '槍騎兵', promo: '聖槍騎士', age: 19, side: 'ally',
      bio: '邊境牧馬人家的三男，騎著愛馬「栗子」投奔王女，說是「因為馬想去」。開朗愛吹牛，打起仗卻意外冷靜。和席菈從小吵到大。',
      personality: '樂天、話多、講義氣。', look: { sex: 'M', skin: SK.light, hair: '#8a4a2e', hairStyle: 'spiky', main: '#7a4a32', sub: '#9a6a48', armor: 'leather', pants: '#4a3a2e', weapon: 'lance', pennant: '#3e5470', mount: 'horse', horse: '#8a5a3a', mane: '#4a2e1e' } },
    { no: 4, id: 'sila', name: '席菈', en: 'Sila', race: 'human', cls: '獅鷲騎士', promo: '蒼空騎士', age: 21, side: 'ally',
      bio: '北方山城的獅鷲騎士，騎著老獅鷲「灰爪」。帝國要她的部隊去獵殺羽族，她帶著灰爪連夜叛逃。冷淡、精明，記帳比誰都清楚。',
      personality: '冷靜、毒舌、怕寂寞。', look: { sex: 'F', skin: SK.light, hair: '#2e2a2a', hairStyle: 'bob', main: '#4e5e48', sub: '#6a7a5e', armor: 'leather', pants: '#3a4036', weapon: 'spear', mount: 'griffin', horse: '#a8885a', mane: '#d4ccb4' } },
    { no: 5, id: 'banks', name: '班克斯', en: 'Banks', race: 'human', cls: '斧傭兵', promo: '戰鬥大師', age: 34, side: 'ally',
      bio: '收錢辦事的傭兵，本來受雇於帝國追捕王女，結果在酒館被緹雅「用三倍價錢」買走。嘴上全是錢，卻把薪水寄回孤兒院。',
      personality: '粗魯、愛錢、心軟。', look: { sex: 'M', skin: SK.tan, hair: '#4a3020', hairStyle: 'bald', beard: '#5a3a24', main: '#6a4a32', armor: 'bare', belt: '#4a3020', pants: '#4a3e34', weapon: 'axe', scarf: '#7a5a30' } },
    { no: 6, id: 'mire', name: '米蕾', en: 'Mire', race: 'human', cls: '見習祭司', promo: '曙光主教', age: 15, side: 'ally',
      bio: '王都大聖堂的見習祭司，陷落時把一群孩子藏在地窖裡三天。膽子小、常跌倒，治療術卻是同輩裡最強的。最怕的東西是班克斯的鬍子。',
      personality: '膽小、認真、會在關鍵時刻變得很勇敢。', look: { sex: 'F', skin: SK.fair, hair: '#c8a46a', hairStyle: 'hood', hood: '#d4ccb8', main: '#d4ccb8', sub: '#b8963a', armor: 'robe', weapon: 'staff', gem: '#a8b88a' } },
    { no: 7, id: 'isaac', name: '伊薩克', en: 'Isaac', race: 'human', cls: '獵弓手', promo: '狙擊手', age: 26, side: 'ally',
      bio: '森林邊的獵人，妻子在帝國徵糧時被殺。他不在乎王國，只想找到下令的那個軍官。是第一個願意和森精說話的人類。',
      personality: '沉默、可靠，笑起來很少見。', look: { sex: 'M', skin: SK.light, hair: '#5a4030', hairStyle: 'hood', hood: '#4a5a3a', main: '#5a6a44', sub: '#6a5a40', armor: 'leather', pants: '#4a4434', weapon: 'bow', scarf: '#4a5a3a' } },
    { no: 8, id: 'victor', name: '維克多', en: 'Victor', race: 'human', cls: '符文法師', promo: '星脈賢者', age: 30, side: 'ally',
      bio: '原本是帝國星脈熔爐的研究員，發現熔爐燒的「燃料」是活生生的羽族之後逃了出來。知道帝國很多祕密，也背著很深的罪惡感。',
      personality: '博學、囉嗦、自嘲；喝茶要放三顆糖。', look: { sex: 'M', skin: SK.pale, hair: '#3a3044', hairStyle: 'messy', glasses: true, main: '#4a3e5a', sub: '#6a5a7a', armor: 'robe', weapon: 'tome', cover: '#3a2e44', orb: '#7aa0b0' } },
    { no: 9, id: 'liun', name: '琉恩', en: 'Liun', race: 'wing', cls: '風槍斥候', promo: '暴風之翼', age: 18, side: 'ally',
      bio: '羽族的少年，一邊的翅膀曾被帝國剪過，重新長出來時羽色變得斑駁。恨所有人類，直到緹雅為了救他，對自己的族人下跪。',
      personality: '警戒心重、自尊心強，其實很愛吃甜食。', look: { sex: 'M', skin: SK.fair, hair: '#6a8484', hairStyle: 'messy', feather: '#c8c4b8', main: '#5a7478', sub: '#7a9090', armor: 'leather', pants: '#44545a', weapon: 'spear', wing: '#c4c0b2' } },
    { no: 10, id: 'tor', name: '拓爾', en: 'Tor', race: 'beast', cls: '狼族戰士', promo: '月牙狂戰士', age: 27, side: 'ally',
      bio: '狼族部落族長的兒子，被帝國關在鬥技場當奴隸鬥士五年。緹雅打開了他的鐵籠，他用狼族的血盟回報：「你的敵人，就是我的獵物。」',
      personality: '豪爽、重承諾、吃很多。', look: { sex: 'M', skin: SK.tan, hair: '#7a7470', fur: '#8a8480', hairStyle: 'messy', ears: 'wolf', tail: 'wolf', main: '#5a4a3a', armor: 'bare', belt: '#4a3a2a', pants: '#4a3e32', weapon: 'claw', paint: '#7a3a2e' } },
    { no: 11, id: 'shiko', name: '希珂', en: 'Shiko', race: 'beast', cls: '豹族盜賊', promo: '影刃', age: 20, side: 'ally',
      bio: '豹族的孤兒，在帝國城市的屋頂上長大，偷遍了貴族的金庫。一開始是來偷緹雅的印記，被抓到後說：「好啦，那我改偷帝國的。」',
      personality: '輕佻、好奇、怕水。', look: { sex: 'F', skin: SK.dusk, hair: '#c89a5a', fur: '#c89a5a', hairStyle: 'short', ears: 'cat', tail: 'cat', main: '#4a3e44', sub: '#6a5a5e', armor: 'leather', pants: '#3a343a', weapon: 'dagger', scarf: '#8a4a3a' } },
    { no: 12, id: 'balthar', name: '巴爾薩', en: 'Balthar', race: 'dragon', cls: '龍裔守護者', promo: '古岩之龍', age: '外表 60（實際 912）', side: 'ally',
      bio: '世上最後幾位龍裔之一，在山中神殿守護一道封印九百年。他知道黑曜皇帝想喚醒的東西是什麼，也知道上一次封印它付出了多少條命。',
      personality: '慈祥、緩慢，講古可以講三天三夜。', look: { sex: 'M', skin: SK.light, hair: '#d0ccc0', hairStyle: 'long', beard: '#d0ccc0', longBeard: true, horns: '#7a6a52', scales: '#6a8a7a', main: '#3e5448', sub: '#8a7448', armor: 'robe', weapon: 'stone', gem: '#8a6a3e' } },
    { no: 13, id: 'ashlyn', name: '艾希琳', en: 'Ashlyn', race: 'elf', cls: '森精歌者', promo: '古樹之聲', age: '外表 20（實際 140）', side: 'ally',
      bio: '古森林的歌者，奉長老之命觀察人類的戰爭，不准插手。卻在看見帝國燒毀森林時第一次違背了長老。她的歌能讓戰友重新站起來。',
      personality: '溫和、天然、對人類的一切都很好奇。', look: { sex: 'F', skin: SK.pale, hair: '#c8c48a', hairStyle: 'long', ears: 'elf', main: '#5a7a4e', sub: '#a8b48a', armor: 'dress', weapon: 'branch', leaf: '#6a8a4a', gem: '#d0c890' } },
    { no: 14, id: 'valen', name: '瓦倫', en: 'Valen', race: 'human', cls: '黑騎士（帝國叛將）', promo: '誓約騎士', age: 29, side: 'ally',
      bio: '帝國最年輕的黑騎士團長，親手攻破艾爾瓦王都。他相信皇帝能終結戰亂，直到看見星脈熔爐。第二部才會加入，一路上都背著所有人的恨意。',
      personality: '冷靜、自責、劍法乾淨俐落。', look: { sex: 'M', skin: SK.pale, hair: '#2a2a30', hairStyle: 'short', main: '#2e2e36', sub: '#4a3a4a', metal: '#4a4a54', armor: 'plate', cape: '#4a2a34', pants: '#2e2e34', boots: '#3a3a42', weapon: 'sword', mount: 'horse', horse: '#2e2a2a', mane: '#1e1a1a', barding: '#4a2a34' } },
    { no: 15, id: 'sefran', name: '賽弗朗', en: 'Emperor Sefran', race: 'human', cls: '黑曜皇帝', promo: '', age: 48, side: 'enemy',
      bio: '黑曜帝國的皇帝。年輕時在饑荒中失去了整座故鄉，從此相信只有一個絕對的力量，才能讓世界不再挨餓。他是真心想拯救世界的人，這才是最可怕的地方。',
      personality: '威嚴、理性、從不提高音量。', look: { sex: 'M', skin: SK.light, hair: '#3a3438', hairStyle: 'short', crown: '#b8963a', beard: '#3a3438', main: '#2e2a38', sub: '#5a3e5a', metal: '#3e3a44', armor: 'plate', cape: '#4a2e4a', pants: '#2a2630', boots: '#2e2a34', weapon: 'greatsword', runeBlade: '#8a6a9a' } },
    { no: 16, id: 'igris', name: '伊格莉絲', en: 'Igris', race: 'dragon', cls: '宮廷術士', promo: '', age: '外表 30（實際 ？）', side: 'enemy',
      bio: '皇帝身邊的宮廷術士，戴著兜帽從不露出額頭。星脈熔爐就是她設計的。巴爾薩見到她的那一刻，第一次露出了恐懼。',
      personality: '優雅、愛笑、讓人不寒而慄。', look: { sex: 'F', skin: SK.pale, hair: '#6a2e34', hairStyle: 'hood', hood: '#5a2a30', horns: '#4a3a3a', main: '#5a2a30', sub: '#8a5a3a', armor: 'robe', weapon: 'tome', cover: '#2e2228', orb: '#9a5a5a' } },
    { no: 17, id: 'gorm', name: '戈姆將軍', en: 'General Gorm', race: 'human', cls: '帝國將軍', promo: '', age: 44, side: 'enemy',
      bio: '帝國西方軍團的將軍，以「一個俘虜都不留」聞名。第一章的追兵指揮官，也是伊薩克尋找的那個人。',
      personality: '殘忍、粗暴、對部下卻出奇地照顧。', look: { sex: 'M', skin: SK.tan, hair: '#3a3028', hairStyle: 'crownHelm', gold: '#8a7448', beard: '#3a3028', main: '#4a3434', metal: '#5a5458', armor: 'plate', pants: '#3a3434', boots: '#3a3438', weapon: 'axe', cape: '#5a2e2e' } },
  ];

  // 表情（積木人偶風的臉）
  (function () { var EX = { tia: 'smile', graham: 'calm', rowan: 'grin', sila: 'calm', banks: 'smirk', mire: 'smile', isaac: 'frown', victor: 'smirk', liun: 'grin', tor: 'grin', shiko: 'smirk', balthar: 'calm', ashlyn: 'calm', valen: 'frown', sefran: 'smirk', igris: 'smirk', gorm: 'frown' };
    (O.CAST || []).forEach(function (c) { if (EX[c.id] && !c.look.expr) c.look.expr = EX[c.id]; }); })();
})();
