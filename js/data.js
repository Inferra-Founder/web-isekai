/* =========================================================
   OYUN VERİSİ — sınıflar, büyüler, düşmanlar, katlar
   ========================================================= */

/* ---------- SINIFLAR ---------- */
var CLASSES = {
  knight: {
    name: 'Şövalye',
    hp: 130, mp: 45, atk: 14, def: 4, speed: 158,
    spellMult: 0.8, crit: 0.05, attackCd: 0.34,
    growth: { hp: 16, mp: 5, atk: 2.4, def: 0.45 }
  },
  mage: {
    name: 'Büyücü',
    hp: 88, mp: 125, atk: 9, def: 1, speed: 150,
    spellMult: 1.55, crit: 0.10, attackCd: 0.40,
    growth: { hp: 9, mp: 14, atk: 1.2, def: 0.2 }
  },
  rogue: {
    name: 'Suikastçı',
    hp: 102, mp: 75, atk: 12, def: 2, speed: 188,
    spellMult: 1.0, crit: 0.22, attackCd: 0.24,
    growth: { hp: 12, mp: 8, atk: 2.2, def: 0.3 }
  }
};

/* ---------- BÜYÜLER ---------- */
var SPELLS = [
  {
    id: 'fireball', name: 'Ateş Topu', icon: '🔥', unlock: 1,
    mana: 12, cd: 1.1, keys: ['Digit1', 'KeyQ'],
    desc: 'Hedefe patlayan bir ateş topu fırlatır (alan hasarı).'
  },
  {
    id: 'heal', name: 'Şifa', icon: '💚', unlock: 2,
    mana: 22, cd: 9, keys: ['Digit2', 'KeyE'],
    desc: 'Canını yeniler: %35 + seviye başına iyileştirme.'
  },
  {
    id: 'ice', name: 'Buz Mızrakları', icon: '❄️', unlock: 3,
    mana: 16, cd: 2.4, keys: ['Digit3', 'KeyR'],
    desc: 'Üçlü buz mızrağı savurur; düşmanları yavaşlatır.'
  },
  {
    id: 'lightning', name: 'Yıldırım', icon: '⚡', unlock: 5,
    mana: 30, cd: 4.5, keys: ['Digit4', 'KeyF'],
    desc: 'Nişan aldığın noktaya yıkıcı bir yıldırım düşürür.'
  },
  {
    id: 'nova', name: 'Cehennem Novası', icon: '🌋', unlock: 7,
    mana: 38, cd: 7, keys: ['Digit5', 'KeyG'],
    desc: 'Çevrendeki her şeyi savurup yakar (360° alan hasarı).'
  },
  {
    id: 'meteor', name: 'Meteor Yağmuru', icon: '☄️', unlock: 9,
    mana: 55, cd: 12, keys: ['Digit6', 'KeyT'],
    desc: 'Hedef bölgeye art arda dev meteorlar yağdırır.'
  }
];

/* ---------- DÜŞMANLAR ---------- */
var ENEMY_TYPES = {
  slime: {
    name: 'Balçık', sprite: 'slime', animated: true,
    hp: 26, atk: 6, def: 0, speed: 52, xp: 13, gold: [3, 9],
    radius: 13, scale: 1.0, sight: 230, touchCd: 0.9
  },
  bat: {
    name: 'Yarasa', sprite: 'bat', animated: true,
    hp: 18, atk: 5, def: 0, speed: 118, xp: 11, gold: [2, 7],
    radius: 11, scale: 1.0, sight: 260, touchCd: 0.7, erratic: true
  },
  goblin: {
    name: 'Goblin', sprite: 'goblin', animated: true,
    hp: 40, atk: 9, def: 1, speed: 88, xp: 19, gold: [6, 14],
    radius: 12, scale: 1.0, sight: 250, touchCd: 0.9
  },
  skeleton: {
    name: 'İskelet', sprite: 'skeleton', animated: false,
    hp: 58, atk: 13, def: 2, speed: 76, xp: 27, gold: [8, 18],
    radius: 12, scale: 1.05, sight: 255, touchCd: 1.0
  },
  orc: {
    name: 'Orc', sprite: 'orc', animated: false,
    hp: 105, atk: 17, def: 3, speed: 62, xp: 40, gold: [14, 26],
    radius: 16, scale: 1.4, sight: 240, touchCd: 1.2
  },
  darkmage: {
    name: 'Karanlık Büyücü', sprite: 'darkmage', animated: false,
    hp: 64, atk: 15, def: 1, speed: 66, xp: 44, gold: [16, 30],
    radius: 12, scale: 1.05, sight: 330, touchCd: 1.0,
    ranged: true, shootCd: 2.1, projSpeed: 255
  },
  /* --- BOSSLAR --- */
  ogreking: {
    name: 'Zindan Lordu Ghor', sprite: 'ogreking', animated: false,
    hp: 620, atk: 24, def: 4, speed: 68, xp: 320, gold: [180, 260],
    radius: 24, scale: 1.35, sight: 9999, touchCd: 1.1,
    isBoss: true, bossKind: 'ogre'
  },
  demonking: {
    name: 'Şeytan Kral Vexmor', sprite: 'demonking', animated: false,
    hp: 1150, atk: 32, def: 6, speed: 78, xp: 650, gold: [500, 800],
    radius: 25, scale: 1.45, sight: 9999, touchCd: 1.1,
    isBoss: true, bossKind: 'demon'
  }
};

/* ---------- KATLAR (ZİNDANLAR) ---------- */
var FLOORS = [
  {
    name: 'Uyanış Mağarası', sub: 'Kat 1',
    pool: ['slime', 'slime', 'bat', 'goblin'],
    count: [9, 12], w: 46, h: 34, palette: 0
  },
  {
    name: 'Kemik Mezarı', sub: 'Kat 2',
    pool: ['skeleton', 'skeleton', 'goblin', 'bat', 'slime'],
    count: [11, 15], w: 50, h: 36, palette: 1
  },
  {
    name: 'Zindan Lordu\'nun İni', sub: 'Kat 3 · BOSS',
    pool: ['goblin', 'orc', 'skeleton'],
    count: [8, 11], w: 52, h: 38, palette: 0,
    boss: 'ogreking'
  },
  {
    name: 'Karanlık Büyücü Kulesi', sub: 'Kat 4',
    pool: ['darkmage', 'skeleton', 'orc', 'bat'],
    count: [12, 16], w: 54, h: 38, palette: 2
  },
  {
    name: 'Şeytan Kral\'ın Tahtı', sub: 'Kat 5 · SON KAT',
    pool: ['darkmage', 'orc', 'skeleton'],
    count: [10, 13], w: 56, h: 40, palette: 1,
    boss: 'demonking', final: true
  }
];

/* Sonsuz modda kat 6+ için isim havuzu */
var ENDLESS_NAMES = [
  'Yankılanan Katman', 'Ruhların Sürgünü', 'Kor Çukuru',
  'Gölgeler Arenası', 'Unutulmuş Derinlik', 'Kabus Labirenti'
];

/* ---------- XP EĞRİSİ ---------- */
function xpForLevel(level) {
  return Math.round(26 * Math.pow(level, 1.45)) + 14;
}

window.CLASSES = CLASSES;
window.SPELLS = SPELLS;
window.ENEMY_TYPES = ENEMY_TYPES;
window.FLOORS = FLOORS;
window.ENDLESS_NAMES = ENDLESS_NAMES;
window.xpForLevel = xpForLevel;
