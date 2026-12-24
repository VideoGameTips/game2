// THE BALL BOARD. Every soldier comes out of it. Each side has one, with three floors of pins:
//
//   floor 1    ×2: the ball goes back up as two · SPAWN: it falls on to the next floor
//   floor 2    which faction. The ball waits there until its faction is open below
//   floor 3    which soldier of that faction. Each has a cup: it takes as many balls as the soldier is worth (PRICE), and when it is full he walks out
//
// Both sides get balls at the same pace. Whoever plays keeps up to RACK of them and says where each one falls; the other side drops its own at random.
// The board is reckoned in measures of its own, 100 across and TALL down, in the steps of the battle: it is the same board on every screen.
// Here is how the balls fall (boardStep) and how it looks (drawBoards). What a soldier is and does is in index.html.

// Six soldiers in each faction, in the order they stand on the board.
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
const PRICE = {
  aa: [1, 2], aps: [1, 2], atgun: [1, 2], autorifle: [1, 2], ceng: [1, 2], clusterarty: [1, 2], dmr: [1, 2], empt: [1, 2], energypistol: [1, 2],
  fortifier: [1, 2], gunship: [1, 2], hmg: [1, 2], medic: [1, 2], netlauncher: [1, 2], scoutbike: [1, 2], shockwave: [1, 2], spg: [1, 2],
  ar: [2, 1], artillery: [2, 1], flak: [2, 1], gatling: [2, 1], railgun: [2, 1], sniper: [2, 1], sniperelite: [2, 1], supt: [2, 1],
  mort: [3, 1], recon: [3, 1], zero: [3, 1],
  napalm: [4, 1], rpg: [4, 1], transport: [4, 1],
  thcp: [5, 1],
  ahcp: [8, 1], droneswarm: [8, 1],
};
const priceOf = key => PRICE[key] || [1, 1];
// The grade is what one of them is worth: from D to S
const gradeOf = key => { const [balls, men] = priceOf(key), worth = balls / men; return worth >= 5 ? 'S' : worth >= 3 ? 'A' : worth >= 2 ? 'B' : worth >= 1 ? 'C' : 'D'; };

const TALL = 72, BALL = 1.3, PIN = 0.55, FALL = 95, BOUNCE = 0.3;
const START = 5, RACK = 10, SLOWEST = 2.2, FASTEST = 1.8, SPEEDS_UP = 180;       // seconds from ball to ball: at first, and after three minutes
const MOST_BALLS = 40;                                            // on one board. More than that and ×2 lets the ball through as it is
// where a floor begins, its first row of pins, how many rows, and where its slots begin
const FLOORS = [{ top: 3.5, pins: 8, rows: 3, slots: 20 }, { top: 24.5, pins: 28.4, rows: 3, slots: 40.5 }, { top: 46.5, pins: 49.4, rows: 2, slots: 56.5 }];
const ROW = 4.2, APART = 100 / 16;
// The slots of floor 1 and how wide they are. Right above each ×2 a pin is missing: who aims well falls straight in, 8 times out of 10. At random it is 1 in 3
const FIRST = [['SPAWN', 22], ['×2', 6], ['SPAWN', 19], ['×2', 6], ['SPAWN', 19], ['×2', 6], ['SPAWN', 22]];
const hole = (floor, r, x) => floor === 0 && r === 1 && x % 25 === 0;
const firstAt = x => { let i = 0; for (let to = FIRST[0][1]; i < FIRST.length - 1 && x >= to; to += FIRST[++i][1]); return i; };

