import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/rules.js";
import { play, median, door } from "./bots.js";
import { tap } from "../src/tap.js";

/** 손으로 짠 장면. 새 적이 끼어들지 않게 줄 세울 때 쓴다 */
function scene({ map = "open", me = [2, 3], foes = [], relics = [], ...rest }) {
  const s = R.create(1); Object.assign(s, { map: R.MAPS[map], x: me[0], y: me[1], next: [], relics, turn: 1, ...rest });
  s.enemies = foes.map(([type, x, y, aim = null, more], i) => ({ id: 50 + i, type, x, y, aim, rest: false, ...more })); return s;
}
const seen = (log) => log.map((l) => l.t), wait = { kind: "wait" };
/** 아무거나 고르는 봇이 죽지 않고 끝없이 돌며 매 턴을 살펴본다 */
function wander(seeds, turns, look) {
  for (let seed = 1; seed <= seeds; seed++) {
    const s = R.create(seed), rnd = R.random(seed + 9);
    while (!s.won && s.turns < turns) {
      s.hp = 3; if (s.phase === "doors") { R.choose(s, door(s, rnd)); continue; }
      const all = R.actions(s), a = all[Math.floor(rnd() * all.length)], before = R.clone(s); look(s, a, R.step(s, a), before);
    }
  }
}

test("한 칸에는 하나만 있고, 아무도 판 밖이나 기둥, 구덩이에 서지 않는다", () => {
  const maps = new Set();
  wander(150, 260, (s) => { maps.add(s.name); const all = [s, ...s.enemies]; assert.equal(new Set(all.map((p) => `${p.x},${p.y}`)).size, all.length); for (const p of all) assert.equal(R.ground(s, p.x, p.y), "."); });
  assert.equal(maps.size, Object.keys(R.MAPS).length);
});
test("같은 씨앗은 같은 판이다", () => assert.deepEqual(play(42, 1), play(42, 1)));
test("생각할수록 깊이 내려가고, 끝까지 깰 수 있다", () => {
  const run = (d, n) => Array.from({ length: n }, (_, i) => play(i * 7919 + 1, d)), deep = (r) => median(r.map((s) => s.depth));
  const [none, one, two] = [run(0, 60), run(1, 60), run(2, 25)];
  assert.ok(deep(none) <= 2 && deep(one) > deep(none) && deep(two) >= deep(one)); assert.ok(two.filter((s) => s.won).length > 12);
});
test("단계가 오르면 더 어렵다", () => {
  const wins = (level) => Array.from({ length: 80 }, (_, i) => play(i * 31 + 7, 1, level)).reduce((n, s) => n + s.depth, 0);
  assert.ok(wins(5) < wins(1));
});
test("피할 방법이 없는 턴은 드물다", () => {
  const r = Array.from({ length: 30 }, (_, i) => play(i * 31 + 5, 2)), rate = r.reduce((n, s) => n + s.trapped, 0) / r.reduce((n, s) => n + s.turns, 0);
  assert.ok(rate < .04, `${(rate * 100).toFixed(1)}%`);
});
test("움직이거나 기다린 턴에는 예고된 칸에서만 맞는다", () => {
  let hits = 0;
  wander(300, 200, (s, a, log, was) => { if (a.kind === "swap" || !log.some((l) => l.t === "hurt")) return; if (log.some((l) => l.t === "push")) return; hits++; assert.ok(was.enemies.flatMap((e) => R.warned(e, was)).map(String).includes(String([s.x, s.y]))); });
  assert.ok(hits > 1000, String(hits));
});
test("어느 지도든 빈칸이 모두 이어져 있다", () => {
  for (const map of Object.keys(R.MAPS)) {
    const s = { map: R.MAPS[map] }, all = []; for (let y = 0; y < R.N; y++) for (let x = 0; x < R.N; x++) if (R.ground(s, x, y) === ".") all.push(`${x},${y}`);
    const seen = new Set([all[0]]), q = [all[0]]; while (q.length) { const [x, y] = q.pop().split(",").map(Number); for (const [dx, dy] of R.DIRS) { const k = `${x + dx},${y + dy}`; if (R.ground(s, x + dx, y + dy) === "." && !seen.has(k)) { seen.add(k); q.push(k); } } }
    assert.equal(seen.size, all.length, map);
  }
});

