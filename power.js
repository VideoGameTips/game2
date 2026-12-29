// THE POWERS of the factions in a faction war. What each is called and what it promises: POWERS in board.js, where its bar fills up as well.
// Every power is for one's own side only: it makes the own units stronger, and never touches the others. And every time it is used, the whole army keeps
// something of it for good, also those who are still to come.
// Here is what they do (LOOSE, GAINS and movePowers), how that looks (drawPowersBehind, drawPowersBefore), and the button with the bar over the battle.
//
//   state.powers  for each side. Seconds that are left in which it fires twice as fast (ammo), hits harder (rage), does everything faster (turbo). And what it
//                 has gained for good: how much healthier it is (health), how much harder it hits (harder), how much quicker it is (quick), how many of its hits
//                 are lucky ones (lucky), how much of their health they get back in a second (heals)
//   state.fx      what is on its way: planes, crates, signs over somebody. t: how old it is, below 0 it is still to come

const LASTS = { ammo: 15, rage: 12, turbo: 10 }, HARDER = 3, FASTER = 4, LUCKY = 3, UPGRADE = 1.05;      // seconds · how many times as hard one hits in a rage, how fast one is in a turbo, how hard a lucky hit is · how much stronger with each level
const TRUCKS = ['truck', 'supt'], CREW = ['autorifle', 'medic', 'autorifle', 'autorifle'], JUMPERS = 10;
const newPower = () => ({ ammo: 0, rage: 0, turbo: 0, health: 1, harder: 1, quick: 1, lucky: 0, heals: 0 });
const army = side => state.units.filter(u => u.side === side && u.hp > 0 && !u.def.isTower);
const mark = (side, kind) => { for (const u of army(side)) state.fx.push({ kind, u, t: -Math.random() * 0.3 }); };

