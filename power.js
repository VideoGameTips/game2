// THE POWERS of the factions in a faction war. What each is called and what it promises: POWERS in board.js, where its bar fills up as well.
// Here is what they do (LOOSE and movePowers), how that looks (drawPowersBehind, drawPowersBefore), and the button with the bar over the battle.
// What a power hurts, it hurts by a share of the health it has, so it is worth the same against every faction.
//
//   state.powers  for each side: seconds of double fire (ammo), in which nobody sees it (hidden), in which nothing of it works (dark);
//                 how much healthier it is (health)
//   state.fx      what is on its way or going on: crates, fireballs and fires, bombers and bombs, lightning. t: how old it is, below 0 it is still to come

const AMMO = 12, HIDDEN = 10, DARK = 5, FIRE = 7, UPGRADE = 1.06;      // seconds, and how much stronger with each level
const FALLS = 0.75, BURNS = 0.1, STRIKE = 0.45, BOMB = 0.27, BLOWN = 46;      // a fireball: seconds in the air · shares of health: a second in the fire, a lightning, the middle of a bomb, and how far that reaches
const TRUCKS = ['covertruck', 'acar', 'ifv'];
const newPower = () => ({ ammo: 0, hidden: 0, dark: 0, health: 1 });
const army = side => state.units.filter(u => u.side === side && u.hp > 0 && !u.def.isTower);
const hurt = (u, share) => damageUnit(u, u.maxHp * share, true);
const some = (list, most) => list.map(one => [Math.random(), one]).sort(([a], [b]) => a - b).slice(0, most).map(([, one]) => one);
// The foes of a side: where so long a piece of the field has most of them in it, seen from its base. Its left end
function thickest(side, foes, long) {
  const xs = foes.map(({ x }) => (side ? W - x : x) - 8), many = xs.map(from => xs.filter(x => x >= from && x <= from + long).length), best = Math.max(...many);
  const from = Math.max(90, Math.min(W - 90 - long, foes.length ? Math.min(...xs.filter((_, i) => many[i] === best)) : (W - long) / 2));
  return side ? W - from - long : from;
}

const LOOSE = {
  // Ammunition from the sky, and out of everything on wheels jump four more. Nothing on wheels out there: a truck comes from the base
  Iron(side, own) {
    const { how } = decks[side];
    own.ammo = AMMO;
    let trucks = army(side).filter(u => TRUCKS.includes(u.type));
    if (!trucks.length) trucks = [comeOut(side, 'covertruck', ...how.covertruck)].filter(Boolean);
    for (const { x, y } of trucks) {
      ['pistol', 'riot', 'shotgun', 'pistol'].forEach((type, i) => { const p = comeOut(side, type, ...how[type]); if (p) Object.assign(p, { x: x + (i - 1.5) * 4, y: y - 5, vx: (i - 1.5) * 22, vy: -70 - Math.random() * 35 }); });
      puff(x, 4);
    }
    some(army(side), 6).forEach((u, i) => state.fx.push({ kind: 'crate', side, x: u.x, y: 14, t: -i * 0.18, sway: Math.random() * 7 }));
  },
  Shadow(side, own) {
    own.hidden = HIDDEN;
    for (const u of army(side)) state.fx.push({ kind: 'mist', x: u.x, y: midY(u), lane: u.lane, t: -Math.random() * 0.25 });
  },
  Volt(side) {
    state.powers[1 - side].dark = DARK;
    for (const u of army(1 - side)) if (u.def.isJet) u.empDisabled = DARK;      // (a jet does not stop in the air, it only does not shoot)
    some(army(1 - side), 18).forEach((u, i) => state.fx.push({ kind: 'bolt', u, x: u.x, y: midY(u), lane: u.lane, t: -0.01 - i * 0.09, zig: Array.from({ length: 9 }, () => Math.random() - 0.5) }));
  },
  // From where they stand closest, one fireball beside the other
  Fire(side) {
    const from = thickest(side, army(1 - side).filter(u => !u.def.isFlying), 270);
    for (let i = 0; i < 14; i++) state.fx.push({ kind: 'fire', side, x: from + (side ? 13 - i : i) * 20.5, t: -FALLS - i * 0.08, hot: Math.random() * 7 });
  },
  Sky(side) {
    const from = thickest(side, army(1 - side), 300), ahead = side ? -1 : 1;
    [[0, 4], [66, -14], [118, 18], [184, -6], [240, 14]].forEach(([back, up], i) => state.fx.push({ kind: 'bomber', side, x: (side ? W + 70 : -70) - ahead * back, y: 52 + up, from: from - 10, to: from + 310, next: i * 0.05, t: 0 }));
  },
  Thunder(side) {
    for (const u of army(side)) {
      u.def = strong(u.type, (u.def.times || 1) * UPGRADE, !!u.def.hitsAir); u.hp *= UPGRADE; u.maxHp *= UPGRADE;
      state.fx.push({ kind: 'up', u, t: -Math.random() * 0.3 });
    }
  },
};

