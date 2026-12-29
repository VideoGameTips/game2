// THE BALL BOARD. Every soldier comes out of it. Each side has one. From top to bottom:
//
//   three sections  SPLIT: the ball goes back up as two · SPAWN: it falls on to the soldiers · DEV: it becomes a point, and points open locks
//   the factions    which of the nine. From there the ball jumps down into the box of that faction
//   the boxes       a cup for each soldier: it takes as many balls as he is worth, and when it is full he walks out. The strong ones are locked at
//                   first: a ball jumps off their lid and into a cup that is open
//
// In a faction war each side has one faction only: SPAWN leads straight into its one big box with nine cups. And when all its locks are open, DEV becomes
// POWER: the balls that fall through it bring soldiers as well, and each of them fills a bar. A full bar lets the power of the faction loose (power.js).
// The pins go to and fro and kick the balls away, and the bumpers throw them right across the board: nobody can say for sure where one will end.
// Both sides get balls at the same pace: slowly at first, then faster and faster. Whoever plays keeps up to RACK of them, says where each one falls,
// and which locks to open; the other side does all that at random.
// The board is reckoned in measures of its own, 100 across and TALL down, in the steps of the battle: it is the same board on every screen.
// Here is how the balls fall (boardStep) and how it looks (drawBoards). What a soldier is and does is in index.html.

// Six soldiers in each faction, in the order they stand in its box: the strong ones, that are locked, on the right.
const FACTIONS = {
  Troops: ['autorifle', 'pistol', 'riot', 'shotgun', 'grenadier', 'ar'],
  Elite: ['dmr', 'netlauncher', 'sfor', 'sniper', 'railgun', 'sniperelite'],
  Energy: ['energypistol', 'shockwave', 'empt', 'energyrifle', 'overcharger', 'adaptbot'],
  Heavy: ['hmg', 'atgun', 'javelin', 'gatling', 'mort', 'rpg'],
  Tanks: ['scoutbike', 'fav', 'acar', 'ifv', 'flamethrower', 'tank'],
  Guns: ['clusterarty', 'spg', 'flak', 'soviet', 'artillery', 'napalm'],
  Planes: ['gunship', 'lightheli', 'recon', 'fighter', 'zero', 'ahcp'],
  Trucks: ['covertruck', 'truck', 'supt', 'transport', 'thcp', 'droneswarm'],
  Helpers: ['ceng', 'medic', 'aa', 'fortifier', 'aps', 'shieldproj'],
};
const FACTION = Object.keys(FACTIONS), HUES = [212, 262, 186, 28, 95, 0, 205, 46, 330];                // a colour for each of them

// How many balls the cup of each unit takes. A full cup sends out one of them, never more. The stronger, the harder to get: the ordinary soldiers one
// ball (they are not here), what drives and flies two, and so on up to fifteen. How strong they are was measured, not guessed: thousands of battles between
// armies drawn at random, and what each kind added to its side
const PRICE = {
  scoutbike: 2, fav: 2, acar: 2, clusterarty: 2, spg: 2, soviet: 2, covertruck: 2, truck: 2, supt: 2, aps: 2, shieldproj: 2, gunship: 2, lightheli: 2, recon: 2, fighter: 2, adaptbot: 2,
  ar: 4, sfor: 4, sniper: 4, javelin: 4, gatling: 4, mort: 4, artillery: 4, zero: 4, ifv: 4, flamethrower: 4,
  tank: 5,
  railgun: 6, sniperelite: 6, rpg: 6, napalm: 6,
  transport: 10, ahcp: 12, thcp: 12, droneswarm: 15,
};
// The grade, from D to S
const gradeOf = balls => balls >= 10 ? 'S' : balls >= 6 ? 'A' : balls >= 4 ? 'B' : balls >= 2 ? 'C' : 'D';
// Locked when a battle begins, and how many points of DEV it takes to open: all from grade B up, the thick armour, and the best of every other box
const LOCKS = {
  ar: 3, sfor: 3, sniper: 3, adaptbot: 3, javelin: 3, gatling: 3, mort: 3, ifv: 3, artillery: 3, fighter: 3, zero: 3, shieldproj: 3,
  railgun: 6, sniperelite: 6, rpg: 6, flamethrower: 6, tank: 6, napalm: 6,
  ahcp: 10, transport: 10, thcp: 10, droneswarm: 10,
};
const BALL = 1.3, PIN = 0.9, BUMPER = 2.5, FALL = 95, BOUNCE = 0.3, KICK = 24, ASIDE = 1.8, TIRES = 0.9;
const START = 2, RACK = 10, SLOWEST = 3, FASTEST = 0.6, SPEEDS_UP = 240;       // seconds from ball to ball: at first, and after four minutes
const pace = time => SLOWEST * (FASTEST / SLOWEST) ** Math.min(1, time / SPEEDS_UP);
const MANY = 40;                                                               // with so many balls on one board, SPLIT lets the next one through as it is
// The sections of floor 1: from where to where
const FIRST = [['SPLIT', 0, 28], ['SPAWN', 28, 72], ['DEV', 72, 100]], LAST = FIRST.length - 1;
// What a section is. When there is nothing left to open, DEV is one more SPAWN, and in a faction war it fills the bar of the power as well
const sectionOf = (board, slot) => FIRST[slot][0] !== 'DEV' || allLocked(board).length ? FIRST[slot][0] : board.deck.power ? 'POWER' : 'SPAWN';
// How many balls the bar takes. Where every bar is a level that stays, the next one is longer
const barOf = ({ deck: { power }, level }) => (power.bar || BAR) * (power.passive ? level + 1 : 1), charged = board => board.power >= barOf(board);
// A row of pins: how deep it is, how thick and how far apart they are and where the first one stands; how far they go to each side, and in how many
// seconds there and back. Bumpers throw a ball right across the board
const pinRow = (y, size, from, apart, to, sway = 0, secs = 1) => ({ y, size, sway, secs, pins: Array.from({ length: Math.ceil((to - from) / apart - 1e-6) }, (_, i) => from + i * apart) });
const swayed = (row, time) => row.sway * Math.sin(time / row.secs * 2 * Math.PI);
// A floor: its walls, its rows of pins, and how deep its slots begin
const APART = 100 / 12, small = (y, shift, secs) => pinRow(y, PIN, -APART * (1 + shift), APART, 109, APART / 2, secs);
const FLOORS = [
  { top: 3.5, lid: 1.4, left: 0, right: 100, slots: 20.6, rows: [small(7.2, 0, 3.1), pinRow(11.9, BUMPER, 10, 20, 100, 7.2, 4.7), small(16.6, 0.5, -3.7), pinRow(19.7, 0.55, 28, 44, 100)] },
  { top: 26, lid: 26, left: 0, right: 100, slots: 32.6, rows: [small(29.4, 0, 3.3)] },
];
// A box and its cups, reckoned from its own corner. at: where they stand on the board
const boxOf = (wide, high, cups, wall, slots, rows, at) => ({ wide, high, cups, wall, cup: (wide - 2 * wall) / cups, at, floor: { top: 0, lid: 0, left: wall, right: wide - wall, slots, rows } });
const NINE = boxOf(100 / 3, 12.6, 6, 0.5, 4.4, [], f => [Math.floor(f / 3) * NINE.wide, 37.6 + f % 3 * (NINE.high + 0.6)]);      // three below each other, under the three factions that lead there
NINE.floor.rows.push(pinRow(4, 0.55, NINE.wall + NINE.cup, NINE.cup, NINE.wide - NINE.cup / 2));
const ONE = boxOf(100, 50.4, 9, 1, 13, [small(3.8, 0, 3.3), small(8.4, 0.5, -3.9)], () => [0, 26.6]);
// What is on a board: its boxes, how many balls each cup takes, and how many points the lock of those that are locked
const ALL = { name: 'BIG BATTLE', shape: NINE, boxes: FACTION.map((name, i) => ({ name, hue: HUES[i], keys: FACTIONS[name] })), price: Object.fromEntries(Object.values(FACTIONS).flat().map(key => [key, PRICE[key] || 1])), locks: LOCKS };

