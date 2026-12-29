// HOW THE UNITS MOVE. Everything on the field has a weight: it takes a moment to get going and to stop, a gun kicks the one who fires it and shoves the
// one it hits, and a blast throws people through the air. The people here are balls: they roll, get up and go on. Who is dead goes on falling as a body.
//
// What a unit wants (walk, stand, shoot) is decided in index.html, and it says there how fast it wants to go: u.want. What becomes of that is reckoned here.
//   u.vx, u.vy   how fast it really goes, in the measures of the field a second · u.tilt, u.spin   how far it leans over, and how fast that changes
//   u.pushed     from which side it was hit last · u.rolls   it was knocked over and rolls · u.steady   seconds in which nothing knocks it over again · u.chute   it hangs on a parachute

const PULL = 300;                                                  // how fast things fall
const HOVER = 72;                                                  // how high the helicopters fly
// How heavy they are. A soldier on foot is 1
const WEIGHT = {
  riot: 1.5, hmg: 1.4, mort: 1.4, gatling: 1.4, atgun: 1.6, railgun: 1.3, aa: 1.4, flak: 1.4, fortifier: 1.4, adaptbot: 1.6,
  scoutbike: 2, fav: 3, acar: 6, truck: 6, supt: 6, artillery: 6, droneswarm: 6, transport: 7, covertruck: 8, soviet: 8, clusterarty: 8, napalm: 8, aps: 8, shieldproj: 8,
  spg: 9, flamethrower: 10, ifv: 11, tank: 14, heavytank: 20, meteor: 20, tankmech: 25,
  minidrone: 0.5, recon: 0.8, lightheli: 3, zero: 3, gunship: 4, ahcp: 5, thcp: 6, fighter: 5, airhangar: 20,
};
const weightOf = type => WEIGHT[type] || 1;
const onWheels = u => !u.def.isFlying && weightOf(u.type) >= 2;
const near = (v, most) => Math.max(-most, Math.min(most, v));
const either = () => (Math.random() < 0.5 ? -1 : 1);
const upright = tilt => tilt - Math.round(tilt / Math.PI / 2) * Math.PI * 2;      // the same without the whole turns
const nudge = (u, by) => { u.vx = near(u.vx + by, u.def.isFlying ? 90 : 60); };      // many hits at once push no further than this

// What a new unit needs for all this
const newBody = () => ({ want: 0, vx: 0, vy: 0, tilt: 0, spin: 0, rolls: false, steady: 0, chute: false, walked: 0, flat: 0, ox: 0, sway: Math.random() * 7 });
const inAir = u => !u.def.isFlying && (u.y < UNIT_Y || u.vy < 0);
const helpless = u => u.rolls || inAir(u);                         // it neither walks nor shoots

