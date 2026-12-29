// 난이도를 재는 봇. depth 수 앞까지 모든 행동을 해 보고 가장 나은 것을 고른다.
import * as R from "../src/rules.js";
const value = (s) => s.score + s.hp * 90 + s.down * 12 + (s.won ? 9000 : s.over ? -3000 : 0);
export function look(s, depth, rnd) {
  let best = -Infinity, pick = null;
  for (const a of R.actions(s)) {
    const c = R.clone(s); R.step(c, a);
    const v = (depth > 1 && !c.over && c.phase === "fight" ? look(c, depth - 1, rnd)[0] : value(c)) + rnd();
    if (v > best) { best = v; pick = a; }
  }
  return [best, pick];
}
/** 봇은 약이 있으면 약을, 없으면 아무 문이나 고른다 */
export const door = (s, rnd) => { const i = s.doors.findIndex((d) => d.gift === "heal"); return i >= 0 ? i : Math.floor(rnd() * 2); };
/** depth 0이면 아무거나 고른다 */
export function play(seed, depth, level = 1, limit = 600) {
  const s = R.create(seed, level), rnd = R.random(seed ^ 0x5bd1e995); let trapped = 0;
  while (!s.over && s.turns < limit) {
    if (s.phase === "doors") { R.choose(s, door(s, rnd)); continue; }
    const all = R.actions(s);
    if (!all.some((a) => { const c = R.clone(s); R.step(c, a); return c.hp >= s.hp; })) trapped++;
    R.step(s, depth ? look(s, depth, rnd)[1] : all[Math.floor(rnd() * all.length)]);
  }
  return { ...s, trapped };
}
export const median = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