test("기둥은 창과 마법과 자리 바꾸기를 막는다", () => {
  const s = scene({ map: "pillars", me: [2, 1], foes: [["cannon", 0, 1, [1, 0]], ["spear", 1, 3, [0, -1]]] });
  assert.deepEqual(R.cells(s.enemies[0], s), []); assert.deepEqual(R.cells(s.enemies[1], s), [[1, 2]]); assert.equal(R.inLine(s, 1), null);
});
test("기둥 칸과 구덩이로는 움직일 수 없다", () => {
  assert.equal(R.legal(scene({ map: "pillars", me: [2, 1] }), { kind: "move", dir: 1 }), false);
  assert.equal(R.legal(scene({ map: "pit", me: [1, 2] }), { kind: "move", dir: 0 }), false);
});
test("돌진하던 방패병은 구덩이에 떨어진다", () => {
  const s = scene({ map: "pit", me: [0, 5], foes: [["ram", 0, 2, [1, 0]], ["spear", 5, 2]] }), log = R.step(s, wait);
  assert.deepEqual(log.find((l) => l.t === "die").fell, [50]); assert.equal(s.kills, 1); assert.ok(s.enemies.some((e) => e.id === 51));
});
test("도끼병은 앞의 세 칸을 친다", () => {
  const s = scene({ me: [2, 3], foes: [["axe", 2, 2, [0, 1]]] }); assert.deepEqual(R.cells(s.enemies[0], s).map(String).sort(), ["1,3", "2,3", "3,3"]);
  const t = scene({ me: [3, 3], foes: [["axe", 2, 2]] }); R.step(t, wait); assert.ok(R.warned(t.enemies[0], t).some(([x, y]) => x === 3 && y === 3), "대각선으로 붙어 있어도 겨눈다");
});
test("호박 주술사는 내가 서 있던 칸과 대각선 네 칸을 친다", () => {
  const s = scene({ me: [2, 3], foes: [["hex", 5, 0, null, { cool: 0 }]] }); R.step(s, wait); assert.deepEqual(s.enemies[0].aim, [0, 0]);
  for (const dir of [0, 1, 2, 3]) { const c = R.clone(s); assert.ok(!seen(R.step(c, { kind: "move", dir })).includes("hurt")); }
  assert.ok(seen(R.step(s, wait)).includes("hurt"));
});
test("왕은 십자와 대각선을 번갈아 치고, 한 박자에 한 번만 다친다", () => {
  const s = scene({ me: [5, 5], depth: R.LAST, foes: [["king", 2, 2, [0, 0], { hp: 3, beat: 0 }], ["cannon", 0, 2, [1, 0]], ["cannon", 2, 0, [0, 1]]] });
  assert.ok(R.cells(s.enemies[0], s).some(([x, y]) => x === 2 && y === 5)); s.enemies[0].beat = 1; assert.ok(R.cells(s.enemies[0], s).some(([x, y]) => x === 0 && y === 0));
  s.x = 5; s.y = 4; const log = R.step(s, wait); assert.equal(log.filter((l) => l.t === "king").length, 1); assert.equal(s.enemies.find((e) => e.type === "king").hp, 2);
});
test("왕을 잡으면 판이 끝난다", () => {
  const s = scene({ me: [5, 5], depth: R.LAST, foes: [["king", 2, 2, null, { hp: 1, beat: 0 }], ["cannon", 0, 2, [1, 0]]] }), log = R.step(s, wait);
  assert.ok(s.won && s.over && seen(log).includes("won")); assert.deepEqual(R.actions(s), []);
});
test("정한 수를 잡으면 문 두 개가 열리고, 고른 적은 계속 나온다", () => {
  const s = scene({ me: [5, 5], foes: [["cannon", 0, 3, [1, 0]], ["spear", 2, 3], ["spear", 3, 3], ["spear", 4, 3]] }), log = R.step(s, wait);
  assert.equal(s.kills, 3); assert.equal(s.score, 90 + 40); assert.ok(seen(log).includes("clear")); assert.equal(s.doors.length, 2);
  const [a, b] = s.doors; assert.notEqual(a.foe, b.foe); assert.notEqual(a.map, b.map); assert.notEqual(a.gift, b.gift);
  R.choose(s, 0); assert.equal(s.depth, 2); assert.equal(s.pool[a.foe], 2); assert.equal(s.phase, "fight"); assert.ok(s.enemies.some((e) => e.type === a.foe));
});
test("한 번에 여럿을 잡을수록 점수가 크다", () => {
  const s = scene({ me: [5, 5], depth: 5, foes: [["cannon", 0, 3, [1, 0]], ["spear", 2, 3], ["spear", 3, 3]] }); R.step(s, wait); assert.equal(s.score, 40); assert.equal(s.best, 2);
});

