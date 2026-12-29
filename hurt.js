// WHAT A HIT LOOKS LIKE. Numbers jump out of whoever is hit: the more it hurt, the bigger and the redder. And one sees it afterwards: a soldier has
// cracks, a car or a plane smokes, the wall of a base falls apart. Here is also how big a boss is drawn, and where the shots go that are meant for him.
//
// All this is only the picture. The battle calls seeHit() when somebody loses health, and knows nothing else of it. Nothing here throws dice (Math.random)
// or changes a number of the battle: it goes exactly the same way with this file and without it.
//
//   state.hits   the numbers in the air: x, y where on the picture · sum how much, and how much of it by lucky hits (luck) · born, last when the first and the last hit came · jolt what part of it came with the last one

const ADDS = 0.45, SEEN = 1.1;      // seconds in which more hits on the same spot are added to a number · and after which it is gone
const HEAT = [[0, '#ffffff', '#c9d6ee'], [150, '#fff6b8', '#ffc62e'], [800, '#ffe09a', '#ff8519'], [3000, '#ffc0a6', '#ff3326'], [Infinity, '#ffe0ff', '#c840ff']];      // from how much on it has which colours, above and below. The last ones are for lucky hits
const joltOf = h => h.jolt * Math.exp((h.last - state.time) * 13);
// How big a number is written, and how long it is then
const tallOf = sum => (8 + 3.7 * Math.log10(Math.max(10, sum))) * Math.max(1, Math.min(1.35, view.w / 950)) * view.name / 14;
const longOf = sum => tallOf(sum) * 0.62 * String(Math.round(sum)).length;

// Somebody, or a base, has lost so much. A crowd that is hit in the same place gets one number for all, or nobody could read any of them
function seeHit(who, dmg, lucky) {
  if (!(dmg > 0)) return;      // (just at the edge of a blast)
  const { hits, time } = state, open = h => time - h.born < ADDS;
  if (!who.hit || !open(who.hit)) {
    const [x, y] = spotOf(who);
    who.hit = hits.find(h => open(h) && h.side === who.side && h.wall === !who.def && Math.abs(h.x - x) < (longOf(h.sum) + longOf(dmg)) * 0.7 && Math.abs(h.y - y) < tallOf(h.sum) + tallOf(dmg));
    if (!who.hit) (state.hits = hits.filter(h => time - h.born < SEEN)).push(who.hit = { side: who.side, wall: !who.def, x, y, sum: 0, luck: 0, jolt: 0, born: time, last: time });
  }
  const h = who.hit;
  h.sum += dmg; if (lucky) h.luck += dmg; h.jolt = Math.min(1, joltOf(h) + dmg / h.sum); h.last = time;
}
// Out of his middle: above his head are the names
function spotOf(who) {
  if (!who.def) return [who.side ? W - 43 : 43, GROUND_Y + view.feet * 0.7 - wallOf(who) * 0.62];
  const { x, y, tall } = placeOf(who);
  return [x, y - tall * 0.5];
}