function newBoard(side) {
  return { side, rack: START, next: 1, aim: 50, touched: false, balls: [], cups: {}, waiting: FACTION.map(() => []), line: [], open: 0, openFor: 0, shows: [], news: [] };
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
    board.next += SLOWEST - (SLOWEST - FASTEST) * Math.min(1, time / SPEEDS_UP);
    if (board.rack < RACK) board.rack++; else dropBall(board, 5 + Math.random() * 90), board.rack++;
  }
  if (!shut && !board.touched && board.rack >= 1) dropBall(board, 5 + Math.random() * 90);
  for (const list of [board.shows, board.news]) for (let i = list.length; i--;) if ((list[i].left -= dt) <= 0) list.splice(i, 1);

  for (const ball of board.balls) if (ball.flies > 0) {
    ball.flies -= dt;
    const at = 1 - Math.max(0, ball.flies) / ball.flight, lift = Math.sin(at * Math.PI) * 6;
    ball.x = ball.from[0] + (ball.to[0] - ball.from[0]) * at; ball.y = ball.from[1] + (ball.to[1] - ball.from[1]) * at - lift;
    if (ball.flies <= 0) Object.assign(ball, { flies: 0, x: ball.to[0], y: ball.to[1], vx: (Math.random() - 0.5) * 10, vy: 0 });
  } else if (!ball.waits) for (let i = 0; i < 2 && !ball.flies && !ball.waits && !ball.gone; i++) fall(board, ball, dt / 2, out);
  board.balls = board.balls.filter(ball => !ball.gone);

  // Floor 3 shows one faction at a time: the one whose ball has waited longest. All that wait for it fall together.
  board.openFor += dt;
  if (board.line.length && board.openFor > 0.9 && !board.balls.some(ball => ball.floor === 2)) {
    const open = board.line[0], fallers = board.waiting[open];
    board.turned = open !== board.open;                    // (another faction: the cups turn over)
    board.open = open; board.openFor = 0;
    board.waiting[open] = []; board.line = board.line.filter(f => f !== open);
    fallers.forEach((ball, i) => { ball.waits = false; fly(ball, 5 + Math.random() * 90, FLOORS[2].top + 1, 2, 0.28 + i * 0.07); });
  }
}
function fall(board, ball, dt, out) {
  const floor = FLOORS[ball.floor], before = ball.y;
  ball.vy += FALL * dt;
  ball.x += ball.vx * dt; ball.y += ball.vy * dt;
  if (ball.x < BALL) { ball.x = BALL; ball.vx = Math.abs(ball.vx) * 0.6; } else if (ball.x > 100 - BALL) { ball.x = 100 - BALL; ball.vx = -Math.abs(ball.vx) * 0.6; }
  // the pins: only the row it is at
  const r = Math.round((ball.y - floor.pins) / ROW);
  if (r >= 0 && r < floor.rows) {
    const y = floor.pins + r * ROW, first = r % 2 ? APART : APART / 2, c = Math.max(0, Math.round((ball.x - first) / APART)), x = first + c * APART;
    const dx = ball.x - x, dy = ball.y - y, d = Math.hypot(dx, dy) || 0.01, touch = BALL + PIN;
    if (d < touch && x < 100 && !hole(ball.floor, r, x)) {
      const nx = dx / d, ny = dy / d, into = ball.vx * nx + ball.vy * ny;
      ball.x = x + nx * touch; ball.y = y + ny * touch;
      if (into < 0) {
        ball.vx -= (1 + BOUNCE) * into * nx; ball.vy -= (1 + BOUNCE) * into * ny;
        ball.vx += (Math.random() - 0.5) * 7;              // no ball stands still on a pin
        ball.tick = 0.12;
      }
    }
  }
  if (ball.tick > 0) ball.tick -= dt;
  if (!(before < floor.slots && ball.y >= floor.slots)) return;

  // It has come to the slots
  if (ball.floor === 0) {
    const slot = firstAt(ball.x); board.shows.push({ floor: 0, slot, left: 0.35 });
    if (FIRST[slot][0] === 'SPAWN' || board.balls.length >= MOST_BALLS) { ball.floor = 1; ball.vx *= 0.5; ball.vy *= 0.6; return; }
    const twin = { ...ball };
    for (const one of [ball, twin]) fly(one, 8 + Math.random() * 84, FLOORS[0].top + 1, 0, 0.45);
    board.balls.push(twin);
  } else if (ball.floor === 1) {
    const slot = Math.min(FACTION.length - 1, Math.floor(ball.x / 100 * FACTION.length));
    ball.waits = true; ball.vx = ball.vy = 0;
    ball.x = (slot + 0.5) * 100 / FACTION.length; ball.y = floor.slots + 2;
    board.waiting[slot].push(ball); board.shows.push({ floor: 1, slot, left: 0.35 });
    if (!board.line.includes(slot)) board.line.push(slot);
  } else {
    const slot = Math.min(5, Math.floor(ball.x / 100 * 6)), key = FACTIONS[FACTION[board.open]][slot], [balls, men] = priceOf(key);
    ball.gone = true;
    board.cups[key] = (board.cups[key] || 0) + 1;
    board.shows.push({ floor: 2, slot, left: 0.35 });
    if (board.cups[key] < balls) return;
    board.cups[key] = 0;
    board.news.push({ slot, key, men, left: 1 });
    out(key, men);
  }
}

