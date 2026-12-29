// 한 박자: 규칙만 담은 파일. 화면을 모르기 때문에 봇으로 수천 판을 돌려 볼 수 있다.
// 한 턴 = 내가 움직인다 → 겨누던 적이 한꺼번에 친다 → 나머지 적이 움직이거나 겨눈다 → 예고된 적이 나타난다.
// 한 판 = 방 일곱 개와 왕좌. 방을 비우면 문 두 개 중 하나를 고른다. 문에 그려진 적은 그 뒤로도 계속 나온다.
export const N = 6;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const LAST = 8, LEVELS = 5;
export const kingHp = (s) => 4 + s.level; // 단계가 오를수록 왕이 질기고, 방마다 더 잡아야 하고, 5단계는 목숨 둘로 시작한다
const NEED = [0, 3, 4, 5, 6, 7, 8, 9, 0]; // 방마다 잡아야 하는 수
export const need = (s) => s.depth === LAST ? 0 : NEED[s.depth] + (s.level >> 1);
export const FOES = ["cannon", "axe", "bomb", "ram", "hex"];
export const RELICS = ["shield", "push", "swift", "combo", "vital", "thorn"];

/** 방의 모양. #은 기둥(공격을 막는다), o는 구덩이(돌진하거나 밀린 적이 떨어진다) */
export const MAPS = {
  open: "....../....../....../....../....../......",
  pillars: "....../.#..#./....../....../.#..#./......",
  pit: "....../....../..oo../..oo../....../......",
  corners: "#....#/....../..#o../..o#../....../#....#",
  canal: "....../.o..o./.o..o./....../..##../......",
  islands: "o....o/....../...#../..#.../....../o....o",
  broken: "....../.#..../...oo./.oo.../....#./......",
  throne: "....../.#..#./....../....../.o..o./......",
};
const MAP_LIST = ["pillars", "pit", "corners", "canal", "islands", "broken"];

const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const at = (list, x, y) => { for (const e of list) if (e.x === x && e.y === y) return e; return null; };
export const ground = (s, x, y) => inside(x, y) ? s.map[y * (N + 1) + x] : "#";