// One step for one unit. The planes that fly by themselves (jet, Zero) and the towers are not moved here
function moveBody(u, dt) {
  if (u.def.isTower || u.def.isJet || u.def.alwaysAdvance) return;
  const heavy = weightOf(u.type), wheels = onWheels(u);
  if (u.steady > 0) u.steady -= dt;
  u.flat *= 1 - 9 * dt;
  if (u.def.isFlying) hover(u, dt);
  else if (inAir(u)) {
    if (u.chute) { u.vy += near(36 - u.vy, 200 * dt); u.vx *= 1 - dt; u.tilt = Math.sin(state.time * 2.6 + u.sway) * 0.22; }
    else { u.vy += PULL * dt; u.tilt += u.spin * dt; }
    u.x += u.vx * dt; u.y += u.vy * dt;
    if (u.y >= UNIT_Y) land(u);
  } else if (u.rolls) {
    // A ball on the ground: it rolls until it has lost its speed, and gets up
    u.vx -= near(u.vx, 150 * dt);
    u.x += u.vx * dt; u.spin = u.vx / 9; u.tilt += u.spin * dt;
    if (Math.abs(u.vx) < 10) { u.rolls = false; u.steady = 2.5; u.tilt = upright(u.tilt); }
  } else {
    // Feet or wheels bring it to the speed it wants, the heavy ones slowly. Wheels: the nose goes up when it starts and down when it stops
    const push = near(u.want - u.vx, (wheels ? 95 / Math.sqrt(heavy) : 170) * dt);
    u.vx += push; u.x += u.vx * dt; u.walked += Math.abs(u.vx) * dt;
    const lean = wheels ? 0 : near(u.vx * 0.005, 0.12);
    u.spin += (wheels ? -push * 0.05 : push * 0.02) + (-(u.tilt - lean) * (wheels ? 80 : 120) - u.spin * (wheels ? 7 : 13)) * dt;
    u.tilt += u.spin * dt;
  }
  u.x = Math.max(12, Math.min(W - 12, u.x));
}
function land(u) {
  const hard = u.vy; u.y = UNIT_Y; u.tilt = upright(u.tilt);
  if (hard > 70) puff(u.x, 2);
  if (Math.abs(u.tilt) > 1 && !onWheels(u)) u.rolls = true;          // not on its feet
  if (u.rolls && hard > 60) { u.vy = -hard * 0.32; u.vx *= 0.75; u.spin = u.vx / 9 + (Math.random() - 0.5) * 4; return; }      // it bounces
  u.vy = 0; u.flat = Math.min(0.4, hard / 350); u.chute = false;
  if (onWheels(u)) { u.rolls = false; u.steady = 1.5; u.spin += (Math.random() - 0.5) * 3; }
}
// Helicopters and drones: they lean into the way they go, sway a little, and climb from the ground when they are new
function hover(u, dt) {
  const quick = weightOf(u.type) < 1, push = near(u.want - u.vx, (quick ? 150 : 40) * dt), height = UNIT_Y - HOVER + (u.lane - 1.5) * 8 + Math.sin(state.time * 1.5 + u.sway) * 1.8;      // (each row at its own height)
  u.vx += push; u.vy += near(near((height - u.y) * 1.8, 44) - u.vy, (quick ? 200 : 80) * dt);
  u.x += u.vx * dt; u.y = Math.min(UNIT_Y - 4, u.y + u.vy * dt);
  const lean = near(u.vx * (quick ? 0.003 : 0.0055) + push / dt * (quick ? 0.0012 : 0.0045), 0.3);
  u.spin += ((lean - u.tilt) * 34 - u.spin * 8) * dt;
  u.tilt += u.spin * dt;
}

// A blast at x, y: at is 1 in its middle and 0 at its edge. People fly, light cars hop, a tank only shakes
function shove(u, x, at, dmg) {
  if (u.def.isTower || u.def.isJet || u.def.alwaysAdvance || !(at > 0)) return;
  const away = u.pushed = Math.sign(u.x - x) || either(), power = (55 + Math.min(dmg, 500) * 0.4) * at / weightOf(u.type) ** 0.8;
  if (u.def.isFlying) { nudge(u, away * power * 0.3); u.vy = near(u.vy - power * 0.25, 90); u.spin = near(u.spin + away * power * 0.025, 3); return; }
  if (u.chute || u.steady > 0 && u.hp > 0 || power < 42) { u.spin = near(u.spin + away * Math.min(2.5, power * 0.035), 9); if (!helpless(u)) nudge(u, away * Math.min(20, power * 0.3)); return; }
  const most = u.hp > 0 ? 1 : 1.7;                                 // who lives does not fly as far
  u.vx = near(u.vx + away * power * (0.3 + Math.random() * 0.25), 60 * most);
  u.vy = Math.max(-115 * most, -power * (0.6 + Math.random() * 0.25));
  u.rolls = !onWheels(u);
  u.spin = u.rolls ? away * (4 + Math.random() * 6) : away * (0.6 + Math.random());
}
// A bullet that comes from one side (way: 1 from the left, -1 from the right)
function struck(u, way, dmg) {
  if (u.def.isTower || u.def.isJet || u.def.alwaysAdvance) return;
  const light = weightOf(u.type) ** 0.8, hard = dmg / light;
  u.pushed = way; u.spin = near(u.spin + way * Math.min(2.4, hard * 0.022), u.def.isFlying ? 3 : 9);
  if (helpless(u)) return;
  if (hard > 240 && !(u.steady > 0) && !u.def.isFlying) { u.vx = way * 30; u.vy = -42; u.rolls = !onWheels(u); return; }      // bowled over
  nudge(u, way * Math.min(26, hard * 0.11));
}
// The kick of a gun
function kick(u, dmg) {
  if (u.def.isTower || helpless(u)) return;
  const hard = Math.min(120, dmg) / weightOf(u.type) ** 0.8;
  u.vx -= u.facing * hard * 0.12; u.spin -= u.facing * Math.min(onWheels(u) ? 1.4 : 2, hard * (dmg > 90 && onWheels(u) ? 0.06 : 0.018));      // (a big gun rocks the whole car)
}