const LOOSE = {
  // Everybody turns into the one from the next cup of the board, and is as well or as hurt as he was. Who comes from the last cup already stays what he is
  Iron(side) {
    const { how, boxes: [{ keys }] } = decks[side];
    for (const u of army(side)) {
      const type = keys[keys.indexOf(u.type) + 1]; if (!type) continue;
      const next = bred(side, type, ...how[type]), falls = u.def.isFlying && !next.def.isFlying, { id, x, y, vx, vy, facing, ox, sway, lane } = u, share = u.hp / u.maxHp;
      Object.assign(u, next, { id, x, vx, facing, ox, sway, turned: state.time, hp: next.hp * share }, next.def.isFlying ? { y: Math.min(y, UNIT_Y - 4) } : falls ? { y, chute: true } : { y, vy }, next.lane !== BEHIND && lane !== BEHIND && { lane });
    }
    mark(side, 'turn');
  },
  // A plane, and out of it they jump, one after the other, behind the first of their own
  Shadow(side) {
    const ahead = side ? -1 : 1, far = army(side).map(u => (side ? W - u.x : u.x)).sort((a, b) => b - a), first = Math.max(250, Math.min(600, far[Math.floor(far.length / 5)] || 0));
    state.fx.push({ kind: 'plane', side, x: side ? W + 80 : -80, y: 92, t: 0, jumps: Array.from({ length: JUMPERS }, (_, i) => (side ? W : 0) + ahead * (first - 170 + i * 18)) });
  },
  Volt(side, own) { own.turbo = LASTS.turbo; mark(side, 'zap'); },
  Fire(side, own) { own.rage = LASTS.rage; mark(side, 'burst'); },
  // Ammunition from the sky, and out of every truck jump four more. No truck out there: one comes from the base
  Sky(side, own) {
    const { how } = decks[side];
    own.ammo = LASTS.ammo;
    let trucks = army(side).filter(u => TRUCKS.includes(u.type));
    if (!trucks.length) trucks = [comeOut(side, 'truck', ...how.truck)].filter(Boolean);
    for (const { x, y } of trucks) {
      CREW.forEach((type, i) => { const p = comeOut(side, type, ...how[type]); if (p) Object.assign(p, { x: x + (i - 1.5) * 4, y: y - 5, vx: (i - 1.5) * 22, vy: -70 - Math.random() * 35 }); });
      puff(x, 4);
    }
    army(side).sort(() => Math.random() - 0.5).slice(0, 6).forEach((u, i) => state.fx.push({ kind: 'crate', side, x: u.x, y: 14, t: -i * 0.18, sway: Math.random() * 7 }));
  },
  Thunder(side) {
    for (const u of army(side)) { u.def = strong(u.type, (u.def.times || 1) * UPGRADE, !!u.def.hitsAir); u.hp *= UPGRADE; u.maxHp *= UPGRADE; }
    mark(side, 'up');
  },
};
// What stays of it for good, every time it is used: only a little. Each answers with the words that say how much that is by now
const GAIN = 1.02, percent = times => Math.round((times - 1) * 100);
const GAINS = {
  Iron(own, side) { own.health *= GAIN; for (const u of army(side)) { u.hp *= GAIN; u.maxHp *= GAIN; } return `+${percent(own.health)}% HEALTH`; },
  Shadow(own) { own.lucky += 0.01; return `+${Math.round(own.lucky * 100)}% CRITS`; },
  Volt(own) { own.quick *= GAIN; return `+${percent(own.quick)}% SPEED`; },
  Fire(own) { own.harder *= 1.01; return `+${percent(own.harder)}% DAMAGE`; },
  Sky(own) { own.heals += 0.003; return `HEALS ${(own.heals * 100).toFixed(1)}% A SECOND`; },
  Thunder(own, side) { return `+${percent(UPGRADE ** state.boards[side].level)}% DAMAGE AND HEALTH`; },
};
// How hard this side hits just now, and whether this is one of its lucky hits
const harderOf = side => { const { harder, rage } = state.powers[side]; return rage ? harder * HARDER : harder; };
const luckyOf = side => state.powers[side].lucky > 0 && Math.random() < state.powers[side].lucky;
// How often somebody has his turn in one step of the battle: once, as long as his side is no quicker than usual
function turnsOf(u) {
  const { quick, turbo } = state.powers[u.side];
  if (u.def.isTower || quick === 1 && !turbo) return u.turns = 1;
  u.owed = (u.owed ?? u.sway % 1) + (turbo ? quick * FASTER : quick); u.turns = Math.floor(u.owed); u.owed -= u.turns;
  return u.turns;
}

// Its bar is full, and off it goes. byHand: somebody tapped it
function firePower(side, byHand = false) {
  const board = state.boards[side], { power, name } = board.deck, own = state.powers[side];
  if (!power || !charged(board) || byHand && power.passive) return false;
  board.power = board.full = 0; board.level++; board.fired ||= byHand;
  LOOSE[name](side, own);
  tell(power.name, side, GAINS[name](own, side));
  return true;
}
// Nobody plays this side: is it a good moment? There must be a crowd to help
const goodMoment = (side, name) => name === 'Shadow' || army(side).length >= 8;

function movePowers(dt) {
  state.boards.forEach((board, side) => {
    const { power, name } = board.deck, own = state.powers[side];
    for (const what in LASTS) own[what] = Math.max(0, own[what] - dt);
    if (!power || !charged(board)) return;
    // The computer does not wait for ever. The same for somebody who plays, but has never tapped it: after a while he sees how it goes
    board.full += dt;
    if (power.passive || (board.touched ? !board.fired && board.full > 12 : board.full > 15 || board.full > 1.5 && goodMoment(side, name))) firePower(side);
  });

  for (const f of state.fx) {
    f.t += dt;
    if (f.t < 0) continue;
    if (f.kind === 'crate') { if (f.y < UNIT_Y) { f.y += 105 * dt; f.x += Math.sin(state.time * 2 + f.sway) * 6 * dt; if (f.y >= UNIT_Y) { f.t = 100; puff(f.x, 3); } } else f.gone = f.t > 101.5; }
    else if (f.kind === 'plane') {
      const ahead = f.side ? -1 : 1, { how } = decks[f.side];
      f.x += ahead * 210 * dt;
      while (f.jumps.length && (f.x - f.jumps[0]) * ahead > 0) { f.jumps.shift(); const p = comeOut(f.side, 'sfor', ...how.sfor); if (p) Object.assign(p, { x: f.x, y: f.y + 10, vx: ahead * 40, vy: 25, chute: true }); }
      f.gone = f.side ? f.x < -120 : f.x > W + 120;
    } else f.gone = f.t > 1.2 || f.u.hp <= 0;      // a sign over somebody
  }
  state.fx = state.fx.filter(f => !f.gone);
}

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