// A faction war: each side has one of these factions, and only its nine. Together they are all the units there are. The further to the right, the
// stronger, and the last is the boss: how many balls a cup takes (LADDER) and how many points its lock (TOLL) hangs on its place alone. For each unit:
// how many times as strong as usual, and whether it shoots at what flies as well.
// Measured in thousands of whole battles: what a cup is worth to its side. All nine are worth about the same, so one who takes ten balls does ten times as much
const LADDER = [1, 1, 2, 3, 4, 6, 8, 10, 15], TOLL = [0, 0, 0, 3, 4, 5, 7, 10, 15];
// The power of each faction, and what it does, as it is told to whoever picks one. It is for one's own side only, and a little of it stays every time (gains). How it works: power.js. bar: it takes so many balls, if not as many as the others. passive: nothing to tap, it comes by itself and stays
const BAR = 50, POWERS = {
  Iron: { name: 'BOOST', bar: 75, does: 'Every unit turns into the next, stronger one.', gains: 'Each time: 2% more health, for good.' },
  Shadow: { name: 'AIRDROP', does: 'A plane flies over, and 10 special forces come down on parachutes.', gains: 'Each time: 1% more critical hits, for good.' },
  Volt: { name: 'TURBO', does: 'For 10 seconds your units walk and shoot four times as fast.', gains: 'Each time: 2% faster, for good.' },
  Fire: { name: 'RAGE', does: 'For 12 seconds your units hit three times as hard.', gains: 'Each time: 1% harder, for good.' },
  Sky: { name: 'RESUPPLY', does: '15 seconds of double fire, and 4 soldiers jump out of every truck.', gains: 'Each time: units heal a bit faster, for good.' },
  Thunder: { name: 'UPGRADE', does: 'Nothing to tap: every full bar makes your units hit 5% harder and live 5% longer, for good.', passive: true },
};
const WAR = Object.entries({
  Iron: [212, { pistol: [4.25], riot: [4.55], shotgun: [8.06], covertruck: [10.1], acar: [12.1], rpg: [1.46, true], ifv: [16.1], lightheli: [9.86], tank: [24.8] }],
  Shadow: [265, { dmr: [4.93], netlauncher: [4.93], scoutbike: [8.78], sfor: [6.17], sniper: [1.18, true], fav: [14.2], transport: [3.84], sniperelite: [2.44, true], thcp: [14.2] }],
  Volt: [184, { energypistol: [2.75], empt: [3.19], energyrifle: [3.43], shockwave: [8.71], recon: [3.34], adaptbot: [10.9], shieldproj: [8.38], railgun: [3.64], droneswarm: [4.94] }],
  Fire: [14, { grenadier: [2.32], ceng: [1.96], overcharger: [4.25, true], ar: [3.38], clusterarty: [3.08], gatling: [3.08, true], flamethrower: [7.95], zero: [4.99], napalm: [11.1] }],
  Sky: [198, { autorifle: [3.67], medic: [1.42], aa: [0.989, true], truck: [1.86], flak: [0.875, true], supt: [10.1], javelin: [4.48], fighter: [8.66], ahcp: [2.82] }],
  Thunder: [44, { hmg: [4.17, true], fortifier: [2.2], mort: [0.523], atgun: [2.92], aps: [7.63], spg: [4.82], gunship: [5.84], artillery: [2.03], soviet: [11] }],
}).map(([name, [hue, units]]) => {
  const keys = Object.keys(units);
  return { name, shape: ONE, boxes: [{ name, hue, keys }], price: Object.fromEntries(keys.map((key, i) => [key, LADDER[i]])), locks: Object.fromEntries(keys.map((key, i) => [key, TOLL[i]]).filter(([, points]) => points)), how: units, boss: keys[8], power: POWERS[name] };
});

// Some beat some others although both are as strong, because of what they are: planes beat who hardly shoots at planes. A long battle makes a sure win of
// that, so it is made up for. Who against whom, and how many times as strong he is then; the other one is as much weaker. Measured like the rest
const EDGE = {
  'Iron Sky': 1.093, 'Shadow Thunder': 1.092, 'Thunder Sky': 1.091, 'Fire Thunder': 1.09, 'Sky Volt': 1.072, 'Thunder Iron': 1.065, 'Shadow Iron': 1.054,
  'Volt Fire': 1.047, 'Sky Fire': 1.042, 'Iron Fire': 1.041, 'Sky Shadow': 1.033, 'Volt Shadow': 1.031, 'Shadow Fire': 1.026, 'Volt Thunder': 1.016,
};
const edgeOf = ([left, right], side) => { const [me, foe] = side ? [right.name, left.name] : [left.name, right.name]; return EDGE[`${me} ${foe}`] || 1 / (EDGE[`${foe} ${me}`] || 1); };

const locked = (board, key) => key in board.deck.locks && !board.open[key];
const allLocked = board => Object.keys(board.deck.locks).filter(key => !board.open[key]);
const floorOf = (board, ball) => ball.floor === 2 ? board.deck.shape.floor : FLOORS[ball.floor];

function newBoard(side, deck = ALL) {
  return { side, deck, rack: START, next: SLOWEST, every: SLOWEST, aim: 50, touched: false, balls: [], cups: {}, dev: 0, open: {}, wants: null, waits: 0, chose: false, power: 0, level: 0, full: 0, fired: false, shows: [], news: [] };
}
// A ball of this side falls at x (0 to 100). byHand: somebody plays this side from now on, and has a few balls to begin with
function dropBall(board, x, byHand = false) {
  if (byHand && !board.touched) { board.touched = true; board.rack = Math.max(board.rack, START); }
  if (board.rack < 1) return false;
  board.rack--;
  board.balls.push(newBall(Math.max(4, Math.min(96, x + (Math.random() - 0.5) * 4)), 2, 0));      // (no hand is that steady)
  return true;
}
const newBall = (x, y, floor) => ({ x, y, vx: (Math.random() - 0.5) * 6, vy: 0, floor });
// It leaves the pins for a moment and flies to x, y of another floor, or of the same box
const fly = (ball, x, y, floor, secs) => Object.assign(ball, { from: [ball.x, ball.y, ball.floor], to: [x, y], floor, flies: secs, flight: secs });