// Its bar is full, and off it goes. byHand: somebody tapped it
function firePower(side, byHand = false) {
  const board = state.boards[side], { power, name } = board.deck;
  if (!power || !charged(board) || byHand && power.passive) return false;
  board.power = board.full = 0; board.level++; board.fired ||= byHand;
  LOOSE[name](side, state.powers[side]);
  tell(power.name, side);
  return true;
}

function movePowers(dt) {
  state.boards.forEach((board, side) => {
    const { power, name } = board.deck, own = state.powers[side];
    for (const what of ['ammo', 'hidden', 'dark']) own[what] = Math.max(0, own[what] - dt);
    if (!power) return;
    if (power.health && own.health === 1 && !allLocked(board).length) { own.health = power.health; for (const u of army(side)) { u.hp *= own.health; u.maxHp *= own.health; } }
    if (!charged(board)) return;
    // Nobody plays this side: it waits for a crowd, but not for ever. The same for somebody who plays, but has never tapped it: after a while he sees how it goes
    board.full += dt;
    if (power.passive || (board.touched ? !board.fired && board.full > 12 : board.full > 15 || board.full > 1.5 && army(name === 'Iron' ? side : 1 - side).length >= 10)) firePower(side);
  });

  for (const f of state.fx) {
    const was = f.t; f.t += dt;
    if (f.t < 0 && f.kind !== 'fire') continue;
    if (f.kind === 'crate') { if (f.y < UNIT_Y) { f.y += 105 * dt; f.x += Math.sin(state.time * 2 + f.sway) * 6 * dt; if (f.y >= UNIT_Y) { f.t = 100; puff(f.x, 3); } } else f.gone = f.t > 101.5; }
    else if (f.kind === 'mist') f.gone = f.t > 1.1;
    else if (f.kind === 'up') f.gone = f.t > 1.2 || f.u.hp <= 0;
    else if (f.kind === 'boom') f.gone = f.t > 0.45;
    else if (f.kind === 'bolt') {
      if (was < 0) { if (f.u.hp > 0) { f.x = f.u.x + f.u.ox; f.y = midY(f.u); hurt(f.u, STRIKE); struck(f.u, either(), 60); } spawnBlood(f.x, f.y, true); }
      f.gone = f.t > 0.32;
    } else if (f.kind === 'fire') {
      if (was < 0 && f.t >= 0) { spawnExplosion(f.x, UNIT_Y); puff(f.x, 2); }
      f.gone = f.t > FIRE;
    } else if (f.kind === 'bomber') {
      const ahead = f.side ? -1 : 1, lands = f.x + ahead * 142;      // where a bomb that falls now will land
      f.x += ahead * 235 * dt;
      if (lands > f.from && lands < f.to && (f.next -= dt) <= 0) { f.next = 0.2 + Math.random() * 0.06; state.fx.push({ kind: 'bomb', side: f.side, x: f.x, y: f.y + 8, vx: ahead * 115, vy: 10, t: 0 }); }
      f.gone = f.side ? f.x < -120 : f.x > W + 120;
    } else if (f.kind === 'bomb') {
      f.vy += PULL * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.y < UNIT_Y) continue;
      f.gone = true; spawnExplosion(f.x, UNIT_Y); state.fx.push({ kind: 'boom', x: f.x, y: UNIT_Y - 8, t: 0 });
      for (const u of army(1 - f.side)) { const d = Math.hypot(u.x - f.x, u.y - UNIT_Y); if (d < BLOWN) { hurt(u, BOMB * (1 - d / BLOWN)); shove(u, f.x, 1 - d / BLOWN, 320); } }
    }
  }
  // Who stands in the fire burns, however many flames there are
  const fires = state.fx.filter(f => f.kind === 'fire' && f.t >= 0);
  if (fires.length) for (const u of state.units) if (u.hp > 0 && !u.def.isFlying && !u.def.isTower && fires.some(f => f.side !== u.side && Math.abs(f.x - u.x) < 12)) hurt(u, BURNS * dt);
  state.fx = state.fx.filter(f => !f.gone);
}
// Nobody of that side can be seen, and so nobody can be aimed at
const unseen = side => state.powers[side].hidden > 0;
// Somebody shoots, but who, and from where? They stop and look about, as long as one of them is near
function puzzle(u, foes) { u.puzzled = unseen(1 - u.side) && foes.some(e => Math.abs(e.x - u.x) < Math.max(70, u.def.range * TILE * UNIT_SCALE)); return u.puzzled; }

