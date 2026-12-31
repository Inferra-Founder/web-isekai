/* =========================================================
   PIXEL-ART SPRITE'LAR
   Her sprite, karakter dizisi (string) olarak tanımlanır.
   Her karakter bir pikseli, '.' şeffaflığı temsil eder.
   Sprite'lar offscreen canvas'a önceden çizilir; hasar
   anında beyaz silüet (hit-flash) için beyaz kopya tutulur.
   ========================================================= */
(function () {
  'use strict';

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  function rowsToCanvas(rows, palette) {
    var w = 0, i, j;
    for (i = 0; i < rows.length; i++) w = Math.max(w, rows[i].length);
    var c = makeCanvas(w, rows.length);
    var ctx = c.getContext('2d');
    for (i = 0; i < rows.length; i++) {
      var row = rows[i];
      for (j = 0; j < row.length; j++) {
        var ch = row[j];
        if (ch === '.' || ch === ' ') continue;
        var col = palette[ch];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(j, i, 1, 1);
      }
    }
    return c;
  }

  function whiteVersion(src) {
    var c = makeCanvas(src.width, src.height);
    var ctx = c.getContext('2d');
    ctx.drawImage(src, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, src.width, src.height);
    return c;
  }

  function make(rows, palette) {
    var img = rowsToCanvas(rows, palette);
    return { img: img, white: whiteVersion(img), w: img.width, h: img.height };
  }

  /* ---------------- OYUNCU SPRITE'LARI ---------------- */
  // Şövalye: miğfer + tüy + zırh + kılıç
  var KNIGHT_PAL = {
    p: '#e33f4e', h: '#d7dee8', s: '#f2c79b', e: '#20232b',
    a: '#3f7fdb', A: '#79b8ff', b: '#6b4a2b', l: '#3b4664', w: '#e8f2ff'
  };
  var KNIGHT_TOP = [
    '......pp........',
    '.....pppp.......',
    '....hhhhhh......',
    '...hhhhhhhh.....',
    '...hhsssshh.....',
    '...hsessesh.....',
    '....ssssss......',
    '...aaaaaaaa.....',
    '..aaaaaaaaaa..w.',
    '.aaAaaaaaaAa..w.',
    '...bbbbbbbb.....'
  ];
  var KNIGHT_LEGS_A = [
    '...llll..llll...',
    '...llll..llll...',
    '...llll..llll...',
    '..bbb....bbb....',
    '..bbb....bbb....'
  ];
  var KNIGHT_LEGS_B = [
    '....llll.llll...',
    '....llll.llll...',
    '...llll...llll..',
    '...bbb....bbb...',
    '..bbbb....bbb...'
  ];

  // Büyücü: sivri şapka + cübbe + asa
  var MAGE_PAL = {
    m: '#7b3fe4', s: '#f2c79b', e: '#20232b', r: '#5b2ea6',
    R: '#9a6bff', w: '#8a5a2b', o: '#ffd94a', b: '#3a2a1a'
  };
  var MAGE_TOP = [
    '.......mm.......',
    '......mmmm......',
    '.....mmmmmm.....',
    '....mmmmmmmm....',
    '..mmmmmmmmmmmm..',
    '...ssssssss.....',
    '...sessesss.....',
    '....ssssss....o.',
    '...rrrrrrrr...w.',
    '..rrrRrrrrrrRw..',
    '..rrrrrrrrrrw...'
  ];
  var MAGE_BOTTOM_A = [
    '..rrrrrrrrrrr...',
    '.rrrrrrrrrrrrr..',
    '.rrrrRrrrrrrRr..',
    '..bbbb....bbbb..',
    '................'
  ];
  var MAGE_BOTTOM_B = [
    '...rrrrrrrrrr...',
    '..rrrrrrrrrrrr..',
    '..rrrrRrrrrrrRr.',
    '...bbbb..bbbb...',
    '................'
  ];

  // Suikastçı: kapüşon + pelerin + hançer, parlayan gözler
  var ROGUE_PAL = {
    h: '#2e7d4f', S: '#241530', s: '#f2c79b', e: '#aef2c0',
    k: '#245c3a', K: '#3f9e63', t: '#3a3f4a', l: '#2e3440',
    b: '#4a3421', w: '#dfe9f5', y: '#ffc93c'
  };
  var ROGUE_TOP = [
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '...hhhhhhhhhh...',
    '...hhSSSSSSShh..',
    '...hhSesSesShh..',
    '....SSSSSSSS....',
    '...kkkkkkkkkk...',
    '..kkkkkkkkkkkk..',
    '..kkKkkkkkkKkk..',
    '..kkttttttttkw..',
    '...tttttytttt...'
  ];
  var ROGUE_LEGS_A = [
    '...llll..llll...',
    '...llll..llll...',
    '...llll..llll...',
    '..bbb....bbb....',
    '..bbb....bbb....'
  ];
  var ROGUE_LEGS_B = [
    '....llll.llll...',
    '...llll...llll..',
    '...llll...llll..',
    '...bbb....bbb...',
    '..bbb.....bbb...'
  ];

  function frames(top, a, b, pal) {
    return [make(top.concat(a), pal), make(top.concat(b), pal)];
  }

  /* ---------------- DÜŞMAN SPRITE'LARI ---------------- */
  var SLIME_PAL = { g: '#57d95e', G: '#9ff2a0', d: '#2f9e44', e: '#17351d', W: '#ffffff' };
  var SLIME_A = [
    '................',
    '................',
    '................',
    '................',
    '....gggggg......',
    '..ggGGGGGGgg....',
    '.gGGWGGGGGGdg...',
    '.gGGGGGGGGGGg...',
    'ggGeeGGGGeeGGgg.',
    'gGGeeGGGGeeGGGg.',
    'gGGGGdGGGGdGGGg.',
    '.ggggggggggggg..',
    '..dddddddddddd..',
    '................',
    '................',
    '................'
  ];
  var SLIME_B = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
    '...gggggggg.....',
    '..gGGGGGGGGg....',
    '.gGGWGGGGGGdg...',
    '.gGeeGGGGeeGg...',
    'gGGeeGGGGeeGGg..',
    'gGGGGGdGGgGGGg..',
    '.dddddddddddddd.',
    '................',
    '................',
    '................'
  ];

  var BAT_PAL = { p: '#6b4fa1', P: '#a184d6', e: '#ff4444', w: '#ffffff' };
  var BAT_A = [
    'pp............pp',
    'ppp..pppppp..ppp',
    '.ppppPeePePpppp.',
    '..ppPwPPwPPPpp..',
    '...ppPeeeePpp...',
    '.....pppppp.....',
    '......pppp......',
    '................'
  ];
  var BAT_B = [
    '................',
    '.....pppppp.....',
    '....pPPPPPPp....',
    'pp.pPePePePp.pp.',
    'pppPeeeeeePppp..',
    '.ppPewppwePpp...',
    '..pp......pp....',
    '................'
  ];

  var GOBLIN_PAL = {
    g: '#6fbf4a', G: '#9ade78', e: '#1c2b12', M: '#40260f',
    h: '#8a6a45', b: '#5a3a22', p: '#4a3628', t: '#a8875a'
  };
  var GOBLIN_TOP = [
    '................',
    '....gggggggg....',
    '..ggGGGGGGGGgg..',
    'ggGGGeGGGGeGGggg',
    'gGGGGGGGGGGGGGGg',
    '...GGGgMMgGGG...',
    '.....gggggg.....',
    '..hhhhhhhhhhhh..',
    '.ggghhhhhhhhggg.',
    '..gghhbbbbhhgg..',
    '....hhhgghhh....'
  ];
  var GOBLIN_LEGS_A = [
    '...ppp....ppp...',
    '...ppp....ppp...',
    '...ppp....ppp...',
    '..bbbb....bbbb..',
    '..bbbb....bbbb..'
  ];
  var GOBLIN_LEGS_B = [
    '....ppp...ppp...',
    '....ppp...ppp...',
    '...ppp.....ppp..',
    '...bbbb....bbb..',
    '..bbbb.....bbb..'
  ];

  var SKELETON_PAL = { w: '#e9e6da', W: '#b8b2a0', d: '#17131f', e: '#ff4444' };
  var SKELETON = [
    '....wwwwwwww....',
    '..wwwwwwwwwwww..',
    '.wwwwwwwwwwwwww.',
    '.wwddwwwwwwddww.',
    '.wwdedwwwwdedww.',
    '.wwwwwwwwwwwwww.',
    '..wwwWwwwwWwww..',
    '...wwWwWWwWww...',
    '....wwwwwwww....',
    '...wwwwwwww.....',
    '..wwwwwwwwww....',
    '.ww.w.ww.w.ww...',
    '.ww..wwww..ww...',
    '.....w..w.......',
    '....ww..ww......',
    '...www..www.....'
  ];

  var ORC_PAL = {
    g: '#4f9e4d', G: '#74c96a', e: '#ffdd55', w: '#f4ead2',
    a: '#7a5c3e', A: '#4c3823', y: '#ffc93c', p: '#4a3628', b: '#33241a'
  };
  var ORC = [
    '................',
    '...gggggggggg...',
    '..ggGGGGGGGGgg..',
    '.gGGeeGGGGeeGGg.',
    '.gGGGGGGGGGGGGg.',
    '..GGwGGGGGGwGG..',
    '...GGGGGGGGGG...',
    '....gggggggg....',
    '.aaaaaaaaaaaaaa.',
    'gGaaAAAAAAAAaaGg',
    'gGaaAaaaaaaAaaGg',
    '..gggaaaaaaggg..',
    '....yyyyyyyy....',
    '...pppp..pppp...',
    '...pppp..pppp...',
    '..bbbbb..bbbbb..'
  ];

  var DARKMAGE_PAL = {
    r: '#3b2360', R: '#6a3fb5', h: '#4a2e7d', s: '#130d1f',
    e: '#5ff2ff', w: '#7a4a21', g: '#ff5fd2'
  };
  var DARKMAGE = [
    '......hhhh......',
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '....hssssssh....',
    '....hsessesh....',
    '.....ssssss.....',
    '...rrrrrrrr...g.',
    '..rrRRrrrrRRr.w.',
    '..rrrrrrrrrr..w.',
    '..rrrrrrrrrrr.w.',
    '.rrrrrrrrrrrrw..',
    '.rrrrRrrrrrrRr..',
    'rrrrrrrrrrrrrr..',
    'rrrrrrrrrrrrrrr.',
    'rRRrrrrrrrrrrRR.',
    '..rrrrrrrrrrrr..'
  ];

  /* ---------------- BOSS SPRITE'LARI (24x20) ---------------- */
  var OGRE_KING_PAL = {
    y: '#ffc93c', r: '#e63950', g: '#5da653', G: '#86cf74',
    e: '#ff3322', w: '#f4ead2', a: '#6e4f33', A: '#4c3823',
    p: '#4a3628', b: '#33241a'
  };
  var OGRE_KING = [
    '........y...y...y.......',
    '.......yyyyyyyyyy.......',
    '.......yyyyrrryyy.......',
    '........gggggggg........',
    '......ggGGGGGGGGgg......',
    '.....ggGGeGGGeGGgg......',
    '....gggGGGGGGGGggg......',
    '......gGGwGGGGwGGg......',
    '.......gggGGGGggg.......',
    '.....aaaaaaaaaaaaaa.....',
    '....aaAAAAAAAAAAAAaa....',
    '.ggg.aaAAAAAAAAaa.gg.ww.',
    '.ggg.aaaaaaaaaaaaa.gg.w.',
    '.....ggggggggggggg......',
    '.....yyyyyyyyyyyyy......',
    '.....pppppp..pppppp.....',
    '.....pppppp..pppppp.....',
    '....bbbbbbb..bbbbbbb....',
    '...bbbbbbbb..bbbbbbbb...',
    '........................'
  ];

  var DEMON_KING_PAL = {
    h: '#e8ddc8', s: '#8e3b5e', e: '#ffd94a', w: '#f4ead2',
    a: '#a83256', A: '#d9a441', d: '#43203a', r: '#e63950'
  };
  var DEMON_KING = [
    '..hh................hh..',
    '...hhh..........hhh...',
    '....hhhh........hhhh....',
    '......hhssssssshh......',
    '.....ssssssssssss.....',
    '.....sssseesssseess.....',
    '......ssssssssss......',
    '......sswsssswsss......',
    '.......ssssssss.......',
    'dddd..AAAAAAAAAAAA..dddd',
    'dddds.AAAAAAAAAAAA.sdddd',
    '.ddd..aaAAAAAAAAaa..ddd.',
    '.ddd..aaaAAAAAAaaa..ddd.',
    '...d...aaaaaaaaaa...d...',
    '...d..aaaRRRRRRaaa..d...',
    '......aaaaaaaaaaaa......',
    '......sssss..sssss......',
    '......sssss..sssss......',
    '.....wwww......wwww.....',
    '....wwww........wwww....'
  ];

  /* ---------------- EŞYA / PROP SPRITE'LARI ---------------- */
  var CHEST_PAL = { b: '#9a6a3f', L: '#c98f5a', y: '#ffc93c', Y: '#ffe98a', d: '#6e4a2a' };
  var CHEST = [
    '................',
    '..bbbbbbbbbbbb..',
    '.bbbbbbbbbbbbbb.',
    '.bbLLbbbbbbLLbb.',
    '.bbbbbbbbbbbbbb.',
    '..bbbbbYYbbbbb..',
    '..bbbbbbbbbbbb..',
    '.dddddddddddddd.',
    '.dLLddddddddLLd.',
    '..dddddddddddd..'
  ];
  var CHEST_OPEN = [
    '.bbbbbbbbbbbbbb.',
    '..bbbbbbbbbbbb..',
    '...yyyyyyyyyy...',
    '..yYyYyYyYyYyY..',
    '.bbbbbbbbbbbbbb.',
    '..bbbbbYYbbbbb..',
    '.dddddddddddddd.',
    '.dLLddddddddLLd.',
    '..dddddddddddd..',
    '................'
  ];

  var POTION_PAL = { c: '#a87848', g: '#bfe9ff', G: '#ffffff', R: '#ff4d6d', r: '#d92b4f' };
  var POTION = [
    '...cc.....',
    '...cc.....',
    '...gg.....',
    '..gGGg....',
    '..gRRg....',
    '.gRRRRg...',
    '.gRrrRRg..',
    '.gRRRRg...',
    '..gggg....'
  ];

  var HEART_PAL = { r: '#e63950', R: '#ff758f' };
  var HEART = [
    '.rr..rr.',
    'rRRrrRRr',
    'rRRRRRRr',
    '.rRRRRr.',
    '..rRRr..',
    '...rr...'
  ];

  var MANA_PAL = { b: '#2b6fd0', B: '#7fd0ff' };
  var MANA_ORB = [
    '...bb...',
    '..bBBb..',
    '.bBBBBb.',
    'bBBBBBBb',
    '.bBBBBb.',
    '..bBBb..',
    '...bb...'
  ];

  var COIN_PAL = { y: '#c98f1f', Y: '#ffe98a' };
  var COIN = [
    '..yyyy..',
    '.yYYYYy.',
    'yYyyyyYy',
    'yYyyyyYy',
    'yYyyyyYy',
    '.yYYYYy.',
    '..yyyy..'
  ];

  var BARREL_PAL = { b: '#8a5a33', B: '#b07f4a' };
  var BARREL = [
    '..bbbbbb..',
    '.bBBBBBBb.',
    'bBbbbbbbBb',
    'bBbbbbbBb.',
    'bbbbbbbbbb',
    'bBbbbbbBb.',
    'bBbbbbbbBb',
    '.bBBBBBBb.',
    '..bbbbbb..'
  ];

  var SPR = {
    knight: frames(KNIGHT_TOP, KNIGHT_LEGS_A, KNIGHT_LEGS_B, KNIGHT_PAL),
    mage: frames(MAGE_TOP, MAGE_BOTTOM_A, MAGE_BOTTOM_B, MAGE_PAL),
    rogue: frames(ROGUE_TOP, ROGUE_LEGS_A, ROGUE_LEGS_B, ROGUE_PAL),
    slime: [make(SLIME_A, SLIME_PAL), make(SLIME_B, SLIME_PAL)],
    bat: [make(BAT_A, BAT_PAL), make(BAT_B, BAT_PAL)],
    goblin: frames(GOBLIN_TOP, GOBLIN_LEGS_A, GOBLIN_LEGS_B, GOBLIN_PAL),
    skeleton: [make(SKELETON, SKELETON_PAL), make(SKELETON, SKELETON_PAL)],
    orc: [make(ORC, ORC_PAL), make(ORC, ORC_PAL)],
    darkmage: [make(DARKMAGE, DARKMAGE_PAL), make(DARKMAGE, DARKMAGE_PAL)],
    ogreking: [make(OGRE_KING, OGRE_KING_PAL), make(OGRE_KING, OGRE_KING_PAL)],
    demonking: [make(DEMON_KING, DEMON_KING_PAL), make(DEMON_KING, DEMON_KING_PAL)],
    chest: make(CHEST, CHEST_PAL),
    chestOpen: make(CHEST_OPEN, CHEST_PAL),
    potion: make(POTION, POTION_PAL),
    heart: make(HEART, HEART_PAL),
    mana: make(MANA_ORB, MANA_PAL),
    coin: make(COIN, COIN_PAL),
    barrel: make(BARREL, BARREL_PAL)
  };

  window.SPR = SPR;
})();