// Points open a lock: from now on balls fall into that cup
function openLock(board, key) {
  const { boxes, locks } = board.deck, box = boxes.findIndex(({ keys }) => keys.includes(key));
  if (!locked(board, key) || board.dev < locks[key]) return false;
  board.dev -= locks[key]; board.open[key] = true; board.wants = null; board.waits = 0;
  if (!allLocked(board).length) { if (board.deck.power) board.power = Math.min(barOf(board), barOf(board) / 2 + board.dev); board.dev = 0; }      // the first bar is half full already, and the points that are left go in as well
  board.news.push({ box, slot: boxes[box].keys.indexOf(key), key, opened: true, left: 1.6 });
  return true;
}
// Nobody plays this side: it makes up its mind which lock to open next, rather one of the cheaper ones, and saves for it.
// The same for somebody who plays, but has never opened a lock: after some seconds he sees how it goes.
function develop(board, dt) {
  const shut = allLocked(board), { locks } = board.deck;
  if (!shut.length) return;
  if (board.touched) {
    const least = Math.min(...shut.map(key => locks[key]));
    if (board.chose || board.dev < least || (board.waits += dt) < 12) return;
    openLock(board, shut.find(key => locks[key] === least));
    return;
  }
  const one = () => shut[Math.floor(Math.random() * shut.length)], [a, b] = [one(), one()];
  board.wants ??= locks[a] < locks[b] ? a : b;
  openLock(board, board.wants);
}

// One step of the board. out(key, ...): one of them walks out, and in a faction war how many times as strong he is, and if he shoots at what flies.
// shut: no balls come in for now, those on the board go on falling.
function boardStep(board, dt, time, out, shut = false) {
  // Balls come in. Nobody plays this side, or its rack is full: one falls by itself.
  if (!shut) board.next -= dt;
  if (board.next <= 0) {
    board.next += board.every = pace(time);
    if (board.rack < RACK) board.rack++; else dropBall(board, 5 + Math.random() * 90), board.rack++;
  }
  if (!shut && !board.touched && board.rack >= 1) dropBall(board, 5 + Math.random() * 90);
  develop(board, dt);
  for (const list of [board.shows, board.news]) for (let i = list.length; i--;) if ((list[i].left -= dt) <= 0) list.splice(i, 1);

  for (const ball of board.balls) if (ball.flies > 0) {
    if ((ball.flies -= dt) <= 0) Object.assign(ball, { flies: 0, x: ball.to[0], y: ball.to[1], vx: (Math.random() - 0.5) * 10, vy: 0 });
  } else for (let i = 0; i < 2 && !ball.flies && !ball.gone; i++) fall(board, ball, dt / 2, out, time);
  board.balls = board.balls.filter(ball => !ball.gone);
}
function fall(board, ball, dt, out, time) {
  const floor = floorOf(board, ball), before = ball.y, left = floor.left + BALL, right = floor.right - BALL;
  ball.vy += FALL * dt;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.x < left) { ball.x = left; ball.vx = Math.abs(ball.vx) * 0.6; } else if (ball.x > right) { ball.x = right; ball.vx = -Math.abs(ball.vx) * 0.6; }
  if (ball.y < floor.lid && ball.vy < 0) { ball.y = floor.lid; ball.vy *= -0.4; }
  floor.rows.forEach((row, n) => {
    const touch = BALL + row.size;
    if (ball.flies || Math.abs(ball.y - row.y) >= touch) return;
    const away = swayed(row, time), pushes = (away - swayed(row, time - dt)) / dt;
    row.pins.forEach((at, i) => {
      const x = at + away, dx = ball.x - x, dy = ball.y - row.y, d = Math.hypot(dx, dy) || 0.01;
      if (d >= touch || ball.flies) return;
      if (row.size === BUMPER && (ball.flung || 0) < 3) return fling(board, ball, n, i, dx);
      const nx = dx / d, ny = dy / d, into = (ball.vx - pushes) * nx + ball.vy * ny;
      ball.x = x + nx * touch; ball.y = row.y + ny * touch;
      if (into >= 0) return;
      // It bounces. (No ball stands still on a pin.) A pin that moves kicks it away as well, more to the side than up, and each time a little less
      const kick = row.sway ? KICK * (0.3 + 0.7 * Math.random()) * TIRES ** (ball.kicks = (ball.kicks || 0) + 1) : 0;
      ball.vx += (1 + BOUNCE) * -into * nx + kick * nx * ASIDE + (Math.random() - 0.5) * 7; ball.vy += (1 + BOUNCE) * -into * ny + kick * ny;
      if (row.sway && into < -4) board.shows.push({ floor: ball.floor, row: n, pin: i, left: 0.2 });
    });
  });

  if (ball.flies) return;
  if (ball.floor === 2) return inBox(board, ball, floor, before, out);
  if (!(before < floor.slots && ball.y >= floor.slots)) return;
  if (ball.floor === 1) {
    const slot = Math.min(FACTION.length - 1, Math.floor(ball.x / 100 * FACTION.length));
    board.shows.push({ floor: 1, slot, left: 0.35 });
    ball.box = slot;
    fly(ball, inside(NINE.floor, Math.random()), 0, 2, 0.4 + slot % 3 * 0.08);
    return;
  }
  // Floor 1: one of the three sections
  const slot = FIRST.findIndex(([, , to]) => ball.x < to), [, from, to] = FIRST[slot], what = sectionOf(board, slot);
  board.shows.push({ floor: 0, slot, left: 0.35 });
  if (what === 'POWER' && !charged(board)) board.power++;
  if (what === 'DEV') { board.dev++; ball.gone = true; }
  else if (what === 'SPLIT' && board.balls.length < MANY) {
    const twin = { ...ball };
    for (const one of [ball, twin]) one.kicks = one.flung = 0, fly(one, 8 + Math.random() * 84, floor.top + 1, 0, 0.45);
    board.balls.push(twin);
  } else {      // from the section it spreads over all that is below
    const x = (ball.x - from) / (to - from);
    if (board.deck.boxes.length > 1) fly(ball, inside(FLOORS[1], x), FLOORS[1].top, 1, 0.3);
    else { ball.box = 0; fly(ball, inside(board.deck.shape.floor, x), 0, 2, 0.3); }
  }
}
const inside = (floor, x) => floor.left + BALL + x * (floor.right - floor.left - 2 * BALL);      // a place in it, x from 0 to 1
// A bumper throws it far away, to the side on which it was hit
function fling(board, ball, row, pin, dx) {
  const room = dx > 0 ? 96 - ball.x : ball.x - 4, way = (room > 12 ? 1 : -1) * (dx > 0 ? 1 : -1), most = way > 0 ? 96 - ball.x : ball.x - 4;
  board.shows.push({ floor: 0, row, pin, left: 0.3 }); ball.flung = (ball.flung || 0) + 1;
  fly(ball, ball.x + way * (8 + Math.random() * (most - 8)), FLOORS[0].top, 0, 0.5);
}
// In the box of a faction it comes to a cup
function inBox(board, ball, floor, before, out) {
  const { shape, boxes, price, how } = board.deck, { keys } = boxes[ball.box], slot = Math.max(0, Math.min(shape.cups - 1, Math.floor((ball.x - shape.wall) / shape.cup))), key = keys[slot];
  if (locked(board, key)) {      // a lid: it jumps off it
    if (ball.y < floor.slots - BALL) return;
    const open = keys.map((_, n) => n).filter(n => !locked(board, keys[n])), to = open[Math.floor(Math.random() * open.length)];
    board.shows.push({ floor: 2, box: ball.box, slot, left: 0.35 });
    fly(ball, shape.wall + (to + 0.5) * shape.cup, floor.slots - 1, 2, 0.26 + 0.04 * Math.abs(to - slot));
    return;
  }
  if (!(before < floor.slots && ball.y >= floor.slots)) return;
  ball.gone = true;
  board.cups[key] = (board.cups[key] || 0) + 1;
  board.shows.push({ floor: 2, box: ball.box, slot, left: 0.35 });
  if (board.cups[key] < price[key]) return;
  board.cups[key] = 0;
  board.news.push({ box: ball.box, slot, key, left: 1.3 });
  out(key, ...(how?.[key] || []));
}

