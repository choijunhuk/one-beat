import test from "node:test";
import assert from "node:assert/strict";
import * as R from "../src/rules.js";
import { play, median } from "./bots.js";

test("한 칸에는 하나만 있고, 아무도 판 밖으로 나가지 않는다", () => {
  for (let seed = 1; seed <= 120; seed++) {
    const s = R.create(seed), rnd = R.random(seed);
    while (!s.over && s.turn < 150) {
      const all = R.actions(s); R.step(s, all[Math.floor(rnd() * all.length)]);
      const spots = [s, ...s.enemies].map((p) => `${p.x},${p.y}`);
      if (!s.over) assert.equal(new Set(spots).size, spots.length, `씨앗 ${seed}, ${s.turn}턴`);
      for (const p of [s, ...s.enemies]) assert.ok(p.x >= 0 && p.y >= 0 && p.x < R.N && p.y < R.N);
    }
  }
});
test("같은 씨앗은 같은 판이다", () => assert.deepEqual(play(42, 1), play(42, 1)));
test("생각할수록 오래 버틴다", () => {
  const turns = (d, n) => median(Array.from({ length: n }, (_, i) => play(i * 7919 + 1, d).turn));
  const [none, one, two] = [turns(0, 100), turns(1, 60), turns(2, 25)];
  assert.ok(one > none * 2, `${none} → ${one}`); assert.ok(two > one, `${one} → ${two}`);
});
test("피할 방법이 없는 턴은 드물다", () => {
  const r = Array.from({ length: 30 }, (_, i) => play(i * 31 + 5, 2, 200));
  const rate = r.reduce((n, s) => n + s.trapped, 0) / r.reduce((n, s) => n + s.turn, 0);
  assert.ok(rate < .05, `${(rate * 100).toFixed(1)}%`);
});
test("움직이거나 기다린 턴에는 예고된 칸에서만 맞는다", () => {
  let hits = 0;
  for (let seed = 1; seed <= 400; seed++) {
    const s = R.create(seed), rnd = R.random(seed + 9);
    while (!s.over && s.turn < 300) {
      s.hp = 3; // 돌진병이 나올 때까지 오래 버티게 한다
      const all = R.actions(s), a = all[Math.floor(rnd() * all.length)], marked = new Set(s.enemies.flatMap((e) => R.warned(e, s)).map(String));
      const log = R.step(s, a);
      if (a.kind !== "swap" && log.some((l) => l.t === "hurt")) { hits++; assert.ok(marked.has(String([s.x, s.y])), `씨앗 ${seed}, ${s.turn}턴`); }
    }
  }
  assert.ok(hits > 1000);
});
test("한 번에 두 적이 예고되어도 자리가 겹치지 않는다", () => {
  let pairs = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const s = R.create(seed), rnd = R.random(seed);
    while (s.turn < 260) { s.hp = 3; const all = R.actions(s); R.step(s, all[Math.floor(rnd() * all.length)]); if (s.next.length === 2) { pairs++; assert.notDeepEqual([s.next[0].x, s.next[0].y], [s.next[1].x, s.next[1].y]); } }
  }
  assert.ok(pairs > 100);
});
