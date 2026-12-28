'use strict';

// ==================== CONSTANTS ====================
const TILE = 40;
let canvas, ctx, W, H;
let lastTime = 0;
let gameState = 'menu'; // menu | playing | gameover | victory
let currentLevel = 0;

// ==================== INPUT ====================
const keys = {};
const keysPressed = {};
const mouse = { x: 0, y: 0, down: false };

// ==================== CAMERA ====================
const camera = { x: 0, y: 0, shake: 0, shakeX: 0, shakeY: 0 };

// ==================== SNOW ====================
const snowflakes = [];

// ==================== PRESENT COLORS ====================
const PRESENT_COLORS = ['#c0392b', '#2980b9', '#27ae60', '#f39c12', '#8e44ad', '#16a085', '#e67e22'];

// ==================== AUDIO ====================
let audioCtx = null;

function initAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}

function sfx(type) {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;

  if (type === 'shot') {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(190, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t + 0.11);
  } else if (type === 'hit') {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(420, t);
    o.frequency.exponentialRampToValueAtTime(70, t + 0.13);
    g.gain.setValueAtTime(0.05, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t + 0.15);
  } else if (type === 'death') {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(320, t);
    o.frequency.exponentialRampToValueAtTime(35, t + 0.32);
    g.gain.setValueAtTime(0.06, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t + 0.35);
  } else if (type === 'reload') {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(650, t);
    o.frequency.exponentialRampToValueAtTime(280, t + 0.09);
    g.gain.setValueAtTime(0.03, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t + 0.11);
  } else if (type === 'gift') {
    // мягкий "дзинь" при появлении подарка
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(1320, t + 0.08);
    g.gain.setValueAtTime(0.025, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t); o.stop(t + 0.13);
  }
}

// ==================== WEAPONS ====================
const WEAPONS = {
  pistol:  { name: 'Пистолет',  dmg: 28, cd: 0.22, spread: 0.025, bulletSpeed: 900,  mag: 12, reload: 1.1, pellets: 1, auto: false, range: 700 },
  dual:    { name: 'Двойные',   dmg: 17, cd: 0.11, spread: 0.065, bulletSpeed: 900,  mag: 24, reload: 1.5, pellets: 1, auto: false, range: 650 },
  smg:     { name: 'ПП',        dmg: 12, cd: 0.065, spread: 0.09,  bulletSpeed: 950,  mag: 35, reload: 1.4, pellets: 1, auto: true,  range: 600 },
  shotgun: { name: 'Дробовик',  dmg: 12, cd: 0.72, spread: 0.32,  bulletSpeed: 850,  mag: 6,  reload: 1.9, pellets: 7, auto: false, range: 380 },
  rifle:   { name: 'Винтовка',  dmg: 62, cd: 0.55, spread: 0.012, bulletSpeed: 1400, mag: 8,  reload: 1.7, pellets: 1, auto: false, range: 1200 },
  minigun: { name: 'Пулемёт',   dmg: 10, cd: 0.045, spread: 0.13, bulletSpeed: 950,  mag: 80, reload: 2.6, pellets: 1, auto: true,  range: 600 },
};

// ==================== MASKS ====================
const MASKS = [
  { id: 'santa',       name: 'Санта',       desc: 'Сбалансированный боец. Пистолет.',           color: '#c0392b', mask: '#ffffff', speed: 210, hp: 100, weapon: 'pistol'  },
  { id: 'snegurochka', name: 'Снегурочка',  desc: 'Очень быстрая. Двойные пистолеты.',         color: '#2980b9', mask: '#ecf0f1', speed: 255, hp: 75,  weapon: 'dual'    },
  { id: 'elf',         name: 'Эльф',        desc: 'Скорострельный ПП. Универсал.',             color: '#27ae60', mask: '#f1c40f', speed: 225, hp: 85,  weapon: 'smg'     },
  { id: 'snowman',     name: 'Снеговик',    desc: 'Танк с дробовиком. Медленный.',             color: '#95a5a6', mask: '#ecf0f1', speed: 165, hp: 160, weapon: 'shotgun' },
  { id: 'deer',        name: 'Олень',       desc: 'Снайпер с винтовкой. Дальний бой.',         color: '#8e5a2b', mask: '#f39c12', speed: 230, hp: 80,  weapon: 'rifle'   },
  { id: 'krampus',     name: 'Крампус',     desc: 'Тяжёлый пулемётчик. Шквал огня.',           color: '#2c3e50', mask: '#e74c3c', speed: 180, hp: 130, weapon: 'minigun' },
];

// ==================== THEMES ====================
const THEMES = {
  street:   { floor: '#2c3e50', floor2: '#34495e', wall: '#1a252f', wallTop: '#2c3e50', accent: '#e74c3c' },
  mall:     { floor: '#4a3728', floor2: '#5a4535', wall: '#2c1f14', wallTop: '#4a3728', accent: '#f39c12' },
  workshop: { floor: '#3d2817', floor2: '#4a3520', wall: '#1a0f05', wallTop: '#3d2817', accent: '#27ae60' },
  ice:      { floor: '#1a4d6d', floor2: '#1e5a7d', wall: '#0a2a3d', wallTop: '#1a4d6d', accent: '#85c1e9' },
  rooftop:  { floor: '#2c2c3e', floor2: '#35354a', wall: '#15151f', wallTop: '#2c2c3e', accent: '#e74c3c' },
};

