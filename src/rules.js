// 한 박자: 규칙만 담은 파일. 화면을 모르기 때문에 봇으로 수천 판을 돌려 볼 수 있다.
// 한 턴 = 내가 움직인다 → 겨누던 적이 한꺼번에 친다 → 방이 움직인다 → 나머지 적이 움직이거나 겨눈다 → 예고된 적이 나타난다.
// 한 판 = 방 일곱 개와 왕좌. 네 번째 방에는 문지기 형제가 있다. 방을 비우면 문 두 개 중 하나를 고른다. 문에 그려진 적은 그 뒤로도 계속 나온다.
export const N = 6;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const MID = 4, LAST = 8, LEVELS = 5;
export const kingHp = (s) => 4 + s.level, twinHp = (s, axis) => 2 - axis + (s.level > 2 ? 1 : 0), boss = (e) => e.type === "king" || e.type === "twin"; // 단계가 오를수록 왕이 질기고, 방마다 더 잡아야 하고, 5단계는 목숨 둘로 시작한다
const NEED = [0, 3, 4, 6, 0, 7, 8, 9, 0]; // 방마다 잡아야 하는 수
export const need = (s) => s.depth === LAST || s.depth === MID ? 0 : NEED[s.depth] + (s.level >> 1);
export const FOES = ["cannon", "axe", "bomb", "ram", "hex", "leap", "drum"];
export const RELICS = ["shield", "push", "stomp", "combo", "thorn", "fill", "decoy", "sight", "rope"];
export const LOOKS = ["crypt", "garden", "forge", "frost"];

/** 방의 모양. #은 기둥(공격을 막는다), o는 구덩이(돌진하거나 밀린 적이 떨어진다), ,는 금 간 다리(내가 떠나면 무너진다) */
export const MAPS = {
  open: "....../....../....../....../....../......",
  pillars: "....../.#..#./....../....../.#..#./......",
  pit: "....../....../..oo../..oo../....../......",
  corners: "#....#/....../..#o../..o#../....../#....#",
  canal: "....../.o..o./.o..o./....../..##../......",
  islands: "o....o/....../...#../..#.../....../o....o",
  broken: "....../.#..../...oo./.oo.../....#./......",
  slope: "..o.../....../o....#/#....o/....../...o..",
  gutter: "....../.o..o./....../....../.o..o./......",
  press: "....../.#..../....../....../....#./......",
  mill: "....../..#.../.#..../....#./...#../......",
  bridge: "....../.,,,,./.,oo,./.,oo,./.,,,,./......",
  causeway: "....../.,oo,./.,,,,./....../.,oo,./......",
  gate: "....../.#..#./....../....../.#..#./......",
  throne: "....../.#..#./....../....../.o..o./......",
  court: "#....#/....../..o.../...o../....../#....#",
};
/** 방의 규칙. tilt는 네 박자마다 바닥이 기울고, press는 기둥이 두 박자마다 움직이고, crack은 다리가 무너진다 */
export const RULES = { tilt: ["slope", "gutter", "pit"], press: ["press", "mill"], crack: ["bridge", "causeway"] }, TILT = 4, PRESS = 2;
const MAP_LIST = ["pillars", "pit", "corners", "canal", "islands", "broken"];
const TRACKS = { press: [[1, 1, 1, 0], [4, 4, -1, 0]], mill: [[2, 1, 1, 0], [4, 3, 0, 1], [3, 4, -1, 0], [1, 2, 0, -1]] };

const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const at = (list, x, y) => { for (const e of list) if (e.x === x && e.y === y) return e; return null; };
export const ground = (s, x, y) => inside(x, y) ? s.map[y * (N + 1) + x] : "#";
/** 설 수 있는 칸인가 */
export const solid = (s, x, y) => { const g = ground(s, x, y); return g === "." || g === ","; };
const carve = (s, x, y, c) => { const i = y * (N + 1) + x; s.map = s.map.slice(0, i) + c + s.map.slice(i + 1); };