test("낡은 방패: 방마다 처음 한 번을 막는다", () => {
  const s = scene({ relics: ["shield"], guard: true, foes: [["spear", 2, 2, [0, 1]]] }), log = R.step(s, wait);
  assert.equal(s.hp, 3); assert.equal(s.guard, false); assert.ok(seen(log).includes("guard"));
});
test("무거운 어깨: 막힌 칸으로는 못 밀고, 구덩이로 밀면 잡는다", () => {
  const push = { kind: "move", dir: 0 };
  assert.equal(R.legal(scene({ foes: [["spear", 3, 3]] }), push), false, "없으면 못 민다");
  const s = scene({ relics: ["push"], foes: [["spear", 3, 3, [0, -1]]] }); R.step(s, push); assert.deepEqual([s.x, s.enemies[0].x], [3, 4]);
  assert.equal(R.legal(scene({ relics: ["push"], foes: [["spear", 3, 3], ["spear", 4, 3]] }), push), false);
  const p = scene({ map: "pit", me: [0, 2], relics: ["push"], foes: [["spear", 1, 2]] }), log = R.step(p, push); assert.ok(log.find((l) => l.t === "push").fall); assert.equal(p.kills, 1);
  assert.equal(R.legal(scene({ relics: ["push"], foes: [["king", 3, 3, null, { hp: 3 }]] }), push), false, "왕은 못 민다");
});
test("가벼운 장갑: 자리를 바꾸고 두 턴만 쉰다", () => {
  for (const [relics, n] of [[[], 3], [["swift"], 2]]) { const s = scene({ relics, foes: [["spear", 5, 3, null, { rest: true }]] }); R.step(s, { kind: "swap", dir: 0 }); assert.equal(s.wait, n); assert.deepEqual([s.x, s.enemies.find((e) => e.id === 50).x], [5, 2]); }
});
test("북채: 한 번에 둘을 잡으면 바로 다시 바꿀 수 있다", () => {
  const s = scene({ me: [5, 5], depth: 5, relics: ["combo"], wait: 3, foes: [["cannon", 0, 3, [1, 0]], ["spear", 2, 3], ["spear", 3, 3]] }); R.step(s, wait); assert.equal(s.wait, 0);
});
test("가시 갑옷: 맞으면 둘레의 적도 쓰러진다", () => {
  const s = scene({ depth: 5, relics: ["thorn"], foes: [["spear", 2, 2, [0, 1]], ["bomb", 3, 4]] }); R.step(s, wait); assert.equal(s.hp, 2); assert.equal(s.kills, 2);
});
test("큰 심장과 물약과 금화", () => {
  const at = (gift, more) => { const s = scene({ phase: "doors", ...more }); s.doors = [{ foe: "axe", map: "pit", gift }]; R.choose(s, 0); return s; };
  const v = at("vital"); assert.deepEqual([v.hp, v.max], [4, 4]); assert.equal(at("heal", { hp: 1 }).hp, 2); assert.equal(at("heal").hp, 3); assert.equal(at("gold").score, 200);
});
test("곧 쓰러질 적은 가만히 있을 때 정말 쓰러지는 적만 고른다", () => {
  const s = scene({ me: [3, 0], foes: [["ram", 2, 0, [1, 0]], ["ram", 5, 0]] }); assert.ok(R.warned(s.enemies[0], s).some(([x]) => x === 5)); assert.deepEqual([...R.doomed(s)], [], "내가 막고 있으면 뒤의 적은 맞지 않는다");
  s.x = 3; s.y = 3; assert.deepEqual([...R.doomed(s)], [51]);
  wander(60, 120, (after, a, log, was) => { if (a.kind !== "wait") return; const died = log.filter((l) => l.ids || l.t === "king").flatMap((l) => l.ids ?? [l.id]); for (const id of R.doomed(was)) assert.ok(died.includes(id)); });
});
test("보물은 겹치지 않고, 목숨이 하나면 물약이 꼭 나온다", () => {
  for (let seed = 1; seed < 80; seed++) {
    const s = R.create(seed), rnd = R.random(seed);
    while (!s.over && s.turns < 300) { if (s.phase === "doors") { if (s.hp === 1) assert.ok(s.doors.some((d) => d.gift === "heal")); R.choose(s, Math.floor(rnd() * 2)); assert.equal(new Set(s.relics).size, s.relics.length); continue; } s.hp = Math.max(1, s.hp); const all = R.actions(s); R.step(s, all[Math.floor(rnd() * all.length)]); if (s.hp <= 0) { s.hp = 1; s.over = false; } }
  }
});

