// THE BALL BOARD. Every soldier comes out of it. Each side has one, with three floors of pins:
//
//   floor 1    ×2: the ball goes back up as two · SPAWN: it falls on to the next floor
//   floor 2    which faction. From there the ball jumps down into the box of that faction
//   the boxes  one for each faction, all of them open all the time. In it a cup for each of its six soldiers: it takes as many balls as the soldier
//              is worth (PRICE), and when it is full he walks out
//
// Both sides get balls at the same pace: very slowly at first, then faster and faster. Whoever plays keeps up to RACK of them and says where each one
// falls; the other side drops its own at random.
// The board is reckoned in measures of its own, 100 across and TALL down, in the steps of the battle: it is the same board on every screen.
// Here is how the balls fall (boardStep) and how it looks (drawBoards). What a soldier is and does is in index.html.

// Six soldiers in each faction, in the order they stand in its box.
const FACTIONS = {
  Troops: ['autorifle', 'pistol', 'riot', 'shotgun', 'grenadier', 'ar'],
  Elite: ['dmr', 'netlauncher', 'sfor', 'sniper', 'railgun', 'sniperelite'],
  Energy: ['energypistol', 'shockwave', 'empt', 'energyrifle', 'overcharger', 'adaptbot'],
  Heavy: ['hmg', 'atgun', 'javelin', 'gatling', 'mort', 'rpg'],
  Tanks: ['scoutbike', 'fav', 'ifv', 'acar', 'flamethrower', 'tank'],
  Guns: ['clusterarty', 'spg', 'soviet', 'artillery', 'flak', 'napalm'],
  Planes: ['gunship', 'lightheli', 'fighter', 'zero', 'recon', 'ahcp'],
  Trucks: ['covertruck', 'truck', 'supt', 'transport', 'thcp', 'droneswarm'],
  Helpers: ['ceng', 'medic', 'fortifier', 'aps', 'aa', 'shieldproj'],
};
const FACTION = Object.keys(FACTIONS);

// How strong they are: measured, not guessed (thousands of battles between armies drawn at random, and what each kind added to its side).
// [balls, how many come out]. The weak ones come two at a time for one ball, the strongest take eight. Who is not here: one ball, one of them.
// Measured anew on 25 December, when a blast began to throw people about and every shot to push: the prices followed.
const PRICE = {
  aa: [1, 2], atgun: [1, 2], autorifle: [1, 2], ceng: [1, 2], clusterarty: [1, 2], covertruck: [1, 2], dmr: [1, 2], empt: [1, 2], energypistol: [1, 2], gunship: [1, 2],
  hmg: [1, 2], medic: [1, 2], netlauncher: [1, 2], riot: [1, 2], scoutbike: [1, 2], shockwave: [1, 2], spg: [1, 2], truck: [1, 2],
  ar: [2, 1], artillery: [2, 1], gatling: [2, 1], javelin: [2, 1], mort: [2, 1], sfor: [2, 1], sniper: [2, 1], zero: [2, 1],
  napalm: [3, 1], railgun: [3, 1], rpg: [3, 1], sniperelite: [3, 1],
  transport: [5, 1],
  ahcp: [6, 1], thcp: [6, 1],
  droneswarm: [8, 1],
};
// Ten balls for every one that stands above: soldiers came out far too fast (also 25 December)
const TIMES = 10;
const priceOf = key => { const [balls, men] = PRICE[key] || [1, 1]; return [balls * TIMES, men]; };
// The grade is what one of them is worth: from D to S
const gradeOf = key => { const [balls, men] = priceOf(key), worth = balls / TIMES / men; return worth >= 5 ? 'S' : worth >= 3 ? 'A' : worth >= 2 ? 'B' : worth >= 1 ? 'C' : 'D'; };