// Where somebody stands on the screen: his middle, his feet, how big he is
const placeOf = u => { const s = sizeOf(u.def) * UNIT_SCALE; return { x: u.x + u.ox, y: footOf(u) + row(u.lane), s, tall: u.def.h * s }; };

// Behind the units: who is in a rage burns, and it does not hurt him; who is in a turbo leaves light behind him. The shadow of the plane
function drawPowersBehind() {
  const glow = cloud('rgba(255,120,20,.75)', 'rgba(255,70,0,.28)', 'rgba(255,50,0,0)');
  state.powers.forEach(({ rage, turbo }, side) => {
    if (turbo) for (const u of army(side)) streaks(u, fades(turbo, 0.6));
    if (rage) for (const u of army(side)) {
      const { x, y, s, tall } = placeOf(u), a = fades(rage, 0.6) * fades(LASTS.rage - rage + 0.01, 0.3), wide = onWheels(u) ? 24 * s : 12 * s;
      ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.4); blob(glow, 0, 0, wide * 1.9, a * 0.8); ctx.restore();
      for (const d of onWheels(u) ? [-0.75, 0, 0.75] : [-0.5, 0.45]) flame(x + d * wide, y + 1, (tall + 14 * s) * (d ? 0.95 : 1.2), u.sway + d, a * 0.95);
    }
  });
  for (const f of state.fx) if (f.kind === 'plane') { ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(f.x, high(UNIT_Y) + 2, 46, 4, 0, 0, Math.PI * 2); ctx.fill(); }
}
// In front of them: what they have got, and what is still coming
function drawPowersBefore() {
  const z = view.size * 0.62;
  state.powers.forEach(({ ammo, rage, turbo, heals }, side) => {
    if (ammo || rage || turbo || heals) for (const u of army(side)) {
      const { x, y, s, tall } = placeOf(u);
      if (ammo) { const bob = Math.sin(state.time * 6 + u.sway) * 1.2; ctx.globalAlpha = fades(ammo, 0.6); for (let i = -1; i < 2; i++) cartridge(ctx, x + i * 3.1 * z, y - tall - 3.5 * z - bob, z * 0.62); ctx.globalAlpha = 1; }
      if (turbo) sparks(x, y - tall * 0.45, 17 * s, u.sway, fades(turbo, 0.6));
      if (heals && u.hp < u.maxHp) { const t = (state.time * 0.7 + u.sway) % 1; plus(x + Math.sin(u.sway * 5) * 8 * s, y - tall * 0.5 - t * 22 * s, 4.4 * s, Math.sin(t * Math.PI)); }
      if (rage) flame(x, y - tall - 0.5 * z, 11 * z, u.sway, fades(rage, 0.6));
    }
  });
  for (const f of state.fx) if (f.t >= 0) {
    if (f.kind === 'crate') drawCrate(f, z);
    else if (f.kind === 'plane') drawPlane(f, z);
    else if (f.kind === 'up') chevrons(f);
    else if (f.kind === 'turn') turning(f);
    else if (f.kind === 'zap') { const { x, y, s, tall } = placeOf(f.u); blob(cloud(...SPARK), x, y - tall * 0.45, (14 + f.t * 70) * s, 0.9 - f.t / 0.45); }
    else if (f.kind === 'burst') { const { x, y, s, tall } = placeOf(f.u); blob(cloud(...FIREBALL), x, y - tall * 0.4, (12 + f.t * 60) * s, 0.9 - f.t / 0.5); }
  }
}