// The ten digits and a ! in one of the colours, painted once, and how wide each is
const DIGIT = 60, SIGNS_OF = '0123456789!', digits = [];
const digitsOf = heat => digits[heat] ??= (() => {
  const el = document.createElement('canvas'), c = el.getContext('2d'), [, light, deep] = HEAT[heat], rim = DIGIT * 0.12, foot = rim + DIGIT * 0.76, font = `900 ${DIGIT}px ${FONT}`, all = [...SIGNS_OF];
  c.font = font;
  const wide = all.map(d => c.measureText(d).width), cell = Math.ceil(Math.max(...wide) + 2 * rim);
  el.width = cell * all.length; el.height = Math.ceil(foot + rim);
  c.font = font; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 2 * rim; c.strokeStyle = '#1a0a24'; c.fillStyle = shades(c, 0, rim, 0, foot, light, deep);
  for (const paint of ['strokeText', 'fillText']) all.forEach((d, i) => c[paint](d, cell * (i + 0.5), foot));
  return { el, wide, cell, high: el.height, foot };
})();
function drawHits() {
  const z = view.name / 14;
  for (const h of state.hits) {
    const age = state.time - h.born, gone = Math.max(0, age - ADDS) / (SEEN - ADDS);
    if (gone >= 1 || h.sum < 0.5) continue;
    const lucky = h.luck > h.sum / 2, text = [...String(Math.round(h.sum)) + (lucky ? '!' : '')].map(sign => SIGNS_OF.indexOf(sign)), { el, wide, cell, high, foot } = digitsOf(lucky ? HEAT.length - 1 : HEAT.filter(([from]) => h.sum >= from).length - 1);
    const tall = tallOf(h.sum) * (lucky ? 1.25 : 1), s = tall * (1 + 0.55 * joltOf(h)) / DIGIT, long = text.reduce((all, d) => all + wide[d], 0) * s;
    let x = Math.max(4 * z, Math.min(W - 4 * z - long, h.x - long / 2));
    const y = h.y - (0.3 * Math.min(1, age / ADDS) + 1.7 * (1 - (1 - gone) ** 3)) * tall - (foot - DIGIT * 0.4) * s;
    ctx.globalAlpha = Math.min(1, (1 - gone) * 2);
    for (const d of text) { ctx.drawImage(el, cell * d, 0, cell, high, x + (wide[d] - cell) / 2 * s, y, cell * s, high * s); x += wide[d] * s; }
  }
  ctx.globalAlpha = 1;
}

// ── The marks it leaves ───────────────────────────────────────────────────────
// None, some, or many
const marksOf = u => (u.hp > u.maxHp * 0.65 ? 0 : u.hp > u.maxHp * 0.3 ? 1 : 2);
const line = (c, color, wide, way) => { c.strokeStyle = color; c.lineWidth = wide; c.stroke(outlines[way] ??= new Path2D(way)); };
// On a soldier, in the measures of his drawing: a ball round 0, -12
const CRACKS = ['M-10.6 -17.6L-6.4 -15.8L-7 -11.6L-2.2 -10L-3.4 -5.6M-7 -11.6L-10.4 -9.4', 'M1 -23.8L-0.6 -19.6L3.6 -17.4L1.8 -13.4M3.6 -17.4L7 -18.4M-8.8 -3.8L-5.6 -4.6L-3.4 -1'];
function cracks(c, marks) {
  c.lineCap = c.lineJoin = 'round';
  for (const way of CRACKS.slice(0, marks)) { line(c, 'rgba(255,255,255,.4)', 2.6, way); line(c, '#1a0a24', 1.5, way); }
}
// Smoke out of a car or a plane, and fire too when it is nearly done for. No particles: every puff is where the clock says. y: its roof
function smoke(u, x, y, s, marks) {
  const many = marks + 2, art = marks > 1 ? cloud('rgba(104,98,114,1)', 'rgba(92,87,104,.8)', 'rgba(92,87,104,0)') : cloud('rgba(222,227,240,.9)', 'rgba(200,206,224,.55)', 'rgba(200,206,224,0)');
  for (let i = 0; i < many; i++) {
    const t = (state.time * 0.7 + i / many + u.sway) % 1;
    blob(art, x - u.facing * (4 + (u.def.isFlying ? 46 : 18) * t) * s + Math.sin(i * 2.3 + u.sway) * 4 * s, y - 46 * t * s, (5 + 13 * t) * s, Math.min(1, t * 7) * (1 - t) * 0.9);
  }
  if (marks > 1) for (const d of [-9, 3]) flame(x + d * s, y + 5 * s, (d < 0 ? 19 : 14) * s, u.sway + d, 0.95);
}
// The wall of a base, between -wide, -tall and 0, 0: first it cracks, then its battlements break off
const wallOf = base => (48 + base.life * 7) * view.wall;      // a taller wall for every life
const RIFTS = [[[-0.24, -1], [-0.3, -0.82], [-0.19, -0.68], [-0.33, -0.5]], [[-1, -0.6], [-0.85, -0.53], [-0.75, -0.64], [-0.56, -0.47], [-0.61, -0.31]], [[-0.68, -1], [-0.6, -0.86], [-0.72, -0.74]], [[0, -0.4], [-0.13, -0.33], [-0.2, -0.18], [-0.37, -0.12]], [[-0.92, 0], [-0.85, -0.17], [-0.7, -0.21]]];
const TEETH = [[1, 1, 1], [1, 1, 1], [1, 0.45, 1], [0.3, 0.45, 0]];
const ruinOf = base => Math.min(3, Math.floor((1 - base.hp / base.maxHp) * 4));      // for every quarter that is gone
function rifts(ruin, wide, tall) {
  for (const way of RIFTS.slice(0, [0, 1, 3, 5][ruin])) for (const [color, w] of [['rgba(255,255,255,.3)', 4], ['#160a1e', 2.4]]) wire(ctx, color, w, ...way.map(([x, y]) => [x * wide, y * tall]));
}