// ==================== LEVELS ====================
// Легенда:
//   # = стена / здание
//   . = пол / дорога
//   P = спавн игрока
//   E = враг
//   G = выход (открывается после зачистки)
const LEVELS = [
  {
    // Улица: здания сверху, припаркованные машины вдоль дороги, враги на проезжей части
    name: 'Зимняя улица',
    theme: 'street',
    grid: [
      '##############################',
      '#....#....##....##....#......#',
      '#....#....##....##....#......#',
      '#............................#',
      '#.P..........................#',
      '#............................#',
      '#....##....##....##....##....#',
      '#....##....##....##....##....#',
      '#............................#',
      '#........E..........E........#',
      '#............................#',
      '#....##....##....##....##....#',
      '#....##....##....##....##....#',
      '#............................#',
      '#......E..............E......#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#........................G...#',
      '##############################',
    ],
  },
  {
    // ТЦ: "магазины" по периметру с витринами (стены), широкие коридоры между ними
    name: 'Торговый центр',
    theme: 'mall',
    grid: [
      '##############################',
      '#..####....####....####......#',
      '#..#..#....#..#....#..#......#',
      '#..#..#....#..#....#..#......#',
      '#..####....####....####......#',
      '#............................#',
      '#.P..........................#',
      '#............................#',
      '#........E..........E........#',
      '#............................#',
      '#............................#',
      '#..####....####....####......#',
      '#..#..#....#..#....#..#......#',
      '#..#..#....#..#....#..#......#',
      '#..####....####....####......#',
      '#............................#',
      '#......E..............E......#',
      '#............................#',
      '#........................G...#',
      '##############################',
    ],
  },
  {
    // Мастерская: ряды верстаков / конвейеров, враги между ними
    name: 'Мастерская Санты',
    theme: 'workshop',
    grid: [
      '##############################',
      '#............................#',
      '#.P..........................#',
      '#............................#',
      '#...####..####..####..####...#',
      '#...####..####..####..####...#',
      '#............................#',
      '#............................#',
      '#........E.........E.........#',
      '#............................#',
      '#...####..####..####..####...#',
      '#...####..####..####..####...#',
      '#............................#',
      '#............................#',
      '#......E............E........#',
      '#............................#',
      '#............................#',
      '#............................#',
      '#........................G...#',
      '##############################',
    ],
  },
  {
    // Ледяной дворец: симметричные ледяные колонны, просторный зал
    name: 'Ледяной дворец',
    theme: 'ice',
    grid: [
      '##############################',
      '#............................#',
      '#..##.......##.......##......#',
      '#..##.......##.......##......#',
      '#............................#',
      '#.P..........................#',
      '#............................#',
      '#........E..........E........#',
      '#............................#',
      '#..##.......##.......##......#',
      '#..##.......##.......##......#',
      '#............................#',
      '#............................#',
      '#......E............E........#',
      '#............................#',
      '#..##.......##.......##......#',
      '#..##.......##.......##......#',
      '#............................#',
      '#........................G...#',
      '##############################',
    ],
  },
  {
    // Крыша: блоки кондиционеров / вентиляционных шахт
    name: 'Крыша небоскрёба',
    theme: 'rooftop',
    grid: [
      '##############################',
      '#............................#',
      '#.P..........................#',
      '#............................#',
      '#..####....####....####......#',
      '#..####....####....####......#',
      '#............................#',
      '#............................#',
      '#........E.........E.........#',
      '#............................#',
      '#............................#',
      '#..####....####....####......#',
      '#..####....####....####......#',
      '#............................#',
      '#............................#',
      '#......E............E........#',
      '#............................#',
      '#............................#',
      '#........................G...#',
      '##############################',
    ],
  },
];

// ==================== STATE ====================
let player = null;
let level = null;
let tutorialTimer = 0;

// ==================== UTILS ====================
function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function isWall(x, y) {
  if (!level) return true;
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= level.w || ty >= level.h) return true;
  return level.grid[ty][tx] === '#';
}

function hasLOS(x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  const steps = Math.ceil(dist / 20);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (isWall(x1 + dx * t, y1 + dy * t)) return false;
  }
  return true;
}

function resolveCircle(x, y, r) {
  for (let iter = 0; iter < 2; iter++) {
    const minTx = Math.floor((x - r) / TILE);
    const maxTx = Math.floor((x + r) / TILE);
    const minTy = Math.floor((y - r) / TILE);
    const maxTy = Math.floor((y + r) / TILE);
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (ty < 0 || tx < 0 || ty >= level.h || tx >= level.w) continue;
        if (level.grid[ty][tx] !== '#') continue;
        const rx = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
        const ry = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
        const dx = x - rx, dy = y - ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          const d = Math.sqrt(d2) || 0.0001;
          const overlap = r - d;
          x += (dx / d) * overlap;
          y += (dy / d) * overlap;
        }
      }
    }
  }
  return { x, y };
}