export function random(seed) { // 같은 씨앗이면 같은 판
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function roll(s) { const v = random(s.rng)(); s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return v; }
const pick = (s, list) => list[Math.floor(roll(s) * list.length)];

// ---------- 판과 방 ----------
export function create(seed, level = 1) {
  const s = { rng: seed >>> 0, level, depth: 0, hp: level >= LEVELS ? 2 : 3, max: 3, score: 0, kills: 0, best: 0, turns: 0, relics: [], pool: { spear: 3 }, id: 1, over: false, won: false };
  open(s, { map: "open", foe: null });
  return s;
}
export const clone = (s) => ({ ...s, enemies: s.enemies.map((e) => ({ ...e })), next: s.next.map((e) => ({ ...e })) });
export const has = (s, relic) => s.relics.includes(relic);

function open(s, door) {
  s.depth++; s.name = door.map; s.map = MAPS[door.map]; s.phase = "fight"; s.doors = null;
  s.turn = 0; s.down = 0; s.wait = 0; s.hits = 0; s.guard = has(s, "shield"); s.enemies = []; s.next = [];
  [s.x, s.y] = [[2, 4], [3, 4], [2, 3], [1, 4]].find(([x, y]) => ground(s, x, y) === ".");
  if (s.depth === LAST) s.enemies.push({ id: s.id++, type: "king", x: 2, y: 0, hp: kingHp(s), beat: 0, aim: null, rest: true });
  const first = s.depth === 1 ? ["spear", "spear"] : s.depth === LAST ? [kind(s), kind(s)] : [door.foe, "spear", ...(s.depth > 3 ? [kind(s)] : [])];
  for (const type of first) { const p = edge(s, 3); if (p) s.enemies.push(foe(s, type, p[0], p[1])); }
}
const foe = (s, type, x, y) => ({ id: s.id++, type, x, y, aim: null, rest: false });

function kind(s) { // 지금까지 고른 문이 나올 적을 정한다
  let sum = 0; for (const k in s.pool) sum += s.pool[k];
  let r = roll(s) * sum; for (const k in s.pool) if ((r -= s.pool[k]) < 0) return k;
  return "spear";
}
function edge(s, far) { // 가장자리의 빈칸
  const free = [];
  for (let i = 0; i < N; i++) for (const [x, y] of i === 0 || i === N - 1 ? [[i, 0], [i, N - 1]] : [[i, 0], [i, N - 1], [0, i], [N - 1, i]])
    if (ground(s, x, y) === "." && !at(s.enemies, x, y) && !at(s.next, x, y) && Math.abs(x - s.x) + Math.abs(y - s.y) >= far) free.push([x, y]);
  return free.length ? pick(s, free) : null;
}
function makeDoors(s) {
  const last = s.depth + 1 === LAST;
  // 처음에는 다루기 쉬운 적부터 보여 준다
  const foes = s.depth === 1 ? ["cannon", "axe"] : s.depth === 2 ? ["cannon", "axe", "bomb", "ram"] : [...FOES], maps = [...MAP_LIST], gifts = RELICS.filter((r) => !has(s, r));
  const take = (list) => list.splice(Math.floor(roll(s) * list.length), 1)[0];
  const doors = [0, 1].map(() => ({ foe: last ? "king" : take(foes), map: last ? "throne" : take(maps), gift: take(gifts) ?? "" })); // 보물을 다 모았으면 금화와 큰 심장이 다시 나온다
  doors.forEach((d, i) => { d.gift ||= ["gold", "vital"][i]; });
  if (s.hp < s.max && (s.hp === 1 || roll(s) < .55)) doors[roll(s) < .5 ? 0 : 1].gift = "heal";
  return doors;
}
/** 문을 골라 다음 방으로 간다 */
export function choose(s, i) {
  const d = s.doors[i]; s.relics = [...s.relics];
  if (d.gift === "heal") s.hp = Math.min(s.max, s.hp + 1);
  else if (d.gift === "gold") s.score += 200;
  else { if (!has(s, d.gift)) s.relics.push(d.gift); if (d.gift === "vital") { s.max++; s.hp++; } }
  if (d.foe !== "king") s.pool = { ...s.pool, [d.foe]: (s.pool[d.foe] ?? 0) + 2 };
  open(s, d);
}

// ---------- 공격 범위 ----------
const line = (e, s, dx, dy, reach, out) => { for (let k = 1; k <= reach; k++) { const x = e.x + dx * k, y = e.y + dy * k; if (ground(s, x, y) === "#") break; out.push([x, y]); } return out; };
const CROSS = DIRS, SLANT = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

/** 겨눈 적이 다음 박자에 때릴 칸들 */
export function cells(e, s) {
  if (!e.aim) return [];
  const [dx, dy] = e.aim, out = [], put = (x, y) => { if (ground(s, x, y) !== "#") out.push([x, y]); };
  if (e.type === "spear") return line(e, s, dx, dy, 2, out);
  if (e.type === "cannon") return line(e, s, dx, dy, N, out);
  if (e.type === "axe") { for (const k of [-1, 0, 1]) put(e.x + dx + dy * k, e.y + dy + dx * k); return out; }
  if (e.type === "bomb") { for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) put(e.x + x, e.y + y); return out; }
  if (e.type === "hex") { put(e.tx, e.ty); for (const [x, y] of SLANT) put(e.tx + x, e.ty + y); return out; }
  if (e.type === "king") { for (const [x, y] of e.beat % 2 ? SLANT : CROSS) line(e, s, x, y, N, out); return out; }
  for (let k = 1; k < N; k++) { // 돌진은 처음 닿는 것이나 구덩이에서 멈춘다
    const x = e.x + dx * k, y = e.y + dy * k, g = ground(s, x, y);
    if (g === "#") break;
    out.push([x, y]);
    if (g === "o" || (s.x === x && s.y === y) || at(s.enemies, x, y)) break;
  }
  return out;
}
/** 화면에 예고할 칸. 내가 비켜도 돌진은 같은 줄을 계속 달리므로, 나를 빼고 처음 닿는 것까지 보여 준다 */
export const warned = (e, s) => cells(e, e.type === "ram" ? { ...s, x: -1, y: -1 } : s);