export function random(seed) { // 같은 씨앗이면 같은 판
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function roll(s) { const v = random(s.rng)(); s.rng = (Math.imul(s.rng, 1664525) + 1013904223) >>> 0; return v; }
const pick = (s, list) => list[Math.floor(roll(s) * list.length)];

// ---------- 판과 방 ----------
/** at을 주면 그 자리에서 시작한다(배우는 장면에서 그대로 이어질 때) */
export function create(seed, level = 1, at = null) {
  const s = { rng: seed >>> 0, level, depth: 0, hp: level >= LEVELS ? 2 : 3, max: 3, score: 0, kills: 0, best: 0, turns: 0, chain: 0, cold: 0, long: 0, relics: [], pool: { spear: 3 }, looks: looks(seed), id: 1, over: false, won: false, decoy: null };
  open(s, { map: "open", rule: "", foe: null }, at);
  return s;
}
/** 방마다 다른 빛깔. 판마다 차례가 바뀐다 */
function looks(seed) { const r = random(seed ^ 0x2f6b1d), l = LOOKS.slice(1).sort(() => 0), o = ["crypt"]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return [...o, l[0], l[1], "gate", l[2], l[0], l[1], "throne"]; }
export const clone = (s) => ({ ...s, enemies: s.enemies.map((e) => ({ ...e })), next: s.next.map((e) => ({ ...e })), movers: s.movers.map((m) => ({ ...m })), decoy: s.decoy && { ...s.decoy } });
export const has = (s, relic) => s.relics.includes(relic);

function open(s, door, spot = null) {
  s.depth++; s.name = door.map; s.map = MAPS[door.map]; s.rule = door.rule ?? ""; s.phase = "fight"; s.doors = null; s.decoy = null; s.chain = s.cold = 0;
  s.movers = s.rule === "press" ? TRACKS[door.map].map(([x, y, dx, dy]) => ({ x, y, dx, dy })) : []; s.lean = s.rule === "tilt" ? Math.floor(roll(s) * 4) : 0;
  s.turn = 0; s.down = 0; s.wait = 0; s.hits = 0; s.guard = has(s, "shield"); s.enemies = []; s.next = [];
  [s.x, s.y] = spot ?? [[2, 4], [3, 4], [2, 3], [1, 4], [2, 5]].find(([x, y]) => ground(s, x, y) === ".");
  if (s.depth === LAST) s.enemies.push({ id: s.id++, type: "king", x: 2, y: 0, hp: kingHp(s), beat: 0, aim: null, rest: true });
  if (s.depth === MID) for (const [x, axis] of [[1, 0], [4, 1]]) s.enemies.push({ id: s.id++, type: "twin", x, y: 0, hp: twinHp(s, axis), axis, aim: null, rest: axis === 1 });
  const first = s.depth === 1 ? ["spear", "spear"] : s.depth === LAST ? [kind(s), kind(s)] : s.depth === MID ? [kind(s)] : [door.foe, "spear", ...(s.depth > 3 ? [kind(s)] : [])];
  for (const type of first) { const p = edge(s, 3); if (p) s.enemies.push(foe(s, type, p[0], p[1])); }
}
const foe = (s, type, x, y) => ({ id: s.id++, type, x, y, aim: null, rest: false });

const decoyAt = (s, x, y) => !!s.decoy && s.decoy.x === x && s.decoy.y === y;

function kind(s) { // 지금까지 고른 문이 나올 적을 정한다
  let sum = 0; for (const k in s.pool) sum += s.pool[k];
  let r = roll(s) * sum; for (const k in s.pool) if ((r -= s.pool[k]) < 0) return k;
  return "spear";
}
function edge(s, far) { // 가장자리의 빈칸
  const free = [];
  for (let i = 0; i < N; i++) for (const [x, y] of i === 0 || i === N - 1 ? [[i, 0], [i, N - 1]] : [[i, 0], [i, N - 1], [0, i], [N - 1, i]])
    if (ground(s, x, y) === "." && !at(s.enemies, x, y) && !at(s.next, x, y) && !decoyAt(s, x, y) && Math.abs(x - s.x) + Math.abs(y - s.y) >= far) free.push([x, y]);
  return free.length ? pick(s, free) : null;
}
function makeDoors(s) {
  const last = s.depth + 1 === LAST, mid = s.depth + 1 === MID;
  // 처음에는 다루기 쉬운 적부터 보여 준다
  const foes = s.depth === 1 ? ["cannon", "axe"] : s.depth === 2 ? ["cannon", "axe", "bomb", "ram", "leap"] : [...FOES], gifts = RELICS.filter((r) => !has(s, r));
  const take = (list) => list.splice(Math.floor(roll(s) * list.length), 1)[0];
  // 두 문 가운데 하나는 규칙이 있는 방, 하나는 여느 방이다. 깊어지면 둘 다 규칙이 있을 수 있다
  const rules = Object.keys(RULES).filter((r) => r !== s.rule), plain = MAP_LIST.filter((m) => m !== s.name), odd = () => { const rule = take(rules), l = RULES[rule].filter((m) => m !== s.name); return { rule, map: l[Math.floor(roll(s) * l.length)] }; };
  const rooms = last ? ["throne", "court"].map((map) => ({ map, rule: "" })) : mid ? [0, 1].map(() => ({ map: "gate", rule: "" })) : [odd(), s.depth > 5 && roll(s) < .5 ? odd() : { map: take(plain), rule: "" }]; if (!last && !mid && roll(s) < .5) rooms.reverse();
  const doors = rooms.map((room) => ({ foe: last ? "king" : mid ? "twin" : take(foes), ...room, gift: take(gifts) ?? "" })); // 보물을 다 모았으면 금화가 나온다
  doors.forEach((d) => { d.gift ||= "gold"; });
  if (s.hp < s.max && (s.hp === 1 || s.depth === MID || roll(s) < .55)) doors[roll(s) < .5 ? 0 : 1].gift = "heal";
  return doors;
}
/** 문을 골라 다음 방으로 간다 */
export function choose(s, i) {
  const d = s.doors[i]; s.relics = [...s.relics];
  if (d.gift === "heal") s.hp = Math.min(s.max, s.hp + 1);
  else if (d.gift === "gold") s.score += 200;
  else if (!has(s, d.gift)) s.relics.push(d.gift);
  if (FOES.includes(d.foe)) s.pool = { ...s.pool, [d.foe]: (s.pool[d.foe] ?? 0) + 2 };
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
  if (e.type === "leap") { put(e.tx, e.ty); for (const k of [-1, 1]) put(e.tx + dy * k, e.ty + dx * k); return out; }
  if (e.type === "drum") return out;
  if (e.type === "twin") { for (const k of [-1, 1]) line(e, s, e.axis ? 0 : k, e.axis ? k : 0, N, out); return out; }
  if (e.type === "king") { for (const [x, y] of e.beat % 2 ? SLANT : CROSS) line(e, s, x, y, N, out); return out; }
  for (let k = 1; k < N; k++) { // 돌진은 처음 닿는 것이나 구덩이에서 멈춘다
    const x = e.x + dx * k, y = e.y + dy * k, g = ground(s, x, y);
    if (g === "#") break;
    out.push([x, y]);
    if (g === "o" || (s.x === x && s.y === y) || at(s.enemies, x, y) || decoyAt(s, x, y)) break;
  }
  return out;
}
/** 화면에 예고할 칸. 내가 비켜도 돌진은 같은 줄을 계속 달리므로, 나를 빼고 처음 닿는 것까지 보여 준다 */
export const warned = (e, s) => cells(e, e.type === "ram" ? { ...s, x: -1, y: -1 } : s);

// ---------- 내가 할 수 있는 일 ----------
export function inLine(s, dir) { // 그 방향으로 처음 보이는 적. 기둥 너머는 보이지 않는다
  const [dx, dy] = DIRS[dir];
  for (let k = 1; k < N; k++) { const x = s.x + dx * k, y = s.y + dy * k; if (ground(s, x, y) === "#" && !(has(s, "rope") && inside(x, y))) return null; const e = at(s.enemies, x, y); if (e) return e; }
  return null;
}
function pushable(s, dx, dy) {
  const e = at(s.enemies, s.x + dx, s.y + dy), x = s.x + dx * 2, y = s.y + dy * 2;
  return has(s, "push") && !boss(e) && ground(s, x, y) !== "#" && !at(s.enemies, x, y) && !decoyAt(s, x, y);
}
export function legal(s, a) {
  if (s.over || s.phase !== "fight") return false;
  if (a.kind === "wait") return true;
  const [dx, dy] = DIRS[a.dir];
  if (a.kind === "move") return (solid(s, s.x + dx, s.y + dy) || (has(s, "fill") && ground(s, s.x + dx, s.y + dy) === "o")) && (!at(s.enemies, s.x + dx, s.y + dy) || pushable(s, dx, dy));
  return s.wait === 0 && !!inLine(s, a.dir);
}
const ALL = [{ kind: "wait" }, ...[0, 1, 2, 3].flatMap((dir) => [{ kind: "move", dir }, { kind: "swap", dir }])];
export const actions = (s) => ALL.filter((a) => legal(s, a));
export const rest = () => 3; // 자리를 바꾸고 쉬는 턴

// ---------- 한 턴 ----------
/** 한 턴을 진행하고, 화면이 보여줄 일을 차례대로 돌려준다 */
export function step(s, a) {
  const log = [], dead = new Set(), fell = [], was = [s.x, s.y], fled = a.kind === "move" && has(s, "decoy") && !s.decoy && s.enemies.some((e) => e.aim && cells(e, s).some(([x, y]) => x === s.x && y === s.y));
  s.turn++; s.turns++;
  if (s.wait > 0) s.wait--;
  const shove = (e, dx, dy) => { e.x += dx; e.y += dy; const pit = ground(s, e.x, e.y) === "o"; if (pit) { fell.push(e.id); s.enemies = s.enemies.filter((o) => o !== e); } return { id: e.id, fall: pit, to: [e.x, e.y] }; };
  if (a.kind === "move") {
    const [dx, dy] = DIRS[a.dir], e = at(s.enemies, s.x + dx, s.y + dy); s.x += dx; s.y += dy; log.push({ t: "move" });
    if (decoyAt(s, s.x, s.y)) s.decoy = null; if (ground(s, s.x, s.y) === "o") { carve(s, s.x, s.y, "."); log.push({ t: "fill", at: [s.x, s.y] }); }
    if (e) log.push({ t: "push", ...shove(e, dx, dy) });
  } else if (a.kind === "swap") {
    const e = inLine(s, a.dir), { x, y } = e;
    e.x = s.x; e.y = s.y; s.x = x; s.y = y; s.wait = rest(s);
    log.push({ t: "swap", id: e.id });
  } else {
    log.push({ t: "wait" });
    if (has(s, "stomp")) { const list = []; for (const [dx, dy] of DIRS) { const e = at(s.enemies, s.x + dx, s.y + dy), x = s.x + dx * 2, y = s.y + dy * 2; if (e && !boss(e) && ground(s, x, y) !== "#" && !at(s.enemies, x, y) && !decoyAt(s, x, y)) list.push(shove(e, dx, dy)); } if (list.length) log.push({ t: "stomp", list }); }
  }

  // 1. 겨누던 적이 한꺼번에 친다
  const fired = s.enemies.filter((e) => e.aim), bled = new Set(); let hurt = false, torn = false;
  for (const e of fired) {
    const c = cells(e, s), f = { t: "fire", id: e.id, type: e.type, from: [e.x, e.y], aim: e.aim, cells: c };
    log.push(f); if (e.type === "ram") f.path = c.filter(([x, y]) => !(s.x === x && s.y === y) && !at(s.enemies, x, y) && !decoyAt(s, x, y)); // 닿은 것 바로 앞까지
    for (const [x, y] of c) {
      if (s.x === x && s.y === y) hurt = true;
      if (decoyAt(s, x, y)) torn = true;
      const o = at(s.enemies, x, y);
      if (o && o !== e) { if (boss(o)) bled.add(o); else dead.add(o); }
    }
    if (e.type === "bomb") e.gone = true;
  }
  if (hurt && s.guard) { s.guard = false; hurt = false; log.push({ t: "guard" }); }
  if (torn) { log.push({ t: "torn", at: [s.decoy.x, s.decoy.y] }); s.decoy = null; }
  // 돌진한 적은 쏜 순간의 자리로 멈출 곳을 정한다. 둘이 같은 칸에 멈추면 뒤에 온 쪽이 한 칸 물러선다
  const taken = (e, x, y) => s.enemies.some((o) => o !== e && !dead.has(o) && o.x === x && o.y === y);
  for (const e of [...fired].sort((p, q) => (p.type === "leap") - (q.type === "leap"))) {
    const f = log.find((l) => l.t === "fire" && l.id === e.id);
    if (e.type === "ram" && !dead.has(e)) {
      const stop = [...f.path].reverse().find(([x, y]) => !taken(e, x, y));
      if (stop) [e.x, e.y] = stop; f.to = [e.x, e.y];
      if (ground(s, e.x, e.y) === "o") { dead.add(e); fell.push(e.id); }
    }
    if (e.type === "leap" && !dead.has(e)) { if (!(s.x === e.tx && s.y === e.ty) && !taken(e, e.tx, e.ty) && solid(s, e.tx, e.ty)) [e.x, e.y] = [e.tx, e.ty]; f.to = [e.x, e.y]; }
    e.aim = null; e.rest = true; e.beat = (e.beat ?? 0) + 1;
  }
  if (hurt && has(s, "thorn")) { const near = s.enemies.filter((e) => !boss(e) && Math.max(Math.abs(e.x - s.x), Math.abs(e.y - s.y)) === 1); if (near.length) log.push({ t: "thorn" }); near.forEach((e) => dead.add(e)); }

  // 2. 방이 움직인다
  const crushed = shift(s, log, dead, fell, a.kind === "wait" ? null : was);
  const alone = s.enemies.filter((e) => e.gone && !dead.has(e)), ids = [...new Set([...fell, ...[...dead].map((e) => e.id)])], n = ids.length;
  if (n) {
    s.kills += n; s.down += n; s.best = Math.max(s.best, n); s.score += n * n * 10 + s.chain * 5; // 한 번에 여럿을 잡을수록, 끊기지 않고 이을수록 크게
    s.chain += n; s.cold = 0; s.long = Math.max(s.long, s.chain); log.push({ t: "die", ids, n, fell, crushed, chain: s.chain });
    if (n > 1 && has(s, "combo") && s.wait) { s.wait = 0; log.push({ t: "ready" }); }
  } else if (++s.cold > 1) s.chain = 0; // 한 박자는 봐준다
  if (alone.length) log.push({ t: "die", ids: alone.map((e) => e.id), n: 0, fell: [], crushed: [] });
  s.enemies = s.enemies.filter((e) => !dead.has(e) && !e.gone);
  for (const e of bled) { e.hp--; s.score += 50; log.push({ t: "boss", id: e.id, type: e.type, hp: e.hp }); }
  if (hurt) { s.hp--; s.hits++; log.push({ t: "hurt" }); if (s.hp <= 0) { s.over = true; log.push({ t: "over" }); return log; } }
  if (s.lesson) return log;

  // 3. 방을 비웠으면 문이 열린다
  if ([...bled].some((e) => e.type === "king" && e.hp <= 0)) { s.over = s.won = true; s.phase = "won"; s.score += 500 + s.hp * 100; log.push({ t: "won", ids: s.enemies.map((e) => e.id) }); s.enemies = []; s.next = []; return log; }
  const slain = s.enemies.filter((e) => e.type === "twin" && e.hp <= 0); if (slain.length) { s.score += 100 * slain.length; log.push({ t: "die", ids: slain.map((e) => e.id), n: 0, fell: [], crushed: [], twin: true }); s.enemies = s.enemies.filter((e) => !slain.includes(e)); }
  if (s.depth === MID ? !s.enemies.some((e) => e.type === "twin") : s.depth < LAST && s.down >= need(s)) {
    const clean = s.hits === 0; s.score += s.depth * (clean ? 40 : 20); s.phase = "doors"; s.doors = makeDoors(s);
    log.push({ t: "clear", ids: s.enemies.map((e) => e.id), clean }); s.enemies = []; s.next = []; return log;
  }

  // 4. 나머지는 겨누거나 다가온다
  if (s.decoy && --s.decoy.left <= 0) { log.push({ t: "torn", at: [s.decoy.x, s.decoy.y] }); s.decoy = null; }
  if (fled && solid(s, ...was) && !at(s.enemies, ...was) && !(s.x === was[0] && s.y === was[1])) { s.decoy = { x: was[0], y: was[1], left: 2 }; log.push({ t: "decoy", at: was }); }
  const mine = { x: s.x, y: s.y, far: flood(s, s.x, s.y) }, doll = s.decoy && { ...s.decoy, far: flood(s, s.decoy.x, s.decoy.y) }, loud = fired.some((e) => e.type === "drum" && s.enemies.includes(e));
  for (const e of s.enemies) {
    const i = e.y * N + e.x, to = doll && doll.far[i] <= mine.far[i] ? doll : mine;
    if (loud && LOUD.includes(e.type)) { e.rest = false; e.aim = face(e, to); } // 북이 울리면 쉬지 않고 모두 겨눈다
    else if (e.rest) e.rest = false; else think(s, e, to); // 친 다음에는 한 박자 쉰다
  }
  // 5. 예고된 자리에 새 적이 나타나고, 다음 적을 예고한다
  for (const p of s.next) if (!at(s.enemies, p.x, p.y) && !(s.x === p.x && s.y === p.y) && !decoyAt(s, p.x, p.y) && solid(s, p.x, p.y)) { s.enemies.push({ ...foe(s, p.type, p.x, p.y), rest: true }); log.push({ t: "spawn" }); }
  s.next = [];
  const want = s.depth === MID ? Math.min(6, 3 + (s.level >> 1) + Math.floor(s.turn / 12)) : Math.min(9, 2 + Math.floor((s.depth + s.level) / 2) + Math.floor(s.turn / 9)), quick = s.depth + s.level > 5 || s.turn % 2 === 0;
  if (s.enemies.length < want && (quick || s.enemies.length < 2)) for (let k = s.enemies.length + 2 < want ? 2 : 1; k > 0; k--) { const p = edge(s, 3); if (p) s.next.push({ x: p[0], y: p[1], type: kind(s) }); }
  return log;
}

/** 이번 박자에 방이 움직이는가. 화면은 움직이기 바로 앞 박자에만 화살표를 띄운다 */
export const stirs = (s, turn = s.turn + 1) => s.rule === "tilt" ? turn % TILT === 0 : s.rule === "press" ? turn % PRESS === 0 : false;
/** 기둥이 다음에 갈 칸. 막혔으면 돌아선다 */
export function nudge(s, m) {
  for (const k of [1, -1]) { const x = m.x + m.dx * k, y = m.y + m.dy * k, e = at(s.enemies, x, y); if (solid(s, x, y) && !(s.x === x && s.y === y) && !(e && boss(e))) return [x, y, k]; }
  return null;
}
function shift(s, log, dead, fell, left) {
  const crushed = [], alive = (x, y, not) => s.enemies.find((e) => e !== not && !dead.has(e) && !e.gone && e.x === x && e.y === y);
  if (left && ground(s, ...left) === "," && !(s.x === left[0] && s.y === left[1])) { // 내가 떠난 다리는 무너진다. 그 자리에 바꿔 세운 적도 함께 떨어진다
    const e = alive(...left); if (!e || !boss(e)) { carve(s, ...left, "o"); log.push({ t: "crack", at: left }); if (e) { dead.add(e); fell.push(e.id); } }
  }
  if (!stirs(s, s.turn)) return crushed;
  if (s.rule === "tilt") {
    const [dx, dy] = DIRS[s.lean], all = [...s.enemies.filter((e) => !dead.has(e) && !e.gone && !boss(e)), s].sort((p, q) => (q.x - p.x) * dx + (q.y - p.y) * dy), f = { t: "tilt", dir: s.lean, moved: [], me: false };
    for (const e of all) { const x = e.x + dx, y = e.y + dy, g = ground(s, x, y); if (g === "#" || alive(x, y, e) || decoyAt(s, x, y) || (e !== s && s.x === x && s.y === y) || (e === s && g === "o")) continue; e.x = x; e.y = y; if (e === s) { f.me = true; continue; } f.moved.push([e.id, x, y]); if (g === "o") { dead.add(e); fell.push(e.id); } }
    log.push(f); s.lean = Math.floor(roll(s) * 4);
  } else {
    const f = { t: "press", moved: [] };
    for (const m of s.movers) { const to = nudge(s, m); if (!to) continue; const [x, y, k] = to, e = alive(x, y); if (e) { dead.add(e); crushed.push(e.id); } if (decoyAt(s, x, y)) s.decoy = null; f.moved.push([m.x, m.y, x, y]); carve(s, m.x, m.y, "."); carve(s, x, y, "#"); m.x = x; m.y = y; m.dx *= k; m.dy *= k; }
    if (f.moved.length) log.push(f);
  }
  return crushed;
}

function flood(s, x0, y0) { // 그 칸까지 걸어서 몇 칸인지. 기둥과 구덩이를 돌아온다
  const d = new Array(N * N).fill(99), q = [y0 * N + x0]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) { const x = q[i] % N, y = (q[i] - x) / N; for (const [dx, dy] of DIRS) if (solid(s, x + dx, y + dy) && d[(y + dy) * N + x + dx] === 99) { d[(y + dy) * N + x + dx] = d[q[i]] + 1; q.push((y + dy) * N + x + dx); } }
  return d;
}
function sees(s, e, to) { // 같은 줄이고 사이에 기둥이 없는가
  const dx = Math.sign(to.x - e.x), dy = Math.sign(to.y - e.y); if (dx && dy) return false;
  for (let k = 1; k < N; k++) { const x = e.x + dx * k, y = e.y + dy * k; if (ground(s, x, y) === "#") return false; if (x === to.x && y === to.y) return true; }
  return false;
}
const LOUD = ["spear", "axe", "cannon", "ram"], face = (e, to) => { const dx = to.x - e.x, dy = to.y - e.y; return Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy) || 1]; };
/** to는 노리는 것: 나이거나, 내가 남긴 허수아비 */
function think(s, e, to) {
  const dx = to.x - e.x, dy = to.y - e.y, ax = Math.abs(dx), ay = Math.abs(dy), dir = [Math.sign(dx), Math.sign(dy)], far = to.far;
  if (e.type === "spear" && ax + ay <= 2 && sees(s, e, to)) { e.aim = dir; return; }
  if ((e.type === "cannon" || e.type === "ram") && sees(s, e, to)) { e.aim = dir; return; }
  if (e.type === "bomb" && Math.max(ax, ay) <= 1) { e.aim = [0, 0]; return; }
  if (e.type === "axe" && Math.max(ax, ay) <= 1) { e.aim = dx ? [dir[0], 0] : dir; return; }
  if (e.type === "hex") { if ((e.cool = (e.cool ?? 1) - 1) < 0) { e.cool = 1; e.aim = [0, 0]; e.tx = to.x; e.ty = to.y; return; } if (ax + ay < 5) return; }
  if (e.type === "leap" && (e.cool = (e.cool ?? 1) - 1) < 0 && ax + ay <= 5) { e.cool = 1; e.aim = face(e, to); e.tx = to.x; e.ty = to.y; return; }
  if (e.type === "drum") { if ((e.cool = (e.cool ?? 2) - 1) < 0) { e.cool = 2; e.aim = [0, 0]; return; } if (ax + ay < 4) return; }
  if (e.type === "twin" && (e.walk > 1 || !s.enemies.some((o) => o !== e && o.type === "twin"))) { e.walk = false; e.aim = e.axis ? [0, 1] : [1, 0]; return; } // 하나는 가로로, 하나는 세로로 벤다. 혼자 남으면 걷지 않고 벤다
  if (e.type === "king" && (e.walk || e.hp <= 2)) { e.walk = false; e.aim = [0, 0]; return; } // 걷고, 겨누고, 친다. 약해지면 걷지 않고 곧바로 겨눈다
  e.walk = (e.walk || 0) + 1;
  let best = 1e9, go = null; const lines = e.type === "cannon" || e.type === "ram";
  for (const [mx, my] of DIRS) {
    const x = e.x + mx, y = e.y + my; if (!solid(s, x, y) || at(s.enemies, x, y) || decoyAt(s, x, y) || (s.x === x && s.y === y)) continue;
    // 창과 도끼는 가까이, 마법사와 방패병은 줄이 맞는 쪽으로, 문지기는 제가 베는 줄로
    const score = (e.type === "twin" ? Math.abs(e.axis ? to.x - x : to.y - y) * 4 : lines ? Math.min(Math.abs(to.x - x), Math.abs(to.y - y)) * 3 : 0) + far[y * N + x];
    if (score < best) { best = score; go = [x, y]; }
  }
  if (go && best < 90) [e.x, e.y] = go;
}

