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
