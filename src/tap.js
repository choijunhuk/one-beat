// 누른 곳을 행동으로 바꾼다. 화면을 모르므로 따로 시험할 수 있다
import { inLine, legal } from "./rules.js";
/** 누른 칸이 판 밖이거나 뜻이 모호하면 null. id는 적의 몸을 눌렀을 때만 있다 */
export function tap(s, { x, y, id }, mode = false) {
  const dx = x - s.x, dy = y - s.y, dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3;
  if (id !== undefined) { // 적을 눌렀으면 그 적과 바꾸거나 그 적을 민다. 안 되면 엉뚱한 쪽으로 걷지 않는다
    const e = s.enemies.find((o) => o.id === id), d = e ? [0, 1, 2, 3].find((q) => inLine(s, q) === e) : undefined; if (d === undefined) return null;
    const near = Math.abs(e.x - s.x) + Math.abs(e.y - s.y) === 1; return { dir: d, swap: mode || !(near && legal(s, { kind: "move", dir: d })) };
  }
  if (!dx && !dy) return { wait: true };
  if (Math.abs(dx) === Math.abs(dy)) return null; // 딱 대각선이면 어느 쪽인지 알 수 없다
  return { dir, swap: mode };
}