// ── The bosses ────────────────────────────────────────────────────────────────
// A boss is a giant: so many times as big as a common soldier, on the ground and in the air (a helicopter is twice as long as a tank), as far as there is sky
// for his head. He walks behind all the others, who run about before his feet
const BOSS = [3, 2.4], BEHIND = -1;
const giantSize = def => Math.max(1.75, Math.min(BOSS[+!!def.isFlying], view.sky / (def.h * UNIT_SCALE * view.size)));
// Where the feet of somebody are drawn. A boss who flies is that much lower, so that he does not vanish behind the bars; on the ground he stands like everybody
const footOf = u => high(u.y) + (u.def.boss && u.def.isFlying ? Math.min(1, (UNIT_Y - u.y) / HOVER) * (sizeOf(u.def) - 1.75 * view.size) * u.def.h * UNIT_SCALE : 0);
// Where the end of his gun is on the picture. A car or a helicopter says where that is in its drawing (gun), and it leans over with them
function muzzleOf(u) {
  const { x, y, s } = placeOf(u), [gx, gy] = u.def.gun || [24, -u.def.h / 2], mid = pivot(u.def, onWheels(u)), cos = Math.cos(u.tilt), sin = Math.sin(u.tilt), dx = gx * u.facing, dy = gy + mid;
  return [x + (dx * cos - dy * sin) * s, y + (dx * sin + dy * cos - mid) * s];
}
// The bigger he is, the bigger are his shots, and the fire at the end of his gun. A boss has a ball of fire there, an energy cannon (bolt) a blue spark; a gun that fires fast has a small one
const wideOf = u => Math.sqrt(sizeOf(u.def) / view.size) * (u.def.boss && u.def.rate > 5 ? 0.6 : 1);
const glowOf = ({ def }) => (def.bolt ? SPARK : def.boss && FIREBALL);
// The battle knows only one size for all. So a shot is drawn that much higher when it leaves his gun (rise), and not before it is out of it (gun, way) ...
const outOf = u => { if (u.def.isJet || u.def.alwaysAdvance) return {}; const [gun, y] = muzzleOf(u); return { gun, way: u.facing, wide: wideOf(u), rise: high(midY(u)) + row(u.lane) - y }; };
// ... and that much higher when it comes to the middle of somebody
const riseOf = u => (u.def.isJet || u.def.alwaysAdvance ? 0 : high(midY(u)) - footOf(u) + u.def.h * UNIT_SCALE * sizeOf(u.def) / 2);
// He does not go quietly: balls of fire all over him when he falls, and once more when he lies there (b.life: seconds until he is gone)
const FIREBALL = ['#fffbe0', '#ffd257', '#ff8a1f', 'rgba(214,70,10,0)'], SPARK = ['#ffffff', '#b8f0ff', '#3fb0ff', 'rgba(30,90,255,0)'];
function blowUp(b, x, y, tall) {
  for (const from of [4, 2.5]) for (const [late, dx, dy, big] of [[0, 0, 0.5, 1], [0.12, -0.8, 0.35, 0.75], [0.22, 0.75, 0.45, 0.8], [0.34, 0.1, 1, 0.6]]) {
    const t = from - b.life - late;
    if (t >= 0 && t < 0.7) blob(cloud(...FIREBALL), x + dx * tall, y - dy * tall, tall * big * (0.45 + 1.2 * Math.sqrt(t)), 1.2 - t / 0.58);
  }
}