const BALL = 1.3, PIN = 0.55, FALL = 95, BOUNCE = 0.3;
const START = 2, RACK = 10, SLOWEST = 10, FASTEST = 1.6, SPEEDS_UP = 240;       // seconds from ball to ball: at first, and after four minutes
const pace = time => SLOWEST * (FASTEST / SLOWEST) ** Math.min(1, time / SPEEDS_UP);
// How many balls there may be on one board. More than that, and ×2 lets the ball through as it is: at first no single ball becomes a whole army
const most = time => 3 + 37 * Math.min(1, time / SPEEDS_UP);
const APART = 100 / 16;
// The slots of floor 1 and how wide they are. Right above each ×2 a pin is missing: who aims well falls straight in, 8 times out of 10. At random it is 1 in 3
const FIRST = [['SPAWN', 22], ['×2', 6], ['SPAWN', 19], ['×2', 6], ['SPAWN', 19], ['×2', 6], ['SPAWN', 22]];
const firstAt = x => { let i = 0; for (let to = FIRST[0][1]; i < FIRST.length - 1 && x >= to; to += FIRST[++i][1]); return i; };
// The box of a faction: it is reckoned from its own corner. Where it stands on the board is only a matter of the picture: boxAt()
const BOX = { wide: 100 / 3, high: 9.8, wall: 0.5 }, CUP = (BOX.wide - 2 * BOX.wall) / 6;
// A floor: its walls, its rows of pins (how deep, and where in the row they stand), and how deep its slots begin
const pinRow = (y, from, apart, to) => [y, Array.from({ length: Math.ceil((to - from) / apart - 1e-6) }, (_, i) => from + i * apart)];
const FLOORS = [
  { top: 3.5, left: 0, right: 100, slots: 20, pins: [pinRow(8, APART / 2, APART, 100), pinRow(12.2, APART, APART, 100), pinRow(16.4, APART / 2, APART, 100)] },
  { top: 24.5, left: 0, right: 100, slots: 35.8, pins: [pinRow(28.2, APART / 2, APART, 100), pinRow(32.4, APART, APART, 100)] },
  { top: 0, left: BOX.wall, right: BOX.wide - BOX.wall, slots: 4.4, pins: [pinRow(4, BOX.wall + CUP, CUP, BOX.wide - CUP / 2)] },
];
FLOORS[0].pins[1][1] = FLOORS[0].pins[1][1].filter(x => x % 25);

function newBoard(side, cups = {}) {
  return { side, rack: START, next: SLOWEST, every: SLOWEST, aim: 50, touched: false, balls: [], cups: { ...cups }, shows: [], news: [] };
}
// What is in the cups when a battle begins, the same for both sides. If they were empty, nobody would come out for four minutes: there are 54 of
// them. So one is almost full, the next a little less, and so on down to an empty one, and from the first ball on it is one soldier for every ten.
function firstCups() {
  const keys = Object.values(FACTIONS).flat(), all = keys.length, cups = {};
  for (let i = all; i--;) { const [key] = keys.splice(Math.floor(Math.random() * keys.length), 1); cups[key] = Math.floor((i + Math.random()) / all * priceOf(key)[0]); }
  return cups;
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
// It leaves the pins for a moment and flies to x, y of another floor
const fly = (ball, x, y, floor, secs) => Object.assign(ball, { from: [ball.x, ball.y], to: [x, y], floor, flies: secs, flight: secs });

// One step of the board. out(key, men): a soldier walks out. shut: no balls come in for now, those on the board go on falling.
function boardStep(board, dt, time, out, shut = false) {
  // Balls come in. Nobody plays this side, or its rack is full: one falls by itself.
  if (!shut) board.next -= dt;
  if (board.next <= 0) {
    board.next += board.every = pace(time);
    if (board.rack < RACK) board.rack++; else dropBall(board, 5 + Math.random() * 90), board.rack++;
  }
  if (!shut && !board.touched && board.rack >= 1) dropBall(board, 5 + Math.random() * 90);
  for (const list of [board.shows, board.news]) for (let i = list.length; i--;) if ((list[i].left -= dt) <= 0) list.splice(i, 1);

  for (const ball of board.balls) if (ball.flies > 0) {
    if ((ball.flies -= dt) <= 0) Object.assign(ball, { flies: 0, x: ball.to[0], y: ball.to[1], vx: (Math.random() - 0.5) * 10, vy: 0 });
  } else for (let i = 0; i < 2 && !ball.flies && !ball.gone; i++) fall(board, ball, dt / 2, out, time);
  board.balls = board.balls.filter(ball => !ball.gone);
}
function fall(board, ball, dt, out, time) {
  const floor = FLOORS[ball.floor], before = ball.y, touch = BALL + PIN, left = floor.left + BALL, right = floor.right - BALL;
  ball.vy += FALL * dt;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.x < left) { ball.x = left; ball.vx = Math.abs(ball.vx) * 0.6; } else if (ball.x > right) { ball.x = right; ball.vx = -Math.abs(ball.vx) * 0.6; }
  for (const [y, row] of floor.pins) if (Math.abs(ball.y - y) < touch) for (const x of row) {
    const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy) || 0.01;
    if (d >= touch) continue;
    const nx = dx / d, ny = dy / d, into = ball.vx * nx + ball.vy * ny;
    ball.x = x + nx * touch; ball.y = y + ny * touch;
    if (into < 0) {
      ball.vx -= (1 + BOUNCE) * into * nx; ball.vy -= (1 + BOUNCE) * into * ny;
      ball.vx += (Math.random() - 0.5) * 7;                // no ball stands still on a pin
    }
  }
  if (!(before < floor.slots && ball.y >= floor.slots)) return;

  // It has come to the slots
  if (ball.floor === 0) {
    const slot = firstAt(ball.x); board.shows.push({ floor: 0, slot, left: 0.35 });
    if (FIRST[slot][0] === 'SPAWN' || board.balls.length >= most(time)) { ball.floor = 1; ball.vx *= 0.5; ball.vy *= 0.6; return; }
    const twin = { ...ball };
    for (const one of [ball, twin]) fly(one, 8 + Math.random() * 84, FLOORS[0].top + 1, 0, 0.45);
    board.balls.push(twin);
  } else if (ball.floor === 1) {
    const slot = Math.min(FACTION.length - 1, Math.floor(ball.x / 100 * FACTION.length));
    board.shows.push({ floor: 1, slot, left: 0.35 });
    ball.box = slot;
    fly(ball, FLOORS[2].left + BALL + Math.random() * (FLOORS[2].right - FLOORS[2].left - 2 * BALL), FLOORS[2].top, 2, 0.4 + slot % 3 * 0.08);
  } else {
    const slot = Math.max(0, Math.min(5, Math.floor((ball.x - BOX.wall) / CUP))), key = FACTIONS[FACTION[ball.box]][slot], [balls, men] = priceOf(key);
    ball.gone = true;
    board.cups[key] = (board.cups[key] || 0) + 1;
    board.shows.push({ floor: 2, box: ball.box, slot, left: 0.35 });
    if (board.cups[key] < balls) return;
    board.cups[key] = 0;
    board.news.push({ box: ball.box, slot, key, men, left: 1.3 });
    out(key, men);
  }
}