// ==================== PARTICLES ====================
function spawnParticle(x, y, type, angle) {
  if (!level) return;
  if (type === 'flash') {
    level.particles.push({ x, y, vx: 0, vy: 0, life: 0.07, maxLife: 0.07, type: 'flash', size: 15, angle: angle || 0 });
  } else if (type === 'spark') {
    for (let i = 0; i < 4; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 50 + Math.random() * 100;
      level.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.2 + Math.random() * 0.15, maxLife: 0.35, type: 'spark', size: 2, color: '#ffcc44' });
    }
  } else if (type === 'blood') {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 150;
      level.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.3, maxLife: 0.6, type: 'blood', size: 3 + Math.random() * 3, color: '#b71c1c' });
    }
  } else if (type === 'death') {
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 60 + Math.random() * 200;
      level.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.4 + Math.random() * 0.5, maxLife: 0.9, type: 'blood', size: 3 + Math.random() * 4, color: Math.random() < 0.5 ? '#b71c1c' : '#2e7d32' });
    }
  } else if (type === 'sparkle') {
    // золотые искорки — праздничное настроение при появлении подарка
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 30 + Math.random() * 80;
      level.particles.push({
        x, y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
        type: 'sparkle', size: 2 + Math.random() * 2,
        color: Math.random() < 0.5 ? '#f1c40f' : '#ffffff',
      });
    }
  }
}

function updateParticles(dt) {
  if (!level) return;
  for (let i = level.particles.length - 1; i >= 0; i--) {
    const p = level.particles[i];
    p.life -= dt;
    if (p.life <= 0) { level.particles.splice(i, 1); continue; }
    if (p.vx !== undefined) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy *= 0.9;
    }
  }
}

// ==================== ENEMIES ====================
function spawnEnemy(px, py) {
  level.enemies.push({
    x: px, y: py, r: 13,
    angle: Math.random() * Math.PI * 2,
    baseAngle: Math.random() * Math.PI * 2,
    seed: Math.random() * Math.PI * 2,
    hp: 50, maxHp: 50,
    speed: 130,
    state: 'idle',
    fireTimer: Math.random() * 1.4,
    fireCd: 1.4,
    dmg: 10,
    visionRange: 450,
    visionAngle: 1.0,
    loseTimer: 0,
    hitFlash: 0,
    alive: true,
  });
}

function alertNearby(x, y, radius) {
  for (const e of level.enemies) {
    if (!e.alive) continue;
    const dx = e.x - x, dy = e.y - y;
    if (dx * dx + dy * dy < radius * radius) {
      e.state = 'chase';
      e.loseTimer = 2;
    }
  }
}

function damageEnemy(e, dmg) {
  e.hp -= dmg;
  e.hitFlash = 0.15;
  e.state = 'chase';
  e.loseTimer = 2;
  alertNearby(e.x, e.y, 250);
  if (e.hp <= 0) {
    e.alive = false;
    level.enemiesLeft--;

    // 🎁 Враг превращается в новогодний подарок
    level.presents.push({
      x: e.x,
      y: e.y,
      color: PRESENT_COLORS[Math.floor(Math.random() * PRESENT_COLORS.length)],
      rot: (Math.random() - 0.5) * 0.6,       // лёгкий наклон
      scale: 0,                                // для анимации "появления"
      age: 0,
      size: 1,                                 // можно масштабировать
    });
    spawnParticle(e.x, e.y, 'sparkle');
    sfx('gift');

    spawnParticle(e.x, e.y, 'death');
    sfx('death');
    camera.shake = Math.max(camera.shake, 5);
  }
}

function updateEnemies(dt) {
  for (const e of level.enemies) {
    if (!e.alive) continue;

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy);
    const angleToPlayer = Math.atan2(dy, dx);

    const canSee = dist < e.visionRange && hasLOS(e.x, e.y, player.x, player.y);

    let angleDiff = angleToPlayer - e.angle;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    const inFov = Math.abs(angleDiff) < e.visionAngle;

    if (canSee && (inFov || dist < 100)) {
      e.state = 'chase';
      e.loseTimer = 2;
    } else if (e.state === 'chase') {
      e.loseTimer -= dt;
      if (e.loseTimer <= 0) e.state = 'idle';
    }

    if (e.state === 'chase') {
      e.angle = lerpAngle(e.angle, angleToPlayer, Math.min(1, dt * 8));

      if (dist > 170) {
        e.x += Math.cos(angleToPlayer) * e.speed * dt;
        e.y += Math.sin(angleToPlayer) * e.speed * dt;
      } else if (dist < 90) {
        e.x -= Math.cos(angleToPlayer) * e.speed * 0.5 * dt;
        e.y -= Math.sin(angleToPlayer) * e.speed * 0.5 * dt;
      }

      const pos = resolveCircle(e.x, e.y, e.r);
      e.x = pos.x; e.y = pos.y;

      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && canSee && inFov) {
        e.fireTimer = e.fireCd;
        const spread = 0.09;
        const a = angleToPlayer + (Math.random() - 0.5) * spread * 2;
        spawnBullet(e.x, e.y, a, 750, e.dmg, 'enemy', 700);
        sfx('shot');
        spawnParticle(e.x + Math.cos(a) * 22, e.y + Math.sin(a) * 22, 'flash', a);
        alertNearby(e.x, e.y, 300);
      }
    } else {
      e.angle = e.baseAngle + Math.sin(performance.now() / 1000 + e.seed) * 0.6;
    }

    if (e.hitFlash > 0) e.hitFlash -= dt;
  }

  // Удаляем мёртвых (подарки уже созданы в damageEnemy)
  level.enemies = level.enemies.filter(e => e.alive);
}