// ── The dead ──────────────────────────────────────────────────────────────────
// They fall, bounce, roll and lie there for a while: state.bodies. A car or a helicopter is a burnt wreck, with pieces flying off it
const MOST_BODIES = 70;
function fallen(u) {
  if (u.def.isTower || u.crashed) return;
  const { bodies } = state, man = !u.def.isFlying && !onWheels(u), heavy = weightOf(u.type), back = u.pushed || -u.facing;
  if (bodies.length >= MOST_BODIES) { const old = bodies.find(b => b.life > 0.4); if (old) old.life = 0.4; }      // too many: the oldest goes
  if (bodies.length >= MOST_BODIES * 1.5) return;
  const body = { type: u.type, side: u.side, def: u.def, facing: u.facing, lane: u.lane, ox: u.ox, x: u.x, y: u.y, vx: u.vx, vy: u.vy, tilt: u.tilt, spin: u.spin, man, heavy, air: u.def.isFlying, life: man ? 2.8 : 4 };
  if (man) {
    if (!helpless(u)) { body.vx = back * (22 + Math.random() * 30) + u.vx * 0.4; body.vy = -40 - Math.random() * 45; }
    body.spin = Math.sign(body.vx || back) * (5 + Math.random() * 6);
  } else {
    spawnExplosion(u.x, midY(u)); bits(u, 5);
    if (!u.def.isFlying) { body.vy = Math.min(u.vy, 0) - (75 + Math.random() * 45) / heavy ** 0.25; body.spin = either() * (0.4 + Math.random() * 0.7); }
    else body.spin = either() * (heavy < 1 ? 9 : 1.6 + Math.random() * 1.4);
    if (u.def.alwaysAdvance) Object.assign(body, { vx: u.facing * 60, vy: 20, tilt: u.diveAngle * u.facing });      // (a plane goes on the way it flew)
  }
  bodies.push(body);
}
function moveBodies(dt) {
  for (const b of state.bodies) {
    b.life -= dt;
    if (b.y < UNIT_Y || b.vy < 0) {
      b.vy += PULL * (b.air ? 0.55 : 1) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.tilt += b.spin * dt;
      if (b.y >= UNIT_Y) {
        const hard = b.vy; b.y = UNIT_Y;
        if (b.air) { b.air = false; b.life = 2.5; spawnExplosion(b.x, UNIT_Y - 4); bits(b, 4); b.vx *= 0.4; b.vy = -hard * 0.2; b.spin = 0; b.tilt = near(upright(b.tilt), 0.5); }
        else if (hard > 55) { puff(b.x, b.man ? 2 : 4); b.vy = -hard * (b.man ? 0.38 : 0.2); b.vx *= 0.8; if (!b.man) b.spin *= -0.5; }
        else b.vy = 0;
      }
    } else {
      b.vx -= near(b.vx, (b.man ? 60 : 160) * dt); b.x += b.vx * dt;
      if (b.man) b.tilt += b.vx / 9 * dt; else { b.spin = 0; b.tilt -= near(b.tilt - near(b.tilt, 0.09), 1.5 * dt); }
    }
    if (!b.man && state.particles.length < 900 && Math.random() < (b.air ? 0.5 : 0.12) * Math.min(1, b.life)) state.particles.push({ type: 'smoke', x: b.x + (Math.random() - 0.5) * 8, y: b.y - 8, vx: (Math.random() - 0.5) * 6, vy: -14, life: 1.1, maxLife: 1.1, size: 5 });
  }
  state.bodies = state.bodies.filter(b => b.life > 0);
}
// Pieces of a car, and dust where something hits the ground
function bits(u, many) {
  if (state.particles.length > 900) return;
  for (let i = 0; i < many; i++) state.particles.push({ type: 'bit', x: u.x, y: u.y - 8, vx: (Math.random() - 0.5) * 150, vy: -50 - Math.random() * 110, tilt: Math.random() * 6, spin: (Math.random() - 0.5) * 22, wide: 2 + Math.random() * 4, high: 1.5 + Math.random() * 2, lane: u.lane, life: 1.7, maxLife: 1.7, color: ['#2b2f38', '#4a505c', u.side ? '#8c2a22' : '#23508c'][i % 3] });
}
function puff(x, many) {
  if (state.particles.length > 900) return;
  for (let i = 0; i < many; i++) state.particles.push({ type: 'dust', x: x + (Math.random() - 0.5) * 10, y: UNIT_Y - 1, vx: (Math.random() - 0.5) * 34, vy: -8 - Math.random() * 10, life: 0.5, maxLife: 0.5, size: 2.5 + Math.random() * 2 });
}