// ── How it looks ──────────────────────────────────────────────────────────────
// Both boards side by side where there is room, otherwise only the one of your side. The strip above them, as high as the bar of
// the site that lies over it at first, shows the balls that are kept.
const STRIP = 50;
const HUES = [212, 262, 186, 28, 95, 0, 205, 46, 330];                // a colour for each faction
const boards = { canvas: document.getElementById('board'), w: 0, h: 0, sharp: 1, s: 1, at: [], plates: {}, ball: [], aims: [null, null] };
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
// Words in the middle of x, y, never wider than max: smaller, or in two lines when there are two words
function words(c, text, x, y, px, max, lines = 1) {
  const all = said(text), cut = lines > 1 && /\s/.test(all) ? all.split(/\s+/) : [all];
  const size = parts => { c.font = `800 ${px}px ${FONT}`; return Math.min(1, max / Math.max(...parts.map(part => c.measureText(part).width))); };
  let rows = [all];
  if (cut.length > 1 && size([all]) < 0.95) { let best = 0; for (let i = 1; i < cut.length; i++) { const two = [cut.slice(0, i).join(' '), cut.slice(i).join(' ')], fits = size(two); if (fits > best) { best = fits; rows = two; } } }
  const at = Math.max(0.62, size(rows)) * px;
  c.font = `800 ${at}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  rows.forEach((part, i) => c.fillText(part, x, y + (i - (rows.length - 1) / 2) * at * 1.06, max * 1.04));
}
const box = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); };      // an old iPad has no round corners
// A board with everything that stands still, for a side and the faction that is open on it: painted once
function plate(side, open) {
  return boards.plates[side * 9 + open] ??= (() => {
    const { s, sharp } = boards, el = document.createElement('canvas'), c = el.getContext('2d'), px = Math.max(10, Math.min(18, 3.1 * s));
    el.width = Math.ceil(100 * s * sharp); el.height = Math.ceil(TALL * s * sharp);
    c.scale(sharp, sharp);
    box(c, 1, 1, 100 * s - 2, TALL * s - 2, 2.2 * s);
    c.fillStyle = shades(c, 0, 0, 0, TALL * s, side ? '#4a1826' : '#17296a', side ? '#200b15' : '#0b1438'); c.fill();
    c.strokeStyle = side ? '#ff8a7a' : '#6cc4ff'; c.lineWidth = 2; c.stroke();
    c.save(); c.clip();
    // the pins
    FLOORS.forEach((floor, f) => { for (let r = 0; r < floor.rows; r++) for (let x = r % 2 ? APART : APART / 2; x < 100; x += APART) if (!hole(f, r, x)) {
      const y = floor.pins + r * ROW;
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.arc(x * s + 1, y * s + 1.5, PIN * s * 1.1, 0, 7); c.fill();
      c.fillStyle = '#e7ecff'; c.beginPath(); c.arc(x * s, y * s, PIN * s, 0, 7); c.fill();
    } });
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
    // floor 2: the factions
    const each = 100 / FACTION.length;
    FACTION.forEach((name, i) => {
      const y = FLOORS[1].slots * s, h = 5.2 * s;
      c.fillStyle = shades(c, 0, y, 0, y + h, `hsl(${HUES[i]} 62% ${i === open ? 50 : 40}%)`, `hsl(${HUES[i]} 66% ${i === open ? 34 : 24}%)`);
      box(c, i * each * s + 1, y, each * s - 2, h, 4); c.fill();
      if (i === open) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
      c.fillStyle = '#fff'; words(c, name, (i + 0.5) * each * s, y + h / 2, px * 0.92, each * s - 5);
    });
    // floor 3: the units of the faction that is open, in its light
    const top = FLOORS[2].top * s, mid = (open + 0.5) * each * s;
    c.fillStyle = `hsl(${HUES[open]} 80% 60% / .2)`;
    c.beginPath(); c.moveTo(mid - each * s / 2, top - 0.8 * s); c.lineTo(mid + each * s / 2, top - 0.8 * s); c.lineTo(100 * s, FLOORS[2].slots * s); c.lineTo(0, FLOORS[2].slots * s); c.fill();
    FACTIONS[FACTION[open]].forEach((key, i) => {
      const w = 100 / 6 * s, y = FLOORS[2].slots * s, h = (TALL - FLOORS[2].slots - 0.9) * s, art = picture(key, side), wide = Math.min(w - 8, 6.6 * s * art.width / art.height), high = wide * art.height / art.width;
      c.fillStyle = side ? shades(c, 0, y, 0, y + h, '#fff4f2', '#f3bdb6') : shades(c, 0, y, 0, y + h, '#f1f5ff', '#b6c6f3');
      box(c, i * w + 2, y, w - 4, h, 6); c.fill();
      c.drawImage(art, (i + 0.5) * w - wide / 2, y + 3.5 * s, wide, high);
      c.fillStyle = side ? '#4a1616' : '#16204a';
      words(c, UNIT_DEFS[key].name, (i + 0.5) * w, y + h - 2.6 * s, px * 0.84, w - 8, 2);
    });
    c.restore();
    return el;
  })();
}
function drawBoards() {
  const { w, h, sharp, s, at, aims } = boards;
  if (!state || !at.length) return;
  bctx.setTransform(sharp, 0, 0, sharp, 0, 0);
  bctx.clearRect(0, 0, w, h);
  for (const { side, x, y, rack } of at) {
    const board = state.boards[side], art = boards.ball[side], size = art.width / sharp, floor3 = FLOORS[2].slots * s, cup = 100 / 6 * s, each = 100 / FACTION.length * s;
    const ball = (bx, by, k = 1) => bctx.drawImage(art, bx - size * k / 2, by - size * k / 2, size * k, size * k);
    // the balls it keeps
    const gap = Math.min(22, 4 * s, (w < 700 ? w - 180 : w) / RACK), big = Math.min(1.6, gap * 0.9 / size), left = rack - gap * (RACK - 1) / 2, row = STRIP / 2 + 1;
    for (let i = 0; i < RACK; i++) {
      if (i < board.rack) { ball(left + i * gap, row, big); continue; }
      bctx.strokeStyle = 'rgba(255,255,255,.3)'; bctx.lineWidth = 1.5; bctx.beginPath(); bctx.arc(left + i * gap, row, gap * 0.36, 0, 7); bctx.stroke();
    }
    if (!board.touched && at.length > 1) { bctx.fillStyle = '#c5cdf0'; words(bctx, 'AUTO', left + gap * RACK + 14, row, 14, 60); }

    bctx.save(); bctx.translate(x, y);
    const sheet = plate(side, board.open);
    bctx.drawImage(sheet, 0, 0, 100 * s, TALL * s);
    if (board.turned && board.openFor < 0.18) {              // the cups turn over
      bctx.fillStyle = side ? '#2a0f1a' : '#0d1840'; bctx.fillRect(3, floor3, 100 * s - 6, (TALL - 0.6) * s - floor3);
      const k = board.openFor / 0.18, tall = (TALL - FLOORS[2].slots) * s, by = floor3 * sharp;
      bctx.drawImage(sheet, 0, by, sheet.width, sheet.height - by, 0, floor3 + tall * (1 - k) / 2, 100 * s, tall * k);
    } else FACTIONS[FACTION[board.open]].forEach((key, i) => {      // how full they are
      const [need] = priceOf(key), have = board.cups[key] || 0, r = Math.min(1.05 * s, (cup - 10) / need / 2.3), step = r * 2.35;
      for (let n = 0; n < need; n++) {
        const cx = (i + 0.5) * cup + (n - (need - 1) / 2) * step, cy = floor3 + 1.9 * s;
        bctx.beginPath(); bctx.arc(cx, cy, r, 0, 7);
        bctx.fillStyle = n < have ? side ? '#e2483c' : '#2f86e6' : 'rgba(20,30,70,.16)'; bctx.fill();
        bctx.strokeStyle = side ? 'rgba(90,20,20,.55)' : 'rgba(20,40,100,.55)'; bctx.lineWidth = 1.2; bctx.stroke();
      }
    });
    for (const { floor, slot, left: life } of board.shows) {      // a slot that was hit
      bctx.fillStyle = `rgba(255,255,255,${life * 1.7})`;
      if (floor === 0) { const from = FIRST.slice(0, slot).reduce((sum, one) => sum + one[1], 0); box(bctx, from * s + 1.5, FLOORS[0].slots * s, FIRST[slot][1] * s - 3, 4.3 * s, 4); }
      else if (floor === 1) box(bctx, slot * each + 1, FLOORS[1].slots * s, each - 2, 5.2 * s, 4);
      else box(bctx, slot * cup + 2, floor3, cup - 4, (TALL - FLOORS[2].slots - 0.9) * s, 6);
      bctx.fill();
    }
    for (const one of board.balls) if (!one.waits) ball(one.x * s, one.y * s);
    board.waiting.forEach((list, i) => {
      if (!list.length) return;
      const cx = (i + 0.5) * each, cy = (FLOORS[1].slots - 1.1) * s;
      list.slice(0, 3).forEach((_, n) => ball(cx + (n - (Math.min(3, list.length) - 1) / 2) * size * 0.85, cy));
      if (list.length > 3) { bctx.fillStyle = '#ffe48a'; words(bctx, '+' + (list.length - 3), cx, cy - size, 13, each); }
    });
    for (const { slot, key, men, left: life } of board.news) {      // out he walks
      const k = 1 - life, grow = 1 + Math.sin(Math.min(1, k * 2.2) * Math.PI / 2) * 0.5, face = picture(key, side), wide = 11 * s * grow, high = wide * face.height / face.width;
      bctx.globalAlpha = Math.min(1, life * 2.5);
      bctx.fillStyle = 'rgba(255,215,106,.92)'; bctx.beginPath(); bctx.arc((slot + 0.5) * cup, floor3 + 5 * s, wide * 0.5, 0, 7); bctx.fill();
      bctx.drawImage(face, (slot + 0.5) * cup - wide / 2, floor3 + 5 * s - high / 2, wide, high);
      if (men > 1) { bctx.fillStyle = '#fff'; bctx.beginPath(); bctx.arc((slot + 0.5) * cup + wide * 0.36, floor3 + 5 * s - high * 0.42, 2.6 * s, 0, 7); bctx.fill(); bctx.fillStyle = '#8c1c14'; words(bctx, '×' + men, (slot + 0.5) * cup + wide * 0.36, floor3 + 5 * s - high * 0.42, Math.max(13, 3.2 * s), 60); }
      bctx.globalAlpha = 1;
    }
    // Where the next ball will fall. Before the first one it goes to and fro
    const first = !mine && side === activeSide && !state.over, aim = aims[side] ?? (first ? 50 + Math.sin(performance.now() / 700) * 26 : null);
    if (aim !== null) {
      bctx.strokeStyle = 'rgba(255,215,106,.6)'; bctx.setLineDash([4, 5]); bctx.lineWidth = 2; bctx.beginPath(); bctx.moveTo(aim * s, 3 * s); bctx.lineTo(aim * s, FLOORS[0].slots * s); bctx.stroke(); bctx.setLineDash([]);
      bctx.globalAlpha = board.rack >= 1 ? 1 : 0.35; ball(aim * s, 1.9 * s, 1.25); bctx.globalAlpha = 1;
      if (first) { bctx.fillStyle = '#ffd76a'; words(bctx, 'TAP HERE', (aim < 50 ? aim + 14 : aim - 14) * s, 4 * s, Math.max(14, 3.8 * s), 24 * s); }
    }
    bctx.restore();
  }
}

// ── Mouse, fingers and keys ───────────────────────────────────────────────────
// Tap a board where the ball should fall. Hold, and one after the other falls. The side whose board you touch is yours.
// With keys: A and D, S on the left board, the arrows on the right one. So two can play at one computer.
{
  const { canvas, aims } = boards, held = new Map(), KEYS = { KeyA: [0, -1], KeyD: [0, 1], KeyS: [0, 0], ArrowLeft: [1, -1], ArrowRight: [1, 1], ArrowDown: [1, 0] };
  const spot = e => {
    const r = canvas.getBoundingClientRect(), px = e.clientX - r.left, { w, s, at } = boards, one = at[at.length > 1 && px > w / 2 ? 1 : 0];
    return one && { side: one.side, x: Math.max(2, Math.min(98, (px - one.x) / s)) };
  };
  const drop = ({ side, x }) => {
    if (!state || state.over || state.paused || !dropBall(state.boards[side], x, true)) return;
    sent[side]++; begin();
    if (side !== activeSide) setSide(side);
  };
  const point = at => { if (at) { aims[at.side] = at.x; aims[1 - at.side] = null; } };
  canvas.addEventListener('pointermove', e => { const at = spot(e); point(at); if (at && held.has(e.pointerId)) held.set(e.pointerId, { ...held.get(e.pointerId), ...at }); });
  canvas.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    const at = spot(e); if (!at) return;
    point(at); drop(at); held.set(e.pointerId, { ...at, next: 0.45 });
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, e => { held.delete(e.pointerId); if (e.pointerType !== 'mouse') aims.fill(null); });
  canvas.addEventListener('pointerleave', () => aims.fill(null));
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