// ---------- 내가 할 수 있는 일 ----------
export function inLine(s, dir) { // 그 방향으로 처음 보이는 적. 기둥 너머는 보이지 않는다
  const [dx, dy] = DIRS[dir];
  for (let k = 1; k < N; k++) { const x = s.x + dx * k, y = s.y + dy * k; if (ground(s, x, y) === "#") return null; const e = at(s.enemies, x, y); if (e) return e; }
  return null;
}
function pushable(s, dx, dy) {
  const e = at(s.enemies, s.x + dx, s.y + dy), x = s.x + dx * 2, y = s.y + dy * 2;
  return has(s, "push") && e.type !== "king" && ground(s, x, y) !== "#" && !at(s.enemies, x, y);
}
export function legal(s, a) {
  if (s.over || s.phase !== "fight") return false;
  if (a.kind === "wait") return true;
  const [dx, dy] = DIRS[a.dir];
  if (a.kind === "move") return ground(s, s.x + dx, s.y + dy) === "." && (!at(s.enemies, s.x + dx, s.y + dy) || pushable(s, dx, dy));
  return s.wait === 0 && !!inLine(s, a.dir);
}
const ALL = [{ kind: "wait" }, ...[0, 1, 2, 3].flatMap((dir) => [{ kind: "move", dir }, { kind: "swap", dir }])];
export const actions = (s) => ALL.filter((a) => legal(s, a));
export const rest = (s) => has(s, "swift") ? 2 : 3; // 자리를 바꾸고 쉬는 턴

