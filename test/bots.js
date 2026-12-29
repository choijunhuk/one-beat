// 난이도를 재는 봇. depth 수 앞까지 모든 행동을 해 보고 가장 나은 것을 고른다.
import * as R from "../src/rules.js";
const value = (s) => s.score + s.hp * 60 - (s.over ? 1000 : 0);
export function look(s, depth, rnd) {
  let best = -Infinity, pick = R.actions(s)[0];
  for (const a of R.actions(s)) {
    const c = R.clone(s); R.step(c, a);
    const v = (depth > 1 && !c.over ? look(c, depth - 1, rnd)[0] : value(c)) + rnd();
    if (v > best) { best = v; pick = a; }
  }
  return [best, pick];
}
/** depth 0이면 아무거나 고른다 */
export function play(seed, depth, limit = 400) {
  const s = R.create(seed), rnd = R.random(seed ^ 0x5bd1e995); let trapped = 0;
  while (!s.over && s.turn < limit) {
    const all = R.actions(s);
    if (!all.some((a) => { const c = R.clone(s); R.step(c, a); return c.hp >= s.hp; })) trapped++;
    R.step(s, depth ? look(s, depth, rnd)[1] : all[Math.floor(rnd() * all.length)]);
  }
  return { ...s, trapped };
}
export const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