// ── How it looks ──────────────────────────────────────────────────────────────
// Both boards side by side where there is room, otherwise only the one of your side. The strip above them, as high as the bar of
// the site that lies over it at first, shows the balls that are kept.
const STRIP = 50, TALL = 72.3;
const HUES = [212, 262, 186, 28, 95, 0, 205, 46, 330];                // a colour for each faction
// Where the box of a faction stands: three below each other, under the three slots of floor 2 that lead there
const boxAt = f => [Math.floor(f / 3) * BOX.wide, 41 + f % 3 * (BOX.high + 0.6)];
const GLASS = { top: 4.5, high: BOX.high - 5 };                        // a cup, in its box
const boards = { canvas: document.getElementById('board'), w: 0, h: 0, sharp: 1, s: 1, at: [], plates: {}, ball: [], aims: [null, null], levels: [{}, {}], over: null };
const bctx = boards.canvas.getContext('2d');
function fitBoards() {
  const { canvas } = boards, w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  const two = w >= 700, middle = two && w >= 900 ? 160 : 0, wide = two ? (w - middle) / 2 : w, sharp = Math.min(2, devicePixelRatio || 1, Math.sqrt(4e6 / (w * h)));
  const s = Math.min((h - STRIP - 6) / TALL, (wide - 14) / 100), y = STRIP + Math.max(0, (h - STRIP - 6 - TALL * s) / 2);
  const place = (side, from) => ({ side, x: from + wide / 2 - 50 * s, y, rack: from + wide / 2 });
  Object.assign(boards, { w, h, sharp, s, plates: {}, at: two ? [place(0, 0), place(1, w - wide)] : [place(activeSide, 0)] });
  // The round buttons of the site and of the game are in the strip as well: left 58 pixels, right 108
  if (!two) boards.at[0].rack = ((canvas.offsetLeft ? 8 : 58) + w - 108) / 2;
  else if (!middle) { boards.at[0].rack = (58 + w / 2) / 2; boards.at[1].rack = (w / 2 + w - 108) / 2 - 24; }
  canvas.width = Math.round(w * sharp); canvas.height = Math.round(h * sharp);
  boards.ball = [['#d6f0ff', '#3aa0f5', '#0c4a94'], ['#ffe0da', '#f2604f', '#8c1c14']].map(colors => {      // a ball of each side
    const c = document.createElement('canvas'), r = BALL * s * sharp, n = c.width = c.height = Math.ceil(r * 2 + 2), b = c.getContext('2d'), g = b.createRadialGradient(n / 2 - r * 0.35, n / 2 - r * 0.4, r * 0.1, n / 2, n / 2, r);
    colors.forEach((color, i) => g.addColorStop([0, 0.45, 1][i], color));
    b.fillStyle = g; b.beginPath(); b.arc(n / 2, n / 2, r, 0, Math.PI * 2); b.fill();
    return c;
  });
}
addEventListener('sgl:langchange', () => { boards.plates = {}; });      // the words on them
const said = text => window.Sushi?.say?.(text) ?? text;
// Words in the middle of x, y, never wider than max
function words(c, text, x, y, px, max) {
  const all = said(text), size = px => { c.font = `800 ${px}px ${FONT}`; };
  size(px); size(px * Math.max(0.62, Math.min(1, max / c.measureText(all).width)));
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(all, x, y, max * 1.04);
}
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };      // an old iPad has no round corners
// A cup, seen from the side: how full, from 0 to 1
function glass(c, x, y, w, h, full = 1) {
  const top = y + h * (1 - full), r = Math.min(w * 0.28, h * full);
  c.beginPath(); c.moveTo(x, top); c.lineTo(x, y + h - r); c.quadraticCurveTo(x, y + h, x + r, y + h); c.lineTo(x + w - r, y + h); c.quadraticCurveTo(x + w, y + h, x + w, y + h - r); c.lineTo(x + w, top);
}
// who stands in the cup
function inCup(c, key, side, x, y, w, h) {
  const art = picture(key, side), wide = Math.min(w * 0.9, h * 0.84 * art.width / art.height), high = wide * art.height / art.width;
  c.drawImage(art, x + (w - wide) / 2, y + (h - high) * 0.62, wide, high);
}
// A board with everything that stands still, for a side: painted once
function plate(side) {
  return boards.plates[side] ??= (() => {
    const { s, sharp } = boards, el = document.createElement('canvas'), c = el.getContext('2d'), px = Math.max(10, Math.min(18, 3.1 * s));
    el.width = Math.ceil(100 * s * sharp); el.height = Math.ceil(TALL * s * sharp);
    c.scale(sharp, sharp); c.imageSmoothingQuality = 'high';
    box(c, 1, 1, 100 * s - 2, TALL * s - 2, 2.2 * s);
    c.fillStyle = shades(c, 0, 0, 0, TALL * s, side ? '#4a1826' : '#17296a', side ? '#200b15' : '#0b1438'); c.fill();
    c.strokeStyle = side ? '#ff8a7a' : '#6cc4ff'; c.lineWidth = 2; c.stroke();
    c.save(); c.clip();
    const pins = (floor, dx = 0, dy = 0) => { for (const [y, row] of floor.pins) for (const x of row) {
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc((x + dx) * s + 1, (y + dy) * s + 1.5, PIN * s * 1.1, 0, 7); c.fill();
      c.fillStyle = '#e7ecff'; c.beginPath(); c.arc((x + dx) * s, (y + dy) * s, PIN * s, 0, 7); c.fill();
    } };
    pins(FLOORS[0]); pins(FLOORS[1]);
    // floor 1: what becomes of the ball
    let x = 0;
    for (const [what, wide] of FIRST) {
      const twice = what === '×2', y = FLOORS[0].slots * s, h = 4.3 * s;
      c.fillStyle = twice ? shades(c, 0, y, 0, y + h, '#ffe48a', '#f0a81e') : shades(c, 0, y, 0, y + h, '#3fbf79', '#187a45');
      box(c, x * s + 1.5, y, wide * s - 3, h, 4); c.fill();
      c.fillStyle = twice ? '#3a2400' : '#fff';
      words(c, what, (x + wide / 2) * s, y + h / 2, px * (twice ? 1.15 : 0.95), wide * s - (twice ? 5 : 8));
      x += wide;
    }
    const each = 100 / FACTION.length;
    FACTION.forEach((name, i) => {
      // floor 2: the factions
      const y = FLOORS[1].slots * s, h = 4.4 * s, hue = HUES[i];
      c.fillStyle = shades(c, 0, y, 0, y + h, `hsl(${hue} 62% 48%)`, `hsl(${hue} 66% 30%)`);
      box(c, i * each * s + 1, y, each * s - 2, h, 4); c.fill();
      c.fillStyle = '#fff'; words(c, name, (i + 0.5) * each * s, y + h / 2, px * 0.92, each * s - 5);
      // its box, with a cup for each of its soldiers. The lines on a cup: one for every ten balls
      const [bx, by] = boxAt(i), left = bx * s, top = by * s;
      box(c, left + 1.5, top, BOX.wide * s - 3, BOX.high * s, 1.3 * s);
      c.fillStyle = shades(c, 0, top, 0, top + BOX.high * s, `hsl(${hue} 58% 30%)`, `hsl(${hue} 60% 17%)`); c.fill();
      c.strokeStyle = `hsl(${hue} 72% 62%)`; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = `hsl(${hue} 95% 84% / .75)`; words(c, name, left + BOX.wide * s / 2, top + 2.1 * s, Math.max(10, 2.9 * s), BOX.wide * s * 0.8);
      pins(FLOORS[2], bx, by);
      FACTIONS[name].forEach((key, n) => {
        const w = CUP * s - 2, cx = left + (BOX.wall + n * CUP) * s + 1, cy = top + GLASS.top * s, high = GLASS.high * s, [need] = priceOf(key);
        glass(c, cx, cy, w, high);
        c.fillStyle = side ? shades(c, 0, cy, 0, cy + high, '#fff4f2', '#f3bdb6') : shades(c, 0, cy, 0, cy + high, '#f1f5ff', '#b6c6f3'); c.fill();
        c.strokeStyle = '#fff'; c.lineWidth = 1.2; c.stroke();
        c.strokeStyle = side ? 'rgba(110,30,30,.6)' : 'rgba(25,45,120,.6)'; c.beginPath();
        for (let k = TIMES; k < need; k += TIMES) for (const [from, to] of [[0, 0.2], [0.8, 1]]) { const ly = cy + high * (1 - k / need); c.moveTo(cx + from * w, ly); c.lineTo(cx + to * w, ly); }
        c.stroke();
        inCup(c, key, side, cx, cy, w, high);
      });
    });
    c.restore();
    return el;
  })();
}
// Where a ball is on the board. On its way to another floor it flies in a curve; late: that much of the way behind (its tail)
function whereIs(ball, late = 0) {
  const [bx, by] = ball.floor === 2 ? boxAt(ball.box) : [0, 0];
  if (!(ball.flies > 0)) return [ball.x + bx, ball.y + by];
  const at = Math.max(0, 1 - ball.flies / ball.flight - late), [x, y] = ball.from, [tx, ty] = ball.to;
  return [x + (tx + bx - x) * at, y + (ty + by - y) * at - Math.sin(at * Math.PI) * 6];
}
function drawBoards() {
  const { w, h, sharp, s, at, aims } = boards;
  if (!state || !at.length) return;
  bctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  bctx.clearRect(0, 0, w, h);
  for (const { side, x, y, rack } of at) {
    const board = state.boards[side], levels = boards.levels[side], art = boards.ball[side], size = art.width / sharp, each = 100 / FACTION.length * s;
    const ball = (bx, by, k = 1) => bctx.drawImage(art, bx - size * k / 2, by - size * k / 2, size * k, size * k);
    const cup = (f, n) => { const [bx, by] = boxAt(f); return [(bx + BOX.wall + n * CUP) * s + 1, (by + GLASS.top) * s, CUP * s - 2, GLASS.high * s]; };
    // the balls it keeps, and the next one, that grows until it is there
    const gap = Math.min(22, 4 * s, (w < 700 ? w - 180 : w) / RACK), big = Math.min(1.6, gap * 0.9 / size), left = rack - gap * (RACK - 1) / 2, row = STRIP / 2 + 1;
    for (let i = 0; i < RACK; i++) {
      if (i < board.rack) { ball(left + i * gap, row, big); continue; }
      if (i === board.rack) ball(left + i * gap, row, big * Math.max(0, 1 - board.next / board.every) * 0.8);
      bctx.strokeStyle = 'rgba(255,255,255,.3)'; bctx.lineWidth = 1.5; bctx.beginPath(); bctx.arc(left + i * gap, row, gap * 0.36, 0, 7); bctx.stroke();
    }
    if (!board.touched && at.length > 1) { bctx.fillStyle = '#c5cdf0'; words(bctx, 'AUTO', left + gap * RACK + 14, row, 14, 60); }

    bctx.save(); bctx.translate(x, y);
    bctx.drawImage(plate(side), 0, 0, 100 * s, TALL * s);
    // the cups that have balls in them, as full as they are
    FACTION.forEach((name, f) => FACTIONS[name].forEach((key, n) => {
      const full = (board.cups[key] || 0) / priceOf(key)[0], level = levels[key] = (levels[key] || 0) + (full - (levels[key] || 0)) * 0.2;
      if (level < 0.02) return;
      const [cx, cy, cw, ch] = cup(f, n);
      glass(bctx, cx + 0.6, cy, cw - 1.2, ch - 0.6, level); bctx.fillStyle = '#ffc93c'; bctx.fill();
      inCup(bctx, key, side, cx, cy, cw, ch);
    }));
    for (const { floor, box: f, slot, left: life } of board.shows) {      // a slot that was hit
      bctx.fillStyle = `rgba(255,255,255,${life * 1.7})`;
      if (floor === 0) { const from = FIRST.slice(0, slot).reduce((sum, one) => sum + one[1], 0); box(bctx, from * s + 1.5, FLOORS[0].slots * s, FIRST[slot][1] * s - 3, 4.3 * s, 4); }
      else if (floor === 1) box(bctx, slot * each + 1, FLOORS[1].slots * s, each - 2, 4.4 * s, 4);
      else glass(bctx, ...cup(f, slot));
      bctx.fill();
    }
    for (const one of board.balls) {
      if (one.flies > 0) for (let i = 5; i; i--) { const [tx, ty] = whereIs(one, i * 0.07); bctx.globalAlpha = 0.34 - i * 0.055; ball(tx * s, ty * s, 1 - i * 0.09); }
      const [bx, by] = whereIs(one);
      bctx.globalAlpha = 1; ball(bx * s, by * s);
    }
    for (const { box: f, slot, key, men, left: life } of board.news) {      // out he walks: who he is, and how many
      const k = 1.3 - life, wide = 9 * s * (1 + Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * 0.5), face = picture(key, side), high = wide * face.height / face.width, [cx, cy, cw, ch] = cup(f, slot), r = wide * 0.52;
      const mx = Math.max(r + 3, Math.min(100 * s - r - 3, cx + cw / 2)), my = Math.min(TALL * s - r - 4 * s, cy + ch / 2 - Math.min(1, k * 2) * 2.5 * s), px = Math.max(11, 2.9 * s);
      bctx.globalAlpha = Math.min(1, life * 2.5);
      bctx.fillStyle = '#ffd76a'; bctx.beginPath(); bctx.arc(mx, my, r, 0, 7); bctx.fill();
      bctx.drawImage(face, mx - wide / 2, my - high / 2, wide, high);
      if (men > 1) { bctx.fillStyle = '#fff'; bctx.beginPath(); bctx.arc(mx + wide * 0.36, my - high * 0.42, 2.6 * s, 0, 7); bctx.fill(); bctx.fillStyle = '#8c1c14'; words(bctx, '×' + men, mx + wide * 0.36, my - high * 0.42, Math.max(13, 3.2 * s), 60); }
      label(UNIT_DEFS[key].name, 0, mx, my + r, px);
      bctx.globalAlpha = 1;
    }
    // Where the next ball will fall. Before the first one it goes to and fro
    const first = !mine && side === activeSide && !state.over, aim = aims[side] ?? (first ? 50 + Math.sin(performance.now() / 700) * 26 : null);
    if (aim !== null) {
      bctx.strokeStyle = 'rgba(255,215,106,.6)'; bctx.setLineDash([4, 5]); bctx.lineWidth = 2; bctx.beginPath(); bctx.moveTo(aim * s, 3 * s); bctx.lineTo(aim * s, FLOORS[0].slots * s); bctx.stroke(); bctx.setLineDash([]);
      bctx.globalAlpha = board.rack >= 1 ? 1 : 0.35; ball(aim * s, 1.9 * s, 1.25); bctx.globalAlpha = 1;
      if (first) { bctx.fillStyle = '#ffd76a'; words(bctx, 'TAP HERE', (aim < 50 ? aim + 14 : aim - 14) * s, 4 * s, Math.max(14, 3.8 * s), 24 * s); }
    }
    // the mouse is on a cup: who that is, how many balls are in it, and how many he takes
    if (boards.over?.side === side) { const { box: f, slot } = boards.over, key = FACTIONS[FACTION[f]][slot], [cx, cy, cw] = cup(f, slot); label(UNIT_DEFS[key].name, `${board.cups[key] || 0} / ${priceOf(key)[0]}`, cx + cw / 2, cy - 2.2 * s, Math.max(12, 3 * s)); }
    bctx.restore();
  }
}
// A name on a dark plate, and behind it a ball and how many, if that is asked. It stays on the board.
function label(name, balls, x, y, px) {
  const { s } = boards, text = said(name), dot = px * 0.38;
  bctx.font = `800 ${px}px ${FONT}`;
  const wide = bctx.measureText(text).width, all = wide + (balls ? bctx.measureText(balls).width + dot * 2 + px * 0.7 : 0) + px, left = Math.max(2, Math.min(100 * s - all - 2, x - all / 2));
  box(bctx, left, y - px * 0.8, all, px * 1.6, px * 0.5); bctx.fillStyle = 'rgba(8,12,36,.9)'; bctx.fill();
  bctx.fillStyle = '#ffd76a'; bctx.textAlign = 'left'; bctx.textBaseline = 'middle'; bctx.fillText(text, left + px / 2, y + px * 0.05);
  if (!balls) return;
  const at = left + px * 0.95 + wide + dot;
  bctx.fillText(balls, at + dot + px * 0.25, y + px * 0.05); bctx.beginPath(); bctx.arc(at, y, dot, 0, 7); bctx.fill();
}

