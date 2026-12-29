// npm run balance: 봇의 실력별로 어디까지 내려가는지 표로 보여 준다
import { play, median } from "./bots.js";
const rows = {}, level = +process.argv[2] || 1;
for (const [name, depth, games] of [["무작위", 0, 300], ["한 수 앞", 1, 200], ["두 수 앞", 2, 100], ["세 수 앞", 3, 20]]) {
  const r = Array.from({ length: games }, (_, i) => play(i * 7919 + 1, depth, level)), turns = r.reduce((n, s) => n + s.turns, 0);
  rows[name] = { "닿은 방": median(r.map((s) => s.depth)), 턴: median(r.map((s) => s.turns)), 처치: median(r.map((s) => s.kills)), 점수: median(r.map((s) => s.score)), "왕을 잡은 판": Math.round(r.filter((s) => s.won).length / games * 100) + "%", "피할 수 없던 턴": (r.reduce((n, s) => n + s.trapped, 0) / turns * 100).toFixed(1) + "%" };
}
console.table(rows);