// ---------- 한 턴 ----------
/** 한 턴을 진행하고, 화면이 보여줄 일을 차례대로 돌려준다 */
export function step(s, a) {
  const log = [], dead = new Set(), fell = [];
  s.turn++; s.turns++;
  if (s.wait > 0) s.wait--;
  if (a.kind === "move") {
    const [dx, dy] = DIRS[a.dir], e = at(s.enemies, s.x + dx, s.y + dy); s.x += dx; s.y += dy; log.push({ t: "move" });
    if (e) { e.x += dx; e.y += dy; const pit = ground(s, e.x, e.y) === "o"; log.push({ t: "push", id: e.id, fall: pit, to: [e.x, e.y] }); if (pit) { fell.push(e.id); s.enemies = s.enemies.filter((o) => o !== e); } }
  } else if (a.kind === "swap") {
    const e = inLine(s, a.dir), { x, y } = e;
    e.x = s.x; e.y = s.y; s.x = x; s.y = y; s.wait = rest(s);
    log.push({ t: "swap", id: e.id });
  } else log.push({ t: "wait" });

  // 1. 겨누던 적이 한꺼번에 친다
  const fired = s.enemies.filter((e) => e.aim); let hurt = false, king = null;
  for (const e of fired) {
    const c = cells(e, s), f = { t: "fire", id: e.id, type: e.type, from: [e.x, e.y], aim: e.aim, cells: c };
    log.push(f); if (e.type === "ram") f.path = c.filter(([x, y]) => !(s.x === x && s.y === y) && !at(s.enemies, x, y)); // 닿은 것 바로 앞까지
    for (const [x, y] of c) {
      if (s.x === x && s.y === y) hurt = true;
      const o = at(s.enemies, x, y);
      if (o && o !== e) { if (o.type === "king") king = o; else dead.add(o); }
    }
    if (e.type === "bomb") e.gone = true;
  }
  if (hurt && s.guard) { s.guard = false; hurt = false; log.push({ t: "guard" }); }
  // 돌진한 적은 쏜 순간의 자리로 멈출 곳을 정한다. 둘이 같은 칸에 멈추면 뒤에 온 쪽이 한 칸 물러선다
  for (const e of fired) {
    if (e.type === "ram" && !dead.has(e)) {
      const f = log.find((l) => l.t === "fire" && l.id === e.id), stop = [...f.path].reverse().find(([x, y]) => !s.enemies.some((o) => o !== e && !dead.has(o) && o.x === x && o.y === y));
      if (stop) [e.x, e.y] = stop; f.to = [e.x, e.y];
      if (ground(s, e.x, e.y) === "o") { dead.add(e); fell.push(e.id); }
    }
    e.aim = null; e.rest = true; e.beat = (e.beat ?? 0) + 1;
  }
  if (hurt && has(s, "thorn")) { const near = s.enemies.filter((e) => e.type !== "king" && Math.max(Math.abs(e.x - s.x), Math.abs(e.y - s.y)) === 1); if (near.length) log.push({ t: "thorn" }); near.forEach((e) => dead.add(e)); }
  const alone = s.enemies.filter((e) => e.gone && !dead.has(e)), ids = [...new Set([...fell, ...[...dead].map((e) => e.id)])], n = ids.length;
  if (n) {
    s.kills += n; s.down += n; s.best = Math.max(s.best, n); s.score += n * n * 10; // 한 번에 여럿을 잡을수록 크게
    log.push({ t: "die", ids, n, fell });
    if (n > 1 && has(s, "combo") && s.wait) { s.wait = 0; log.push({ t: "ready" }); }
  }
  if (alone.length) log.push({ t: "die", ids: alone.map((e) => e.id), n: 0, fell: [] });
  s.enemies = s.enemies.filter((e) => !dead.has(e) && !e.gone);
  if (king) { king.hp--; s.score += 50; log.push({ t: "king", id: king.id, hp: king.hp }); }
  if (hurt) { s.hp--; s.hits++; log.push({ t: "hurt" }); if (s.hp <= 0) { s.over = true; log.push({ t: "over" }); return log; } }
  if (s.lesson) return log;

  // 2. 방을 비웠으면 문이 열린다
  if (king && king.hp <= 0) { s.over = s.won = true; s.phase = "won"; s.score += 500 + s.hp * 100; log.push({ t: "won", ids: s.enemies.map((e) => e.id) }); s.enemies = []; s.next = []; return log; }
  if (s.depth < LAST && s.down >= need(s)) {
    const clean = s.hits === 0; s.score += s.depth * (clean ? 40 : 20); s.phase = "doors"; s.doors = makeDoors(s);
    log.push({ t: "clear", ids: s.enemies.map((e) => e.id), clean }); s.enemies = []; s.next = []; return log;
  }

  // 3. 나머지는 겨누거나 다가온다
  const far = flood(s);
  for (const e of s.enemies) { if (e.rest) e.rest = false; else think(s, e, far); } // 친 다음에는 한 박자 쉰다
  // 4. 예고된 자리에 새 적이 나타나고, 다음 적을 예고한다
  for (const p of s.next) if (!at(s.enemies, p.x, p.y) && !(s.x === p.x && s.y === p.y)) { s.enemies.push({ ...foe(s, p.type, p.x, p.y), rest: true }); log.push({ t: "spawn" }); }
  s.next = [];
  const want = Math.min(9, 2 + Math.floor((s.depth + s.level) / 2) + Math.floor(s.turn / 9)), quick = s.depth + s.level > 4 || s.turn % 2 === 0;
  if (s.enemies.length < want && (quick || s.enemies.length < 2)) for (let k = s.enemies.length + 2 < want ? 2 : 1; k > 0; k--) { const p = edge(s, 3); if (p) s.next.push({ x: p[0], y: p[1], type: kind(s) }); }
  return log;
}