// ── Mouse, fingers and keys ───────────────────────────────────────────────────
// Tap a board where the ball should fall. Hold, and one after the other falls. The side whose board you touch is yours.
// With keys: A and D, S on the left board, the arrows on the right one. So two can play at one computer.
{
  const { canvas, aims } = boards, held = new Map(), KEYS = { KeyA: [0, -1], KeyD: [0, 1], KeyS: [0, 0], ArrowLeft: [1, -1], ArrowRight: [1, 1], ArrowDown: [1, 0] };
  const spot = e => {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, { w, s, at } = boards, one = at[at.length > 1 && px > w / 2 ? 1 : 0];
    return one && { side: one.side, x: Math.max(2, Math.min(98, (px - one.x) / s)), cup: e.pointerType === 'mouse' && cupAt((px - one.x) / s, (e.clientY - r.top - one.y) / s) };
  };
  const cupAt = (x, y) => {      // the cup at that place of a board
    for (let f = 0; f < FACTION.length; f++) {
      const [bx, by] = boxAt(f), slot = Math.floor((x - bx - BOX.wall) / CUP), deep = y - by - GLASS.top;
      if (slot >= 0 && slot < 6 && deep >= 0 && deep <= GLASS.high) return { box: f, slot };
    }
  };
  const drop = ({ side, x }) => {
    if (!state || state.over || state.paused) return;
    if (!mine && state.time > 12) startGame();             // until now one only looked on: your battle begins at its beginning
    if (!dropBall(state.boards[side], x, true)) return;
    sent[side]++; begin();
    if (side !== activeSide) setSide(side);
  };
  const point = at => { if (at) { aims[at.side] = at.x; aims[1 - at.side] = null; boards.over = at.cup ? { side: at.side, ...at.cup } : null; } };
  canvas.addEventListener('pointermove', e => { const at = spot(e); point(at); if (at && held.has(e.pointerId)) held.set(e.pointerId, { ...held.get(e.pointerId), ...at }); });
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const at = spot(e); if (!at) return;
    point(at); drop(at); held.set(e.pointerId, { ...at, next: 0.45 });
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => { held.delete(e.pointerId); if (e.pointerType !== 'mouse') aims.fill(null); });
  canvas.addEventListener('pointerleave', () => { aims.fill(null); boards.over = null; });
  addEventListener('keydown', e => {
    const key = KEYS[e.code];
    if (!key || e.ctrlKey || e.metaKey || e.altKey || !document.getElementById('list').hidden) return;
    e.preventDefault();
    if (e.repeat || held.has(e.code)) return;
    const [side, way] = key;
    aims[side] ??= state.boards[side].aim;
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