// ── How it looks ──────────────────────────────────────────────────────────────
// A soft round cloud of one colour, painted once
const clouds = {};
const cloud = (...colors) => clouds[colors[0]] ??= (() => { const el = document.createElement('canvas'), n = el.width = el.height = 128, c = el.getContext('2d'), g = c.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color)); c.fillStyle = g; c.fillRect(0, 0, n, n); return el; })();
const blob = (art, x, y, r, a = 1) => { ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.drawImage(art, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; };
const fades = (left, secs) => Math.min(1, left / secs);
// Tongues of fire, three kinds, painted once: 64 wide and 100 high, their foot at 32, 96. Red outside, yellow inside
let tongues = null;
const paintTongues = () => [
  'M32 97C10 97 3 80 9 62C13 50 24 44 21 24C27 30 30 37 30 44C36 36 37 20 32 3C46 18 48 34 46 48C50 45 52 40 52 34C60 48 62 60 58 74C54 90 47 97 32 97Z',
  'M32 97C12 97 4 84 7 68C9 58 15 53 15 42C20 47 22 52 22 57C29 47 33 32 28 12C42 22 47 38 43 54C48 50 51 45 50 36C60 50 62 66 57 79C53 91 45 97 32 97Z',
  'M32 97C11 97 2 82 8 66C12 56 20 52 20 38C25 43 27 48 27 53C34 44 41 28 38 6C50 22 52 38 48 53C52 51 54 47 55 43C61 56 61 68 57 79C53 91 46 97 32 97Z',
].map(line => { const el = document.createElement('canvas'), c = el.getContext('2d'), one = new Path2D(line); el.width = 128; el.height = 200; c.scale(2, 2);
  for (const [k, ...colors] of [[1, 'rgba(255,52,8,.7)', '#ff5a10', '#ff8a1c'], [0.7, 'rgba(255,140,20,.85)', '#ffa726', '#ffc53a'], [0.42, '#ffe27a', '#fff3b8', '#fffbe6']]) { c.save(); c.translate(32, 96); c.scale(k, k); c.translate(-32, -96); c.fillStyle = shades(c, 0, 4, 0, 96, ...colors); c.fill(one); c.restore(); }
  return el; });
// One of them, so high, that flickers and bends. Its foot is at x, y
function flame(x, y, tall, seed, a) {
  const t = state.time, k = tall / 96 * (0.86 + 0.14 * Math.sin(t * 17 + seed * 5) + 0.08 * Math.sin(t * 31 + seed * 3)), w = tall / 96 * (0.9 + 0.1 * Math.sin(t * 12 + seed));
  ctx.save(); ctx.translate(x, y); ctx.transform(1, 0, 0.16 * Math.sin(t * 7 + seed * 2), 1, 0, 0); ctx.globalAlpha = a; ctx.drawImage((tongues ??= paintTongues())[Math.floor(Math.abs(t * 9 + seed * 7)) % 3], -32 * w, -96 * k, 64 * w, 100 * k); ctx.restore();
}
// The tall ones stand behind the units, the small ones before them
function burning(f, front) {
  const a = fades(f.t, 0.3) * fades(FIRE - f.t, 1), tall = view.size * (front ? 15 : 34) * (0.55 + 0.45 * a), y = high(UNIT_Y) + row(front ? LANES - 0.5 : 0);
  for (const d of front ? [-6, 4] : [-7, 1, 8]) { const odd = Math.sin(f.hot * 9 + d * 4); flame(f.x + d + odd * 4, y + (front ? 1 + odd * 2.5 : 0), tall * (front ? 0.85 + 0.45 * odd : 0.86 + 0.24 * odd), f.hot + d, a * (front ? 0.9 : 1)); }
}

// Behind the units
function drawPowersBehind() {
  const top = high(8) - view.h / view.k, deep = 2 * view.h / view.k, dark = Math.max(...state.powers.map(p => fades(p.dark, 0.5) * fades(DARK - p.dark + 0.01, 0.15)));
  if (dark > 0) { ctx.fillStyle = `rgba(3,5,24,${dark * 0.55})`; ctx.fillRect(-20, top, W + 40, deep); }      // the lights go out
  const flash = Math.max(0, ...state.fx.map(f => (f.kind === 'bolt' && f.t >= 0 ? 1 - f.t / 0.07 : 0)));
  if (flash > 0) { ctx.fillStyle = `rgba(140,200,255,${flash * 0.34})`; ctx.fillRect(-20, top, W + 40, deep); }
  const glow = cloud('rgba(255,120,20,.75)', 'rgba(255,70,0,.28)', 'rgba(255,50,0,0)');
  for (const f of state.fx) {
    if (f.kind === 'fire' && f.t >= 0) { const r = 30 * view.size * 0.6; ctx.save(); ctx.translate(f.x, high(UNIT_Y) + 1); ctx.scale(1, 0.32); blob(glow, 0, 0, r, fades(FIRE - f.t, 1.1) * (0.75 + 0.2 * Math.sin(state.time * 11 + f.hot))); ctx.restore(); burning(f, false); }
    else if (f.kind === 'bomber') { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(f.x, high(UNIT_Y) + 2, 34, 3.5, 0, 0, Math.PI * 2); ctx.fill(); }
  }
}
// In front of them
function drawPowersBefore() {
  const { size } = view, z = size * 0.62;
  for (const [side, { ammo, dark }] of state.powers.entries()) {
    if (!ammo && !dark) continue;
    for (const u of state.units) {
      if (u.side !== side || u.def.isTower) continue;
      const s = sizeOf(u.def) * UNIT_SCALE, x = u.x + u.ox, y = high(u.y) + row(u.lane);
      if (ammo) { const bob = Math.sin(state.time * 6 + u.sway) * 1.2; ctx.globalAlpha = fades(ammo, 0.6); for (let i = -1; i < 2; i++) cartridge(ctx, x + i * 3.1 * z, y - u.def.h * s - 3.5 * z - bob, z * 0.62); ctx.globalAlpha = 1; }
      if (dark) sparks(x, y - u.def.h * s * 0.5, u.def.h * s * 0.62, u.sway);
    }
  }
  if (state.powers.some(p => p.hidden)) {      // the others wonder
    ctx.font = `900 ${view.name * 1.7}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round'; ctx.lineWidth = view.name * 0.36; ctx.strokeStyle = 'rgba(5,8,24,.85)'; ctx.fillStyle = '#ffe07a';
    for (const u of state.units) if (u.puzzled && u.hp > 0 && unseen(1 - u.side)) { const y = high(u.y) + row(u.lane) - u.def.h * UNIT_SCALE * sizeOf(u.def) - 3 - Math.abs(Math.sin(state.time * 4 + u.sway)) * 4; ctx.strokeText('?', u.x + u.ox, y); ctx.fillText('?', u.x + u.ox, y); }
  }
  const mist = cloud('rgba(96,58,170,.95)', 'rgba(52,28,104,.6)', 'rgba(40,20,80,0)'), hot = cloud('#fffbe0', '#ffd257', '#ff8a1f', 'rgba(214,70,10,0)');
  for (const f of state.fx) {
    if (f.kind === 'fire') {
      if (f.t >= 0) { burning(f, true); continue; }
      if (f.t < -FALLS) continue;
      const way = f.side ? -1 : 1, at = -f.t / FALLS, x = f.x - way * at * 95, foot = high(UNIT_Y), y = foot - at * (foot - high(8) + 30);      // a ball of fire with its tail
      for (let i = 4; i >= 0; i--) blob(hot, x - way * i * 5, y - i * 9, (9 - i * 1.3) * z, 1 - i * 0.2);
    } else if (f.t < 0) continue;
    else if (f.kind === 'mist') blob(mist, f.x, high(f.y) + row(f.lane) - f.t * 9, (11 + f.t * 24) * z, 1 - f.t / 1.1);
    else if (f.kind === 'boom') blob(hot, f.x, high(f.y), (13 + f.t * 62) * z, 1 - f.t / 0.45);
    else if (f.kind === 'bolt') lightning(f);
    else if (f.kind === 'up') chevrons(f);
    else if (f.kind === 'crate') drawCrate(f, z);
    else if (f.kind === 'bomb') drawBomb(f, z);
    else if (f.kind === 'bomber') drawBomber(f, z);
  }
}

// A cartridge, upright, 4 wide and 10 high around x, y
function cartridge(c, x, y, k) {
  slab(c, '#ffcf4a', x - 1.9 * k, y - 1.4 * k, 3.8 * k, 6.4 * k); slab(c, '#fff0b0', x - 1.2 * k, y - 1.4 * k, 1 * k, 6.4 * k); slab(c, '#b87a14', x - 2.2 * k, y + 4 * k, 4.4 * k, 1.2 * k);
  c.fillStyle = '#d9743a'; c.beginPath(); c.moveTo(x - 1.6 * k, y - 1.4 * k); c.quadraticCurveTo(x - 1.4 * k, y - 4.6 * k, x, y - 5.4 * k); c.quadraticCurveTo(x + 1.4 * k, y - 4.6 * k, x + 1.6 * k, y - 1.4 * k); c.fill();
}
// Small blue sparks around somebody whose engine is out
function sparks(x, y, r, seed) {
  const beat = Math.floor(state.time * 14 + seed * 3); if (beat % 3 === 0) return;
  ctx.strokeStyle = '#bff0ff'; ctx.lineWidth = 0.9; ctx.beginPath();
  for (let n = 0; n < 2; n++) { const a = (beat * 2.4 + n * 2.6 + seed) % 6.283, nx = Math.cos(a), ny = Math.sin(a); ctx.moveTo(x + nx * r * 0.4, y + ny * r * 0.4); ctx.lineTo(x + nx * r * 0.75 - ny * 2.2, y + ny * r * 0.75 + nx * 2.2); ctx.lineTo(x + nx * r * 0.85 + ny * 1.8, y + ny * r * 0.85 - nx * 1.8); ctx.lineTo(x + nx * r * 1.25, y + ny * r * 1.25); }
  ctx.stroke();
}
// It strikes, is gone for a moment, and strikes the same way once more
function lightning({ x, y, lane, t, zig }) {
  if (t > 0.13 && t < 0.17) return;
  const foot = high(y) + row(lane), top = foot - Math.max(150, view.h / view.k), a = t < 0.13 ? 1 : 1 - (t - 0.17) / 0.15;
  ctx.lineCap = ctx.lineJoin = 'round'; const thick = Math.max(1, view.size * 0.48);
  for (const [color, wide] of [[`rgba(70,150,255,${0.3 * a})`, 9], [`rgba(130,210,255,${0.65 * a})`, 4], [`rgba(255,255,255,${a})`, 1.6]]) {
    ctx.strokeStyle = color; ctx.lineWidth = wide * thick; ctx.beginPath(); ctx.moveTo(x + zig[0] * 46, top);
    zig.forEach((d, i) => { if (i) ctx.lineTo(x + d * 30 * (1 - i / 10), top + (foot - top) * i / 9); }); ctx.lineTo(x, foot);
    for (const i of [4, 6]) { const bx = x + zig[i] * 30 * (1 - i / 10), by = top + (foot - top) * i / 9, way = zig[i] > 0 ? 1 : -1; ctx.moveTo(bx, by); ctx.lineTo(bx + way * 12, by + 13); ctx.lineTo(bx + way * 15, by + 27); }
    ctx.stroke();
  }
  blob(cloud('#ffffff', 'rgba(150,220,255,.7)', 'rgba(80,160,255,0)'), x, foot, 15 * view.size * 0.6, a);
}
// Two golden arrows go up over somebody who got stronger
function chevrons({ u, t }) {
  const s = sizeOf(u.def) * UNIT_SCALE, x = u.x + u.ox, w = 9 * s, y = high(u.y) + row(u.lane) - u.def.h * s * (0.35 + t * 0.9);
  ctx.globalAlpha = Math.max(0, Math.min(1, t * 6, (1.2 - t) * 2.4)); ctx.lineCap = ctx.lineJoin = 'round';
  for (const [color, wide] of [['#7a3d00', 5.2], ['#ffd23f', 3]]) { ctx.strokeStyle = color; ctx.lineWidth = wide * s; ctx.beginPath(); for (const d of [0, 8 * s]) { ctx.moveTo(x - w, y + d); ctx.lineTo(x, y + d - 7 * s); ctx.lineTo(x + w, y + d); } ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// A crate of ammunition on a parachute. On the ground it bursts open
function drawCrate({ x, y, t, side, sway }, k) {
  const open = t >= 100, late = t - 100;
  ctx.save(); ctx.translate(x, high(y)); ctx.scale(k, k);
  if (open) { ctx.globalAlpha = Math.min(1, (1.5 - late) * 2); for (let i = 0; i < 7; i++) { const a = -0.45 - i * 0.37, far = 26 * late; ctx.save(); ctx.translate(Math.cos(a) * far, Math.sin(a) * far * 1.5 + 46 * late * late - 5); ctx.rotate(late * (i % 2 ? 7 : -8) + i); cartridge(ctx, 0, 0, 0.9); ctx.restore(); } }
  else {
    ctx.rotate(Math.sin(state.time * 2 + sway) * 0.13);
    ctx.strokeStyle = 'rgba(230,236,255,.75)'; ctx.lineWidth = 0.7; ctx.beginPath(); for (const d of [-1, -0.4, 0.4, 1]) { ctx.moveTo(d * 6, -13); ctx.lineTo(d * 17, -38); } ctx.stroke();
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#f4f7ff' : side ? '#e2483c' : '#2f86e6'; ctx.beginPath(); ctx.moveTo(-17 + i * 8.5, -38); ctx.quadraticCurveTo(-10.5 + i * 7.1, -59, 0, -54); ctx.quadraticCurveTo(-3.4 + i * 7.1, -57, -17 + (i + 1) * 8.5, -38); ctx.fill(); }
  }
  slab(ctx, '#6d4522', -10, -13, 20, 13); slab(ctx, '#b0793f', -10, -13, 20, 11.4); slab(ctx, '#d79b57', -10, -13, 20, 2.4); ctx.fillStyle = '#7d4f27'; for (const h of [-8.6, -4.8]) ctx.fillRect(-10, h, 20, 0.8);
  slab(ctx, '#5b6778', -10, -13, 2.6, 13); slab(ctx, '#5b6778', 7.4, -13, 2.6, 13);
  for (const d of [-3.4, 0, 3.4]) cartridge(ctx, d, -5.6, 0.62);
  ctx.restore();
}
function drawBomb({ x, y, vx, vy }, k) {
  ctx.save(); ctx.translate(x, high(y)); ctx.rotate(slant(Math.atan2(vy, vx))); ctx.scale(k * 0.8, k * 0.8);
  shape(ctx, '#59616e', [-8, 0], [-14, -5], [-10.6, -5], [-6, -1.6]); shape(ctx, '#39404b', [-8, 0], [-14, 5], [-10.6, 5], [-6, 1.6]);
  ctx.fillStyle = '#39434f'; ctx.beginPath(); ctx.ellipse(0, 0, 9.4, 4.2, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#7d8ca0'; ctx.beginPath(); ctx.ellipse(-0.4, -1.6, 7.4, 1.7, 0, 0, Math.PI * 2); ctx.fill(); slab(ctx, '#ffcf4a', 3, -3.8, 1.8, 7.6);
  ctx.restore();
}
// A bomber with four engines, seen from the side: glass nose, a dome on its back, a tall tail in the colour of its side
function drawBomber({ side, x, y, next, from, to }, k) {
  const c = ctx, [light, mid, dark] = side ? ['#ffb3a4', '#d8503f', '#7c2018'] : ['#a9d0ff', '#3f86da', '#1b437f'], t = now(), open = x + (side ? -142 : 142) > from - 60 && x + (side ? -142 : 142) < to + 40;
  c.save(); c.translate(x, high(y) + Math.sin(t * 2.2 + next + y) * 1.4); c.scale((side ? -1 : 1) * k * 0.72, k * 0.72);
  piece(c, '#4a5666', 'M-2 -11L14 -11L4 -21L-7 -21Z'); slab(c, '#39434f', 3, -19.4, 9, 4.4); prop(c, 13.4, -17.2, 7.6, t);      // the wing behind, with its engine
  piece(c, dark, 'M-55 -7L-61 -29Q-60.4 -31 -57.6 -31L-50.6 -31L-38 -9Z'); piece(c, mid, 'M-54 -9L-59 -28Q-58.6 -29.6 -57 -29.6L-51.4 -29.6L-40.6 -10Z'); slab(c, light, -57.4, -26, 6, 2.6);
  piece(c, '#5d6b7d', 'M-60 -4Q-58 -9.4 -44 -10.4L26 -13Q46 -13 54 -5Q56.6 -2 53 0.6Q44 6 26 6.4L-28 5Q-52 2 -60 -4Z'); piece(c, '#8494a8', 'M-58 -6Q-54 -9.6 -44 -10.4L26 -13Q41 -13 49.6 -8Q36 -9.4 24 -9L-40 -6.2Q-52 -5.6 -58 -6Z'); piece(c, '#404c5c', 'M-52 -0.8Q-40 3.4 -28 5L26 6.4Q44 6 53 0.6Q40 2.8 24 2.6L-28 1.4Q-42 0.8 -52 -0.8Z');
  piece(c, '#0c2b45', 'M34 -12.4Q46.6 -11 53 -5.6Q55.4 -3 53.4 -0.6L40 -1.6L33 -6Z'); piece(c, '#9fe8ff', 'M36.4 -11Q45 -9.8 50 -6L42 -5L37 -7.6Z'); wire(c, '#5d6b7d', 1, [43.6, -10.6], [44.6, -1.6]);
  piece(c, '#0c2b45', 'M17 -12.6Q18.6 -17.4 23.4 -17.4Q28 -17.4 29.4 -12.8Z'); piece(c, '#9fe8ff', 'M19.4 -13.4Q20.6 -16 23.4 -16.2L23.4 -13.4Z');
  ctx.fillStyle = '#0c2b45'; c.beginPath(); c.arc(-20, -10.6, 4.6, Math.PI, 0); c.fill(); wire(c, '#39434f', 1.6, [-20, -13], [-29, -17]);
  for (const w of [-34, -8, -1, 6]) { disc(c, '#0c2b45', w, -4.6, 1.9); disc(c, '#ffd76a', w, -4.4, 1.05); }
  disc(c, '#ffffff', -22, -3.2, 4); disc(c, mid, -22, -3.2, 2.7);
  if (open) { slab(c, '#10151c', -15, 3.4, 27, 3); shape(c, '#39434f', [-15, 5], [12, 5.6], [10, 11], [-14, 10]); }
  piece(c, dark, 'M-62 -6L-44 -7.4L-46 -3.6L-63 -3Z');
  piece(c, '#39434f', 'M-20 1L18 -1L8 13L-28 13Z'); piece(c, '#74849a', 'M-20 1L18 -1L15 3L-22.4 5Z'); slab(c, mid, -26, 9.6, 9, 3.2);      // the wing before us
  for (const [ex, ey] of [[9, 1.4], [1.4, 8.6]]) { piece(c, '#2b333d', `M${ex - 8} ${ey - 2.6}L${ex + 8} ${ey - 3}Q${ex + 11} ${ey} ${ex + 8} ${ey + 3.4}L${ex - 8} ${ey + 2.8}Z`); slab(c, '#5b6778', ex - 6, ey - 2.6, 13, 1.4); prop(c, ex + 10.6, ey + 0.2, 8.6, t + ex); }
  c.restore();
}
// A propeller from the side: a thin blur, and one blade that flickers in it
function prop(c, x, y, r, t) { c.fillStyle = 'rgba(214,228,255,.3)'; c.beginPath(); c.ellipse(x, y, 1.7, r, 0, 0, Math.PI * 2); c.fill(); const d = Math.cos(t * 47) * r; wire(c, '#dfe8f7', 1.1, [x, y - d], [x, y + d]); disc(c, '#ffcf4a', x + 0.4, y, 1.5); }
// Somebody nobody can see: his shape in violet smoke. Painted once for every kind
const ghosts = {};
function drawGhost(u) {
  const R = 62, art = ghosts[u.type + u.side] ??= (() => { const el = document.createElement('canvas'), c = el.getContext('2d'); el.width = el.height = R * 4; c.scale(2, 2); c.translate(R, R); u.def.draw(c, spawnUnit(u.side, u.type)); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(84,44,160,.74)'; c.fillRect(-R, -R, 2 * R, 2 * R); return el; })();
  ctx.globalAlpha = 0.36 + 0.12 * Math.sin(state.time * 5 + u.sway); ctx.drawImage(art, -R, -R, 2 * R, 2 * R); ctx.globalAlpha = 1;
}

// ── The button over the battle ────────────────────────────────────────────────
// The sign of each power, around 0, 0 and 32 high
const SIGNS = {
  RESUPPLY(c) { for (const x of [-9, 0, 9]) cartridge(c, x, x ? 1.5 : -0.5, 2.2); },
  VANISH(c) { piece(c, '#e9ddff', 'M-12 15L-12 -3A12 12 0 0 1 12 -3L12 15L8 11L4 15L0 11L-4 15L-8 11Z'); piece(c, '#b59af0', 'M12 -3L12 15L8 11L4 15Q9 5 7 -12Q12 -9 12 -3Z'); for (const x of [-4.6, 3.6]) { c.fillStyle = '#2b1657'; c.beginPath(); c.ellipse(x, -2.4, 2.4, 3.6, 0, 0, Math.PI * 2); c.fill(); } },
  BLACKOUT(c) { piece(c, '#7a3d00', 'M5 -18L-13 3.6L-2.6 3.6L-6.4 18L13 -5L2.6 -5Z'); piece(c, '#ffd23f', 'M3.4 -14L-9.4 1.8L0.2 1.8L-2.6 12.6L9.4 -3.2L-0.2 -3.2Z'); },
  FIRESTORM(c) { piece(c, '#ff6a1f', 'M1 -17C8 -9 13 -4 13 4.6A13 12 0 0 1 -13 4.6C-13 -1 -9 -4 -8 -9C-5 -7 -4 -5 -4 -3C0 -7 2 -12 1 -17Z'); piece(c, '#ffd257', 'M1 -4C4.6 0 7.4 3 7.4 7.6A7.4 7.4 0 0 1 -7.4 7.6C-7.4 4 -5 2.6 -4.4 0C-2.4 1 -2 2 -2 3C0.4 1 1.4 -1.4 1 -4Z'); },
  'AIR RAID'(c) { c.save(); c.rotate(0.62); shape(c, '#8a97a8', [-7, -7], [-9, -17], [-3, -13], [0, -16], [3, -13], [9, -17], [7, -7]); c.fillStyle = '#39434f'; c.beginPath(); c.ellipse(0, 2, 8, 13.4, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#7d8ca0'; c.beginPath(); c.ellipse(-3, 0, 2.2, 9, 0, 0, Math.PI * 2); c.fill(); slab(c, '#ffcf4a', -7.7, 4.4, 15.4, 3); c.restore(); },
  UPGRADE(c) { c.lineCap = c.lineJoin = 'round'; for (const [color, wide] of [['#7a3d00', 8.4], ['#ffd23f', 5]]) { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); for (const y of [-1, 10]) { c.moveTo(-11, y); c.lineTo(0, y - 10); c.lineTo(11, y); } c.stroke(); } },
};
function signArt(name) { const el = document.createElement('canvas'), c = el.getContext('2d'); el.width = el.height = 80; c.scale(2, 2); c.translate(20, 20); SIGNS[name](c); return el; }
function setPowers() {      // when a battle begins
  ['left', 'right'].forEach((side, i) => {
    const btn = document.getElementById(side + '-power'), { power } = decks[i];
    btn.hidden = !power; if (!power) return;
    btn.replaceChildren(signArt(power.name), make('b', power.name), make('em'), make('span', make('i'))); btn.title = power.does; btn.dataset.now = '';
  });
  showPowers();
}
// Before all is researched the bar shows how much of it is done. Then it is the bar of the power
function showPowers() {
  ['left', 'right'].forEach((side, i) => {
    const board = state.boards[i], { power, locks } = board.deck, btn = document.getElementById(side + '-power');
    if (!power) return;
    const all = Object.keys(locks).length, open = all - allLocked(board).length, own = state.powers[i], is = open < all ? 'shut' : charged(board) && board.touched ? 'ready' : own.ammo || own.hidden || state.powers[1 - i].dark && !power.passive ? 'on' : 'fills';
    const says = is === 'shut' ? `${open}/${all}` : is === 'ready' ? 'TAP!' : power.passive && board.level ? `LEVEL ${board.level}` : '', wide = Math.round((is === 'shut' ? open / all : Math.min(1, board.power / barOf(board))) * 100) + '%';
    if (btn.dataset.now === is + says + wide) return;
    btn.dataset.now = is + says + wide; btn.className = 'power ' + is; btn.querySelector('em').textContent = says; btn.querySelector('i').style.width = wide;
  });
}
// Somebody wants it now: by the button, on the board, or with a key
const tapPower = side => !state.over && !state.paused && state.boards[side].touched && firePower(side, true);