// ==================== BULLETS ====================
function spawnBullet(x, y, angle, speed, dmg, owner, range) {
  level.bullets.push({
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    dmg, owner, angle,
    life: range / speed,
  });
}

function updateBullets(dt) {
  for (let i = level.bullets.length - 1; i >= 0; i--) {
    const b = level.bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;

    if (isWall(b.x, b.y) || b.life <= 0) {
      spawnParticle(b.x, b.y, 'spark', b.angle);
      level.bullets.splice(i, 1);
      continue;
    }

    if (b.owner === 'player') {
      let hit = false;
      for (const e of level.enemies) {
        if (!e.alive) continue;
        const dx = b.x - e.x, dy = b.y - e.y;
        if (dx * dx + dy * dy < (e.r + 4) * (e.r + 4)) {
          damageEnemy(e, b.dmg);
          spawnParticle(b.x, b.y, 'blood', b.angle);
          hit = true;
          break;
        }
      }
      if (hit) { level.bullets.splice(i, 1); continue; }
    } else {
      const dx = b.x - player.x, dy = b.y - player.y;
      if (dx * dx + dy * dy < (player.r + 4) * (player.r + 4)) {
        if (player.invuln <= 0) {
          player.hp -= b.dmg;
          player.hitFlash = 0.3;
          sfx('hit');
          camera.shake = Math.max(camera.shake, 6);
          spawnParticle(b.x, b.y, 'blood', b.angle);
        }
        level.bullets.splice(i, 1);
        continue;
      }
    }
  }
}

// ==================== PLAYER ====================
function fireWeapon() {
  const w = player.weapon;
  player.fireTimer = w.cd;
  player.ammo--;

  for (let i = 0; i < w.pellets; i++) {
    const a = player.angle + (Math.random() - 0.5) * w.spread * 2;
    spawnBullet(player.x, player.y, a, w.bulletSpeed, w.dmg, 'player', w.range);
  }

  spawnParticle(
    player.x + Math.cos(player.angle) * 22,
    player.y + Math.sin(player.angle) * 22,
    'flash', player.angle
  );

  sfx('shot');
  camera.shake = Math.max(camera.shake, w.pellets > 1 ? 8 : 3);
  alertNearby(player.x, player.y, 400);

  if (player.ammo <= 0) startReload();
}

function startReload() {
  if (player.reloading) return;
  if (player.ammo >= player.weapon.mag) return;
  player.reloading = true;
  player.reloadTimer = player.weapon.reload;
  sfx('reload');
}

function updatePlayer(dt) {
  const p = player;

  // Прицел
  const wx = mouse.x + camera.x;
  const wy = mouse.y + camera.y;
  p.angle = Math.atan2(wy - p.y, wx - p.x);

  // Движение
  let mx = 0, my = 0;
  if (keys['w'] || keys['arrowup'] || keys['ц']) my -= 1;
  if (keys['s'] || keys['arrowdown'] || keys['ы']) my += 1;
  if (keys['a'] || keys['arrowleft'] || keys['ф']) mx -= 1;
  if (keys['d'] || keys['arrowright'] || keys['в']) mx += 1;
  const mlen = Math.hypot(mx, my);
  if (mlen > 0) { mx /= mlen; my /= mlen; }

  // Рывок
  if (p.dashCd > 0) p.dashCd -= dt;
  if (keysPressed[' '] && p.dashCd <= 0 && p.dashTimer <= 0) {
    if (mlen > 0) { p.dashDx = mx; p.dashDy = my; }
    else { p.dashDx = Math.cos(p.angle); p.dashDy = Math.sin(p.angle); }
    p.dashTimer = 0.16;
    p.dashCd = 1.2;
    p.invuln = 0.28;
  }

  if (p.dashTimer > 0) {
    p.dashTimer -= dt;
    const ds = p.speed * 3.2;
    p.x += p.dashDx * ds * dt;
    p.y += p.dashDy * ds * dt;
  } else {
    p.x += mx * p.speed * dt;
    p.y += my * p.speed * dt;
  }

  const pos = resolveCircle(p.x, p.y, p.r);
  p.x = pos.x; p.y = pos.y;

  // Стрельба
  if (p.fireTimer > 0) p.fireTimer -= dt;

  if (p.reloading) {
    p.reloadTimer -= dt;
    if (p.reloadTimer <= 0) {
      p.reloading = false;
      p.ammo = p.weapon.mag;
    }
  } else if (mouse.down && p.fireTimer <= 0 && p.ammo > 0) {
    if (p.weapon.auto || keysPressed['mouse0']) fireWeapon();
    else if (p.fireTimer <= 0 && p.ammo > 0) fireWeapon();
  }

  // Перезарядка
  if (keysPressed['r'] && !p.reloading && p.ammo < p.weapon.mag) {
    startReload();
  }

  if (p.invuln > 0) p.invuln -= dt;
  if (p.hitFlash > 0) p.hitFlash -= dt;
}