// ── How it looks ──────────────────────────────────────────────────────────────
// Nobody stands inside another: who is in the same row makes a little room, and a boss more. This is only the picture; the battle reckons with u.x
const ROOM = 17, GIANT_ROOM = 40;
function makeRoom() {
  const rows = Array.from({ length: LANES + 2 }, () => []);      // the last two: in the air, and the bosses behind all the others
  for (const u of state.units) if (!u.def.isTower && !u.def.isJet && !u.def.alwaysAdvance) rows[u.def.isFlying ? LANES : u.lane === BEHIND ? LANES + 1 : u.lane].push(u);
  for (const units of rows) {
    units.sort((a, b) => a.x + a.ox - b.x - b.ox);
    for (let i = 1; i < units.length; i++) {
      const a = units[i - 1], b = units[i], lacks = (halfOf(a) + halfOf(b)) * view.size - (b.x + b.ox - a.x - a.ox);
      if (lacks > 0) { const way = Math.min(lacks / 2, 0.7); a.ox -= way; b.ox += way; }
    }
    for (const u of units) u.ox = near(u.ox * 0.985, u.def.boss ? GIANT_ROOM : ROOM);
  }
}
const halfOf = u => (u.def.isFlying ? (weightOf(u.type) < 1 ? 4 : 12) : onWheels(u) ? 9 : 5) * (u.def.boss ? giantSize(u.def) * 0.8 : 1);
// A step lifts who walks, a bump in the ground shakes who drives: [how high, how far it leans]
function gait(u) {
  if (u.def.isFlying || Math.abs(u.vx) < 3 || helpless(u)) return [0, 0];
  return onWheels(u) ? [(Math.sin(u.walked * 0.6) + Math.sin(u.walked * 0.23 + 1)) * 0.5, 0] : [Math.abs(Math.sin(u.walked * 0.4)) * 2.6, Math.sin(u.walked * 0.4) * 0.09];
}
// The place in its drawing round which it turns
const pivot = (def, wheels) => (def.isFlying ? def.h * 0.55 : wheels ? 3 : BR);
// The dead as pictures: a car is burnt, a soldier in the shade
let shadesOf = {};
function shadeOf(b) {
  return shadesOf[b.type + b.side] ??= (() => {
    const z = Math.min(4, Math.max(1, view.k * view.sharp * sizeOf(b.def) * UNIT_SCALE)), R = b.def.isBoss ? 110 : 62, el = document.createElement('canvas'), c = el.getContext('2d');
    el.width = el.height = Math.ceil(2 * R * z); el.R = R;
    c.scale(z, z); c.translate(R, R);
    b.def.draw(c, spawnUnit(b.side, b.type));
    c.globalCompositeOperation = 'source-atop'; c.fillStyle = b.man ? 'rgba(8,10,30,.4)' : 'rgba(17,15,20,.76)'; c.fillRect(-R, -R, 2 * R, 2 * R);
    return el;
  })();
}
function drawBody(b) {
  const art = shadeOf(b), size = sizeOf(b.def), s = UNIT_SCALE * size, mid = pivot(b.def, !b.man) * s, wide = 2 * art.R * s;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.globalAlpha = Math.min(1, b.life * 1.6);
  ctx.beginPath(); ctx.ellipse(b.x + b.ox, high(UNIT_Y) + row(b.lane) + 1, (b.man ? 7 : 11) * size, 2.5 * size, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(b.x + b.ox, footOf(b) + row(b.lane) - mid); ctx.rotate(b.tilt); ctx.scale(b.facing, 1);
  ctx.drawImage(art, -wide / 2, mid - wide / 2, wide, wide);
  ctx.restore();
  ctx.globalAlpha = 1;
  if (b.def.boss) blowUp(b, b.x + b.ox, footOf(b) + row(b.lane), b.def.h * s);
}
// Who jumps out of a helicopter hangs on this
function drawChute(u, size) {
  const r = 15 * size * UNIT_SCALE * 1.5, up = 44 * size * UNIT_SCALE;
  ctx.strokeStyle = 'rgba(230,236,255,.7)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); for (const x of [-1, -0.4, 0.4, 1]) { ctx.moveTo(0, -BR * size * UNIT_SCALE); ctx.lineTo(x * r, -up); } ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f4f7ff' : u.side ? '#e2483c' : '#2f86e6';
    ctx.beginPath(); ctx.moveTo(-r + i * r / 2, -up); ctx.quadraticCurveTo(-r * 0.62 + i * r * 0.42, -up - r * 1.25, 0, -up - r * 0.95); ctx.quadraticCurveTo(-r * 0.2 + i * r * 0.42, -up - r * 1.1, -r + (i + 1) * r / 2, -up); ctx.fill();
  }
}
