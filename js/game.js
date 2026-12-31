/* =========================================================
   ISEKAI ZINDANI — ana oyun motoru
   Canvas tabanlı 2D pixel-art aksiyon RPG
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- SABİTLER & CANVAS ---------------- */
  var VIEW_W = 960, VIEW_H = 540;
  var TILE = 32;
  var PIX = 2; // sprite içi her "piksel" = 2 ekran pikseli

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  canvas.style.touchAction = 'none';

  var minimap = document.getElementById('minimap');
  var mmCtx = minimap.getContext('2d');
  mmCtx.imageSmoothingEnabled = false;

  function $(id) { return document.getElementById(id); }
  var hudEl = $('hud'), menuEl = $('menu'), pauseEl = $('pause-menu');
  var deathEl = $('death-screen'), victoryEl = $('victory-screen');
  var fadeEl = $('fade'), bannerEl = $('banner');
  var touchUiEl = $('touch-ui');

  var IS_TOUCH = ('ontouchstart' in window) ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  /* ---------------- YARDIMCILAR ---------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function dist(x1, y1, x2, y2) {
    var dx = x2 - x1, dy = y2 - y1;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function angleTo(x1, y1, x2, y2) { return Math.atan2(y2 - y1, x2 - x1); }
  function angleDiff(a, b) {
    var d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d);
  }
  function hash2(x, y) {
    var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }

  var PALETTES = [
    { floorA: '#2e2742', floorB: '#352c4c', wall: '#574a75', wallDark: '#3c3157', wallTop: '#7d6ba3', line: '#241b38' },
    { floorA: '#2b2e38', floorB: '#323644', wall: '#5c657a', wallDark: '#404757', wallTop: '#828da3', line: '#20232e' },
    { floorA: '#2a1f3d', floorB: '#322450', wall: '#5b3f85', wallDark: '#3e2a5e', wallTop: '#8a68b5', line: '#1e1430' }
  ];

  /* ---------------- OYUN DURUMU ---------------- */
  var G = {
    mode: 'menu',           // menu | playing | paused | dead | victory
    time: 0,
    runTime: 0,
    floorNum: 1,
    floorDef: FLOORS[0],
    grid: [], gridW: 0, gridH: 0,
    explored: new Set(),
    rooms: [],
    startRoom: null,
    portal: null,
    bossRef: null,
    enemies: [], projectiles: [], particles: [], floaters: [], effects: [], pickups: [],
    chests: [], torches: [], barrels: [],
    player: null,
    camX: 0, camY: 0,
    shake: 0,
    kills: 0, gold: 0,
    transitioning: false,
    lastLockMsg: -9, lastPortalMsg: -9,
    selectedClass: 'knight',
    heroName: 'Kahraman',
    endless: false
  };

  var keys = new Set();
  var mouse = { x: VIEW_W / 2, y: VIEW_H / 2, down: false, seen: false };
  var joy = { x: 0, y: 0, active: false };
  var touchAttack = false;

  /* =========================================================
     ZİNDAN ÜRETİMİ (prosedürel)
     ========================================================= */
  function genFloor(def, floorNum) {
    G.floorDef = def;
    G.floorNum = floorNum;
    G.gridW = def.w; G.gridH = def.h;
    G.enemies = []; G.projectiles = []; G.particles = [];
    G.floaters = []; G.effects = []; G.pickups = [];
    G.chests = []; G.torches = []; G.barrels = [];
    G.explored = new Set();
    G.bossRef = null;

    var W = def.w, H = def.h;
    var grid = [];
    var x, y;
    for (y = 0; y < H; y++) {
      var row = [];
      for (x = 0; x < W; x++) row.push(0);
      grid.push(row);
    }
    G.grid = grid;

    function carve(cx, cy) {
      if (cx > 0 && cy > 0 && cx < W - 1 && cy < H - 1) grid[cy][cx] = 1;
    }

    // --- Odalar ---
    var rooms = [];
    var tries = 0;
    var targetRooms = randInt(11, 14);
    while (rooms.length < targetRooms && tries < 300) {
      tries++;
      var rw = randInt(5, 10), rh = randInt(5, 9);
      var rx = randInt(1, W - rw - 2);
      var ry = randInt(1, H - rh - 2);
      var ok = true;
      for (var i = 0; i < rooms.length; i++) {
        var r = rooms[i];
        if (rx - 1 < r.x + r.w && rx + rw + 1 > r.x &&
            ry - 1 < r.y + r.h && ry + rh + 1 > r.y) { ok = false; break; }
      }
      if (!ok) continue;
      var room = { x: rx, y: ry, w: rw, h: rh, cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2) };
      rooms.push(room);
      for (var yy = ry; yy < ry + rh; yy++)
        for (var xx = rx; xx < rx + rw; xx++) grid[yy][xx] = 1;
    }
    G.rooms = rooms;
    G.startRoom = rooms[0];

    // --- Koridorlar: oda merkezlerini zincirle + birkaç ekstra bağlantı ---
    function corridor(a, b) {
      var cx = a.cx, cy = a.cy;
      var horizFirst = Math.random() < 0.5;
      function hStep() {
        while (cx !== b.cx) { carve(cx, cy); if (Math.random() < 0.3) carve(cx, cy + 1); cx += (b.cx > cx ? 1 : -1); }
      }
      function vStep() {
        while (cy !== b.cy) { carve(cx, cy); if (Math.random() < 0.3) carve(cx + 1, cy); cy += (b.cy > cy ? 1 : -1); }
      }
      if (horizFirst) { hStep(); vStep(); } else { vStep(); hStep(); }
      carve(b.cx, b.cy);
    }
    for (var c = 1; c < rooms.length; c++) corridor(rooms[c - 1], rooms[c]);
    for (var e = 0; c < 0 && e < 2; e++) {
      corridor(pick(rooms), pick(rooms));
    }
    for (var e2 = 0; e2 < 2; e2++) corridor(pick(rooms), pick(rooms));

    function tileCenterPx(tx, ty) { return { x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 }; }
    function randomInRoom(room, margin) {
      margin = margin == null ? 1 : margin;
      var tx = randInt(room.x + margin, room.x + room.w - 1 - margin);
      var ty = randInt(room.y + margin, room.y + room.h - 1 - margin);
      return tileCenterPx(tx, ty);
    }
    function farthestRoom() {
      var best = rooms[1], bd = -1;
      for (var i = 1; i < rooms.length; i++) {
        var d = dist(rooms[i].cx, rooms[i].cy, G.startRoom.cx, G.startRoom.cy);
        if (d > bd) { bd = d; best = rooms[i]; }
      }
      return best;
    }

    // --- Oyuncu başlangıcı ---
    var sp = tileCenterPx(G.startRoom.cx, G.startRoom.cy);
    G.player.x = sp.x; G.player.y = sp.y;
    G.player.vx = 0; G.player.vy = 0;

    // --- Portal (en uzak oda) ---
    var portalRoom = farthestRoom();
    var pp = tileCenterPx(portalRoom.cx, portalRoom.cy);
    G.portal = { x: pp.x, y: pp.y, active: !def.boss, radius: 26 };

    // --- Meşaleler (kuzey duvarının önündeki zeminlere) ---
    for (var ty = 1; ty < H; ty++) {
      for (var tx = 1; tx < W; tx++) {
        if (grid[ty][tx] === 1 && grid[ty - 1][tx] === 0 && hash2(tx * 3 + floorNum, ty * 7) < 0.055) {
          G.torches.push({ x: tx * TILE + TILE / 2, y: ty * TILE + 3 });
        }
      }
    }

    // --- Variller (dekor) ---
    var barrelCount = randInt(8, 14);
    for (var bi = 0; bi < barrelCount; bi++) {
      var br = pick(rooms);
      var bp = randomInRoom(br);
      G.barrels.push({ x: bp.x, y: bp.y });
    }

    // --- Düşman yerleştirme ---
    var scaleHp = 1 + (floorNum - 1) * 0.24;
    var scaleAtk = 1 + (floorNum - 1) * 0.14;
    var scaleXp = 1 + (floorNum - 1) * 0.16;
    var count = randInt(def.count[0], def.count[1]);
    var spawnRooms = rooms.slice(1);
    for (var si = 0; si < count; si++) {
      var sroom = pick(spawnRooms.length ? spawnRooms : rooms);
      var spos = randomInRoom(sroom);
      spawnEnemy(pick(def.pool), spos.x, spos.y, scaleHp, scaleAtk, scaleXp, false);
    }
    // Her katta 1 elit düşman
    if (G.enemies.length) {
      var elite = pick(G.enemies);
      elite.elite = true;
      elite.maxHp = Math.round(elite.maxHp * 2.4);
      elite.hp = elite.maxHp;
      elite.atk = Math.round(elite.atk * 1.35);
      elite.xp = Math.round(elite.xp * 2.2);
      elite.goldMax = elite.goldMax * 2;
      elite.scale *= 1.28;
      elite.radius += 4;
    }

    // --- Boss ---
    if (def.boss) {
      var bpos = tileCenterPx(portalRoom.cx, portalRoom.cy);
      // portal boss'un yanında dursun ama üst üste binmesin
      G.portal.x = bpos.x + TILE * 2;
      G.portal.y = bpos.y;
      var boss = spawnEnemy(def.boss, bpos.x - TILE * 2, bpos.y, scaleHp, scaleAtk, scaleXp, true);
      boss.isBoss = true;
      G.bossRef = boss;
    }

    // --- Sandıklar ---
    var chestRooms = rooms.slice(1);
    var chestCount = randInt(1, 2);
    for (var ci = 0; ci < chestCount && chestRooms.length; ci++) {
      var cr = chestRooms.splice(Math.floor(Math.random() * chestRooms.length), 1)[0];
      var cp = randomInRoom(cr);
      G.chests.push({ x: cp.x, y: cp.y, opened: false });
    }

    // --- Başlangıç iksirleri ---
    for (var pi = 0; pi < 3; pi++) {
      var pr = pick(rooms);
      var ppos2 = randomInRoom(pr);
      spawnPickup(Math.random() < 0.55 ? 'heart' : 'mana', ppos2.x, ppos2.y);
    }

    updateExplored();
    refreshObjective();
    updateFloorLabel();
  }

  function updateExplored() {
    var p = G.player;
    if (!p) return;
    var ptx = Math.floor(p.x / TILE), pty = Math.floor(p.y / TILE);
    var R = 7;
    for (var y = pty - R; y <= pty + R; y++) {
      for (var x = ptx - R; x <= ptx + R; x++) {
        var dx = x - ptx, dy = y - pty;
        if (dx * dx + dy * dy <= R * R) G.explored.add(x + ',' + y);
      }
    }
  }

  function isExplored(tx, ty) { return G.explored.has(tx + ',' + ty); }

  /* =========================================================
     VARLIK (ENTITY) FABRİKALARI
     ========================================================= */
  function createPlayer(classId) {
    var c = CLASSES[classId];
    return {
      x: 0, y: 0, vx: 0, vy: 0, kvx: 0, kvy: 0,
      radius: 13,
      classId: classId,
      level: 1, xp: 0,
      maxHp: c.hp, hp: c.hp,
      maxMp: c.mp, mp: c.mp,
      atk: c.atk, def: c.def,
      baseDef: c.def,
      speed: c.speed,
      spellMult: c.spellMult,
      crit: c.crit,
      attackCdMax: c.attackCd,
      attackCd: 0,
      dashCd: 0, dashT: 0, dashDx: 0, dashDy: 0,
      iframes: 0, hurtT: 0,
      aim: 0, face: 1,
      walkT: 0, moving: false,
      spellCd: {}, growth: c.growth,
      mpRegen: c.mp >= 100 ? 5 : 3
    };
  }

  function spawnEnemy(typeId, x, y, sHp, sAtk, sXp, isBossSpawn) {
    var def = ENEMY_TYPES[typeId];
    var e = {
      typeId: typeId, def: def,
      x: x, y: y, vx: 0, vy: 0, kvx: 0, kvy: 0,
      maxHp: Math.round(def.hp * (isBossSpawn ? (1 + (G.floorNum - 1) * 0.1) : sHp)),
      hp: 0,
      atk: Math.round(def.atk * (isBossSpawn ? (1 + (G.floorNum - 1) * 0.07) : sAtk)),
      defense: def.def,
      speed: def.speed,
      xp: Math.round(def.xp * (isBossSpawn ? 1 : sXp)),
      goldMin: def.gold[0], goldMax: def.gold[1],
      radius: def.radius, scale: def.scale,
      sight: def.sight,
      touchCdMax: def.touchCd,
      hitCd: rand(0, 0.4),
      shootCd: rand(0.8, 1.8),
      wanderT: 0, wanderA: rand(0, Math.PI * 2),
      phase: rand(0, Math.PI * 2),
      walkT: 0, moving: false,
      flashT: 0, slowUntil: 0,
      face: 1,
      dead: false,
      isBoss: !!def.isBoss, bossKind: def.bossKind || null,
      elite: false,
      // boss yetenekleri
      abilityCd: 3.5, bossState: 'chase', stateT: 0, chargeA: 0,
      summoned1: false, summoned2: false, introduced: false
    };
    e.hp = e.maxHp;
    G.enemies.push(e);
    return e;
  }

  function spawnPickup(kind, x, y) {
    G.pickups.push({ kind: kind, x: x, y: y, t: rand(0, 6) });
  }

  /* =========================================================
     ÇARPŞIMA
     ========================================================= */
  function isSolidTile(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= G.gridW || ty >= G.gridH) return true;
    return G.grid[ty][tx] === 0;
  }

  function collides(x, y, r) {
    var x0 = Math.floor((x - r) / TILE), x1 = Math.floor((x + r) / TILE);
    var y0 = Math.floor((y - r) / TILE), y1 = Math.floor((y + r) / TILE);
    for (var ty = y0; ty <= y1; ty++) {
      for (var tx = x0; tx <= x1; tx++) {
        if (isSolidTile(tx, ty)) return true;
      }
    }
    return false;
  }

  function moveEntity(e, dx, dy) {
    if (dx !== 0 && !collides(e.x + dx, e.y, e.radius)) e.x += dx;
    else if (dx !== 0) e._hitWallX = true;
    if (dy !== 0 && !collides(e.x, e.y + dy, e.radius)) e.y += dy;
    else if (dy !== 0) e._hitWallY = true;
  }

  /* =========================================================
     EFEKTLER
     ========================================================= */
  function burst(x, y, colors, n, speed, life, size) {
    for (var i = 0; i < n; i++) {
      var a = rand(0, Math.PI * 2);
      var sp = rand(speed * 0.3, speed);
      G.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0, maxLife: rand(life * 0.5, life),
        size: randInt(size - 1, size + 1),
        color: pick(colors), grav: 160
      });
    }
  }

  function addFloater(x, y, text, color, size) {
    G.floaters.push({
      x: x + rand(-6, 6), y: y, vy: -46,
      t: 0, dur: 0.85, text: text,
      color: color || '#ffffff', size: size || 17
    });
    if (G.floaters.length > 40) G.floaters.shift();
  }

  function addShake(n) { G.shake = Math.min(16, Math.max(G.shake, n)); }

  /* =========================================================
     SAVAŞ
     ========================================================= */
  function spellPower() {
    var p = G.player;
    return (10 + p.level * 4.5) * p.spellMult;
  }

  function rollDamage(base) {
    var p = G.player;
    var crit = Math.random() < p.crit;
    var dmg = base * rand(0.9, 1.12) * (crit ? 1.8 : 1);
    return { dmg: dmg, crit: crit };
  }

  function damageEnemy(e, raw, angle, knock, opts) {
    opts = opts || {};
    var p = G.player;
    var roll = rollDamage(raw);
    var dmg = Math.max(1, Math.round(roll.dmg - e.defense * 0.6));
    e.hp -= dmg;
    e.flashT = 0.13;
    if (opts.slow) e.slowUntil = Math.max(e.slowUntil, G.time + 2.2);
    if (angle != null && knock) {
      var kb = knock * (e.isBoss ? 0.12 : (e.elite ? 0.45 : 1));
      e.kvx += Math.cos(angle) * kb;
      e.kvy += Math.sin(angle) * kb;
    }
    addFloater(e.x, e.y - e.radius - 16, String(dmg), roll.crit ? '#ffc93c' : '#ffffff', roll.crit ? 24 : 17);
    burst(e.x, e.y - 6, opts.colors || ['#ffffff', '#ffd9d9', '#ff8a7a'], roll.crit ? 10 : 6, 130, 0.4, 3);
    if (roll.crit) Sfx.crit(); else Sfx.hit();

    if (e.hp <= 0 && !e.dead) killEnemy(e);
    return dmg;
  }

  function killEnemy(e) {
    e.dead = true;
    G.kills++;
    gainXp(e.xp);
    var gold = randInt(e.goldMin, e.goldMax);
    G.gold += gold;
    addFloater(e.x, e.y - e.radius - 34, '+' + gold + '💰', '#ffc93c', 16);
    burst(e.x, e.y, ['#b18cff', '#ffffff', '#ff5f7a', '#ffc93c'], e.isBoss ? 60 : 18, e.isBoss ? 260 : 160, 0.8, 3);
    Sfx.enemyDie();

    // Düşürmeler
    var roll = Math.random();
    if (roll < 0.15) spawnPickup('heart', e.x + rand(-8, 8), e.y + rand(-8, 8));
    else if (roll < 0.32) spawnPickup('mana', e.x + rand(-8, 8), e.y + rand(-8, 8));

    if (e.isBoss) {
      Sfx.bossDie();
      addShake(12);
      burst(e.x, e.y, ['#ffc93c', '#ff8a5f', '#ffffff'], 40, 320, 1.1, 4);
      G.portal.active = true;
      spawnPickup('heart', e.x - 18, e.y);
      spawnPickup('potion', e.x + 18, e.y);
      showBanner('BOSS YENİLDİ!', 'Portal açıldı — yoluna devam et!', false);
      refreshObjective();
      saveBest();
    }
    if (e.elite) showToast('👑 Elit düşman yere serildi! (+bonus XP)', 'gold');
  }

  function damagePlayer(raw, angle) {
    var p = G.player;
    if (G.mode !== 'playing' || p.iframes > 0 || p.hp <= 0) return false;
    var dmg = Math.max(1, Math.round(raw - Math.floor(p.def)));
    p.hp -= dmg;
    p.iframes = Math.max(p.iframes, 0.4);
    p.hurtT = 0.4;
    if (angle != null) {
      p.kvx += Math.cos(angle) * 160;
      p.kvy += Math.sin(angle) * 160;
    }
    addFloater(p.x, p.y - 26, '-' + dmg, '#ff6b81', 20);
    burst(p.x, p.y - 8, ['#ff6b81', '#ffffff'], 8, 140, 0.45, 3);
    addShake(4);
    Sfx.hurt();
    if (p.hp <= 0) {
      p.hp = 0;
      playerDie();
    }
    return true;
  }

  function explodeAt(x, y, radius, rawDmg, opts) {
    opts = opts || {};
    var colors = opts.colors || ['#ff8a5f', '#ffc93c', '#ff5f43', '#ffe98a'];
    G.effects.push({ kind: 'boom', x: x, y: y, t: 0, dur: 0.32, radius: radius, colors: colors });
    burst(x, y, colors, 26, 240, 0.6, 4);
    addShake(clamp(radius / 7, 4, 11));
    Sfx.explosion();
    var hitAny = false;
    for (var i = 0; i < G.enemies.length; i++) {
      var e = G.enemies[i];
      if (e.dead) continue;
      var d = dist(x, y, e.x, e.y);
      if (d <= radius + e.radius) {
        damageEnemy(e, rawDmg, angleTo(x, y, e.x, e.y), 260, { colors: colors, slow: opts.slow });
        hitAny = true;
      }
    }
    return hitAny;
  }

  function tryAttack() {
    var p = G.player;
    if (p.attackCd > 0 || G.mode !== 'playing') return;
    p.attackCd = p.attackCdMax;
    Sfx.swing();
    G.effects.push({ kind: 'slash', x: p.x, y: p.y - 8, t: 0, dur: 0.16, angle: p.aim, radius: 50 });
    // Küçük ileri sıçrama hissi
    p.kvx += Math.cos(p.aim) * 55;
    p.kvy += Math.sin(p.aim) * 55;

    var hitAny = false;
    var sorted = G.enemies.slice().sort(function (a, b) {
      return dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y);
    });
    for (var i = 0; i < sorted.length; i++) {
      var e = sorted[i];
      if (e.dead) continue;
      var d = dist(p.x, p.y, e.x, e.y);
      if (d > 54 + e.radius) continue;
      if (angleDiff(angleTo(p.x, p.y, e.x, e.y), p.aim) > 1.05) continue;
      damageEnemy(e, p.atk, p.aim, 200, {});
      hitAny = true;
      break; // kılıç bir düşmana çarpar (yakınlık hissi)
    }
    if (hitAny) addShake(1.5);
  }

  function tryDash(dirx, diry) {
    var p = G.player;
    if (p.dashCd > 0 || G.mode !== 'playing') return;
    var dx = dirx, dy = diry;
    if (dx === 0 && dy === 0) { dx = Math.cos(p.aim); dy = Math.sin(p.aim); }
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    p.dashDx = dx / len; p.dashDy = dy / len;
    p.dashT = 0.16;
    p.dashCd = 1.6;
    p.iframes = Math.max(p.iframes, 0.3);
    Sfx.dash();
    burst(p.x, p.y, ['#7df2ff', '#b18cff', '#ffffff'], 10, 120, 0.35, 3);
  }

  /* ---------------- BÜYÜLER ---------------- */
  function getAimWorld() {
    var p = G.player;
    if (IS_TOUCH && !mouse.seen) {
      // Mobil: en yakın düşmana nişan al
      var best = null, bd = 1e9;
      for (var i = 0; i < G.enemies.length; i++) {
        var e = G.enemies[i];
        if (e.dead) continue;
        var d = dist(p.x, p.y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      if (best && bd < 380) return { x: best.x, y: best.y };
      return { x: p.x + Math.cos(p.aim) * 160, y: p.y + Math.sin(p.aim) * 160 };
    }
    return { x: G.camX + mouse.x, y: G.camY + mouse.y };
  }

  function castSpell(idx, aim) {
    var p = G.player;
    if (G.mode !== 'playing' || !p) return;
    var sp = SPELLS[idx];
    if (p.level < sp.unlock) {
      if (G.time - G.lastLockMsg > 1.6) {
        showToast('🔒 ' + sp.name + ' için seviye ' + sp.unlock + ' gerekli!', 'bad');
        Sfx.locked();
        G.lastLockMsg = G.time;
      }
      return;
    }
    if (p.spellCd[sp.id] > 0) return;
    if (p.mp < sp.mana) {
      if (G.time - G.lastLockMsg > 1.6) {
        showToast('💧 Yeterli manan yok! (' + sp.mana + ' gerekli)', 'bad');
        Sfx.locked();
        G.lastLockMsg = G.time;
      }
      return;
    }
    aim = aim || getAimWorld();
    p.mp -= sp.mana;
    p.spellCd[sp.id] = sp.cd;
    var power = spellPower();
    var ang = angleTo(p.x, p.y - 8, aim.x, aim.y);

    if (sp.id === 'fireball') {
      Sfx.castFire();
      G.projectiles.push({
        x: p.x + Math.cos(ang) * 16, y: p.y - 8 + Math.sin(ang) * 16,
        vx: Math.cos(ang) * 440, vy: Math.sin(ang) * 440,
        r: 8, dmg: power * 1.3, fromPlayer: true, kind: 'fire',
        life: 1.1, radius: 56
      });
    } else if (sp.id === 'heal') {
      Sfx.castHeal();
      var amount = Math.round(p.maxHp * 0.35 + p.level * 4);
      var healed = Math.min(amount, p.maxHp - p.hp);
      p.hp += healed;
      addFloater(p.x, p.y - 30, '+' + healed + '💚', '#8dffa8', 21);
      burst(p.x, p.y - 10, ['#8dffa8', '#ffffff', '#4ade80'], 18, 110, 0.7, 3);
      G.effects.push({ kind: 'ring', x: p.x, y: p.y - 8, t: 0, dur: 0.5, radius: 44, colors: ['#8dffa8'] });
    } else if (sp.id === 'ice') {
      Sfx.castIce();
      var offs = [-0.24, 0, 0.24];
      for (var i = 0; i < offs.length; i++) {
        var a = ang + offs[i];
        G.projectiles.push({
          x: p.x + Math.cos(a) * 16, y: p.y - 8 + Math.sin(a) * 16,
          vx: Math.cos(a) * 400, vy: Math.sin(a) * 400,
          r: 6, dmg: power * 0.62, fromPlayer: true, kind: 'ice',
          life: 0.85, slow: true
        });
      }
    } else if (sp.id === 'lightning') {
      Sfx.castLightning();
      var tx = clamp(aim.x, p.x - 430, p.x + 430);
      var ty = clamp(aim.y, p.y - 430, p.y + 430);
      // Zincir yıldırım: ana hedef + yakınındaki 2 düşmana %60 sıçrama
      var pts = [];
      var sx = tx + rand(-30, 30), sy = ty - 280;
      for (var s = 0; s <= 6; s++) {
        var f = s / 6;
        pts.push({
          x: sx + (tx - sx) * f + (s === 6 ? 0 : rand(-16, 16)),
          y: sy + (ty - sy) * f
        });
      }
      G.effects.push({ kind: 'lightning', x: tx, y: ty, t: 0, dur: 0.28, pts: pts, radius: 72 });
      burst(tx, ty, ['#ffe98a', '#ffffff', '#7df2ff'], 22, 240, 0.5, 3);
      addShake(6);
      var struck = 0;
      var sorted2 = G.enemies.slice().sort(function (a2, b2) {
        return dist(tx, ty, a2.x, a2.y) - dist(tx, ty, b2.x, b2.y);
      });
      for (var j = 0; j < sorted2.length; j++) {
        var e2 = sorted2[j];
        if (e2.dead || struck >= 3) continue;
        var dd = dist(tx, ty, e2.x, e2.y);
        if (dd <= 74 + e2.radius) {
          var mult = struck === 0 ? 1.9 : 1.1;
          damageEnemy(e2, power * mult, angleTo(tx, ty, e2.x, e2.y), 120, { colors: ['#ffe98a', '#ffffff'] });
          struck++;
        }
      }
    } else if (sp.id === 'nova') {
      Sfx.castNova();
      G.effects.push({ kind: 'nova', x: p.x, y: p.y - 8, t: 0, dur: 0.45, radius: 118 });
      burst(p.x, p.y - 8, ['#ff8a5f', '#ffc93c', '#ff5f43'], 30, 260, 0.55, 4);
      addShake(7);
      for (var k = 0; k < G.enemies.length; k++) {
        var e3 = G.enemies[k];
        if (e3.dead) continue;
        if (dist(p.x, p.y, e3.x, e3.y) <= 118 + e3.radius) {
          damageEnemy(e3, power * 1.35, angleTo(p.x, p.y, e3.x, e3.y), 380, {});
        }
      }
    } else if (sp.id === 'meteor') {
      Sfx.castMeteor();
      var spots = [
        { x: aim.x, y: aim.y, delay: 0.55 },
        { x: aim.x + rand(-70, 70), y: aim.y + rand(-60, 60), delay: 0.95 },
        { x: aim.x + rand(-70, 70), y: aim.y + rand(-60, 60), delay: 1.35 }
      ];
      for (var m = 0; m < spots.length; m++) {
        G.effects.push({
          kind: 'meteorWarn', x: spots[m].x, y: spots[m].y,
          t: -spots[m].delay, dur: 0.55,
          radius: 80, dmg: power * 1.7
        });
      }
      showToast('☄️ Meteorlar yağıyor, kaçın düşmanlar!', 'gold');
    }
  }

  /* ---------------- XP & SEVİYE ---------------- */
  function gainXp(amount) {
    var p = G.player;
    if (!p || p.hp <= 0) return;
    p.xp += amount;
    var need = xpForLevel(p.level);
    var oldLevel = p.level;
    while (p.xp >= need) {
      p.xp -= need;
      p.level++;
      var g = p.growth;
      p.maxHp = Math.round(p.maxHp + g.hp);
      p.maxMp = Math.round(p.maxMp + g.mp);
      p.atk += g.atk;
      p.def += g.def;
      var healHp = Math.round(p.maxHp * 0.45);
      p.hp = Math.min(p.maxHp, p.hp + healHp);
      p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp * 0.5));
      Sfx.levelup();
      burst(p.x, p.y - 10, ['#ffc93c', '#ffe98a', '#ffffff', '#7df2ff'], 42, 220, 1.0, 4);
      G.effects.push({ kind: 'ring', x: p.x, y: p.y - 8, t: 0, dur: 0.7, radius: 70, colors: ['#ffc93c', '#ffe98a'] });
      addFloater(p.x, p.y - 44, 'SEVİYE ' + p.level + '!', '#ffc93c', 26);
      saveBest();
      need = xpForLevel(p.level);
    }
    // Seviye atlama duyurusu + yeni açılan büyü bilgisi
    if (p.level > oldLevel) {
      var unlocked = [];
      for (var i = 0; i < SPELLS.length; i++) {
        if (SPELLS[i].unlock > oldLevel && SPELLS[i].unlock <= p.level) unlocked.push(SPELLS[i]);
      }
      if (unlocked.length) {
        var u = unlocked[0];
        var keyNum = SPELLS.indexOf(u) + 1;
        showBanner('SEVİYE ATLADIN! Lv ' + p.level,
          'Yeni büyü: ' + u.icon + ' ' + u.name + '  [' + keyNum + ' tuşu]', false);
        showToast('✨ Büyü öğrenildi: ' + u.name + ' — ' + u.desc, 'good');
      } else {
        showBanner('SEVİYE ATLADIN! Lv ' + p.level,
          '⚔️ Güç +' + Math.round(p.growth.atk * 2) / 2 + ' · Can yenilendi', false);
      }
    }
    refreshSpellBarLocks();
  }

  /* =========================================================
     GÜNCELLEME
     ========================================================= */
  function updatePlayer(dt) {
    var p = G.player;
    var mx = 0, my = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
    if (joy.active && (Math.abs(joy.x) > 0.12 || Math.abs(joy.y) > 0.12)) {
      mx = joy.x; my = joy.y;
    }
    var len = Math.sqrt(mx * mx + my * my);
    if (len > 1) { mx /= len; my /= len; len = 1; }
    p.moving = len > 0.08;

    // Nişan
    if (IS_TOUCH && !mouse.seen) {
      var aimW = getAimWorld();
      p.aim = angleTo(p.x, p.y, aimW.x, aimW.y);
      if (p.moving && len > 0.3 && !touchAttack) {
        // mobilde hareket yönüne dön (düşman yoksa)
        var dAim = dist(p.x, p.y, aimW.x, aimW.y);
        if (dAim < 40) p.aim = Math.atan2(my, mx);
      }
    } else if (mouse.seen) {
      p.aim = angleTo(p.x, p.y - 6, G.camX + mouse.x, G.camY + mouse.y);
    } else if (p.moving) {
      p.aim = Math.atan2(my, mx);
    }
    p.face = Math.cos(p.aim) >= 0 ? 1 : -1;

    // Hız
    var vx, vy;
    if (p.dashT > 0) {
      p.dashT -= dt;
      vx = p.dashDx * 560; vy = p.dashDy * 560;
      // dash izi
      if (Math.random() < 0.7) {
        G.particles.push({
          x: p.x + rand(-8, 8), y: p.y + rand(-14, 2),
          vx: rand(-20, 20), vy: rand(-20, 20),
          life: 0, maxLife: 0.3, size: 3, color: '#7df2ff', grav: 0
        });
      }
    } else {
      vx = mx * p.speed * (len > 0 ? 1 : 0);
      vy = my * p.speed * (len > 0 ? 1 : 0);
    }
    vx += p.kvx; vy += p.kvy;
    p.kvx *= Math.pow(0.0001, dt); p.kvy *= Math.pow(0.0001, dt);
    if (Math.abs(p.kvx) < 1) p.kvx = 0;
    if (Math.abs(p.kvy) < 1) p.kvy = 0;

    moveEntity(p, vx * dt, vy * dt);
    p.vx = vx; p.vy = vy;

    if (p.moving) p.walkT += dt * (p.speed / 60);
    if (p.attackCd > 0) p.attackCd -= dt;
    if (p.dashCd > 0) p.dashCd -= dt;
    if (p.iframes > 0) p.iframes -= dt;
    if (p.hurtT > 0) p.hurtT -= dt;

    // Sürekli saldırı (basılı tutma)
    if (mouse.down || keys.has('KeyJ') || touchAttack) tryAttack();

    // Mana yenileme
    p.mp = Math.min(p.maxMp, p.mp + (p.mpRegen + p.level * 0.18) * dt);

    // Büyü soğuma süreleri
    for (var i = 0; i < SPELLS.length; i++) {
      var id = SPELLS[i].id;
      if (p.spellCd[id] > 0) p.spellCd[id] -= dt;
    }

    updateExplored();
  }

  function updateEnemy(e, dt) {
    var p = G.player;
    if (e.flashT > 0) e.flashT -= dt;
    if (e.hitCd > 0) e.hitCd -= dt;
    if (e.shootCd > 0) e.shootCd -= dt;

    var d = dist(e.x, e.y, p.x, p.y);
    var slowed = G.time < e.slowUntil;
    var spd = e.speed * (slowed ? 0.42 : 1);
    var enraged = e.isBoss && e.hp < e.maxHp * 0.3;
    if (enraged) spd *= 1.3;

    var mvx = 0, mvy = 0;
    e.moving = false;

    var seePlayer = d <= e.sight;

    // Boss özel yetenek zamanlayıcısı
    if (e.isBoss && seePlayer && !e.dead) {
      if (e.bossKind === 'demon') {
        e.abilityCd -= dt;
        if (e.abilityCd <= 0 && d < 400) {
          e.abilityCd = enraged ? 3.8 : 5.5;
          var baseA = angleTo(e.x, e.y, p.x, p.y);
          for (var s = -2; s <= 2; s++) {
            var sa = baseA + s * 0.22;
            G.projectiles.push({
              x: e.x, y: e.y - 14,
              vx: Math.cos(sa) * 250, vy: Math.sin(sa) * 250,
              r: 7, dmg: e.atk * 0.75, fromPlayer: false, kind: 'bolt', life: 2.2
            });
          }
          Sfx.shoot();
          burst(e.x, e.y - 14, ['#ff5fd2', '#b18cff'], 10, 130, 0.4, 3);
        }
      } else if (e.bossKind === 'ogre') {
        e.stateT -= dt;
        if (e.bossState === 'chase') {
          e.abilityCd -= dt;
          if (e.abilityCd <= 0 && d > 130 && d < 360) {
            e.bossState = 'windup';
            e.stateT = 0.55;
            Sfx.bossRoar();
          }
        } else if (e.bossState === 'windup') {
          e.chargeA = angleTo(e.x, e.y, p.x, p.y);
          if (e.stateT <= 0) { e.bossState = 'charging'; e.stateT = 0.5; }
        } else if (e.bossState === 'charging') {
          mvx = Math.cos(e.chargeA) * 370;
          mvy = Math.sin(e.chargeA) * 370;
          e.moving = true;
          if (Math.random() < 0.5) {
            G.particles.push({
              x: e.x + rand(-14, 14), y: e.y + 8,
              vx: rand(-30, 30), vy: rand(-40, -5),
              life: 0, maxLife: 0.4, size: 3, color: '#b8a888', grav: 120
            });
          }
          if (e.stateT <= 0) { e.bossState = 'chase'; e.abilityCd = enraged ? 3.4 : 5.2; }
        }
      }
      // Yardımcı çağırma eşikleri
      if (!e.summoned1 && e.hp < e.maxHp * 0.66) {
        e.summoned1 = true; bossSummon(e);
      }
      if (!e.summoned2 && e.hp < e.maxHp * 0.33) {
        e.summoned2 = true; bossSummon(e);
      }
      if (enraged && Math.random() < 0.25) {
        G.particles.push({
          x: e.x + rand(-20, 20), y: e.y + rand(-6, 14),
          vx: rand(-15, 15), vy: rand(-70, -30),
          life: 0, maxLife: 0.5, size: 3, color: '#ff5f43', grav: -40
        });
      }
    }

    if (e.bossState !== 'charging') {
      if (seePlayer) {
        var a = angleTo(e.x, e.y, p.x, p.y);
        if (e.def.ranged) {
          // Mesafeyi koru: yakınsa kaç, uzaktaysa yaklaş
          if (d < 150) { mvx = -Math.cos(a) * spd; mvy = -Math.sin(a) * spd; }
          else if (d > 240) { mvx = Math.cos(a) * spd; mvy = Math.sin(a) * spd; }
          // Ateş et
          if (e.shootCd <= 0 && d < 330) {
            e.shootCd = e.def.shootCd * rand(0.9, 1.15);
            var lead = 0.12;
            var txp = p.x + p.vx * lead, typ = p.y + p.vy * lead;
            var pa = angleTo(e.x, e.y - 12, txp, typ);
            G.projectiles.push({
              x: e.x + Math.cos(pa) * 14, y: e.y - 12 + Math.sin(pa) * 14,
              vx: Math.cos(pa) * e.def.projSpeed, vy: Math.sin(pa) * e.def.projSpeed,
              r: 6, dmg: e.atk, fromPlayer: false, kind: 'bolt', life: 1.8
            });
            burst(e.x + Math.cos(pa) * 18, e.y - 12, ['#ff5fd2', '#5ff2ff'], 4, 70, 0.25, 2);
            Sfx.shoot();
          }
        } else {
          mvx = Math.cos(a) * spd;
          mvy = Math.sin(a) * spd;
          if (e.def.erratic) {
            var wob = Math.sin(G.time * 7 + e.phase) * 0.7;
            var px = -Math.sin(a), py = Math.cos(a);
            mvx += px * wob * spd; mvy += py * wob * spd;
            var ll = Math.sqrt(mvx * mvx + mvy * mvy) || 1;
            mvx = mvx / ll * spd; mvy = mvy / ll * spd;
          }
        }
        e.face = Math.cos(a) >= 0 ? 1 : -1;
      } else {
        // Gezinme
        e.wanderT -= dt;
        if (e.wanderT <= 0) {
          e.wanderT = rand(1.2, 3);
          e.wanderA = rand(0, Math.PI * 2);
          if (Math.random() < 0.35) e.wanderA = -1; // dur
        }
        if (e.wanderA >= 0) {
          mvx = Math.cos(e.wanderA) * spd * 0.35;
          mvy = Math.sin(e.wanderA) * spd * 0.35;
        }
      }
    }

    e.moving = (mvx !== 0 || mvy !== 0);
    if (e.moving) e.walkT += dt * (Math.abs(mvx) + Math.abs(mvy)) / 55;

    moveEntity(e, (mvx + e.kvx) * dt, (mvy + e.kvy) * dt);
    e.kvx *= Math.pow(0.0001, dt); e.kvy *= Math.pow(0.0001, dt);
    if (Math.abs(e.kvx) < 1) e.kvx = 0;
    if (Math.abs(e.kvy) < 1) e.kvy = 0;
    e.vx = mvx; e.vy = mvy;

    // Dokunma hasarı
    if (d < e.radius + p.radius + 3 && e.hitCd <= 0 && p.hp > 0) {
      e.hitCd = e.touchCdMax;
      var charging = e.bossKind === 'ogre' && e.bossState === 'charging';
      damagePlayer(e.atk * (charging ? 1.45 : 1), angleTo(e.x, e.y, p.x, p.y));
    }

    // Boss tanıtımı
    if (e.isBoss && !e.introduced && d < 330) {
      e.introduced = true;
      showBanner('⚠ BOSS ⚠', e.def.name, true);
      Sfx.bossRoar();
      addShake(7);
    }
  }

  function bossSummon(boss) {
    var pool = G.floorDef.pool;
    for (var i = 0; i < 2; i++) {
      var a = rand(0, Math.PI * 2);
      var nx = boss.x + Math.cos(a) * 70;
      var ny = boss.y + Math.sin(a) * 70;
      if (!collides(nx, ny, 14)) {
        var m = spawnEnemy(pick(pool), nx, ny, 1, 1, 1, false);
        m.maxHp = Math.round(m.maxHp * 0.8);
        m.hp = m.maxHp;
        burst(nx, ny, ['#b18cff', '#ff5fd2', '#ffffff'], 16, 150, 0.5, 3);
      }
    }
    showToast('⚠ ' + boss.def.name + ' yardımcılarını çağırdı!', 'bad');
    Sfx.bossRoar();
  }

  function updateProjectiles(dt) {
    var p = G.player;
    for (var i = G.projectiles.length - 1; i >= 0; i--) {
      var pr = G.projectiles[i];
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      var remove = pr.life <= 0;

      // İz parçacıkları
      if (pr.kind === 'fire' && Math.random() < 0.6) {
        G.particles.push({
          x: pr.x + rand(-3, 3), y: pr.y + rand(-3, 3),
          vx: rand(-25, 25), vy: rand(-45, 5),
          life: 0, maxLife: rand(0.2, 0.45), size: randInt(2, 4),
          color: pick(['#ff8a5f', '#ffc93c', '#ff5f43']), grav: -30
        });
      } else if (pr.kind === 'ice' && Math.random() < 0.4) {
        G.particles.push({
          x: pr.x, y: pr.y, vx: rand(-15, 15), vy: rand(-15, 15),
          life: 0, maxLife: 0.3, size: 2, color: '#bdf3ff', grav: 0
        });
      } else if (pr.kind === 'bolt' && Math.random() < 0.4) {
        G.particles.push({
          x: pr.x, y: pr.y, vx: rand(-12, 12), vy: rand(-12, 12),
          life: 0, maxLife: 0.25, size: 2, color: '#ff5fd2', grav: 0
        });
      }

      // Duvara çarpma
      if (!remove && isSolidTile(Math.floor(pr.x / TILE), Math.floor(pr.y / TILE))) {
        if (pr.kind === 'fire') explodeAt(pr.x, pr.y, pr.radius, pr.dmg, {});
        else burst(pr.x, pr.y, ['#ffffff', '#b18cff'], 5, 90, 0.3, 2);
        remove = true;
      }

      if (!remove && pr.fromPlayer) {
        for (var j = 0; j < G.enemies.length; j++) {
          var e = G.enemies[j];
          if (e.dead) continue;
          if (dist(pr.x, pr.y, e.x, e.y - 8) < pr.r + e.radius + 4) {
            if (pr.kind === 'fire') {
              explodeAt(pr.x, pr.y, pr.radius, pr.dmg, {});
            } else {
              var pa = Math.atan2(pr.vy, pr.vx);
              var cols = pr.kind === 'ice' ? ['#bdf3ff', '#5fd0ff', '#ffffff'] : ['#ffb37d', '#ffc93c'];
              damageEnemy(e, pr.dmg, pa, 130, { colors: cols, slow: pr.slow });
            }
            remove = true;
            break;
          }
        }
      } else if (!remove && !pr.fromPlayer) {
        if (dist(pr.x, pr.y, p.x, p.y - 8) < pr.r + p.radius + 2) {
          if (damagePlayer(pr.dmg, Math.atan2(pr.vy, pr.vx))) remove = true;
        }
      }

      if (remove) G.projectiles.splice(i, 1);
    }
  }

  function updateEffects(dt) {
    for (var i = G.effects.length - 1; i >= 0; i--) {
      var ef = G.effects[i];
      ef.t += dt;
      if (ef.kind === 'meteorWarn' && ef.t >= ef.dur) {
        explodeAt(ef.x, ef.y, ef.radius, ef.dmg, {});
        G.effects.splice(i, 1);
        continue;
      }
      if (ef.t >= ef.dur) G.effects.splice(i, 1);
    }
  }

  function updateParticles(dt) {
    for (var i = G.particles.length - 1; i >= 0; i--) {
      var pt = G.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) { G.particles.splice(i, 1); continue; }
      pt.vy += (pt.grav || 0) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (var j = G.floaters.length - 1; j >= 0; j--) {
      var f = G.floaters[j];
      f.t += dt;
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.02, dt);
      if (f.t >= f.dur) G.floaters.splice(j, 1);
    }
  }

  function updatePickups(dt) {
    var p = G.player;
    for (var i = G.pickups.length - 1; i >= 0; i--) {
      var pk = G.pickups[i];
      pk.t += dt;
      if (dist(p.x, p.y, pk.x, pk.y) < 26) {
        if (pk.kind === 'heart') {
          if (p.hp >= p.maxHp) continue;
          var hh = Math.min(p.maxHp - p.hp, 16 + p.level * 2);
          p.hp += hh;
          addFloater(p.x, p.y - 28, '+' + hh + '💚', '#8dffa8', 18);
          Sfx.heart();
          G.pickups.splice(i, 1);
        } else if (pk.kind === 'mana') {
          if (p.mp >= p.maxMp) continue;
          var mm = Math.min(p.maxMp - p.mp, 26);
          p.mp += mm;
          addFloater(p.x, p.y - 28, '+' + mm + '💧', '#7df2ff', 18);
          Sfx.pickup();
          G.pickups.splice(i, 1);
        } else if (pk.kind === 'potion') {
          var ph = Math.round(p.maxHp * 0.4);
          var real = Math.min(ph, p.maxHp - p.hp);
          p.hp += real;
          addFloater(p.x, p.y - 28, '🧪 +' + real, '#8dffa8', 19);
          Sfx.castHeal();
          burst(p.x, p.y - 10, ['#ff4d6d', '#8dffa8', '#ffffff'], 14, 120, 0.5, 3);
          G.pickups.splice(i, 1);
        }
      }
    }
  }

  function updateChestsAndPortal(dt) {
    var p = G.player;
    // Sandıklar
    for (var i = 0; i < G.chests.length; i++) {
      var ch = G.chests[i];
      if (ch.opened) continue;
      if (dist(p.x, p.y, ch.x, ch.y) < 32) {
        ch.opened = true;
        var gold = randInt(30 + G.floorNum * 12, 70 + G.floorNum * 22);
        G.gold += gold;
        var xpGain = 12 + G.floorNum * 6;
        Sfx.chest();
        burst(ch.x, ch.y - 10, ['#ffc93c', '#ffe98a', '#ffffff'], 22, 180, 0.7, 3);
        addFloater(ch.x, ch.y - 30, '+' + gold + '💰', '#ffc93c', 20);
        gainXp(xpGain);
        showToast('🎁 Sandık: +' + gold + ' altın, +' + xpGain + ' XP!', 'gold');
        if (Math.random() < 0.65) spawnPickup('potion', ch.x + 26, ch.y + 6);
      }
    }
    // Portal
    if (G.portal && !G.transitioning) {
      var po = G.portal;
      if (Math.random() < 0.35) {
        G.particles.push({
          x: po.x + rand(-14, 14), y: po.y + rand(-6, 10),
          vx: rand(-8, 8), vy: rand(-46, -20),
          life: 0, maxLife: rand(0.5, 1.0), size: 2,
          color: po.active ? pick(['#7df2ff', '#b18cff', '#5ff2ff']) : '#6b6390',
          grav: -20
        });
      }
      if (dist(p.x, p.y, po.x, po.y) < 27) {
        if (!po.active) {
          if (G.time - G.lastPortalMsg > 2) {
            showToast('🔒 Portal mühürlendi! Önce boss\'u yenmelisin!', 'bad');
            Sfx.locked();
            G.lastPortalMsg = G.time;
          }
        } else if (G.floorDef.final) {
          victory();
        } else {
          nextFloor();
        }
      }
    }
  }

  function separateEnemies() {
    for (var i = 0; i < G.enemies.length; i++) {
      var a = G.enemies[i];
      if (a.dead) continue;
      for (var j = i + 1; j < G.enemies.length; j++) {
        var b = G.enemies[j];
        if (b.dead) continue;
        var dx = b.x - a.x, dy = b.y - a.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        var min = a.radius + b.radius;
        if (d > 0.01 && d < min) {
          var push = (min - d) / 2;
          var nx = dx / d, ny = dy / d;
          if (!collides(a.x - nx * push, a.y - ny * push, a.radius)) { a.x -= nx * push; a.y -= ny * push; }
          if (!collides(b.x + nx * push, b.y + ny * push, b.radius)) { b.x += nx * push; b.y += ny * push; }
        }
      }
    }
  }

  function updateGame(dt) {
    G.runTime += dt;
    updatePlayer(dt);
    for (var i = 0; i < G.enemies.length; i++) {
      if (G.enemies[i].dead) continue;
      updateEnemy(G.enemies[i], dt);
      if (G.player.hp <= 0) break;
    }
    separateEnemies();
    updateProjectiles(dt);
    updateEffects(dt);
    updatePickups(dt);
    updateChestsAndPortal(dt);
    // Ölüleri temizle
    G.enemies = G.enemies.filter(function (e) { return !e.dead; });
  }

  /* =========================================================
     RENDER
     ========================================================= */
  function computeCamera() {
    var p = G.player;
    if (G.mode === 'menu') {
      var mapW = G.gridW * TILE, mapH = G.gridH * TILE;
      G.camX = clamp(mapW / 2 - VIEW_W / 2 + Math.sin(G.time * 0.11) * 220, 0, Math.max(0, mapW - VIEW_W));
      G.camY = clamp(mapH / 2 - VIEW_H / 2 + Math.cos(G.time * 0.08) * 130, 0, Math.max(0, mapH - VIEW_H));
      return;
    }
    var tx = p.x - VIEW_W / 2, ty = p.y - VIEW_H / 2;
    var mapW2 = G.gridW * TILE, mapH2 = G.gridH * TILE;
    G.camX = clamp(tx, 0, Math.max(0, mapW2 - VIEW_W));
    G.camY = clamp(ty, 0, Math.max(0, mapH2 - VIEW_H));
  }

  function drawTile(tx, ty, pal) {
    var sx = tx * TILE - G.camX, sy = ty * TILE - G.camY;
    if (!isExplored(tx, ty)) {
      ctx.fillStyle = '#0a0812';
      ctx.fillRect(sx, sy, TILE, TILE);
      return;
    }
    if (G.grid[ty][tx] === 1) {
      // Zemin
      var h = hash2(tx, ty);
      ctx.fillStyle = (tx + ty) % 2 === 0 ? pal.floorA : pal.floorB;
      ctx.fillRect(sx, sy, TILE, TILE);
      // Taş detayları
      if (h < 0.3) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(sx + 5 + (h * 37 % 18), sy + 7 + (h * 53 % 16), 3, 2);
        ctx.fillRect(sx + 16 - (h * 29 % 12), sy + 20 - (h * 41 % 8), 2, 2);
      } else if (h > 0.88) {
        // Çatlak
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(sx + 6, sy + 8);
        ctx.lineTo(sx + 13, sy + 15);
        ctx.lineTo(sx + 11, sy + 22);
        ctx.lineTo(sx + 19, sy + 27);
        ctx.stroke();
      }
      // Kuzey duvarından düşen gölge
      if (ty > 0 && G.grid[ty - 1][tx] === 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(sx, sy, TILE, 7);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(sx, sy + TILE - 2, TILE, 2);
    } else {
      // Duvar
      ctx.fillStyle = pal.wallDark;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = pal.wall;
      ctx.fillRect(sx + 2, sy + 3, TILE - 4, TILE - 7);
      // Tuğla çizgileri
      ctx.fillStyle = pal.line;
      ctx.fillRect(sx + 2, sy + TILE / 2, TILE - 4, 2);
      var off = (ty % 2 === 0) ? 8 : 20;
      ctx.fillRect(sx + off, sy + 3, 2, TILE / 2 - 3);
      ctx.fillRect(sx + (36 - off) % 28 + 2, sy + TILE / 2 + 2, 2, TILE / 2 - 6);
      // Üst kenar parlaması
      ctx.fillStyle = pal.wallTop;
      ctx.fillRect(sx + 2, sy + 3, TILE - 4, 3);
      // Güney yüzü (zemine bakan duvarlar koyulaşır)
      if (ty + 1 < G.gridH && G.grid[ty + 1][tx] === 1) {
        ctx.fillStyle = 'rgba(0,0,0,0.32)';
        ctx.fillRect(sx + 2, sy + TILE - 8, TILE - 4, 5);
      }
    }
  }

  function drawSprite(sprObj, cx, bottomY, scale, flip, flash) {
    var img = (flash && sprObj.white) ? sprObj.white : sprObj.img;
    var w = sprObj.w * PIX * scale;
    var h = sprObj.h * PIX * scale;
    ctx.save();
    ctx.translate(cx, bottomY);
    if (flip) ctx.scale(-1, 1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
    return h;
  }

  function drawShadow(x, y, w, alpha) {
    ctx.fillStyle = 'rgba(0,0,0,' + (alpha || 0.35) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTorch(x, y) {
    // Sopası
    ctx.fillStyle = '#6e4a2a';
    ctx.fillRect(x - 1.5, y, 3, 9);
    // Alev (titrek)
    var f = Math.sin(G.time * 13 + x * 0.7) * 1.5;
    ctx.fillStyle = '#ff8a3c';
    ctx.fillRect(x - 3, y - 6 + f * 0.4, 6, 6);
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(x - 2, y - 4 + f * 0.3, 4, 4);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(x - 1, y - 2 + f * 0.2, 2, 2);
  }

  function drawPortal() {
    var po = G.portal;
    if (!po) return;
    var x = po.x - G.camX, y = po.y - G.camY;
    var active = po.active;
    // Taş taban
    ctx.fillStyle = '#14101f';
    ctx.beginPath();
    ctx.ellipse(x, y + 10, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#574a75';
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 24, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dönen enerji halkaları
    var t = G.time * (active ? 2.6 : 0.7);
    for (var i = 0; i < 3; i++) {
      var rr = 20 - i * 5.5;
      ctx.strokeStyle = active
        ? ['#7df2ff', '#b18cff', '#ff5fd2'][i]
        : '#5a5480';
      ctx.lineWidth = 3 - i * 0.5;
      ctx.globalAlpha = active ? 0.9 - i * 0.2 : 0.45;
      ctx.beginPath();
      ctx.ellipse(x, y, rr, rr * 0.55, 0, t + i * 2.1, t + i * 2.1 + Math.PI * 1.25);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = active ? '#e9fbff' : '#4a4470';
    ctx.beginPath();
    ctx.ellipse(x, y, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!active) {
      ctx.font = '15px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8a9a';
      ctx.fillText('🔒', x, y - 26);
    }
  }

  function drawCharacter(e, isPlayer) {
    var sprs = isPlayer ? SPR[e.classId] : SPR[e.def.sprite];
    var animated = e.def ? e.def.animated : true;
    var frame = 0;
    if (animated && e.moving) frame = Math.floor(e.walkT / 0.16) % 2;
    if (!animated && e.moving) frame = Math.floor(e.walkT / 0.22) % 2;
    var spr = sprs[frame] || sprs[0];
    var scale = isPlayer ? 1 : (e.scale || 1);
    var bob = e.moving ? Math.abs(Math.sin(e.walkT * 6)) * -2 : Math.sin(G.time * 2 + (e.phase || 0)) * 0.8;
    if (e.def && e.typeId === 'bat') bob = Math.sin(G.time * 9 + e.phase) * 3 - 4;

    var sx = e.x - G.camX;
    var trim = (e.typeId === 'slime') ? 6 * scale : (e.typeId === 'bat' ? -2 : 0);
    var bottomY = e.y - G.camY + e.radius * 0.75 + bob - trim;

    var shadowW = e.radius * 1.25;
    drawShadow(sx, e.y - G.camY + e.radius * 0.8, shadowW, e.typeId === 'bat' ? 0.2 : 0.35);

    // Dash hayalet efekti oyuncu için parçacıklarla yapılır; burada hasar titremesi
    var flash = e.flashT > 0 || (isPlayer && e.iframes > 0 && e.dashT <= 0 && Math.floor(G.time * 14) % 2 === 0);
    drawSprite(spr, sx, bottomY, scale, e.face < 0, flash);

    // Slime squash titreşimi
    // (sprite kareleri yeterli)

    // Elit tacı
    if (e.elite && !isPlayer) {
      ctx.font = '13px serif';
      ctx.textAlign = 'center';
      ctx.fillText('👑', sx, bottomY - spr.h * PIX * scale - 6);
    }
    // Boss öfke aurası
    if (e.isBoss && e.hp < e.maxHp * 0.3 && !e.dead) {
      ctx.globalAlpha = 0.25 + Math.sin(G.time * 8) * 0.1;
      ctx.strokeStyle = '#ff5f43';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(sx, bottomY - spr.h * PIX * scale / 2, e.radius * 1.9, e.radius * 2.1, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // Windup titremesi (Ogre şarj öncesi)
    if (e.bossState === 'windup') {
      ctx.font = 'bold 20px VT323, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff5f43';
      ctx.fillText('!', sx, bottomY - spr.h * PIX * scale - 12);
    }

    // Can barı (düşmanlar)
    if (!isPlayer && e.hp < e.maxHp) {
      var bw = Math.max(30, e.radius * 2);
      var bh = e.isBoss ? 7 : 5;
      var bx = sx - bw / 2;
      var by = bottomY - spr.h * PIX * scale - (e.isBoss ? 14 : 9);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = '#3d0f1c';
      ctx.fillRect(bx, by, bw, bh);
      var frac = clamp(e.hp / e.maxHp, 0, 1);
      ctx.fillStyle = e.isBoss ? '#ff5f7a' : (frac > 0.4 ? '#ff8a5f' : '#ff5f43');
      ctx.fillRect(bx, by, bw * frac, bh);
    }
  }

  function drawProjectile(pr) {
    var x = pr.x - G.camX, y = pr.y - G.camY;
    if (pr.kind === 'fire') {
      var flick = Math.sin(G.time * 30 + pr.x) * 1.5;
      ctx.fillStyle = '#ff8a5f';
      ctx.beginPath(); ctx.arc(x, y, 8 + flick * 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffc93c';
      ctx.beginPath(); ctx.arc(x, y, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    } else if (pr.kind === 'ice') {
      var a = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = '#5fd0ff';
      ctx.beginPath();
      ctx.moveTo(9, 0); ctx.lineTo(-6, -4); ctx.lineTo(-3, 0); ctx.lineTo(-6, 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e6fbff';
      ctx.fillRect(1, -1.5, 6, 3);
      ctx.restore();
    } else if (pr.kind === 'bolt') {
      ctx.fillStyle = '#ff5fd2';
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd7f4';
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawEffects() {
    for (var i = 0; i < G.effects.length; i++) {
      var ef = G.effects[i];
      var f = ef.t / ef.dur;
      var x = ef.x - G.camX, y = ef.y - G.camY;
      if (ef.kind === 'slash') {
        ctx.save();
        ctx.translate(x, y); ctx.rotate(ef.angle);
        ctx.globalAlpha = 1 - f;
        ctx.strokeStyle = '#e9fbff';
        ctx.lineWidth = 7 * (1 - f) + 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, ef.radius - 6, -0.95, 0.55);
        ctx.stroke();
        ctx.strokeStyle = '#7df2ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, ef.radius + 2, -0.8, 0.45);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (ef.kind === 'ring') {
        ctx.save();
        ctx.globalAlpha = 1 - f;
        ctx.strokeStyle = ef.colors[0] || '#ffffff';
        ctx.lineWidth = 4 * (1 - f) + 1;
        ctx.beginPath();
        ctx.arc(x, y, ef.radius * f + 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (ef.kind === 'boom') {
        ctx.save();
        ctx.globalAlpha = (1 - f) * 0.85;
        ctx.fillStyle = '#ffc93c';
        ctx.beginPath(); ctx.arc(x, y, ef.radius * (0.3 + f * 0.7), 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff8a5f';
        ctx.beginPath(); ctx.arc(x, y, ef.radius * (0.2 + f * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (ef.kind === 'nova') {
        ctx.save();
        ctx.globalAlpha = 1 - f;
        ctx.strokeStyle = '#ff8a5f';
        ctx.lineWidth = 9 * (1 - f) + 2;
        ctx.beginPath(); ctx.arc(x, y, ef.radius * f, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffc93c';
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, ef.radius * f * 0.75, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (ef.kind === 'lightning') {
        ctx.save();
        ctx.globalAlpha = 1 - f;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#ffe98a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (var s = 0; s < ef.pts.length; s++) {
          var px = ef.pts[s].x - G.camX, py = ef.pts[s].y - G.camY;
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.stroke();
        // Çarpma halkası
        ctx.strokeStyle = '#7df2ff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(x, y, 20 + f * 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        ctx.globalAlpha = 1;
      } else if (ef.kind === 'meteorWarn') {
        var prog = clamp(ef.t / ef.dur, 0, 1);
        ctx.save();
        // Hedef halkası
        ctx.strokeStyle = 'rgba(255,80,60,0.9)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -G.time * 24;
        ctx.beginPath(); ctx.arc(x, y, ef.radius, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,80,60,0.12)';
        ctx.beginPath(); ctx.arc(x, y, ef.radius * prog, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,90,60,0.85)';
        ctx.font = 'bold 17px VT323, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('☄', x, y - ef.radius - 6);
        // Düşen meteor
        if (ef.t > -0.25) {
          var mf = clamp((ef.t + 0.25) / 0.25, 0, 1);
          var mx2 = x - 90 * (1 - mf) + 90 * 0.35 * (1 - mf);
          var my2 = y - 170 * (1 - mf) - 10;
          var mxx = x + (mx2 - x) * (1 - mf * 0.4);
          var myy = y - 170 * (1 - mf);
          ctx.fillStyle = '#ff8a5f';
          ctx.beginPath(); ctx.arc(mxx, myy, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffc93c';
          ctx.beginPath(); ctx.arc(mxx, myy, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff3b0';
          ctx.beginPath(); ctx.arc(mxx, myy, 3.4, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  function render() {
    if (!G.grid.length || !G.player) {
      ctx.fillStyle = '#171226';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      return;
    }
    computeCamera();

    // Ekran sarsıntısı
    var shx = 0, shy = 0;
    if (G.shake > 0.2) {
      shx = rand(-G.shake, G.shake);
      shy = rand(-G.shake, G.shake);
    }
    ctx.save();
    ctx.translate(Math.round(shx), Math.round(shy));

    var pal = PALETTES[(G.floorDef.palette != null ? G.floorDef.palette : 0) % PALETTES.length];
    ctx.fillStyle = '#0d0a17';
    ctx.fillRect(-20, -20, VIEW_W + 40, VIEW_H + 40);

    var tx0 = Math.max(0, Math.floor(G.camX / TILE) - 1);
    var ty0 = Math.max(0, Math.floor(G.camY / TILE) - 1);
    var tx1 = Math.min(G.gridW - 1, tx0 + Math.ceil(VIEW_W / TILE) + 2);
    var ty1 = Math.min(G.gridH - 1, ty0 + Math.ceil(VIEW_H / TILE) + 2);
    var tx, ty;
    for (ty = ty0; ty <= ty1; ty++)
      for (tx = tx0; tx <= tx1; tx++) drawTile(tx, ty, pal);

    // Variller (zemin prop'ları)
    for (var bi = 0; bi < G.barrels.length; bi++) {
      var b = G.barrels[bi];
      var btx = Math.floor(b.x / TILE), bty = Math.floor(b.y / TILE);
      if (!isExplored(btx, bty)) continue;
      if (b.x < G.camX - 40 || b.x > G.camX + VIEW_W + 40 || b.y < G.camY - 40 || b.y > G.camY + VIEW_H + 40) continue;
      drawShadow(b.x - G.camX, b.y - G.camY + 10, 11, 0.3);
      drawSprite(SPR.barrel, b.x - G.camX, b.y - G.camY + 12, 1.15, false, false);
    }

    // Sandıklar
    for (var ci = 0; ci < G.chests.length; ci++) {
      var ch = G.chests[ci];
      var ctx2 = Math.floor(ch.x / TILE), cty = Math.floor(ch.y / TILE);
      if (!isExplored(ctx2, cty)) continue;
      if (ch.x < G.camX - 50 || ch.x > G.camX + VIEW_W + 50 || ch.y < G.camY - 50 || ch.y > G.camY + VIEW_H + 50) continue;
      drawShadow(ch.x - G.camX, ch.y - G.camY + 9, 15, 0.35);
      drawSprite(ch.opened ? SPR.chestOpen : SPR.chest, ch.x - G.camX, ch.y - G.camY + 10, 1.25, false, false);
      if (!ch.opened) {
        var tw = Math.sin(G.time * 4 + ci * 2) > 0.7;
        if (tw) {
          ctx.fillStyle = '#ffe98a';
          ctx.font = '14px serif';
          ctx.textAlign = 'center';
          ctx.fillText('✨', ch.x - G.camX + 10, ch.y - G.camY - 16);
        }
      }
    }

    // Portal
    if (G.portal && isExplored(Math.floor(G.portal.x / TILE), Math.floor(G.portal.y / TILE))) drawPortal();

    // Meşaleler
    for (var ti = 0; ti < G.torches.length; ti++) {
      var tc = G.torches[ti];
      var ttx = Math.floor(tc.x / TILE), tty = Math.floor(tc.y / TILE);
      if (!isExplored(ttx, tty)) continue;
      if (tc.x < G.camX - 30 || tc.x > G.camX + VIEW_W + 30 || tc.y < G.camY - 30 || tc.y > G.camY + VIEW_H + 30) continue;
      drawTorch(tc.x - G.camX, tc.y - G.camY);
    }

    // Yerden eşyalar
    for (var pi = 0; pi < G.pickups.length; pi++) {
      var pk = G.pickups[pi];
      var ptx = Math.floor(pk.x / TILE), pty = Math.floor(pk.y / TILE);
      if (!isExplored(ptx, pty)) continue;
      if (pk.x < G.camX - 40 || pk.x > G.camX + VIEW_W + 40 || pk.y < G.camY - 40 || pk.y > G.camY + VIEW_H + 40) continue;
      var sprPk = pk.kind === 'heart' ? SPR.heart : (pk.kind === 'mana' ? SPR.mana : SPR.potion);
      var bobY = Math.sin(pk.t * 3.4) * 2.5;
      drawShadow(pk.x - G.camX, pk.y - G.camY + 8, 8, 0.25);
      drawSprite(sprPk, pk.x - G.camX, pk.y - G.camY + 6 + bobY, pk.kind === 'potion' ? 1.5 : 1.8, false, false);
    }

    // Varlıklar (y sıralı)
    var renderables = [];
    if (G.mode !== 'menu') renderables.push({ y: G.player.y, player: true, obj: G.player });
    for (var ei = 0; ei < G.enemies.length; ei++) {
      var en = G.enemies[ei];
      if (en.dead) continue;
      var etx = Math.floor(en.x / TILE), ety = Math.floor(en.y / TILE);
      if (!isExplored(etx, ety)) continue;
      renderables.push({ y: en.y, player: false, obj: en });
    }
    renderables.sort(function (a, b) { return a.y - b.y; });
    for (var ri = 0; ri < renderables.length; ri++) {
      var r = renderables[ri];
      if (r.player) drawCharacter(r.obj, true);
      else drawCharacter(r.obj, false);
    }

    // Mermiler
    for (var pri = 0; pri < G.projectiles.length; pri++) drawProjectile(G.projectiles[pri]);

    // Efektler
    drawEffects();

    // Parçacıklar
    for (var pai = 0; pai < G.particles.length; pai++) {
      var pt = G.particles[pai];
      var fa = 1 - pt.life / pt.maxLife;
      ctx.globalAlpha = fa;
      ctx.fillStyle = pt.color;
      var ps = pt.size * (0.5 + fa * 0.5);
      ctx.fillRect(pt.x - G.camX - ps / 2, pt.y - G.camY - ps / 2, ps, ps);
    }
    ctx.globalAlpha = 1;

    // Uçan yazılar
    ctx.textAlign = 'center';
    for (var fi = 0; fi < G.floaters.length; fi++) {
      var fl = G.floaters[fi];
      var ff = 1 - fl.t / fl.dur;
      ctx.globalAlpha = Math.min(1, ff * 1.6);
      ctx.font = 'bold ' + fl.size + 'px VT323, monospace';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      var fx = fl.x - G.camX, fy = fl.y - G.camY;
      ctx.strokeText(fl.text, fx, fy);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fx, fy);
    }
    ctx.globalAlpha = 1;

    // Meşale ışıkları (additive glow)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var gi = 0; gi < G.torches.length; gi++) {
      var gt = G.torches[gi];
      if (gt.x < G.camX - 110 || gt.x > G.camX + VIEW_W + 110 || gt.y < G.camY - 110 || gt.y > G.camY + VIEW_H + 110) continue;
      var gx = gt.x - G.camX, gy = gt.y - G.camY - 2;
      var grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 86);
      grad.addColorStop(0, 'rgba(255,170,60,0.20)');
      grad.addColorStop(1, 'rgba(255,170,60,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(gx, gy, 86, 0, Math.PI * 2); ctx.fill();
    }
    // Oyuncu çevresi hafif ışık
    if (G.mode !== 'menu') {
      var pgx = G.player.x - G.camX, pgy = G.player.y - G.camY - 8;
      var pgrad = ctx.createRadialGradient(pgx, pgy, 10, pgx, pgy, 130);
      pgrad.addColorStop(0, 'rgba(150,180,255,0.12)');
      pgrad.addColorStop(1, 'rgba(150,180,255,0)');
      ctx.fillStyle = pgrad;
      ctx.beginPath(); ctx.arc(pgx, pgy, 130, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    ctx.restore(); // shake

    // Vinyet + hasar / düşük can efekti
    var vig = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.95);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,2,10,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    if (G.mode === 'playing' && G.player) {
      var p2 = G.player;
      var lowHp = p2.hp / p2.maxHp < 0.3 && p2.hp > 0;
      var hurtA = p2.hurtT > 0 ? clamp(p2.hurtT * 1.1, 0, 0.4) : 0;
      var lowA = lowHp ? 0.12 + Math.sin(G.time * 6) * 0.06 : 0;
      var ra = Math.max(hurtA, lowA);
      if (ra > 0.01) {
        var rgrad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.85);
        rgrad.addColorStop(0, 'rgba(200,20,40,0)');
        rgrad.addColorStop(1, 'rgba(200,20,40,' + ra + ')');
        ctx.fillStyle = rgrad;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }

    // Özel imleç
    if (G.mode === 'playing' && mouse.seen && !IS_TOUCH) drawCrosshair();
  }

  function drawCrosshair() {
    var x = mouse.x, y = mouse.y;
    ctx.strokeStyle = '#ffe98a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 9, y); ctx.lineTo(x - 3, y);
    ctx.moveTo(x + 3, y); ctx.lineTo(x + 9, y);
    ctx.moveTo(x, y - 9); ctx.lineTo(x, y - 3);
    ctx.moveTo(x, y + 3); ctx.lineTo(x, y + 9);
    ctx.stroke();
    ctx.fillStyle = '#ff5f7a';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }

  /* ---------------- MİNİMAP ---------------- */
  function drawMinimap() {
    var W = minimap.width, H = minimap.height;
    mmCtx.fillStyle = '#0b0912';
    mmCtx.fillRect(0, 0, W, H);
    if (!G.grid.length) return;
    var cell = Math.max(2, Math.floor(Math.min(W / G.gridW, H / G.gridH)));
    var ox = (W - cell * G.gridW) / 2, oy = (H - cell * G.gridH) / 2;
    var tx, ty;
    for (ty = 0; ty < G.gridH; ty++) {
      for (tx = 0; tx < G.gridW; tx++) {
        if (!isExplored(tx, ty)) continue;
        mmCtx.fillStyle = G.grid[ty][tx] === 1 ? '#6b6390' : '#37305a';
        mmCtx.fillRect(ox + tx * cell, oy + ty * cell, cell, cell);
      }
    }
    // Sandıklar
    mmCtx.fillStyle = '#ffc93c';
    for (var i = 0; i < G.chests.length; i++) {
      var ch = G.chests[i];
      if (ch.opened) continue;
      var ctxp = Math.floor(ch.x / TILE), ctyp = Math.floor(ch.y / TILE);
      if (!isExplored(ctxp, ctyp)) continue;
      mmCtx.fillRect(ox + ctxp * cell - 1, oy + ctyp * cell - 1, 3, 3);
    }
    // Portal
    if (G.portal) {
      var ptx = Math.floor(G.portal.x / TILE), pty = Math.floor(G.portal.y / TILE);
      if (isExplored(ptx, pty) || G.portal.active) {
        mmCtx.fillStyle = G.portal.active ? (Math.sin(G.time * 6) > 0 ? '#7df2ff' : '#b18cff') : '#8a84ad';
        mmCtx.fillRect(ox + ptx * cell - 2, oy + pty * cell - 2, 5, 5);
      }
    }
    // Boss
    if (G.bossRef && !G.bossRef.dead) {
      var btx = Math.floor(G.bossRef.x / TILE), bty = Math.floor(G.bossRef.y / TILE);
      if (isExplored(btx, bty)) {
        mmCtx.fillStyle = '#ff5f7a';
        mmCtx.fillRect(ox + btx * cell - 2, oy + bty * cell - 2, 5, 5);
      }
    }
    // Oyuncu
    var p = G.player;
    mmCtx.fillStyle = '#ffffff';
    var ptx2 = Math.floor(p.x / TILE), pty2 = Math.floor(p.y / TILE);
    mmCtx.fillRect(ox + ptx2 * cell - 2, oy + pty2 * cell - 2, 4, 4);
    // Görüş alanı
    mmCtx.strokeStyle = 'rgba(255,255,255,0.4)';
    mmCtx.lineWidth = 1;
    mmCtx.strokeRect(
      ox + (G.camX / TILE) * cell, oy + (G.camY / TILE) * cell,
      (VIEW_W / TILE) * cell, (VIEW_H / TILE) * cell
    );
  }

  /* =========================================================
     HUD & UI
     ========================================================= */
  var spellSlotRefs = []; // {root, cdOverlay, cdText, prevCd}
  var dashSlotRef = null;

  function buildSpellBar() {
    var bar = $('spellbar');
    bar.innerHTML = '';
    spellSlotRefs = [];
    SPELLS.forEach(function (sp, idx) {
      var slot = document.createElement('div');
      slot.className = 'spell-slot';
      slot.title = sp.name + ' — ' + sp.desc;
      slot.innerHTML =
        '<span class="spell-key">' + (idx + 1) + '</span>' +
        '<span class="spell-icon">' + sp.icon + '</span>' +
        '<span class="spell-name">' + sp.name.split(' ')[0] + '</span>' +
        '<span class="lock-label"></span>' +
        '<div class="cd-overlay"></div>' +
        '<div class="cd-text"></div>';
      slot.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        Sfx.init();
        castSpell(idx);
      });
      bar.appendChild(slot);
      spellSlotRefs.push({
        root: slot,
        cdOverlay: slot.querySelector('.cd-overlay'),
        cdText: slot.querySelector('.cd-text'),
        lockLabel: slot.querySelector('.lock-label'),
        prevCd: 0
      });
    });
    // Dash slotu
    var dslot = document.createElement('div');
    dslot.className = 'spell-slot dash-slot';
    dslot.title = 'Kayma (Dash) — Shift / Boşluk';
    dslot.innerHTML =
      '<span class="spell-key">⇧</span>' +
      '<span class="spell-icon">💨</span>' +
      '<span class="spell-name">Dash</span>' +
      '<div class="cd-overlay"></div>' +
      '<div class="cd-text"></div>';
    dslot.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      Sfx.init();
      var p = G.player;
      if (p) tryDash(Math.cos(p.aim), Math.sin(p.aim));
    });
    bar.appendChild(dslot);
    dashSlotRef = {
      root: dslot,
      cdOverlay: dslot.querySelector('.cd-overlay'),
      cdText: dslot.querySelector('.cd-text')
    };
    refreshSpellBarLocks();
  }

  function refreshSpellBarLocks() {
    if (!G.player) return;
    var lv = G.player.level;
    spellSlotRefs.forEach(function (ref, i) {
      var locked = lv < SPELLS[i].unlock;
      ref.root.classList.toggle('locked', locked);
      ref.lockLabel.textContent = locked ? ('Lv' + SPELLS[i].unlock) : '';
    });
  }

  var lastHudLevel = -1;
  function updateHUD() {
    var p = G.player;
    if (!p) return;
    $('hp-fill').style.width = clamp(p.hp / p.maxHp * 100, 0, 100) + '%';
    $('hp-text').textContent = Math.ceil(p.hp) + ' / ' + p.maxHp;
    $('mp-fill').style.width = clamp(p.mp / p.maxMp * 100, 0, 100) + '%';
    $('mp-text').textContent = Math.floor(p.mp) + ' / ' + p.maxMp;
    var need = xpForLevel(p.level);
    $('xp-fill').style.width = clamp(p.xp / need * 100, 0, 100) + '%';
    $('xp-text').textContent = 'XP ' + Math.floor(p.xp) + ' / ' + need;
    $('player-level').textContent = 'Lv ' + p.level;
    $('stat-atk').textContent = Math.floor(p.atk);
    $('stat-def').textContent = Math.floor(p.def);
    $('gold-count').textContent = G.gold;
    $('kill-count').textContent = G.kills;

    if (p.level !== lastHudLevel) {
      lastHudLevel = p.level;
      refreshSpellBarLocks();
    }

    // Büyü slotları
    spellSlotRefs.forEach(function (ref, i) {
      var sp = SPELLS[i];
      var cd = Math.max(0, p.spellCd[sp.id] || 0);
      ref.cdOverlay.style.height = (cd / sp.cd * 100) + '%';
      ref.cdText.textContent = cd > 0.35 ? Math.ceil(cd) : '';
      ref.root.classList.toggle('no-mana', p.mp < sp.mana && cd <= 0);
      if (ref.prevCd > 0 && cd <= 0) {
        ref.root.classList.remove('ready-flash');
        void ref.root.offsetWidth;
        ref.root.classList.add('ready-flash');
      }
      ref.prevCd = cd;
    });
    if (dashSlotRef) {
      var dcd = Math.max(0, p.dashCd);
      dashSlotRef.cdOverlay.style.height = (dcd / 1.6 * 100) + '%';
      dashSlotRef.cdText.textContent = dcd > 0.35 ? dcd.toFixed(1).replace('.0', '') : '';
    }

    // Boss barı
    var bossBar = $('boss-bar');
    if (G.bossRef && !G.bossRef.dead && G.bossRef.introduced) {
      bossBar.classList.remove('hidden');
      $('boss-name').textContent = '⚠ ' + G.bossRef.def.name.toUpperCase() + ' ⚠';
      $('boss-fill').style.width = clamp(G.bossRef.hp / G.bossRef.maxHp * 100, 0, 100) + '%';
    } else {
      bossBar.classList.add('hidden');
    }
  }

  function updateFloorLabel() {
    $('floor-label').innerHTML =
      'KAT ' + G.floorNum + '<br><span class="floor-name">' + G.floorDef.name + '</span>';
  }

  function refreshObjective() {
    var el = $('objective');
    if (!el) return;
    if (G.floorDef.boss && G.bossRef && !G.bossRef.dead) {
      el.textContent = '⚔️ Boss\'u yen ve mühürlü portalı aç!';
    } else if (G.floorDef.final && G.portal && G.portal.active) {
      el.textContent = '✦ Şeytan Kral düştü! Portala gir, destanı bitir!';
    } else if (G.floorDef.boss) {
      el.textContent = '✦ Portal açıldı! Portala adım at!';
    } else {
      el.textContent = '✦ Portalı bul ve sonraki kata ilerle!';
    }
  }

  var bannerTimer = null;
  function showBanner(main, sub, isBoss) {
    $('banner-main').textContent = main;
    $('banner-sub').textContent = sub || '';
    bannerEl.classList.remove('hidden', 'boss', 'show');
    void bannerEl.offsetWidth;
    if (isBoss) bannerEl.classList.add('boss');
    bannerEl.classList.add('show');
    if (bannerTimer) clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () {
      bannerEl.classList.add('hidden');
      bannerEl.classList.remove('show');
    }, 2450);
  }

  function showToast(text, kind) {
    var box = $('toasts');
    while (box.children.length >= 3) box.removeChild(box.firstChild);
    var t = document.createElement('div');
    t.className = 'toast' + (kind ? ' ' + kind : '');
    t.textContent = text;
    box.appendChild(t);
    setTimeout(function () {
      t.classList.add('fade-out');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 450);
    }, 2600);
  }

  /* =========================================================
     AKIŞ: başlat / öl / zafer / kat geçişi
     ========================================================= */
  function saveBest() {
    try {
      var p = G.player;
      if (!p) return;
      var bl = parseInt(localStorage.getItem('isekai_best_level') || '0', 10);
      var bf = parseInt(localStorage.getItem('isekai_best_floor') || '0', 10);
      if (p.level > bl) localStorage.setItem('isekai_best_level', String(p.level));
      if (G.floorNum > bf) localStorage.setItem('isekai_best_floor', String(G.floorNum));
    } catch (e) { /* depolama yoksa sessizce geç */ }
  }

  function showBestRecord() {
    var el = $('best-record');
    try {
      var bl = localStorage.getItem('isekai_best_level');
      var bf = localStorage.getItem('isekai_best_floor');
      if (bl && bf) {
        el.textContent = '🏆 En iyi rekorun: Seviye ' + bl + ' · Kat ' + bf;
        el.classList.remove('hidden');
        return;
      }
    } catch (e) {}
    el.classList.add('hidden');
  }

  function startRun() {
    var nameInput = $('hero-name').value.trim();
    G.heroName = nameInput || 'Kahraman';
    G.player = createPlayer(G.selectedClass);
    G.kills = 0;
    G.gold = 0;
    G.runTime = 0;
    G.endless = false;
    G.transitioning = false;
    lastHudLevel = -1;
    $('player-name').textContent = G.heroName;

    menuEl.classList.add('hidden');
    deathEl.classList.add('hidden');
    victoryEl.classList.add('hidden');
    pauseEl.classList.add('hidden');
    hudEl.classList.remove('hidden');
    if (IS_TOUCH) touchUiEl.classList.remove('hidden');

    G.mode = 'playing';
    mouse.down = false;
    touchAttack = false;
    genFloor(FLOORS[0], 1);
    refreshSpellBarLocks();
    showBanner('KAT 1', FLOORS[0].name, false);
    showToast('⚔️ ' + G.heroName + ', zindana hoş geldin!', 'gold');
    setTimeout(function () {
      if (G.mode === 'playing') showToast('🖱️ Tıkla: kılıç · 1-6: büyüler · Shift: dash', '');
    }, 1800);
  }

  function nextFloor() {
    if (G.transitioning) return;
    G.transitioning = true;
    Sfx.portal();
    fadeEl.classList.add('on');
    setTimeout(function () {
      var n = G.floorNum + 1;
      var def;
      if (n <= FLOORS.length) {
        def = FLOORS[n - 1];
      } else {
        def = endlessFloorDef(n);
      }
      genFloor(def, n);
      fadeEl.classList.remove('on');
      G.transitioning = false;
      showBanner('KAT ' + n, def.name, !!def.boss);
      if (def.boss) {
        setTimeout(function () {
          if (G.mode === 'playing') showToast('⚠ Bu katta bir BOSS seni bekliyor... Hazırlan!', 'bad');
        }, 600);
      }
      // Kat geçişinde küçük nefes: %15 can + mana
      var p = G.player;
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.15);
      p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.3);
    }, 460);
  }

  function endlessFloorDef(n) {
    var cycle = n - FLOORS.length - 1;
    var isBossFloor = (n % 3 === 0);
    return {
      name: ENDLESS_NAMES[Math.abs(cycle) % ENDLESS_NAMES.length] + ' +' + Math.floor(cycle / ENDLESS_NAMES.length),
      sub: 'Kat ' + n + ' · Sonsuz',
      pool: ['slime', 'bat', 'goblin', 'skeleton', 'orc', 'darkmage'],
      count: [12, 16],
      w: 56, h: 40,
      palette: n % 3,
      boss: isBossFloor ? (n % 2 === 0 ? 'demonking' : 'ogreking') : null,
      final: false
    };
  }

  function playerDie() {
    G.mode = 'dead';
    mouse.down = false;
    Sfx.death();
    burst(G.player.x, G.player.y, ['#ff5f7a', '#ffffff', '#b18cff'], 30, 200, 0.9, 3);
    saveBest();
    $('death-text').textContent = G.heroName + ' zindanın derinliklerinde kayboldu... Ama efsaneler ölmez!';
    $('death-level').textContent = G.player.level;
    $('death-floor').textContent = G.floorNum;
    $('death-kills').textContent = G.kills;
    $('death-gold').textContent = G.gold;
    setTimeout(function () {
      deathEl.classList.remove('hidden');
      touchUiEl.classList.add('hidden');
    }, 700);
  }

  function victory() {
    if (G.mode !== 'playing') return;
    G.mode = 'victory';
    mouse.down = false;
    touchAttack = false;
    Sfx.levelup();
    saveBest();
    var mins = Math.floor(G.runTime / 60);
    var secs = Math.floor(G.runTime % 60);
    $('victory-text').textContent = 'Efsane artık senin adını fısıldıyor, ' + G.heroName + '!';
    $('victory-level').textContent = G.player.level;
    $('victory-kills').textContent = G.kills;
    $('victory-gold').textContent = G.gold;
    $('victory-time').textContent = mins + ':' + (secs < 10 ? '0' : '') + secs;
    victoryEl.classList.remove('hidden');
    touchUiEl.classList.add('hidden');
  }

  function goToMenu() {
    G.mode = 'menu';
    mouse.down = false;
    touchAttack = false;
    deathEl.classList.add('hidden');
    victoryEl.classList.add('hidden');
    pauseEl.classList.add('hidden');
    hudEl.classList.add('hidden');
    touchUiEl.classList.add('hidden');
    menuEl.classList.remove('hidden');
    showBestRecord();
    setupMenuBackdrop();
  }

  function setupMenuBackdrop() {
    if (!G.player) G.player = createPlayer(G.selectedClass);
    genFloor(FLOORS[0], 1);
    // Menü arkasında tüm haritayı açık göster
    for (var y = 0; y < G.gridH; y++)
      for (var x = 0; x < G.gridW; x++) G.explored.add(x + ',' + y);
  }

  /* =========================================================
     GİRİŞ (INPUT)
     ========================================================= */
  function canvasPos(ev) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) / r.width * VIEW_W,
      y: (ev.clientY - r.top) / r.height * VIEW_H
    };
  }

  canvas.addEventListener('mousemove', function (ev) {
    var p = canvasPos(ev);
    mouse.x = p.x; mouse.y = p.y; mouse.seen = true;
  });
  canvas.addEventListener('mousedown', function (ev) {
    if (ev.button === 0) {
      mouse.down = true;
      Sfx.init();
      if (G.mode === 'playing') tryAttack();
    } else if (ev.button === 2) {
      if (G.mode === 'playing') castSpell(0);
    }
  });
  window.addEventListener('mouseup', function (ev) {
    if (ev.button === 0) mouse.down = false;
  });
  canvas.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  window.addEventListener('keydown', function (ev) {
    var ae = document.activeElement;
    if (ae && ae.id === 'hero-name') {
      if (ev.code === 'Enter') { ae.blur(); startGameFromMenu(); }
      return;
    }
    var gameKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyJ'];
    if (gameKeys.indexOf(ev.code) >= 0) ev.preventDefault();
    keys.add(ev.code);

    if (ev.code === 'Escape' || ev.code === 'KeyP') {
      if (G.mode === 'playing') pauseGame();
      else if (G.mode === 'paused') resumeGame();
      return;
    }
    if (ev.code === 'KeyM') { toggleSound(); return; }
    if (ev.code === 'Enter' && G.mode === 'menu') { startGameFromMenu(); return; }
    if (ev.repeat) return;

    if (G.mode !== 'playing') return;

    if (ev.code === 'Space' || ev.code === 'ShiftLeft' || ev.code === 'ShiftRight') {
      var p = G.player;
      var mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      var my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
      if (mx === 0 && my === 0) tryDash(Math.cos(p.aim), Math.sin(p.aim));
      else tryDash(mx, my);
      return;
    }
    for (var i = 0; i < SPELLS.length; i++) {
      if (SPELLS[i].keys.indexOf(ev.code) >= 0) { castSpell(i); break; }
    }
  });

  window.addEventListener('keyup', function (ev) { keys.delete(ev.code); });
  window.addEventListener('blur', function () {
    keys.clear();
    mouse.down = false;
    if (G.mode === 'playing') pauseGame();
  });

  function pauseGame() {
    if (G.mode !== 'playing') return;
    G.mode = 'paused';
    mouse.down = false;
    pauseEl.classList.remove('hidden');
    touchUiEl.classList.add('hidden');
  }
  function resumeGame() {
    if (G.mode !== 'paused') return;
    G.mode = 'playing';
    pauseEl.classList.add('hidden');
    if (IS_TOUCH) touchUiEl.classList.remove('hidden');
  }

  function toggleSound() {
    Sfx.init();
    var on = Sfx.toggle();
    $('sound-btn').textContent = on ? '🔊' : '🔇';
    if (on) Sfx.click();
  }

  function startGameFromMenu() {
    Sfx.init();
    Sfx.click();
    startRun();
  }

  /* ---------------- MOBİL kontroller ---------------- */
  (function setupTouch() {
    var joyEl = $('joystick');
    var stick = $('joystick-stick');
    var joyId = null;
    function setStick(dx, dy) {
      stick.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
    }
    joyEl.addEventListener('pointerdown', function (ev) {
      joyId = ev.pointerId;
      joyEl.setPointerCapture(ev.pointerId);
      handleJoy(ev);
      ev.preventDefault();
    });
    joyEl.addEventListener('pointermove', function (ev) {
      if (ev.pointerId === joyId) handleJoy(ev);
    });
    function endJoy(ev) {
      if (ev.pointerId !== joyId) return;
      joyId = null;
      joy.x = 0; joy.y = 0; joy.active = false;
      setStick(0, 0);
    }
    joyEl.addEventListener('pointerup', endJoy);
    joyEl.addEventListener('pointercancel', endJoy);
    function handleJoy(ev) {
      var r = joyEl.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var dx = ev.clientX - cx, dy = ev.clientY - cy;
      var max = r.width / 2 - 8;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d > max) { dx = dx / d * max; dy = dy / d * max; }
      setStick(dx, dy);
      joy.x = dx / max; joy.y = dy / max;
      joy.active = true;
      if (G.player && d > 6) {
        // bakış yönü joystick'ten (düşman yoksa hissi)
        G.player._joyAim = Math.atan2(dy, dx);
      }
    }

    var atkBtn = $('btn-attack');
    atkBtn.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      touchAttack = true;
      Sfx.init();
      if (G.mode === 'playing') tryAttack();
    });
    atkBtn.addEventListener('pointerup', function () { touchAttack = false; });
    atkBtn.addEventListener('pointerleave', function () { touchAttack = false; });
    atkBtn.addEventListener('pointercancel', function () { touchAttack = false; });

    var dashBtn = $('btn-dash');
    dashBtn.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      if (G.mode !== 'playing') return;
      var p = G.player;
      if (joy.active && (Math.abs(joy.x) > 0.15 || Math.abs(joy.y) > 0.15)) tryDash(joy.x, joy.y);
      else tryDash(Math.cos(p.aim), Math.sin(p.aim));
    });
  })();

  /* =========================================================
     MENÜ BAĞLANTILARI
     ========================================================= */
  function initMenu() {
    // Sınıf önizleme sprite'ları
    var previews = document.querySelectorAll('.class-preview');
    previews.forEach(function (cv) {
      var key = cv.getAttribute('data-sprite');
      var spr = SPR[key] && SPR[key][0];
      if (!spr) return;
      var c2 = cv.getContext('2d');
      c2.imageSmoothingEnabled = false;
      var scale = Math.min(cv.width / spr.w, cv.height / spr.h);
      var w = Math.floor(spr.w * scale), h = Math.floor(spr.h * scale);
      c2.clearRect(0, 0, cv.width, cv.height);
      c2.drawImage(spr.img, (cv.width - w) / 2, cv.height - h, w, h);
    });

    var cards = document.querySelectorAll('.class-card');
    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        cards.forEach(function (c) { c.classList.remove('selected'); });
        card.classList.add('selected');
        G.selectedClass = card.getAttribute('data-class');
        Sfx.init();
        Sfx.click();
      });
    });

    var names = ['Arda', 'Kael', 'Lina', 'Ren', 'Sora', 'Mira', 'Kaan', 'Elif', 'Dorian', 'Yuki', 'Aylin', 'Serkan'];
    $('random-name-btn').addEventListener('click', function () {
      $('hero-name').value = pick(names);
      Sfx.init();
      Sfx.click();
    });

    $('start-btn').addEventListener('click', startGameFromMenu);
    $('resume-btn').addEventListener('click', function () { Sfx.click(); resumeGame(); });
    $('restart-btn').addEventListener('click', function () { Sfx.init(); Sfx.click(); startRun(); });
    $('to-menu-btn').addEventListener('click', function () { Sfx.click(); goToMenu(); });
    $('retry-btn').addEventListener('click', function () { Sfx.init(); Sfx.click(); startRun(); });
    $('death-menu-btn').addEventListener('click', function () { Sfx.click(); goToMenu(); });
    $('victory-menu-btn').addEventListener('click', function () { Sfx.click(); goToMenu(); });
    $('endless-btn').addEventListener('click', function () {
      Sfx.init();
      Sfx.click();
      victoryEl.classList.add('hidden');
      G.mode = 'playing';
      G.endless = true;
      if (IS_TOUCH) touchUiEl.classList.remove('hidden');
      var n = G.floorNum + 1;
      var def = endlessFloorDef(n);
      fadeEl.classList.add('on');
      setTimeout(function () {
        genFloor(def, n);
        fadeEl.classList.remove('on');
        showBanner('SONSUZ MOD', 'Kat ' + n + ': ' + def.name, !!def.boss);
      }, 460);
    });
    $('sound-btn').addEventListener('click', toggleSound);
    $('pause-btn').addEventListener('click', function () {
      if (G.mode === 'playing') pauseGame();
      else if (G.mode === 'paused') resumeGame();
    });
  }

  /* =========================================================
     ANA DÖNGÜ
     ========================================================= */
  var lastTime = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.033, (now - lastTime) / 1000);
    lastTime = now;

    if (G.mode !== 'paused') {
      G.time += dt;
      if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
      if (G.mode === 'playing') {
        updateGame(dt);
      } else {
        // Menü arka planında parçacıklar uçuşsun
        updateParticles(dt);
        updateEffects(dt);
      }
    }

    render();
    if (G.mode === 'playing' || G.mode === 'paused') {
      updateHUD();
      drawMinimap();
    }
  }

  /* Geliştirme / otomatik test erişimi (konsoldan: window.IsekaiGame) */
  window.IsekaiGame = {
    state: G,
    gainXp: gainXp,
    castSpell: castSpell,
    startRun: startRun,
    genFloor: genFloor
  };

  /* ---------------- BAŞLANGIÇ ---------------- */
  buildSpellBar();
  initMenu();
  setupMenuBackdrop();
  showBestRecord();
  requestAnimationFrame(loop);
})();