// ==================== LEVEL ====================
function loadLevel(index) {
  const def = LEVELS[index];
  const grid = def.grid.map(r => r.padEnd(30, '#'));

  level = {
    index,
    def,
    grid,
    w: 30,
    h: grid.length,
    ww: 30 * TILE,
    wh: grid.length * TILE,
    theme: THEMES[def.theme],
    enemies: [],
    bullets: [],
    particles: [],
    decorations: [],
    presents: [],   // 🎁 подарки от убитых врагов
    exit: null,
    enemiesLeft: 0,
  };

  for (let y = 0; y < level.h; y++) {
    for (let x = 0; x < level.w; x++) {
      const c = grid[y][x];
      const px = x * TILE + TILE / 2;
      const py = y * TILE + TILE / 2;
      if (c === 'P') { player.x = px; player.y = py; }
      else if (c === 'E') spawnEnemy(px, py);
      else if (c === 'G') level.exit = { x: px, y: py, open: false };
    }
  }
  level.enemiesLeft = level.enemies.length;

  // Декорации (ёлки, подарки, сугробы) — случайно по полу
  for (let y = 0; y < level.h; y++) {
    for (let x = 0; x < level.w; x++) {
      if (grid[y][x] === '.' && Math.random() < 0.045) {
        const px = x * TILE + TILE / 2 + (Math.random() - 0.5) * 16;
        const py = y * TILE + TILE / 2 + (Math.random() - 0.5) * 16;
        if (player && Math.hypot(px - player.x, py - player.y) > 80) {
          level.decorations.push({
            x: px, y: py,
            type: ['tree', 'present', 'snow'][Math.floor(Math.random() * 3)],
            rot: Math.random() * Math.PI * 2,
          });
        }
      }
    }
  }

  camera.x = clamp(player.x - W / 2, 0, Math.max(0, level.ww - W));
  camera.y = clamp(player.y - H / 2, 0, Math.max(0, level.wh - H));

  if (index === 0) tutorialTimer = 7;
}

function updateCamera(dt) {
  if (!level) return;
  let tx = player.x - W / 2;
  let ty = player.y - H / 2;

  if (level.ww <= W) tx = (level.ww - W) / 2;
  else tx = clamp(tx, 0, level.ww - W);

  if (level.wh <= H) ty = (level.wh - H) / 2;
  else ty = clamp(ty, 0, level.wh - H);

  camera.x += (tx - camera.x) * Math.min(1, dt * 8);
  camera.y += (ty - camera.y) * Math.min(1, dt * 8);

  if (camera.shake > 0) {
    camera.shake = Math.max(0, camera.shake - dt * 30);
    camera.shakeX = (Math.random() - 0.5) * camera.shake;
    camera.shakeY = (Math.random() - 0.5) * camera.shake;
  } else {
    camera.shakeX = 0; camera.shakeY = 0;
  }
}

// ==================== UPDATE ====================
function update(dt) {
  if (tutorialTimer > 0) tutorialTimer -= dt;

  updatePlayer(dt);
  updateEnemies(dt);
  updateBullets(dt);
  updateParticles(dt);
  updateCamera(dt);

  // Анимация подарков: "выпрыгивают" из земли за ~0.35 c
  for (const p of level.presents) {
    p.age += dt;
    if (p.scale < 1) {
      p.scale = Math.min(1, p.scale + dt * 4);
      // лёгкий overshoot для "пружинистости"
      if (p.scale > 0.85) p.scale = Math.min(1, p.scale + dt * 6);
    }
  }

  if (level.exit && !level.exit.open && level.enemiesLeft <= 0) {
    level.exit.open = true;
  }

  if (level.exit && level.exit.open) {
    const dx = player.x - level.exit.x;
    const dy = player.y - level.exit.y;
    if (dx * dx + dy * dy < 45 * 45) {
      nextLevel();
      return;
    }
  }

  if (player.hp <= 0) {
    player.hp = 0;
    spawnParticle(player.x, player.y, 'death');
    sfx('death');
    gameState = 'gameover';
    showGameOver();
  }
}

// ==================== HUD ====================
function updateHUD() {
  if (!player || !level) return;

  document.getElementById('hp-fill').style.width = Math.max(0, (player.hp / player.maxHp) * 100) + '%';
  document.getElementById('weapon-name').textContent = player.weapon.name;

  if (player.reloading) {
    document.getElementById('ammo').textContent = 'ПЕРЕЗАРЯДКА';
    const pct = 1 - player.reloadTimer / player.weapon.reload;
    document.getElementById('ammo-fill').style.width = (clamp(pct, 0, 1) * 100) + '%';
  } else {
    document.getElementById('ammo').textContent = player.ammo + ' / ' + player.weapon.mag;
    document.getElementById('ammo-fill').style.width = (player.ammo / player.weapon.mag * 100) + '%';
  }

  document.getElementById('level-name').textContent =
    'Уровень ' + (currentLevel + 1) + ': ' + LEVELS[currentLevel].name;
  document.getElementById('enemies-left').textContent = level.enemiesLeft;
}