// He turns into somebody better: a flash, a ring that runs away over the ground, and stars
function turning({ u, t }) {
  const { x, y, s, tall } = placeOf(u), k = Math.min(1.5, tall / s / 30), r = s * k;
  blob(cloud('#ffffff', '#fff0a8', '#ffc02e', 'rgba(255,160,20,0)'), x, y - tall * 0.45, (16 + t * 80) * r, 1 - t / 0.5);
  if (t < 0.6) { ctx.globalAlpha = 1 - t / 0.6; ctx.strokeStyle = '#ffe07a'; ctx.lineWidth = 3 * s * (1 - t); ctx.beginPath(); ctx.ellipse(x, y, (12 + t * 90) * r, (3 + t * 22) * r, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.globalAlpha = Math.max(0, Math.min(1, (0.9 - t) * 2.5)); ctx.fillStyle = '#fff3b8';
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + u.sway, far = (14 + t * 46) * r; star(x + Math.cos(a) * far, y - tall * 0.5 + Math.sin(a) * far * 0.8 + t * t * 26 * r, (4.6 - t * 3) * r); }
  ctx.globalAlpha = 1;
}
// Right after that he grows from small to big, a little too big, and back
const grownOf = ({ turned }) => { const t = (state.time - turned) / 0.45 - 1; return t < 0 ? 1 + 0.75 * (2.7 * t ** 3 + 1.7 * t ** 2) : 1; };
function star(x, y, r) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * 0.36 : r; ctx.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } ctx.fill(); }
// Who is in a turbo: light that stays behind him, and lightning round him
function streaks(u, a) {
  const { x, y, s, tall } = placeOf(u), long = (onWheels(u) || u.def.isFlying ? 52 : 30) * s; ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const t = (state.time * 5 + i * 0.29 + u.sway) % 1, h = y - tall * (0.14 + i * 0.22), from = x - u.facing * long * (0.25 + t * 0.5);
    ctx.globalAlpha = a * (1 - t) * 0.9; ctx.strokeStyle = i % 2 ? '#8fe6ff' : '#3fb0ff'; ctx.lineWidth = (2.6 - i * 0.3) * s; ctx.beginPath(); ctx.moveTo(from, h); ctx.lineTo(from - u.facing * long * (0.45 + 0.2 * (i % 3)), h); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function sparks(x, y, r, seed, a) {
  const beat = Math.floor(state.time * 15 + seed * 3), at = n => { const v = Math.sin(beat * 12.9898 + seed * 78.233 + n * 37.719) * 43758.5453; return v - Math.floor(v); };
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  for (let i = 0; i < 2; i++) { const from = at(i) * 6.28, to = from + 1 + at(i + 5) * 1.4; for (let k = 0; k <= 4; k++) { const w = from + (to - from) * k / 4, far = r * (0.72 + 0.5 * at(i * 7 + k + 9)); ctx[k ? 'lineTo' : 'moveTo'](x + Math.cos(w) * far, y + Math.sin(w) * far); } }
  for (const [color, wide] of [['rgba(63,176,255,.7)', 0.2], ['#e8fbff', 0.075]]) { ctx.globalAlpha = a; ctx.strokeStyle = color; ctx.lineWidth = r * wide; ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// A green cross: he is getting better
function plus(x, y, r, a) {
  ctx.globalAlpha = a;
  for (const [color, grow] of [['#0d5b33', r * 0.24], ['#6dff9f', 0]]) { ctx.fillStyle = color; ctx.fillRect(x - r / 3 - grow, y - r - grow, r / 1.5 + 2 * grow, 2 * r + 2 * grow); ctx.fillRect(x - r - grow, y - r / 3 - grow, 2 * r + 2 * grow, r / 1.5 + 2 * grow); }
  ctx.globalAlpha = 1;
}
// Two golden arrows go up over somebody who got stronger
function chevrons({ u, t }) {
  const { x, y: foot, s, tall } = placeOf(u), w = 9 * s, y = foot - tall * (0.35 + t * 0.9);
  ctx.globalAlpha = Math.max(0, Math.min(1, t * 6, (1.2 - t) * 2.4)); ctx.lineCap = ctx.lineJoin = 'round';
  for (const [color, wide] of [['#7a3d00', 5.2], ['#ffd23f', 3]]) { ctx.strokeStyle = color; ctx.lineWidth = wide * s; ctx.beginPath(); for (const d of [0, 8 * s]) { ctx.moveTo(x - w, y + d); ctx.lineTo(x, y + d - 7 * s); ctx.lineTo(x + w, y + d); } ctx.stroke(); }
  ctx.globalAlpha = 1;
}
// A cartridge, upright, 4 wide and 10 high around x, y
function cartridge(c, x, y, k) {
  slab(c, '#ffcf4a', x - 1.9 * k, y - 1.4 * k, 3.8 * k, 6.4 * k); slab(c, '#fff0b0', x - 1.2 * k, y - 1.4 * k, 1 * k, 6.4 * k); slab(c, '#b87a14', x - 2.2 * k, y + 4 * k, 4.4 * k, 1.2 * k);
  c.fillStyle = '#d9743a'; c.beginPath(); c.moveTo(x - 1.6 * k, y - 1.4 * k); c.quadraticCurveTo(x - 1.4 * k, y - 4.6 * k, x, y - 5.4 * k); c.quadraticCurveTo(x + 1.4 * k, y - 4.6 * k, x + 1.6 * k, y - 1.4 * k); c.fill();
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
// The plane that brings them, seen from the side: four engines, a glass nose, a tall tail in the colour of its side. Its hatch is open as long as somebody is still to jump
function drawPlane({ side, x, y, jumps }, k) {
  const c = ctx, [light, mid, dark] = side ? ['#ffb3a4', '#d8503f', '#7c2018'] : ['#a9d0ff', '#3f86da', '#1b437f'], t = now();
  c.save(); c.translate(x, high(y) + Math.sin(t * 2.2 + y) * 1.4); c.scale((side ? -1 : 1) * k * 1.05, k * 1.05);
  piece(c, '#4a5666', 'M-2 -11L14 -11L4 -21L-7 -21Z'); slab(c, '#39434f', 3, -19.4, 9, 4.4); prop(c, 13.4, -17.2, 7.6, t);      // the wing behind, with its engine
  piece(c, dark, 'M-55 -7L-61 -29Q-60.4 -31 -57.6 -31L-50.6 -31L-38 -9Z'); piece(c, mid, 'M-54 -9L-59 -28Q-58.6 -29.6 -57 -29.6L-51.4 -29.6L-40.6 -10Z'); slab(c, light, -57.4, -26, 6, 2.6);
  piece(c, '#5d6b7d', 'M-60 -4Q-58 -9.4 -44 -10.4L26 -13Q46 -13 54 -5Q56.6 -2 53 0.6Q44 6 26 6.4L-28 5Q-52 2 -60 -4Z'); piece(c, '#8494a8', 'M-58 -6Q-54 -9.6 -44 -10.4L26 -13Q41 -13 49.6 -8Q36 -9.4 24 -9L-40 -6.2Q-52 -5.6 -58 -6Z'); piece(c, '#404c5c', 'M-52 -0.8Q-40 3.4 -28 5L26 6.4Q44 6 53 0.6Q40 2.8 24 2.6L-28 1.4Q-42 0.8 -52 -0.8Z');
  piece(c, '#0c2b45', 'M34 -12.4Q46.6 -11 53 -5.6Q55.4 -3 53.4 -0.6L40 -1.6L33 -6Z'); piece(c, '#9fe8ff', 'M36.4 -11Q45 -9.8 50 -6L42 -5L37 -7.6Z'); wire(c, '#5d6b7d', 1, [43.6, -10.6], [44.6, -1.6]);
  piece(c, '#0c2b45', 'M17 -12.6Q18.6 -17.4 23.4 -17.4Q28 -17.4 29.4 -12.8Z'); piece(c, '#9fe8ff', 'M19.4 -13.4Q20.6 -16 23.4 -16.2L23.4 -13.4Z');
  ctx.fillStyle = '#0c2b45'; c.beginPath(); c.arc(-20, -10.6, 4.6, Math.PI, 0); c.fill(); wire(c, '#39434f', 1.6, [-20, -13], [-29, -17]);
  for (const w of [-34, -8, -1, 6]) { disc(c, '#0c2b45', w, -4.6, 1.9); disc(c, '#ffd76a', w, -4.4, 1.05); }
  for (const w of [-25, -21]) slab(c, '#f4f7ff', w, -9.6, 2.2, 13);
  if (jumps.length) { slab(c, '#10151c', -15, 3.4, 27, 3); shape(c, '#39434f', [-15, 5], [12, 5.6], [10, 11], [-14, 10]); }
  piece(c, dark, 'M-62 -6L-44 -7.4L-46 -3.6L-63 -3Z');
  piece(c, '#39434f', 'M-20 1L18 -1L8 13L-28 13Z'); piece(c, '#74849a', 'M-20 1L18 -1L15 3L-22.4 5Z'); slab(c, mid, -26, 9.6, 9, 3.2);      // the wing before us
  for (const [ex, ey] of [[9, 1.4], [1.4, 8.6]]) { piece(c, '#2b333d', `M${ex - 8} ${ey - 2.6}L${ex + 8} ${ey - 3}Q${ex + 11} ${ey} ${ex + 8} ${ey + 3.4}L${ex - 8} ${ey + 2.8}Z`); slab(c, '#5b6778', ex - 6, ey - 2.6, 13, 1.4); prop(c, ex + 10.6, ey + 0.2, 8.6, t + ex); }
  c.restore();
}
// A propeller from the side: a thin blur, and one blade that flickers in it
function prop(c, x, y, r, t) { c.fillStyle = 'rgba(214,228,255,.3)'; c.beginPath(); c.ellipse(x, y, 1.7, r, 0, 0, Math.PI * 2); c.fill(); const d = Math.cos(t * 47) * r; wire(c, '#dfe8f7', 1.1, [x, y - d], [x, y + d]); disc(c, '#ffcf4a', x + 0.4, y, 1.5); }

// ── The button over the battle ────────────────────────────────────────────────
// The sign of each power, around 0, 0 and 32 high
const SIGNS = {
  BOOST(c) { disc(c, '#0c2b45', -10, 9.4, 6.4); disc(c, '#4fa8f2', -10, 9.4, 5); disc(c, '#a9dcff', -11.4, 7.6, 1.7); disc(c, '#7a3d00', 5, -4, 12.4); disc(c, '#ffb52e', 5, -4, 10.8); disc(c, '#ffe07a', 2, -7.6, 3.4); piece(c, '#fff', 'M5 -11.4L7.1 -6.6L12.3 -6.2L8.3 -2.8L9.6 2.3L5 -0.5L0.4 2.3L1.7 -2.8L-2.3 -6.2L2.9 -6.6Z'); },
  AIRDROP(c) { c.strokeStyle = '#dfe8f7'; c.lineWidth = 1.3; c.beginPath(); for (const x of [-14, -5, 5, 14]) { c.moveTo(x, -4); c.lineTo(0, 11); } c.stroke(); for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#f4f7ff' : '#7fb8ff'; c.beginPath(); c.moveTo(-15 + i * 7.5, -3); c.quadraticCurveTo(-9.6 + i * 6.4, -21, 0, -16.5); c.quadraticCurveTo(-3.2 + i * 6.4, -19.4, -15 + (i + 1) * 7.5, -3); c.fill(); } disc(c, '#1b2a44', 0, 11.4, 5.6); disc(c, '#ff8a6b', 0, 11.4, 4.4); disc(c, 'rgba(255,255,255,.5)', -1.4, 9.8, 1.4); },
  TURBO(c) { for (const [x, y, l] of [[-17, -7, 9], [-19, 0, 9], [-17, 7, 9]]) slab(c, '#8fe6ff', x, y - 1.2, l, 2.4); for (const x of [-7, 4]) { piece(c, '#0c2b45', `M${x - 1.6} -13.6L${x + 14} 0L${x - 1.6} 13.6Z`); piece(c, '#3fb0ff', `M${x} -10.4L${x + 11.8} 0L${x} 10.4Z`); piece(c, '#c9f4ff', `M${x} -10.4L${x + 11.8} 0L${x} 0Z`); } },
  RAGE(c) { piece(c, '#ff6a1f', 'M1 -17C8 -9 13 -4 13 4.6A13 12 0 0 1 -13 4.6C-13 -1 -9 -4 -8 -9C-5 -7 -4 -5 -4 -3C0 -7 2 -12 1 -17Z'); piece(c, '#ffd257', 'M1 -4C4.6 0 7.4 3 7.4 7.6A7.4 7.4 0 0 1 -7.4 7.6C-7.4 4 -5 2.6 -4.4 0C-2.4 1 -2 2 -2 3C0.4 1 1.4 -1.4 1 -4Z'); },
  RESUPPLY(c) { for (const x of [-9, 0, 9]) cartridge(c, x, x ? 1.5 : -0.5, 2.2); },
  UPGRADE(c) { c.lineCap = c.lineJoin = 'round'; for (const [color, wide] of [['#7a3d00', 8.4], ['#ffd23f', 5]]) { c.strokeStyle = color; c.lineWidth = wide; c.beginPath(); for (const y of [-1, 10]) { c.moveTo(-11, y); c.lineTo(0, y - 10); c.lineTo(11, y); } c.stroke(); } },
};
function signArt(name) { const el = document.createElement('canvas'), c = el.getContext('2d'); el.width = el.height = 80; c.scale(2, 2); c.translate(20, 20); SIGNS[name](c); return el; }
function setPowers() {      // when a battle begins
  ['left', 'right'].forEach((side, i) => {
    const btn = document.getElementById(side + '-power'), { power } = decks[i];
    btn.hidden = !power; if (!power) return;
    btn.replaceChildren(signArt(power.name), make('b', power.name), make('em'), make('span', make('i'))); btn.title = [power.does, power.gains].filter(Boolean).join(' '); btn.dataset.now = '';
  });
  showPowers();
}
// Before all is researched the bar shows how much of it is done. Then it is the bar of the power
function showPowers() {
  ['left', 'right'].forEach((side, i) => {
    const board = state.boards[i], { power, locks } = board.deck, btn = document.getElementById(side + '-power');
    if (!power) return;
    const all = Object.keys(locks).length, open = all - allLocked(board).length, own = state.powers[i], is = open < all ? 'shut' : charged(board) && board.touched ? 'ready' : own.ammo || own.rage || own.turbo ? 'on' : 'fills';
    const says = is === 'shut' ? `${open}/${all}` : is === 'ready' ? 'TAP!' : board.level ? `LEVEL ${board.level}` : '', wide = Math.round((is === 'shut' ? open / all : Math.min(1, board.power / barOf(board))) * 100) + '%';
    if (btn.dataset.now === is + says + wide) return;
    btn.dataset.now = is + says + wide; btn.className = 'power ' + is; btn.querySelector('em').textContent = says; btn.querySelector('i').style.width = wide;
  });
}
// Somebody wants it now: by the button, on the board, or with a key
const tapPower = side => !state.over && !state.paused && state.boards[side].touched && firePower(side, true);