function flood(s) { // 나까지 걸어서 몇 칸인지. 기둥과 구덩이를 돌아온다
  const d = new Array(N * N).fill(99), q = [s.y * N + s.x]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) { const x = q[i] % N, y = (q[i] - x) / N; for (const [dx, dy] of DIRS) if (ground(s, x + dx, y + dy) === "." && d[(y + dy) * N + x + dx] === 99) { d[(y + dy) * N + x + dx] = d[q[i]] + 1; q.push((y + dy) * N + x + dx); } }
  return d;
}
function sees(s, e) { // 같은 줄이고 사이에 기둥이 없는가
  const dx = Math.sign(s.x - e.x), dy = Math.sign(s.y - e.y); if (dx && dy) return false;
  for (let k = 1; k < N; k++) { const x = e.x + dx * k, y = e.y + dy * k; if (ground(s, x, y) === "#") return false; if (x === s.x && y === s.y) return true; }
  return false;
}
function think(s, e, far) {
  const dx = s.x - e.x, dy = s.y - e.y, ax = Math.abs(dx), ay = Math.abs(dy), dir = [Math.sign(dx), Math.sign(dy)];
  if (e.type === "spear" && ax + ay <= 2 && sees(s, e)) { e.aim = dir; return; }
  if ((e.type === "cannon" || e.type === "ram") && sees(s, e)) { e.aim = dir; return; }
  if (e.type === "bomb" && Math.max(ax, ay) <= 1) { e.aim = [0, 0]; return; }
  if (e.type === "axe" && Math.max(ax, ay) <= 1) { e.aim = dx ? [dir[0], 0] : dir; return; }
  if (e.type === "hex") { if ((e.cool = (e.cool ?? 1) - 1) < 0) { e.cool = 1; e.aim = [0, 0]; e.tx = s.x; e.ty = s.y; return; } if (ax + ay < 5) return; }
  if (e.type === "king" && (e.walk || e.hp <= 2)) { e.walk = false; e.aim = [0, 0]; return; } // 걷고, 겨누고, 친다. 약해지면 걷지 않고 곧바로 겨눈다
  e.walk = true;
  let best = 1e9, to = null; const lines = e.type === "cannon" || e.type === "ram";
  for (const [mx, my] of DIRS) {
    const x = e.x + mx, y = e.y + my; if (ground(s, x, y) !== "." || at(s.enemies, x, y) || (s.x === x && s.y === y)) continue;
    // 창과 도끼는 가까이, 마법사와 방패병은 줄이 맞는 쪽으로
    const score = (lines ? Math.min(Math.abs(s.x - x), Math.abs(s.y - y)) * 3 : 0) + far[y * N + x];
    if (score < best) { best = score; to = [x, y]; }
  }
  if (to && best < 90) [e.x, e.y] = to;
}

/** 내가 가만히 있으면 이번 박자에 다른 적에게 맞는 적. 실제로 한 턴을 돌려 보므로 어긋나지 않는다 */
export function doomed(s) {
  const c = clone(s), hot = c.enemies.filter((e) => e.aim).map((e) => e.id); if (!hot.length) return new Set();
  const log = step(c, { kind: "wait" }), out = new Set(log.filter((l) => l.t === "die" && l.n).flatMap((l) => l.ids)); if (log.some((l) => l.t === "king")) out.add(log.find((l) => l.t === "king").id);
  return out;
}

// ---------- 배우는 판 ----------
/** 첫 판에만 나오는 세 장면. 성공하면 다음 장면으로 간다 */
export const LESSONS = 3;
export function lesson(n) {
  const s = create(1); Object.assign(s, { lesson: n, depth: 0, enemies: [], next: [] });
  const put = (type, x, y, aim) => s.enemies.push({ ...foe(s, type, x, y), aim });
  if (n === 1) { [s.x, s.y] = [2, 4]; put("spear", 2, 2, [0, 1]); }
  if (n === 2) { [s.x, s.y] = [2, 3]; put("cannon", 0, 3, [1, 0]); put("spear", 4, 3, null); }
  if (n === 3) { [s.x, s.y] = [1, 4]; put("cannon", 5, 4, [-1, 0]); put("spear", 1, 2, null); }
  return s;
}
/** 배우는 판에서 방금 한 일이 맞았는가 */
export const learned = (s, log) => !log.some((l) => l.t === "hurt") && (s.lesson === 1 || (log.some((l) => l.t === "die" && l.n) && (s.lesson !== 3 || log.some((l) => l.t === "swap"))));
