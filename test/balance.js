// npm run balance: 봇의 실력별로 몇 턴을 버티는지 표로 보여 준다
import { play, median } from "./bots.js";
const rows = {};
for (const [name, depth, games] of [["무작위", 0, 300], ["한 수 앞", 1, 200], ["두 수 앞", 2, 60], ["세 수 앞", 3, 15]]) {
  const r = Array.from({ length: games }, (_, i) => play(i * 7919 + 1, depth)), turns = r.reduce((n, s) => n + s.turn, 0);
  rows[name] = { "버틴 턴": median(r.map((s) => s.turn)), 처치: median(r.map((s) => s.kills)), 점수: median(r.map((s) => s.score)), "피할 수 없던 턴": (r.reduce((n, s) => n + s.trapped, 0) / turns * 100).toFixed(1) + "%" };
}
console.table(rows);
