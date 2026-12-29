// 한 박자: 규칙만 담은 파일. 화면을 모르기 때문에 봇으로 수천 판을 돌려 볼 수 있다.
// 한 턴 = 내가 움직인다 → 겨누던 적이 쏜다 → 나머지 적이 움직이거나 겨눈다 → 예고된 적이 나타난다.
export const N = 6;
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const SWAP_WAIT = 3;
const inside = (x, y) => x >= 0 && y >= 0 && x < N && y < N;
const at = (list, x, y) => list.find((e) => e.x === x && e.y === y);

export function random(seed) { // 같은 씨앗이면 같은 판
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function create(seed) {
  const s = { rng: seed >>> 0, x: 2, y: 3, hp: 3, turn: 0, score: 0, kills: 0, wait: 0, enemies: [], next: [], id: 1, over: false };
  s.enemies.push({ id: s.id++, type: "spear", x: 2, y: 0, aim: null }, { id: s.id++, type: "spear", x: 5, y: 3, aim: null });
  return s;
}
export const clone = (s) => ({ ...s, enemies: s.enemies.map((e) => ({ ...e })), next: s.next.map((e) => ({ ...e })) });

function roll(s) { const r = random(s.rng); const v = r(); s.rng = (s.rng * 1664525 + 1013904223) >>> 0; return v; }

/** 겨눈 적이 다음에 때릴 칸들 */
export function cells(e, s) {
  if (!e.aim) return [];
  const [dx, dy] = e.aim, out = [];
  if (e.type === "bomb") {
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (inside(e.x + x, e.y + y)) out.push([e.x + x, e.y + y]);
    return out;
  }
  const reach = e.type === "spear" ? 2 : N;
  for (let k = 1; k <= reach; k++) {
    const x = e.x + dx * k, y = e.y + dy * k;
    if (!inside(x, y)) break;
    out.push([x, y]);
    if (e.type === "ram" && s && ((s.x === x && s.y === y) || at(s.enemies, x, y))) break; // 돌진은 처음 닿는 것에서 멈춘다
  }
  return out;
}

/** 화면에 예고할 칸. 내가 비켜도 돌진은 같은 줄을 계속 달리므로, 나를 빼고 처음 닿는 적까지 보여 준다 */
export const warned = (e, s) => cells(e, { ...s, x: -1, y: -1 });

export function legal(s, a) {
  if (s.over) return false;
  if (a.kind === "wait") return true;
  const [dx, dy] = DIRS[a.dir];
  if (a.kind === "move") return inside(s.x + dx, s.y + dy) && !at(s.enemies, s.x + dx, s.y + dy);
  if (s.wait > 0) return false;
  return !!inLine(s, a.dir);
}
export function inLine(s, dir) { // 그 방향으로 처음 보이는 적
  const [dx, dy] = DIRS[dir];
  for (let k = 1; k < N; k++) { const e = at(s.enemies, s.x + dx * k, s.y + dy * k); if (e) return e; }
  return null;
}
export const actions = (s) => [{ kind: "wait" }, ...[0, 1, 2, 3].flatMap((dir) => [{ kind: "move", dir }, { kind: "swap", dir }])].filter((a) => legal(s, a));

/** 한 턴을 진행하고, 화면이 보여줄 일을 차례대로 돌려준다 */
export function step(s, a) {
  const log = [];
  s.turn++;
  if (s.wait > 0) s.wait--;
  if (a.kind === "move") { const [dx, dy] = DIRS[a.dir]; s.x += dx; s.y += dy; log.push({ t: "move" }); }
  else if (a.kind === "swap") {
    const e = inLine(s, a.dir), x = e.x, y = e.y;
    e.x = s.x; e.y = s.y; s.x = x; s.y = y; s.wait = SWAP_WAIT;
    log.push({ t: "swap", id: e.id });
  } else log.push({ t: "wait" });

  // 1. 겨누던 적이 한꺼번에 쏜다
  const fired = s.enemies.filter((e) => e.aim), dead = new Set();
  let hurt = false;
  for (const e of fired) {
    const c = cells(e, s);
    log.push({ t: "fire", id: e.id, type: e.type, from: [e.x, e.y], cells: c });
    for (const [x, y] of c) {
      if (s.x === x && s.y === y) hurt = true;
      const o = at(s.enemies, x, y);
      if (o && o !== e) dead.add(o);
    }
    if (e.type === "bomb") e.gone = true;
  }
  for (const e of fired) { // 돌진한 적은 닿은 것 바로 앞까지 간다
    if (e.type === "ram" && !dead.has(e)) {
      const c = cells(e, s); let to = [e.x, e.y];
      for (const [x, y] of c) { if ((s.x === x && s.y === y) || at(s.enemies.filter((o) => o !== e), x, y)) break; to = [x, y]; }
      [e.x, e.y] = to;
    }
    e.aim = null; e.rest = true;
  }
  const n = dead.size;
  if (n) {
    s.kills += n; s.score += n * n * 10; // 한 번에 여럿을 잡을수록 크게
    log.push({ t: "die", ids: [...dead].map((e) => e.id), n });
  }
  const before = s.enemies.filter((e) => e.gone && !dead.has(e));
  if (before.length) log.push({ t: "die", ids: before.map((e) => e.id), n: 0 });
  s.enemies = s.enemies.filter((e) => !dead.has(e) && !e.gone);
  if (n && Math.floor(s.kills / 12) > Math.floor((s.kills - n) / 12) && s.hp < 3 && !hurt) { s.hp++; log.push({ t: "heal" }); }
  if (hurt) { s.hp--; log.push({ t: "hurt" }); if (s.hp <= 0) { s.over = true; log.push({ t: "over" }); return log; } }

  // 2. 나머지는 겨누거나 다가온다
  for (const e of s.enemies) {
    if (e.rest) { e.rest = false; continue; } // 쏜 다음에는 한 박자 쉰다
    think(s, e);
  }
  // 3. 예고된 자리에 새 적이 나타난다
  for (const p of s.next) if (!at(s.enemies, p.x, p.y) && !(s.x === p.x && s.y === p.y)) { s.enemies.push({ id: s.id++, type: p.type, x: p.x, y: p.y, aim: null, rest: true }); log.push({ t: "spawn" }); }
  s.next = [];
  const want = Math.min(2 + Math.floor(s.turn / 14), 11);
  const every = s.turn < 40 ? 3 : s.turn < 90 ? 2 : 1;
  if (s.enemies.length < want && (s.turn % every === 0 || s.enemies.length < 2)) {
    const free = [];
    for (let i = 0; i < N; i++) for (const [x, y] of [[i, 0], [i, N - 1], [0, i], [N - 1, i]])
      if (!at(s.enemies, x, y) && Math.abs(x - s.x) + Math.abs(y - s.y) > 2 && !free.some((f) => f[0] === x && f[1] === y)) free.push([x, y]);
    for (let k = s.turn > 130 ? 2 : 1; k > 0 && free.length; k--) {
      const [x, y] = free.splice(Math.floor(roll(s) * free.length), 1)[0], r = roll(s), t = s.turn;
      const type = t < 8 ? "spear" : t < 20 ? (r < .55 ? "spear" : "cannon") : t < 34 ? (r < .4 ? "spear" : r < .75 ? "cannon" : "bomb") : r < .3 ? "spear" : r < .58 ? "cannon" : r < .78 ? "bomb" : "ram";
      s.next.push({ x, y, type });
    }
  }
  return log;
}

function think(s, e) {
  const dx = s.x - e.x, dy = s.y - e.y, line = dx === 0 || dy === 0, d = Math.abs(dx) + Math.abs(dy);
  const dir = [Math.sign(dx), Math.sign(dy)];
  if (e.type === "spear" && line && d <= 2) { e.aim = dir; return; }
  if ((e.type === "cannon" || e.type === "ram") && line) { e.aim = dir; return; }
  if (e.type === "bomb" && Math.max(Math.abs(dx), Math.abs(dy)) <= 1) { e.aim = [0, 0]; return; }
  // 멀면 한 칸 다가온다. 대포는 줄을 맞추는 쪽으로 움직인다
  const both = [[Math.sign(dx), 0, Math.abs(dx)], [0, Math.sign(dy), Math.abs(dy)]].filter((m) => m[2]);
  both.sort((a, b) => (e.type === "cannon" || e.type === "ram" ? a[2] - b[2] : b[2] - a[2]));
  for (const [mx, my] of both) {
    const x = e.x + mx, y = e.y + my;
    if (!at(s.enemies, x, y) && !(s.x === x && s.y === y)) { e.x = x; e.y = y; return; }
  }
}