/** 내가 가만히 있으면 이번 박자에 쓰러지거나 다치는 적. 실제로 한 턴을 돌려 보므로 어긋나지 않는다 */
export function doomed(s) {
  const c = clone(s); if (!c.enemies.some((e) => e.aim) && !stirs(s)) return new Set(); c.relics = c.relics.filter((r) => r !== "stomp");
  const log = step(c, { kind: "wait" }), out = new Set(log.filter((l) => l.t === "die" && l.n).flatMap((l) => l.ids)); for (const l of log) if (l.t === "boss") out.add(l.id);
  return out;
}
/** 수정 구슬: 가만히 있으면 다음다음 박자에 맞을 칸 */
export function ahead(s) {
  const c = clone(s), log = step(c, { kind: "wait" }); if (c.over || c.phase !== "fight" || !log.length) return [];
  const now = new Set(s.enemies.flatMap((e) => warned(e, s)).map(String)); return [...new Set(c.enemies.flatMap((e) => warned(e, c)).map(String))].filter((q) => !now.has(q)).map((q) => q.split(",").map(Number));
}

// ---------- 배우는 장면 ----------
/** 첫 판은 글 없이 세 턴으로 시작한다. 비키면 적이 적을 찌르고, 한 줄이 쓰러지고, 갇히면 자리를 바꾼다.
 *  셋 다 할 수 있는 일이 하나뿐이라 말이 없어도 된다. spot은 앞 장면에서 내가 선 자리다 */
export const LESSONS = 3;
export function lesson(n, spot = [2, 3]) {
  const s = create(1), [x, y] = spot; Object.assign(s, { lesson: n, depth: 0, enemies: [], next: [], x, y });
  const put = (type, px, py, aim = null) => { if (px >= 0 && py >= 0 && px < N && py < N) s.enemies.push({ ...foe(s, type, px, py), aim }); };
  if (n === 1) { put("spear", x - 1, y, [1, 0]); put("spear", x + 1, y); }
  if (n === 2) { put("cannon", x - 1, y, [1, 0]); put("spear", x + 1, y); put("spear", x + 2, y); }
  if (n === 3) { put("cannon", 5, y, [-1, 0]); put("spear", x, y - 1); put("spear", x, y + 1); }
  return s;
}
/** 배우는 장면에서 방금 한 일이 맞았는가 */
export const learned = (s, log) => !log.some((l) => l.t === "hurt") && log.some((l) => l.t === "die" && l.n);