// ── How it looks ──────────────────────────────────────────────────────────────
// Both boards side by side where there is room, otherwise only the one of your side. The strip above them, as high as the bar of
// the site that lies over it at first, shows the balls that are kept.
const STRIP = 50, TALL = 77.4, DEEP = 5;                               // DEEP: how high a section is
const COLORS = { SPLIT: ['#ffe07a', '#e99a12', '#3a2400'], SPAWN: ['#43c981', '#14703e', '#fff'], DEV: ['#a487ff', '#5a31cf', '#fff'], POWER: ['#7c1546', '#470a2b', '#fff'] };
const boards = { canvas: document.getElementById('board'), w: 0, h: 0, sharp: 1, s: 1, at: [], art: {}, ball: [], aims: [null, null], levels: [{}, {}], over: null };
const bctx = boards.canvas.getContext('2d');
function fitBoards() {
  const { canvas } = boards, w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const two = w >= 700, middle = two && w >= 900 ? 160 : 0, wide = two ? (w - middle) / 2 : w, sharp = Math.min(2, devicePixelRatio || 1, Math.sqrt(4e6 / (w * h)));
  const s = Math.min((h - STRIP - 6) / TALL, (wide - 14) / 100), y = STRIP + Math.max(0, (h - STRIP - 6 - TALL * s) / 2);
  const place = (side, from) => ({ side, x: from + wide / 2 - 50 * s, y, rack: from + wide / 2 });
  Object.assign(boards, { w, h, sharp, s, art: {}, at: two ? [place(0, 0), place(1, w - wide)] : [place(activeSide, 0)] });
  // The round buttons of the site and of the game are in the strip as well: left 58 pixels, right 108
  if (!two) boards.at[0].rack = ((canvas.offsetLeft ? 8 : 58) + w - 108) / 2;
  else if (!middle) { boards.at[0].rack = (58 + w / 2) / 2; boards.at[1].rack = (w / 2 + w - 108) / 2 - 24; }
  canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
  boards.ball = [0, 1].map(side => art('ball ' + side, BALL * 2 * s + 1, BALL * 2 * s + 1, (c, n) => marble(c, side, n / 2, n / 2, BALL * s)));
}
// Other words or other boxes on them: paint anew. The old pictures are made empty, for an old iPad has little room for pictures
function repaint() { for (const name in boards.art) if (!/^ball/.test(name)) { boards.art[name].width = 0; delete boards.art[name]; } }
addEventListener('sgl:langchange', repaint);