test("배우는 판: 가르친 대로 하면 넘어가고, 가만히 있으면 맞는다", () => {
  const right = [[{ kind: "move", dir: 0 }], [{ kind: "move", dir: 3 }, { kind: "move", dir: 2 }], [{ kind: "swap", dir: 3 }]];
  right.forEach((list, i) => { for (const a of list) { const s = R.lesson(i + 1); assert.ok(R.legal(s, a)); assert.ok(R.learned(s, R.step(s, a)), `${i + 1}번째`); } });
  for (let n = 1; n <= R.LESSONS; n++) { const s = R.lesson(n); assert.ok(!R.learned(s, R.step(s, wait))); assert.equal(s.next.length, 0); }
  const s = R.lesson(3); assert.ok(!R.learned(s, R.step(s, { kind: "move", dir: 0 })), "자리를 바꿔야 넘어간다");
});

// ---------- 바깥 검토에서 나온 문제들 ----------
test("돌진해서 나를 맞힌 방패병도 가시 갑옷에 쓰러진다", () => {
  const s = scene({ me: [4, 3], depth: 5, relics: ["thorn"], foes: [["ram", 0, 3, [1, 0]]] }), log = R.step(s, wait); assert.equal(s.hp, 2); assert.deepEqual(log.find((l) => l.t === "die").ids, [50]);
});
test("방패병끼리 길이 겹쳐도 적의 순서가 멈출 곳을 바꾸지 않고, 화면이 멈출 칸을 안다", () => {
  const foes = [["ram", 0, 2, [1, 0]], ["ram", 2, 0, [0, 1]]], end = (list) => { const s = scene({ me: [3, 2], depth: 5, hp: 3, foes: list }), log = R.step(s, wait); return log.filter((l) => l.t === "fire").map((l) => [l.from.join(), l.to.join()]).sort(); };
  for (const list of [foes, [...foes].reverse()]) { const s = scene({ me: [3, 2], depth: 5, foes: list }), log = R.step(s, wait), to = log.filter((l) => l.t === "fire").map((l) => l.to.join()); assert.equal(new Set(to).size, 2); assert.ok(!to.includes("3,2")); }
  assert.deepEqual(end(foes), end([...foes].reverse()));
  const s = scene({ me: [5, 5], down: 9, foes: [["ram", 0, 2, [1, 0]], ["spear", 4, 2]] }), log = R.step(s, wait); assert.ok(log.some((l) => l.t === "clear")); assert.deepEqual(log.find((l) => l.t === "fire").to, [3, 2]); // 방이 비워져도 맞힌 적 앞에서 멈춘다
});
test("민 적은 어느 칸으로 갔는지 알려 준다", () => { const s = scene({ relics: ["push"], foes: [["spear", 3, 3]] }), log = R.step(s, { kind: "move", dir: 0 }); assert.deepEqual(log.find((l) => l.t === "push").to, [4, 3]); });
test("보물을 다 모아도 두 문은 서로 다르다", () => {
  for (let seed = 1; seed < 40; seed++) { const s = scene({ rng: seed, me: [5, 5], depth: 7, down: 99, relics: [...R.RELICS], foes: [["cannon", 0, 3, [1, 0]], ["spear", 2, 3]] }); R.step(s, wait); assert.notEqual(s.doors[0].gift, s.doors[1].gift); const v = s.doors.findIndex((d) => d.gift === "vital"), max = s.max; R.choose(s, v); assert.equal(s.max, max + 1); assert.equal(new Set(s.relics).size, s.relics.length); }
});
test("누르기: 빈칸은 걷고, 적은 바꾸거나 밀고, 안 되는 적은 아무 일도 하지 않는다", () => {
  const s = scene({ me: [2, 3], foes: [["spear", 2, 1], ["spear", 2, 0], ["axe", 4, 4], ["bomb", 3, 3]] });
  assert.deepEqual(tap(s, { x: 2, y: 2 }), { dir: 3, swap: false }); assert.deepEqual(tap(s, { x: 2, y: 3 }), { wait: true }); assert.equal(tap(s, { x: 3, y: 4 }), null);
  assert.deepEqual(tap(s, { x: 2, y: 1, id: 50 }), { dir: 3, swap: true }); assert.equal(tap(s, { x: 2, y: 0, id: 51 }), null, "뒤에 가린 적"); assert.equal(tap(s, { x: 4, y: 4, id: 52 }), null, "비스듬한 적"); assert.equal(tap(s, { x: 9, y: 9, id: 999 }), null, "이미 쓰러진 적");
  assert.deepEqual(tap(s, { x: 3, y: 3, id: 53 }), { dir: 0, swap: true }); s.relics = ["push"]; assert.deepEqual(tap(s, { x: 3, y: 3, id: 53 }), { dir: 0, swap: false }); assert.deepEqual(tap(s, { x: 3, y: 3, id: 53 }, true), { dir: 0, swap: true });
  assert.equal(tap(scene({ map: "pillars", me: [2, 1], foes: [["spear", 0, 1]] }), { x: 0, y: 1, id: 50 }), null, "기둥 너머");
});