// ==================== RENDER ====================
function drawFloor() {
  const theme = level.theme;
  const sx = Math.floor(camera.x / TILE);
  const ex = Math.ceil((camera.x + W) / TILE);
  const sy = Math.floor(camera.y / TILE);
  const ey = Math.ceil((camera.y + H) / TILE);

  for (let y = sy; y <= ey; y++) {
    for (let x = sx; x <= ex; x++) {
      if (y < 0 || y >= level.h || x < 0 || x >= level.w) continue;
      const c = level.grid[y][x];
      const px = x * TILE, py = y * TILE;

      if (c === '#') {
        ctx.fillStyle = theme.wall;
        ctx.fillRect(px, py, TILE, TILE);
        ctx.fillStyle = theme.wallTop;
        ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(px + 4, py + 4, TILE - 8, 4);
      } else {
        ctx.fillStyle = theme.floor;
        ctx.fillRect(px, py, TILE, TILE);
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = theme.floor2;
          ctx.fillRect(px, py, TILE, TILE);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.02)';
        ctx.fillRect(px + 8, py + 8, 4, 4);
        ctx.fillRect(px + 24, py + 24, 4, 4);
      }
    }
  }
}

function drawDecorations() {
  for (const d of level.decorations) {
    ctx.save();
    ctx.translate(d.x, d.y);

    if (d.type === 'tree') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.ellipse(2, 3, 12, 8, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#1e7e34';
      ctx.beginPath();
      ctx.moveTo(0, -16); ctx.lineTo(-10, 4); ctx.lineTo(10, 4);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#27ae60';
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(-7, 6); ctx.lineTo(7, 6);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#f1c40f';
      ctx.beginPath(); ctx.arc(0, -16, 2.5, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#e74c3c';
      ctx.beginPath(); ctx.arc(-4, -2, 2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, 0, 2, 0, Math.PI * 2); ctx.fill();
    } else if (d.type === 'present') {
      ctx.rotate(d.rot);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(-9, -5, 20, 14);

      const colors = ['#e74c3c', '#3498db', '#27ae60', '#f39c12', '#9b59b6'];
      ctx.fillStyle = colors[Math.floor(d.rot * 10) % colors.length];
      ctx.fillRect(-10, -6, 20, 12);

      ctx.fillStyle = '#fff';
      ctx.fillRect(-2, -6, 4, 12);
      ctx.fillRect(-10, -1, 20, 3);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath();
      ctx.ellipse(-3, -2, 6, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

// 🎁 Подарки, оставшиеся от убитых врагов
function drawPresents() {
  for (const p of level.presents) {
    ctx.save();
    ctx.translate(p.x, p.y);

    // анимация появления
    const s = p.scale;
    if (s <= 0) { ctx.restore(); continue; }

    // тень
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(2, 5, 11 * s, 7 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(p.rot);

    // масштабируем весь подарок
    ctx.scale(s, s);

    // мягкое свечение
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 8 + Math.sin(performance.now() / 400) * 3;

    // коробка
    ctx.fillStyle = p.color;
    ctx.fillRect(-10, -8, 20, 16);

    // затемнение нижней половины (объём)
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.fillRect(-10, 0, 20, 8);

    // ленточка вертикальная
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(-2, -8, 4, 16);

    // ленточка горизонтальная
    ctx.fillRect(-10, -2, 20, 4);

    // бантик сверху
    ctx.fillStyle = '#f1c40f';
    ctx.beginPath();
    ctx.arc(-4, -9, 3, 0, Math.PI * 2);
    ctx.arc(4, -9, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, -9, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
  ctx.shadowBlur = 0;
}

function drawExit() {
  const e = level.exit;
  if (!e) return;
  const pulse = Math.sin(performance.now() / 300) * 0.3 + 0.7;

  if (e.open) {
    ctx.fillStyle = `rgba(46, 204, 113, ${0.25 + pulse * 0.25})`;
    ctx.beginPath(); ctx.arc(e.x, e.y, 32, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = `rgba(46, 204, 113, ${0.6 + pulse * 0.4})`;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2); ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', e.x, e.y + 1);
  } else {
    ctx.fillStyle = 'rgba(100,100,100,0.25)';
    ctx.beginPath(); ctx.arc(e.x, e.y, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(150,150,150,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(e.x, e.y, 24, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(150,150,150,0.6)';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('✕', e.x, e.y);
  }
}

function drawBullets() {
  for (const b of level.bullets) {
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);

    if (b.owner === 'player') {
      ctx.fillStyle = '#ffdd44';
      ctx.shadowColor = '#ffaa00';
      ctx.shadowBlur = 10;
    } else {
      ctx.fillStyle = '#ff4444';
      ctx.shadowColor = '#ff0000';
      ctx.shadowBlur = 10;
    }

    ctx.fillRect(-10, -2, 20, 4);
    ctx.restore();
  }
  ctx.shadowBlur = 0;
}

function drawEnemy(e) {
  ctx.save();
  ctx.translate(e.x, e.y);

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(e.angle);

  ctx.fillStyle = e.hitFlash > 0 ? '#fff' : '#2c3e50';
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(8, -2, 18, 4);

  ctx.fillStyle = e.hitFlash > 0 ? '#fff' : '#e74c3c';
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(3, -3, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3, 3, 1.6, 0, Math.PI * 2); ctx.fill();

  ctx.restore();

  if (e.hp < e.maxHp) {
    const w = 26, h = 3;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(e.x - w / 2, e.y - 25, w, h);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(e.x - w / 2, e.y - 25, w * (e.hp / e.maxHp), h);
  }
}

function drawPlayer() {
  const p = player;
  const m = p.mask;

  ctx.save();
  ctx.translate(p.x, p.y);

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(3, 5, 15, 11, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(p.angle);

  ctx.fillStyle = p.hitFlash > 0 ? '#fff' : m.color;
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#2a2a2a';
  ctx.fillRect(8, -3, 22, 6);
  ctx.fillStyle = '#444';
  ctx.fillRect(8, -3, 22, 2);

  if (p.fireTimer > p.weapon.cd - 0.04) {
    ctx.fillStyle = 'rgba(255,220,80,0.9)';
    ctx.beginPath(); ctx.arc(33, 0, 9, 0, Math.PI * 2); ctx.fill();
  }

  ctx.fillStyle = m.mask;
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.arc(3, -3, 1.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(3, 3, 1.5, 0, Math.PI * 2); ctx.fill();

  ctx.restore();

  ctx.strokeStyle = m.color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.8;
  ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawParticles() {
  for (const p of level.particles) {
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a;

    if (p.type === 'flash') {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      g.addColorStop(0, 'rgba(255,255,200,1)');
      g.addColorStop(1, 'rgba(255,150,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    } else if (p.type === 'sparkle') {
      // звёздочка-искорка
      ctx.fillStyle = p.color || '#f1c40f';
      ctx.beginPath();
      const r = p.size * a;
      ctx.moveTo(p.x, p.y - r * 2);
      ctx.lineTo(p.x + r * 0.6, p.y - r * 0.6);
      ctx.lineTo(p.x + r * 2, p.y);
      ctx.lineTo(p.x + r * 0.6, p.y + r * 0.6);
      ctx.lineTo(p.x, p.y + r * 2);
      ctx.lineTo(p.x - r * 0.6, p.y + r * 0.6);
      ctx.lineTo(p.x - r * 2, p.y);
      ctx.lineTo(p.x - r * 0.6, p.y - r * 0.6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = p.color || '#ffcc44';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawSnow() {
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (const s of snowflakes) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette() {
  if (player && player.hp > 0 && player.hp < player.maxHp * 0.35) {
    const pulse = Math.sin(performance.now() / 250) * 0.5 + 0.5;
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.25, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,0,0,${0.25 + pulse * 0.2})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  const g2 = ctx.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, H * 0.9);
  g2.addColorStop(0, 'rgba(0,0,0,0)');
  g2.addColorStop(1, 'rgba(0,0,0,0.5)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
}

function render() {
  ctx.fillStyle = '#0a0a12';
  ctx.fillRect(0, 0, W, H);

  if (level && player) {
    ctx.save();
    ctx.translate(-camera.x + camera.shakeX, -camera.y + camera.shakeY);

    drawFloor();
    drawDecorations();
    drawPresents();     // 🎁 под врагов, под персонажами
    drawExit();
    drawBullets();

    for (const e of level.enemies) if (e.alive) drawEnemy(e);

    drawPlayer();
    drawParticles();

    ctx.restore();
  }

  drawSnow();
  drawVignette();

  if (player && player.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,0,0,${player.hitFlash * 0.35})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (level && level.index === 0 && tutorialTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, tutorialTimer);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 17px Arial';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 8;
    ctx.fillText('WASD — движение   |   Мышь — прицел   |   ЛКМ — стрельба   |   R — перезарядка   |   Space — рывок', W / 2, H - 36);
    ctx.restore();
  }
}

// ==================== SNOW ====================
function initSnow() {
  snowflakes.length = 0;
  for (let i = 0; i < 120; i++) {
    snowflakes.push({
      x: Math.random() * W,
      y: Math.random() * H,
      size: 1 + Math.random() * 3,
      speed: 20 + Math.random() * 50,
      drift: (Math.random() - 0.5) * 30,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

function updateSnow(dt) {
  const t = performance.now() / 1000;
  for (const s of snowflakes) {
    s.y += s.speed * dt;
    s.x += Math.sin(t + s.phase) * 12 * dt + s.drift * dt;
    if (s.y > H) { s.y = -5; s.x = Math.random() * W; }
    if (s.x < -10) s.x = W + 5;
    if (s.x > W + 10) s.x = -5;
  }
}

// ==================== GAME FLOW ====================
function startGame(maskId) {
  const mask = MASKS.find(m => m.id === maskId);
  if (!mask) return;
  initAudio();

  const weapon = WEAPONS[mask.weapon];
  player = {
    x: 0, y: 0, r: 13, angle: 0,
    hp: mask.hp, maxHp: mask.hp,
    speed: mask.speed,
    weapon,
    ammo: weapon.mag,
    reloading: false,
    reloadTimer: 0,
    fireTimer: 0,
    dashCd: 0,
    dashTimer: 0,
    dashDx: 0, dashDy: 0,
    invuln: 0,
    hitFlash: 0,
    mask,
  };

  currentLevel = 0;
  loadLevel(0);

  document.getElementById('overlay').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  gameState = 'playing';
  updateHUD();
}

function nextLevel() {
  if (currentLevel >= LEVELS.length - 1) {
    gameState = 'victory';
    showVictory();
    return;
  }
  currentLevel++;
  player.hp = Math.min(player.maxHp, player.hp + 25);
  player.ammo = player.weapon.mag;
  player.reloading = false;
  loadLevel(currentLevel);
  updateHUD();
}

// ==================== UI ====================
function showMenu() {
  gameState = 'menu';
  document.getElementById('hud').classList.add('hidden');
  const overlay = document.getElementById('overlay');
  const content = document.getElementById('overlay-content');

  content.innerHTML = `
    <h1>НОВОГОДНИЙ ШУТЕР</h1>
    <p class="subtitle">Выбери маску — и вперёд, на врагов!</p>
    <div class="masks" id="masks"></div>
    <button class="start-btn hidden" id="start-btn">НАЧАТЬ ИГРУ</button>
  `;

  overlay.classList.remove('hidden');

  const masksEl = document.getElementById('masks');
  let selected = null;

  MASKS.forEach(m => {
    const el = document.createElement('div');
    el.className = 'mask-card';
    el.innerHTML = `
      <div class="mask-icon" style="background:${m.color}">
        <div class="mask-face" style="background:${m.mask}"></div>
      </div>
      <div class="mask-name">${m.name}</div>
      <div class="mask-desc">${m.desc}</div>
      <div class="mask-stats">
        <span>❤ ${m.hp}</span>
        <span>⚡ ${m.speed}</span>
      </div>
    `;
    el.onclick = () => {
      document.querySelectorAll('.mask-card').forEach(c => c.classList.remove('selected'));
      el.classList.add('selected');
      selected = m.id;
      document.getElementById('start-btn').classList.remove('hidden');
    };
    masksEl.appendChild(el);
  });

  document.getElementById('start-btn').onclick = () => {
    if (selected) startGame(selected);
  };
}

function showGameOver() {
  document.getElementById('hud').classList.add('hidden');
  const overlay = document.getElementById('overlay');
  const content = document.getElementById('overlay-content');

  content.innerHTML = `
    <h1>ТЫ ПАЛ</h1>
    <p class="subtitle">Враги празднуют победу. Попробуй ещё раз!</p>
    <button class="start-btn" id="retry-btn">ПОВТОРИТЬ</button>
    <button class="start-btn secondary" id="menu-btn">В МЕНЮ</button>
  `;
  overlay.classList.remove('hidden');

  document.getElementById('retry-btn').onclick = () => startGame(player.mask.id);
  document.getElementById('menu-btn').onclick = showMenu;
}

function showVictory() {
  document.getElementById('hud').classList.add('hidden');
  const overlay = document.getElementById('overlay');
  const content = document.getElementById('overlay-content');

  content.innerHTML = `
    <h1>ПОБЕДА!</h1>
    <p class="subtitle">Все уровни пройдены. С Новым годом!</p>
    <div style="font-size:48px;margin-bottom:24px;">🎄🎅❄️🎁</div>
    <button class="start-btn" id="menu-btn">В МЕНЮ</button>
  `;
  overlay.classList.remove('hidden');

  document.getElementById('menu-btn').onclick = showMenu;
}

// ==================== INIT & LOOP ====================
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W;
  canvas.height = H;
  initSnow();
}

function loop(t) {
  const dt = Math.min(0.05, (t - lastTime) / 1000);
  lastTime = t;

  updateSnow(dt);

  if (gameState === 'playing') {
    update(dt);
    updateHUD();
  }

  render();

  for (const k in keysPressed) delete keysPressed[k];

  requestAnimationFrame(loop);
}

function init() {
  canvas = document.getElementById('canvas');
  ctx = canvas.getContext('2d');
  resize();
  window.addEventListener('resize', resize);

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (!keys[k]) keysPressed[k] = true;
    keys[k] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  });

  window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
  });

  canvas.addEventListener('mousemove', e => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  });

  canvas.addEventListener('mousedown', e => {
    if (e.button === 0) {
      mouse.down = true;
      keysPressed['mouse0'] = true;
    }
  });

  window.addEventListener('mouseup', e => {
    if (e.button === 0) mouse.down = false;
  });

  canvas.addEventListener('contextmenu', e => e.preventDefault());

  showMenu();

  lastTime = performance.now();
  requestAnimationFrame(loop);
}

window.addEventListener('load', init);