// Something that is drawn again and again: painted once for this size of the boards, w × h pixels
function art(name, w, h, paint) {
  return boards.art[name] ??= (() => {
    const el = document.createElement('canvas'), c = el.getContext('2d'), { sharp } = boards;
    el.width = Math.ceil(w * sharp); el.height = Math.ceil(h * sharp);
    c.scale(sharp, sharp); c.imageSmoothingQuality = 'high';
    paint(c, w, h);
    return el;
  })();
}
// with its middle at x, y
function stamp(el, x, y, k = 1) { const w = el.width / boards.sharp * k, h = el.height / boards.sharp * k; bctx.drawImage(el, x - w / 2, y - h / 2, w, h); }
const said = text => window.Sushi?.say?.(text) ?? text;
// Words in the middle of x, y, never wider than max
function words(c, text, x, y, px, max) {
  const all = said(text), size = px => { c.font = `800 ${px}px ${FONT}`; };
  size(px); size(px * Math.max(0.62, Math.min(1, max / c.measureText(all).width)));
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(all, x, y, max * 1.04);
}
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };      // an old iPad has no round corners
// a ball of each side
function marble(c, side, x, y, r) {
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  (side ? ['#ffe0da', '#f2604f', '#8c1c14'] : ['#d6f0ff', '#3aa0f5', '#0c4a94']).forEach((color, i) => g.addColorStop([0, 0.45, 1][i], color));
  disc(c, g, x, y, r);
}
// A cup, seen from the side: how full, from 0 to 1
function glass(c, x, y, w, h, full = 1) {
  const top = y + h * (1 - full), r = Math.min(w * 0.28, h * full);
  c.beginPath(); c.moveTo(x, top); c.lineTo(x, y + h - r); c.quadraticCurveTo(x, y + h, x + r, y + h); c.lineTo(x + w - r, y + h); c.quadraticCurveTo(x + w, y + h, x + w, y + h - r); c.lineTo(x + w, top);
}
// Where a cup is on its board, in pixels: x, y, w, h
function cupOf({ shape }, f, n) {
  const { s } = boards, [x, y] = shape.at(f), { slots } = shape.floor;
  return [(x + shape.wall + n * shape.cup) * s + 1, (y + slots + 0.1) * s, shape.cup * s - 2, (shape.high - slots - 0.6) * s];
}
// who stands in it. Under him his name, if there is room: a long one in two lines
function inCup(c, key, side, [x, y, w, h]) {
  const named = w > 34, below = named ? Math.min(30, h * 0.24) : h * 0.4, art = picture(key, side), high = h - below, wide = Math.min(w * 0.94, high * 0.9 * art.width / art.height), tall = wide * art.height / art.width;
  c.drawImage(art, x + (w - wide) / 2, y + (high - tall) * (named ? 0.36 : 0.5), wide, tall);
  if (!named) return;
  const { name } = UNIT_DEFS[key], one = said(name), lines = one.includes(' ') ? [one.slice(0, one.lastIndexOf(' ')), one.slice(one.lastIndexOf(' ') + 1)] : [one], px = Math.min(13, below * 0.42, w * 0.2);
  c.fillStyle = side ? '#4a1616' : '#16204a'; lines.forEach((line, i) => words(c, line, x + w / 2, y + h - below * 0.6 + (i - (lines.length - 1) / 2) * px * 1.05, px, w - 5));
}
// The padlock on a cup that is shut, and the points it takes. ready: there are enough of them
function padlock(c, x, y, w, points, ready) {
  const h = w * 0.74, r = w * 0.27;
  c.lineWidth = w * 0.15; c.strokeStyle = ready ? '#fff3c4' : '#c9c4ee'; c.beginPath(); c.moveTo(x - r, y); c.lineTo(x - r, y - h * 0.12); c.arc(x, y - h * 0.12, r, Math.PI, 0); c.lineTo(x + r, y); c.stroke();
  box(c, x - w / 2, y, w, h, w * 0.2); c.fillStyle = shades(c, 0, y, 0, y + h, ...(ready ? ['#ffe48a', '#f0a51a'] : ['#8c72f0', '#4b2bb3'])); c.fill();
  c.fillStyle = ready ? '#3a2400' : '#fff'; words(c, String(points), x, y + h * 0.54, w * 0.68, w * 0.9);
}
// A wheel with teeth: the sign of DEV
function gear(c, x, y, r, color) {
  c.fillStyle = color; c.beginPath();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - 0.2, far = i % 4 < 2 ? r : r * 0.74; c.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far); c.lineTo(x + Math.cos(a + 0.36) * far, y + Math.sin(a + 0.36) * far); }
  c.closePath(); c.arc(x, y, r * 0.34, 0, Math.PI * 2, true); c.fill();
}
// A board with everything that stands still, for a side
function plate(board) {
  const { side, deck } = board, { s } = boards;
  return art(`plate ${side} ${deck.name} ${sectionOf(board, LAST)}`, 100 * s, TALL * s, c => {
    const px = Math.max(10, Math.min(18, 3.1 * s)), { shape } = deck;
    box(c, 1, 1, 100 * s - 2, TALL * s - 2, 2.2 * s);
    c.fillStyle = shades(c, 0, 0, 0, TALL * s, side ? '#4a1826' : '#17296a', side ? '#200b15' : '#0b1438'); c.fill();
    c.strokeStyle = side ? '#ff8a7a' : '#6cc4ff'; c.lineWidth = 2; c.stroke();
    c.save(); c.clip();
    // the three sections, each with its colour up to the top
    const { slots } = FLOORS[0], foot = slots + DEEP;
    FIRST.forEach(([, from, to], i) => {
      const what = sectionOf(board, i), [light, dark, ink] = COLORS[what], x = from * s, w = (to - from) * s, y = slots * s, h = DEEP * s, mid = y + h * 0.53, big = Math.min(h * 0.74, 24);
      c.globalAlpha = 0.62; c.fillStyle = shades(c, 0, 0, 0, y, 'rgba(0,0,0,0)', dark); c.fillRect(x, 0, w, y); c.globalAlpha = 1;
      c.fillStyle = shades(c, 0, y, 0, y + h, light, dark); box(c, x + 2, y, w - 4, h, 1.2 * s); c.fill();
      c.fillStyle = ink;
      if (what === 'DEV') { gear(c, x + h * 0.72, mid, h * 0.36, '#fff'); c.fillStyle = ink; words(c, 'DEV', x + (w - h) / 2 + h * 0.4, mid, big, w - 2.6 * h); }
      else if (what === 'SPLIT') words(c, 'SPLIT ×2', x + w / 2, mid, big, w - 10);
      else if (what === 'POWER') return;      // its bar and its name: drawBoards
      else { words(c, 'SPAWN', x + w / 2, mid, big, w - 2.6 * h); for (const d of [-1, 1]) { const ax = x + w / 2 + d * (w / 2 - h * 0.75), r = h * 0.24; c.beginPath(); c.moveTo(ax - r, mid - r * 0.6); c.lineTo(ax + r, mid - r * 0.6); c.lineTo(ax, mid + r * 0.9); c.fill(); } }
    });
    for (const [, , x] of FIRST.slice(0, 2)) { box(c, (x - 0.55) * s, (slots - 1.45) * s, 1.1 * s, (DEEP + 1.45) * s, 0.55 * s); c.fillStyle = '#e7ecff'; c.fill(); }      // the posts between them
    // from SPAWN it goes on over the whole width
    const [, from, to] = FIRST[1], under = deck.boxes.length > 1 ? FLOORS[1].slots : shape.at(0)[1] + shape.floor.slots;
    c.fillStyle = shades(c, 0, foot * s, 0, under * s, 'rgba(67,201,129,.55)', 'rgba(67,201,129,0)'); c.beginPath(); c.moveTo(from * s, foot * s); c.lineTo(to * s, foot * s); c.lineTo(100 * s, (foot + 4) * s); c.lineTo(100 * s, under * s); c.lineTo(0, under * s); c.lineTo(0, (foot + 4) * s); c.fill();
    const each = 100 / deck.boxes.length;
    deck.boxes.forEach(({ name, hue, keys }, i) => {
      const [bx, by] = shape.at(i), left = bx * s, top = by * s, y = FLOORS[1].slots * s, h = 4.2 * s, one = deck.boxes.length === 1, head = (shape.floor.slots - 0.4) * s;
      if (!one) {      // the factions, and what leads to their boxes
        c.fillStyle = shades(c, 0, y, 0, y + h, `hsl(${hue} 62% 48%)`, `hsl(${hue} 66% 30%)`); box(c, i * each * s + 1, y, each * s - 2, h, 4); c.fill();
        c.fillStyle = '#fff'; words(c, name, (i + 0.5) * each * s, y + h / 2, px * 0.92, each * s - 5);
      }
      // the box, with a cup for each soldier. The lines on a cup: one for each ball it takes
      box(c, left + 1.5, one ? top + head : top, shape.wide * s - 3, shape.high * s - (one ? head : 0), 1.3 * s);
      c.fillStyle = shades(c, 0, top, 0, top + shape.high * s, `hsl(${hue} 58% 30%)`, `hsl(${hue} 60% 17%)`); c.fill();
      c.strokeStyle = `hsl(${hue} 72% 62%)`; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = `hsl(${hue} 95% 84% / ${one ? 0.3 : 0.75})`; words(c, name, left + shape.wide * s / 2, top + (one ? 6.4 : 2.1) * s, one ? 8 * s : Math.max(10, 2.9 * s), shape.wide * s * 0.8);
      for (const row of shape.floor.rows) if (!row.sway) for (const x of row.pins) pin(c, (x + bx) * s, (row.y + by) * s, row.size * s);
      keys.forEach((key, n) => {
        const cup = cupOf(deck, i, n), [cx, cy, w, high] = cup, need = deck.price[key];
        glass(c, ...cup);
        c.fillStyle = side ? shades(c, 0, cy, 0, cy + high, '#fff4f2', '#f3bdb6') : shades(c, 0, cy, 0, cy + high, '#f1f5ff', '#b6c6f3'); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
        c.strokeStyle = side ? 'rgba(110,30,30,.6)' : 'rgba(25,45,120,.6)'; c.beginPath();
        for (let k = 1; k < need; k++) for (const [from, to] of [[0, 0.2], [0.8, 1]]) { const ly = cy + high * (1 - k / need); c.moveTo(cx + from * w, ly); c.lineTo(cx + to * w, ly); }
        c.stroke();
        inCup(c, key, side, cup);
        if (key === deck.boss) { const px = Math.min(15, w * 0.26); box(c, cx + 2, cy + high * 0.4, w - 4, px * 1.45, 4); c.fillStyle = '#c9201c'; c.fill(); c.fillStyle = '#ffe07a'; words(c, 'BOSS', cx + w / 2, cy + high * 0.4 + px * 0.78, px, w - 6); }
      });
    });
    c.restore();
  });
}
function pin(c, x, y, r) { disc(c, 'rgba(0,0,0,.35)', x + 1, y + 1.5, r * 1.1); disc(c, '#e7ecff', x, y, r); }
// The pins of a floor that go to and fro
function drawPins(floor, x, y, time) {
  const { s, sharp } = boards;
  for (const row of floor.rows) if (row.sway) {
    const away = swayed(row, time);
    if (row.size === BUMPER) {
      const r = row.size * s, one = art('bumper', r * 2.5, r * 2.5, (c, n) => { const m = n / 2; disc(c, 'rgba(0,0,0,.4)', m + 1, m + 2, r * 1.02); disc(c, '#fff', m, m, r); disc(c, shades(c, 0, m - r, 0, m + r, '#ff9ad0', '#d6247f'), m, m, r * 0.82); disc(c, '#fff', m, m, r * 0.42); disc(c, '#ff5fae', m, m, r * 0.26); });
      for (const at of row.pins) stamp(one, (x + at + away) * s, (y + row.y) * s);
      continue;
    }
    const high = Math.ceil(row.size * 2 * s) + 5, strip = art(`row ${row.y} ${floor.slots}`, (100 + 2 * row.sway) * s, high, c => { for (const at of row.pins) pin(c, (at + row.sway) * s, high / 2, row.size * s); });
    bctx.drawImage(strip, (row.sway - away) * s * sharp + 1.5 * sharp, 0, (100 * s - 3) * sharp, strip.height, x * s + 1.5, (y + row.y) * s - high / 2, 100 * s - 3, strip.height / sharp);      // not over the edge of the board
  }
}
// Where a ball is on the board. On its way to another place it flies in a curve; late: that much of the way behind (its tail)
function whereIs({ deck }, ball, late = 0) {
  const { shape } = deck, corner = floor => floor === 2 ? shape.at(ball.box) : [0, 0], [bx, by] = corner(ball.floor);
  if (!(ball.flies > 0)) return [ball.x + bx, ball.y + by];
  const at = Math.max(0, 1 - ball.flies / ball.flight - late), [x, y, floor] = ball.from, [fx, fy] = corner(floor), [tx, ty] = ball.to;
  return [x + fx + (tx + bx - x - fx) * at, y + fy + (ty + by - y - fy) * at - Math.sin(at * Math.PI) * 6];
}
const ready = (board, key) => locked(board, key) && board.dev >= board.deck.locks[key];
function drawBoards() {
  const { w, h, sharp, s, at, aims } = boards;
  if (!state || !at.length) return;
  const now = performance.now();
  bctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  bctx.clearRect(0, 0, w, h);
  for (const { side, x, y, rack } of at) {
    const board = state.boards[side], { deck } = board, { shape } = deck, levels = boards.levels[side], size = BALL * 2 * s + 1, each = 100 / deck.boxes.length * s, ball = (bx, by, k = 1) => stamp(boards.ball[side], bx, by, k);
    // the balls it keeps, and the next one, that grows until it is there
    const gap = Math.min(22, 4 * s, (w < 700 ? w - 180 : w) / RACK), big = Math.min(1.6, gap * 0.9 / size), left = rack - gap * (RACK - 1) / 2, row = STRIP / 2 + 1;
    for (let i = 0; i < RACK; i++) {
      if (i < board.rack) { ball(left + i * gap, row, big); continue; }
      if (i === board.rack) ball(left + i * gap, row, big * Math.max(0, 1 - board.next / board.every) * 0.8);
      bctx.strokeStyle = 'rgba(255,255,255,.3)'; bctx.lineWidth = 1.5; bctx.beginPath(); bctx.arc(left + i * gap, row, gap * 0.36, 0, 7); bctx.stroke();
    }
    if (!board.touched && at.length > 1) { bctx.fillStyle = '#c5cdf0'; words(bctx, 'AUTO', left + gap * RACK + 14, row, 14, 60); }

    bctx.save(); bctx.translate(x, y);
    bctx.drawImage(plate(board), 0, 0, 100 * s, TALL * s);
    drawPins(FLOORS[0], 0, 0, state.time);
    if (deck.boxes.length > 1) drawPins(FLOORS[1], 0, 0, state.time); else drawPins(shape.floor, ...shape.at(0), state.time);
    // the points of DEV, on its section
    const sum = board.shows.some(one => !one.floor && one.slot === LAST);
    if (sectionOf(board, LAST) === 'POWER') {      // the bar, as full as it is. Full: it glows, and one taps it
      const [, from] = FIRST[LAST], full = charged(board), x = from * s + 2, y = FLOORS[0].slots * s, w = (100 - from) * s - 4, h = DEEP * s, r = 1.2 * s, glow = 0.5 + 0.5 * Math.sin(now / 130);
      levels.power = (levels.power || 0) + (Math.min(1, board.power / barOf(board)) - (levels.power || 0)) * 0.2;
      bctx.save(); box(bctx, x, y, w, h, r); bctx.clip(); bctx.fillStyle = full ? `hsl(45 100% ${58 + glow * 22}%)` : shades(bctx, 0, y, 0, y + h, '#ff7ab0', '#e0246f'); bctx.fillRect(x, y, w * levels.power, h); bctx.restore();
      const tapped = full && board.touched && !deck.power.passive;
      bctx.fillStyle = full ? '#3a2400' : '#fff'; words(bctx, tapped ? 'TAP!' : 'POWER', x + w / 2, y + h * 0.53, Math.min(h * 0.74, 24), w - 8);
      if (tapped) { bctx.strokeStyle = '#fff'; bctx.lineWidth = 2 + glow * 2; box(bctx, x, y, w, h, r); bctx.stroke(); }
    } else if (sectionOf(board, LAST) === 'DEV') {
      const [, , to] = FIRST[LAST], high = DEEP * s * 0.76, wide = high * 1.5, cx = to * s - wide / 2 - 0.8 * s - 2, cy = (FLOORS[0].slots + DEEP / 2) * s, k = sum ? 1.18 : 1;
      box(bctx, cx - wide * k / 2, cy - high * k / 2, wide * k, high * k, high * k / 2); bctx.fillStyle = '#24105f'; bctx.fill();
      bctx.fillStyle = '#ffd76a'; words(bctx, String(board.dev), cx, cy + high * 0.05, high * 0.86 * k, wide);
    }
    // The cups: as full as they are, and how many balls are still wanting. The ones that are shut
    let tap = null;
    deck.boxes.forEach(({ keys }, f) => keys.forEach((key, n) => {
      const cup = cupOf(deck, f, n), [cx, cy, cw, ch] = cup, need = deck.price[key], have = board.cups[key] || 0;
      if (locked(board, key)) {
        const can = board.touched && ready(board, key), points = deck.locks[key];
        stamp(art(`lock ${points} ${can} ${keys.length}`, cw + 6, ch + 8, c => {
          glass(c, 3, 4, cw, ch); c.fillStyle = can ? 'rgba(70,46,0,.42)' : 'rgba(9,10,34,.55)'; c.fill();
          box(c, 0.5, 1, cw + 5, Math.max(4, Math.min(12, ch * 0.17)), 2); c.fillStyle = shades(c, 0, 1, 0, 6, '#f2f4ff', '#8a92b8'); c.fill(); c.strokeStyle = 'rgba(9,10,34,.7)'; c.lineWidth = 1; c.stroke();
          const named = cw > 34, wide = named ? Math.min(cw * 0.62, ch * 0.3) : Math.min(cw * 0.74, ch * 0.46); padlock(c, cw / 2 + 3, named ? 4 + ch * 0.76 - wide * 0.8 : 2.5 + ch - wide * 0.76, wide, points, can);
        }), cx + cw / 2, cy + ch / 2);
        if (!can) return;
        bctx.globalAlpha = 0.45 + 0.45 * Math.sin(now / 170); bctx.strokeStyle = '#ffd76a'; bctx.lineWidth = 3; box(bctx, cx - 2, cy - 4, cw + 4, ch + 6, 4); bctx.stroke(); bctx.globalAlpha = 1;
        tap ??= cup;
        return;
      }
      const level = levels[key] = (levels[key] || 0) + (have / need - (levels[key] || 0)) * 0.2;
      if (level > 0.02) { glass(bctx, cx + 0.6, cy, cw - 1.2, ch - 0.6, level); bctx.fillStyle = '#ffc93c'; bctx.fill(); inCup(bctx, key, side, cup); }
      if (need < 2) return;
      const r = Math.min(cw * 0.32, 15), hit = board.shows.find(one => one.floor === 2 && one.box === f && one.slot === n);
      stamp(art(`wants ${side} ${need - have} ${keys.length}`, r * 2 + 4, r * 2 + 4, c => {
        disc(c, '#fff', r + 2, r + 2, r + 1.5); marble(c, side, r + 2, r + 2, r); c.fillStyle = '#fff'; c.strokeStyle = side ? '#6d120b' : '#08356e'; c.lineWidth = r * 0.42; c.lineJoin = 'round';
        c.font = `900 ${r * 1.5}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText(need - have, r + 2, r * 1.09 + 2); c.fillText(need - have, r + 2, r * 1.09 + 2);
      }), cx + cw - r - 0.5, deck.boxes.length === 1 ? cy + r + 4 : cy + ch - r - 0.5, hit ? 1 + hit.left : 1);
    }));
    for (const { floor, row, pin: n, box: f, slot, left: life } of board.shows) {      // what was hit
      bctx.fillStyle = `rgba(255,255,255,${life * 1.7})`;
      if (row !== undefined) {
        const [dx, dy] = floor === 2 ? shape.at(0) : [0, 0], from = floor === 2 ? shape.floor : FLOORS[floor], one = from.rows[row], thick = one.size === BUMPER;
        bctx.beginPath(); bctx.arc((dx + one.pins[n] + swayed(one, state.time)) * s, (dy + one.y) * s, one.size * s * (thick ? 1.9 - life * 2.2 : 1.7), 0, 7); bctx.fill();
        continue;
      }
      if (floor === 0) { const [, from, to] = FIRST[slot]; box(bctx, from * s + 2, FLOORS[0].slots * s, (to - from) * s - 4, DEEP * s, 1.2 * s); }
      else if (floor === 1) box(bctx, slot * each + 1, FLOORS[1].slots * s, each - 2, 4.2 * s, 4);
      else glass(bctx, ...cupOf(deck, f, slot));
      bctx.fill();
    }
    for (const one of board.balls) {
      if (one.flies > 0) for (let i = 5; i; i--) { const [tx, ty] = whereIs(board, one, i * 0.07); bctx.globalAlpha = 0.34 - i * 0.055; ball(tx * s, ty * s, 1 - i * 0.09); }
      const [bx, by] = whereIs(board, one);
      bctx.globalAlpha = 1; ball(bx * s, by * s);
    }
    for (const { box: f, slot, key, opened, left: life } of board.news) {      // out he walks: who he is. Or his lock is open
      const k = (opened ? 1.6 : 1.3) - life, [cx, cy, cw, ch] = cupOf(deck, f, slot), wide = Math.max(9 * s, Math.min(cw, 16 * s)) * (1 + Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * 0.5), face = picture(key, side), high = wide * face.height / face.width, r = wide * 0.52;
      const mx = Math.max(r + 3, Math.min(100 * s - r - 3, cx + cw / 2)), my = Math.min(TALL * s - r - 4 * s, cy + ch / 2 - Math.min(1, k * 2) * 2.5 * s), px = Math.max(11, 2.9 * s);
      bctx.globalAlpha = Math.min(1, life * 2.5);
      disc(bctx, opened ? '#c9b6ff' : '#ffd76a', mx, my, r);
      if (opened) { bctx.strokeStyle = '#fff'; bctx.lineWidth = 3; bctx.stroke(); }
      bctx.drawImage(face, mx - wide / 2, my - high / 2, wide, high);
      if (opened) label('UNLOCKED', mx, my - r, px);
      label(UNIT_DEFS[key].name, mx, my + r, px);
      bctx.globalAlpha = 1;
    }
    // Where the next ball will fall. Before the first one it goes to and fro
    const first = side === activeSide && !board.touched && !state.over, aim = aims[side] ?? (first ? 50 + Math.sin(now / 700) * 26 : null);
    if (aim !== null) {
      bctx.strokeStyle = 'rgba(255,215,106,.6)'; bctx.setLineDash([4, 5]); bctx.lineWidth = 2; bctx.beginPath(); bctx.moveTo(aim * s, 3 * s); bctx.lineTo(aim * s, FLOORS[0].slots * s); bctx.stroke(); bctx.setLineDash([]);
      bctx.globalAlpha = board.rack >= 1 ? 1 : 0.35; ball(aim * s, 1.9 * s, 1.25); bctx.globalAlpha = 1;
      if (first) { bctx.fillStyle = '#ffd76a'; words(bctx, 'TAP HERE', (aim < 50 ? aim + 14 : aim - 14) * s, 4 * s, Math.max(14, 3.8 * s), 24 * s); }
    }
    // the first time there are enough points for a lock: what to do with them
    if (tap && !board.chose) { const [cx, cy, cw] = tap; label('TAP THE LOCK', cx + cw / 2, cy - Math.max(14, 3 * s) - Math.abs(Math.sin(now / 260)) * 4, Math.max(13, 3.2 * s)); }
    // The mouse is on a cup: who that is, and how many balls he still takes
    if (boards.over?.side === side) {
      const { box: f, slot } = boards.over, key = deck.boxes[f].keys[slot], [cx, cy, cw] = cupOf(deck, f, slot);
      label(UNIT_DEFS[key].name, cx + cw / 2, cy - 2.2 * s, Math.max(12, 3 * s), locked(board, key) ? { points: deck.locks[key] } : { balls: deck.price[key] - (board.cups[key] || 0), side });
    }
    bctx.restore();
  }
}
// A name on a dark plate, and behind it how many balls or points, if that is asked. It stays on the board.
function label(name, x, y, px, { balls, points, side } = {}) {
  const { s } = boards, text = said(name), count = balls ?? points, dot = px * 0.42;
  bctx.font = `800 ${px}px ${FONT}`;
  const wide = bctx.measureText(text).width, all = wide + (count ? bctx.measureText(count).width + dot * 2 + px * 0.7 : 0) + px, left = Math.max(2, Math.min(100 * s - all - 2, x - all / 2));
  box(bctx, left, y - px * 0.8, all, px * 1.6, px * 0.5); bctx.fillStyle = 'rgba(8,12,36,.92)'; bctx.fill();
  bctx.fillStyle = '#ffd76a'; bctx.textAlign = 'left'; bctx.textBaseline = 'middle'; bctx.fillText(text, left + px / 2, y + px * 0.05);
  if (!count) return;
  const at = left + px * 0.95 + wide + dot;
  bctx.fillText(count, at + dot + px * 0.25, y + px * 0.05);
  if (balls) marble(bctx, side, at, y, dot); else gear(bctx, at, y, dot * 1.1, '#b9a2ff');
}

// ── Mouse, fingers and keys ───────────────────────────────────────────────────
// Tap a board where the ball should fall. Hold, and one after the other falls. The side whose board you touch is yours. Tap a lock you have the
// points for, and it opens; tap POWER when its bar is full. With keys: A and D, S, W for a lock or the power on the left board, the arrows on the right
// one. So two can play at one computer.
{
  const { canvas, aims } = boards, held = new Map(), KEYS = { KeyA: [0, -1], KeyD: [0, 1], KeyS: [0, 0], KeyW: [0, 2], ArrowLeft: [1, -1], ArrowRight: [1, 1], ArrowDown: [1, 0], ArrowUp: [1, 2] };
  const spot = e => {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, { w, s, at } = boards, one = at[at.length > 1 && px > w / 2 ? 1 : 0];
    return one && { side: one.side, x: Math.max(2, Math.min(98, (px - one.x) / s)), at: [px - one.x, py - one.y], finger: e.pointerType !== 'mouse' };
  };
  // The cup at that place that passes the test. A finger is thick: for it the next one within reach
  const cupAt = ({ side, at: [px, py], finger }, test = () => true) => {
    let best = null, near = Infinity;
    state?.boards[side].deck.boxes.forEach(({ keys }, f) => keys.forEach((key, n) => {
      if (!test(key)) return;
      const [x, y, w, h] = cupOf(state.boards[side].deck, f, n), dx = Math.abs(px - x - w / 2), dy = Math.abs(py - y - h / 2), more = finger ? 22 : 1;
      if (dx <= Math.max(w / 2 + 1, more) && dy <= Math.max(h / 2 + 1, more) && dx * dx + dy * dy < near) { near = dx * dx + dy * dy; best = { box: f, slot: n, key }; }
    }));
    return best;
  };
  // A lock you have the points for
  const unlock = (side, key) => {
    const board = state.boards[side];
    if (state.over || state.paused || !board.touched || !key || !openLock(board, key)) return false;
    board.chose = true;
    return true;
  };
  // The finger is on POWER
  const onPower = ({ side, at: [px, py], finger }) => { const { s } = boards, more = finger ? 14 : 2, y = FLOORS[0].slots * s; return sectionOf(state.boards[side], LAST) === 'POWER' && px > FIRST[LAST][1] * s && py > y - more && py < y + DEEP * s + more; };
  const drop = ({ side, x }) => {
    if (!state || state.over || state.paused) return;
    if (!mine && state.time > 12) startGame();             // until now one only looked on: your battle begins at its beginning
    if (!dropBall(state.boards[side], x, true)) return;
    sent[side]++; begin();
    if (side !== activeSide) setSide(side);
  };
  const point = at => { if (!at) return; const cup = at.finger ? null : cupAt(at); aims[at.side] = at.x; aims[1 - at.side] = null; boards.over = cup && { side: at.side, ...cup }; };
  canvas.addEventListener('pointermove', e => { const at = spot(e); point(at); if (at && held.has(e.pointerId)) held.set(e.pointerId, { ...held.get(e.pointerId), ...at }); });
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const at = spot(e); if (!at) return;
    point(at);
    if (unlock(at.side, cupAt(at, key => ready(state.boards[at.side], key))?.key) || onPower(at) && tapPower(at.side)) return;
    drop(at); held.set(e.pointerId, { ...at, next: 0.45 });
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => { held.delete(e.pointerId); if (e.pointerType !== 'mouse') aims.fill(null); });
  canvas.addEventListener('pointerleave', () => { aims.fill(null); boards.over = null; });
  addEventListener('keydown', e => {
    const key = KEYS[e.code];
    if (!key || e.ctrlKey || e.metaKey || e.altKey || !document.getElementById('list').hidden || !document.getElementById('war').hidden) return;
    e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    const [side, way] = key;
    aims[side] ??= state.boards[side].aim;
    if (way === 2) { const board = state.boards[side]; unlock(side, allLocked(board).find(key => ready(board, key))) || tapPower(side); return; }
    if (!way) drop({ side, x: aims[side] });
    held.set(e.code, { side, way, next: 0.45 });
  });
  addEventListener('keyup', e => held.delete(e.code));
  addEventListener('blur', () => held.clear());
  // called before every picture
  boards.hold = dt => {
    for (const one of held.values()) {
      if (one.way) { aims[one.side] = Math.max(2, Math.min(98, (aims[one.side] ?? 50) + one.way * 55 * dt)); state.boards[one.side].aim = aims[one.side]; }
      else if ((one.next -= dt) <= 0) { one.next = 0.16; drop({ side: one.side, x: one.x ?? aims[one.side] ?? 50 }); }
    }
  };
}
