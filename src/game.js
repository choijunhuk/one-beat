// 한 박자: 화면과 조작. 규칙은 rules.js, 방은 room.js, 인물은 cast.js, 연출은 fx.js에 있다
import { kit, ease, calm, touch, el } from "./kit.js";
import { N, DIRS, MID, LAST, LEVELS, LESSONS, TILT, PRESS, create, step, choose, warned, doomed, ahead, legal, inLine, need, kingHp, twinHp, boss, has as owns, solid, stirs, nudge, clone, lesson, learned } from "./rules.js";
import { tap } from "./tap.js";
import { THREE, load, makeStage, sparks } from "./stage3d.js";
import { makeRoom, px, DOOR_X, BACK } from "./room.js";
import { makeCast, FOE, kindOf } from "./cast.js";
import { makeFx } from "./fx.js";
import { track } from "./music.js";
import { RELIC, RULE, SKULL, HEART, SWAP, WAIT } from "./icons.js";

const NTH = ["", "첫 번째", "두 번째", "세 번째", "네 번째", "다섯 번째", "여섯 번째", "일곱 번째"], GLOW = { cannon: 0x9a6bff, axe: 0x6fe07a, bomb: 0xff8a3a, ram: 0x4fb8ff, hex: 0xffa62a, leap: 0x3fe0d0, drum: 0xffe08a, twin: 0xc9d6e6, king: 0xffc24a };
const DROP_HIT = 380, wait = { kind: "wait" };

export async function start(root) {
  const k = kit(root, "one-beat", "한 박자", track), small = touch || Math.min(innerWidth, innerHeight) < 620;
  const S = makeStage(k.board, { low: small, label: "게임 판. 화살표 키로 움직이고, 스페이스로 기다리고, Shift와 화살표로 자리를 바꿉니다." }), { scene, camera } = S; k.onStop(() => S.dispose());
  const names = ["dungeon", "arms", "moves", "extra", "thief", "spear", "mage", "bomber", "brute", "axe"], files = Object.fromEntries((await Promise.all(names.map(load))).map((f, i) => [names[i], f]));
  const glow = sparks(scene, 1300), room = makeRoom({ scene, dungeon: files.dungeon, extra: files.extra, small, glow });
  const cast = makeCast({ scene, files, arms: files.arms, moves: files.moves, extra: files.extra, dungeonMap: room.D.map, barrelGeo: room.D.parts.barrel_small }), fx = makeFx({ scene, glow, small }), snd = k.sound; fx.look(camera);
  S.bloom.strength = .38; S.bloom.radius = .6; S.bloom.threshold = .9; S.r.toneMappingExposure = 1.22;

  // ---------- 위쪽 표시와 단추 ----------
  const lifeEl = el("p", "life", k.hud), goalEl = el("div", "goal", k.hud), scoreEl = el("p", "score", k.hud, "<b>0</b>"), ruleEl = el("p", "rule", k.hud), chainEl = el("div", "chain", root, "<b></b><span>연쇄</span>"), relicEl = el("ul", "relics", k.hud); lifeEl.setAttribute("role", "img");
  const banner = el("div", "banner", root), card = el("div", "card", k.board), aloud = el("p", "sr", root); card.hidden = true; aloud.setAttribute("role", "status");
  const swapBtn = k.button("", () => aimSwap(), "swap"), waitBtn = k.button(`${WAIT}<span>기다리기</span>${touch ? "" : "<kbd>Space</kbd>"}`, () => act({ wait: true }));
  let shown = 0;

  // ---------- 판의 상태 ----------
  const me = cast.person("me"), pieces = new Map(), jobs = [], camP = new THREE.Vector3(), camL = new THREE.Vector3(), goal = { p: new THREE.Vector3(), l: new THREE.Vector3() }, hit = new THREE.Vector3();
  let s = create(1), mode = false, clock = 0, busy = 0, queue = [], view = "title", begun = false, freeze = 0, slow = 0, shake = 0, hurt = 0, punch = 0, dead = "", level = 1, camK = 2, ratio = 1, drag = 0, title = [], doll = null, glyphs = [], spot0 = [2, 3]; const lean = new THREE.Vector2(), leanTo = new THREE.Vector2();
  const later = (ms, fn) => jobs.push({ at: clock + ms / 1000, fn }), jolt = (v) => { if (k.tremble) shake = Math.max(shake, v); };
  const top = Math.max(1, Math.min(LEVELS, +k.keep("level") || 1)); level = top;

  // ---------- 화면을 규칙에 맞추기 ----------
  function hud() {
    lifeEl.innerHTML = Array.from({ length: s.max }, (_, i) => `<i class="${i < s.hp ? "on" : ""}">${HEART}</i>`).join("") + (s.guard ? `<i class="guard">${RELIC.shield.icon}</i>` : ""); lifeEl.setAttribute("aria-label", `목숨 ${s.max}개 중 ${s.hp}개${s.guard ? ", 방패 있음" : ""}`);
    const bosses = s.enemies.filter(boss), bar = (list, name) => `<b>${name}</b><span class="bar" role="img" aria-label="남은 힘 ${list.map(([hp]) => hp).join(", ")}">${list.map(([hp, max]) => Array.from({ length: max }, (_, i) => `<i class="${i < hp ? "on" : ""}"></i>`).join("")).join("<em></em>")}</span>`;
    goalEl.innerHTML = s.lesson ? "" : s.depth === LAST ? bar([[bosses[0]?.hp ?? 0, kingHp(s)]], "해골 왕") : s.depth === MID ? bar([0, 1].map((axis) => [bosses.find((e) => e.axis === axis)?.hp ?? 0, twinHp(s, axis)]), "문지기 형제") : `<b>${NTH[s.depth]} 방</b><span>${SKULL}${Math.min(s.down, need(s))} / ${need(s)}</span>`;
    const every = { tilt: TILT, press: PRESS }[s.rule], left = every ? every - s.turn % every : 0; ruleEl.innerHTML = s.rule && s.phase === "fight" ? `${RULE[s.rule].icon}<span>${RULE[s.rule].name}</span>${every ? `<i role="img" aria-label="${left}박자 뒤">${Array.from({ length: every }, (_, i) => `<u class="${i < every - left + 1 ? "on" : ""}"></u>`).join("")}</i>` : ""}` : ""; ruleEl.classList.toggle("now", s.phase === "fight" && stirs(s));
    relicEl.innerHTML = s.relics.map((r) => `<li title="${RELIC[r].name}: ${RELIC[r].what}" aria-label="${RELIC[r].name}">${RELIC[r].icon}</li>`).join(""); scoreEl.setAttribute("aria-label", `점수 ${s.score}`); buttons();
  }
  function buttons() { swapBtn.innerHTML = `${SWAP}<span>${s.wait ? `${s.wait}턴 뒤` : "자리 바꾸기"}</span>${touch || s.wait ? "" : "<kbd>Shift</kbd>"}`; swapBtn.disabled = s.wait > 0; swapBtn.classList.toggle("on", mode); swapBtn.setAttribute("aria-pressed", mode); fx.mark("teal", mode ? [0, 1, 2, 3].map((d) => inLine(s, d)).filter(Boolean).map((e) => [e.x, e.y]) : []); }
  /** 규칙의 상태대로 말과 예고를 놓는다. move가 거짓이면 그 자리에 바로 세운다 */
  function sync(move = true) {
    const ids = new Set(s.enemies.map((e) => e.id)); for (const [id, p] of pieces) if (!ids.has(id)) { if (!p.userData.dead) cast.release(p); pieces.delete(id); }
    for (const e of s.enemies) {
      let p = pieces.get(e.id); const type = kindOf(e), x = px(e.x), z = px(e.y), c = FOE[type];
      if (!p) { p = cast.person(type); pieces.set(e.id, p); cast.put(p, x, z); cast.play(p, "Spawn_Ground_Skeletons", { once: true, speed: 2.1, back: null }); fx.spray(x, .05, z, 16, { v: 1.5, p: { r: .3, gr: .45, b: 1, size: .13 } }); if (boss(e)) { cast.play(p, "Taunt", { once: true, speed: 1, back: null }); } }
      else if (move && (p.userData.to.x !== x || p.userData.to.z !== z)) { cast.go(p, x, z, .05); cast.play(p, "Walking_D_Skeletons", { speed: 2.2 }); p.userData.next = { in: .24, name: null }; }
      else if (!move) cast.put(p, x, z);
      const u = p.userData, dx = s.x - e.x, dy = s.y - e.y, [ax, ay] = e.aim && (e.aim[0] || e.aim[1]) ? e.aim : Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; if (ax || ay) u.turn = Math.atan2(ax, ay);
      u.idle = c.rest; if (e.aim && !u.aim) { cast.play(p, c.hit, { hold: c.wind, speed: 1.1 }); u.next = null; } else if (!e.aim && !u.next && u.now?.getClip().name !== c.rest) cast.play(p, c.rest); cast.tint(p, !!e.aim, e.rest);
    }
    if (s.decoy && !doll) { doll = cast.person("doll"); cast.put(doll, px(s.decoy.x), px(s.decoy.y)); doll.userData.turn = doll.rotation.y = me.userData.turn; fx.spray(px(s.decoy.x), .3, px(s.decoy.y), 16, { v: 1.3, p: { r: 1.6, gr: 1.2, b: .5, size: .1, life: .5 } }); } else if (!s.decoy && doll) { cast.fell(doll, 0, 0, false); doll = null; }
    telegraph(); fx.mark("next", s.next.map((n) => [n.x, n.y, n.type])); hud();
  }
  function telegraph() {
    const hot = new Map(); for (const e of s.enemies) for (const [x, y] of warned(e, s)) hot.set(y * N + x, boss(e) || /hex|bomb|leap/.test(e.type) || hot.has(y * N + x) ? [0, 0] : e.aim);
    const mine = s.y * N + s.x; fx.warn(hot, mine); fx.mark("drum", s.enemies.filter((e) => e.type === "drum" && e.aim).map((e) => [e.x, e.y])); fx.mark("soon", owns(s, "sight") && !s.lesson && s.phase === "fight" && !s.over ? ahead(s) : []);
    const now = !s.lesson && s.phase === "fight" && stirs(s), d = DIRS[s.lean ?? 0]; fx.flow(...d); fx.mark("flow", now && s.rule === "tilt" ? Array.from({ length: N * N }, (_, i) => [i % N, Math.floor(i / N)]).filter(([x, y]) => solid(s, x, y) && !hot.has(y * N + x)) : []); leanTo.set(...(now && s.rule === "tilt" ? d : [0, 0])).multiplyScalar(.28);
    if (now && s.rule === "press") { const c = clone(s); fx.mark("land", c.movers.map((m) => nudge(c, m)).filter(Boolean).map(([x, y]) => [x, y])); } else fx.mark("land", []); fx.mark("gold", [...doomed(s)].map((id) => s.enemies.find((e) => e.id === id)).map((e) => [e.x, e.y]));
    const danger = hot.has(mine); lifeEl.classList.toggle("alarm", danger && !s.guard); drag = danger ? 1 : 0; snd.danger((danger ? .35 : 0) + s.enemies.filter((e) => e.aim).length * .12 + (s.hp === 1 ? .25 : 0) + (s.depth - 1) * .05);
  }

  // ---------- 한 턴 ----------
  /** 무엇을 하려는지만 담아 두고, 실제 행동은 차례가 왔을 때 정한다. 그래야 움직이는 중에 누른 자리 바꾸기도 살아 있다 */
  // 두 개까지 차례로 담는다. 빨리 누른 앞의 입력이 뒤의 입력에 지워지지 않는다
  function act(want) {
    if (!begun || view !== "play" || s.over || k.paused || s.phase !== "fight") return; if (!want.wait) want = want.tap ? { ...want, mode } : { ...want, swap: want.swap || mode }; if (mode && !want.wait) { mode = false; buttons(); }
    if (busy > clock) { if (queue.length < 2) queue.push({ ...want, late: true }); return; }
    if (want.tap) { want = tap(s, want.tap, want.mode); if (!want) { snd.fx((v, t, to) => v.wood(170, t, .3, to)); return tip("같은 줄에서 바로 보이는 적만 바꿀 수 있습니다."); } }
    const a = want.wait ? wait : { kind: want.swap ? "swap" : "move", dir: want.dir }; if (mode) { mode = false; buttons(); }
    const next = a.kind === "move" && !legal(s, a) && !want.late && inLine(s, a.dir); // 바로 앞을 막은 적에게 걸어가면 자리를 바꾼다. 미리 눌러 둔 입력으로는 바꾸지 않는다
    if (next && Math.abs(next.x - s.x) + Math.abs(next.y - s.y) === 1 && legal(s, { ...a, kind: "swap" })) a.kind = "swap";
    if (!legal(s, a)) { snd.fx((v, t, to) => v.wood(170, t, .3, to)); if (a.kind === "move") { me.userData.turn = Math.atan2(...DIRS[a.dir]); cast.go(me, px(s.x) + DIRS[a.dir][0] * .001, px(s.y), .04, .16); } else if (a.kind === "swap" && !s.wait) tip("그쪽에는 바꿀 적이 없습니다."); return; }
    turn(a);
  }
  function turn(a) {
    const old = { x: s.x, y: s.y }, foes = new Map(s.enemies.map((e) => [e.id, { ...e }])), chain0 = s.chain, log = step(s, a), get = (t) => log.find((l) => l.t === t), fires = log.filter((l) => l.t === "fire"), dies = log.filter((l) => l.t === "die");
    card.hidden = true; if (a.kind !== "wait") { me.userData.turn = Math.atan2(...DIRS[a.dir]); drag = 0; }
    const shove = (q, dx, dz) => { const p = pieces.get(q.id); if (!p) return; if (q.fall) cast.fell(p, dx * .55, dz * .55, true); else cast.go(p, px(q.to[0]), px(q.to[1]), .08, .16); };
    if (a.kind === "swap") {
      const p = pieces.get(get("swap").id); for (const g of [me, p]) fx.spray(g.position.x, .4, g.position.z, 26, { v: 1.7, p: { r: .2, gr: 1.6, b: 1.4, size: .16, life: .6, drag: 2.5 } }); fx.wave(px(old.x), px(old.y), 0x2fe6cf, 1.5); fx.wave(px(s.x), px(s.y), 0x2fe6cf, 1.5); fx.lights.at(px(s.x), .8, px(s.y), 0x2fe6cf, 26, .3);
      cast.put(me, p.userData.to.x, p.userData.to.z); cast.put(p, px(old.x), px(old.y)); cast.play(me, "Spellcast_Raise", { once: true, speed: 2.6, back: null, at: .25 }); cast.flash(me, .9); cast.flash(p, .9); snd.fx((v, t, to) => { v.tone(320, t, .16, .22, "sine", 2.4, to); v.bell(880, t + .05, .1, .7, to); v.whoosh(t, .2, 700, 3200, .18, 1, to); });
    } else if (a.kind === "move") {
      const [dx, dz] = DIRS[a.dir], x = px(old.x) + dx, z = px(old.y) + dz; cast.go(me, x, z, .1, .2); cast.play(me, "Dodge_Forward", { once: true, speed: 1.9, back: null, fade: .05 }); fx.spray(px(old.x), .05, px(old.y), 7, { v: .9, flat: true, p: { r: .5, gr: .5, b: .6, size: .16, life: .45, bright: .4, drag: 3 } }); snd.fx((v, t, to) => { v.whoosh(t, .16, 500, 1400, .12, 1, to); v.drum(110, t + .13, .16, .08, to); });
      const fill = get("fill"); if (fill) { room.fill(...fill.at); snd.fx((v, t, to) => { v.drum(80, t + .12, .5, .2, to); v.tick(t + .12, .2, 700, .12, to); }); }
      const push = get("push"); if (push) { shove(push, dx, dz); cast.play(me, "Block_Attack", { once: true, speed: 2, back: null, at: .1 }); jolt(.16); snd.fx((v, t, to) => { v.drum(70, t, .5, .2, to); v.tick(t, .2, 900, .1, to); }); }
    } else {
      snd.fx((v, t, to) => v.wood(620, t, .16, to)); const stomp = get("stomp");
      if (stomp) { cast.play(me, "Taunt", { once: true, speed: 2.6, back: null, at: .3 }); fx.wave(me.position.x, me.position.z, 0xffd98a, 2.6, .3); jolt(.22); for (const q of stomp.list) { const e = foes.get(q.id); shove(q, q.to[0] - e.x, q.to[1] - e.y); } snd.fx((v, t, to) => { v.drum(52, t, .9, .3, to); v.tick(t, .24, 700, .12, to); }); }
    }
    fx.warn(new Map(hotNow())); fx.mark("soon", []); // 치는 순간까지 붉은 칸을 남긴다
    const T = fires.length ? 170 : 90; for (const f of fires) { const p = pieces.get(f.id); if (!p) continue; const u = p.userData; u.aim = false; u.hold = 0; u.now.timeScale = 2.4; u.next = { in: .34, name: null }; }
    // 맞는 차례: 친 적부터 가까운 순서로 하나씩. 방에 깔리거나 떨어지는 것은 그 뒤에 온다
    const early = new Set([get("push"), ...(get("stomp")?.list ?? [])].filter((q) => q?.fall).map((q) => q.id)), order = [], late = [], gone = get("tilt") || get("press") || get("crack");
    for (const d of dies) if (!d.twin) for (const id of d.ids) {
      if (d.crushed.includes(id)) { late.push({ id, how: "crush" }); continue; } const e = foes.get(id), at = pieces.get(id)?.userData.to; if (!e || !at) continue; if (early.has(id)) { order.unshift({ id, how: "gone", n: d.n, far: -1 }); continue; }
      const i = fires.findIndex((q) => q.id !== id && q.cells.some(([x, y]) => px(x) === at.x && px(y) === at.z)), f = fires[i], ram = fires.some((q) => q.id === id && q.type === "ram");
      if (d.fell.includes(id)) { if (ram) order.push({ id, how: "pit", n: d.n, far: 9 }); else late.push({ id, how: "pit" }); continue; } order.push({ id, f, n: d.n, far: f ? i * 10 + Math.hypot(at.x - px(f.from[0]), at.z - px(f.from[1])) : 50 });
    }
    order.sort((p, q) => p.far - q.far); const gap = calm ? 40 : Math.max(55, 95 - order.length * 7), hits = order.length * gap, room2 = gone ? 210 : 0, total = order.length + late.length;
    const hit = fires.length || dies.length; if (hit) later(T, () => impact(log, fires, order, gap, { n: chain0, total }));
    if (gone) later(T + (order.length ? hits + 60 : 0), () => stir(log, late, { n: chain0 + order.filter((q) => q.n).length, total, from: order.length }));
    const end = T + (hit ? 130 + hits : 30) + room2; later(end, () => settle(log)); busy = clock + (end + 45) / 1000;
    function* hotNow() { for (const f of fires) for (const [x, y] of f.cells) yield [y * N + x, /twin|king|leap/.test(f.type) ? [0, 0] : f.aim]; }
  }
  const kick = new THREE.Vector3(), SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24];
  /** 적 하나가 맞는 순간: 멈춤, 밀림, 조각, 소리, 연쇄 숫자가 한 장면에 모인다. i는 이번 박자의 차례, last는 마지막인지 */
  function strike(q, i, last, chain, many) {
    const p = pieces.get(q.id); if (!p) return; const u = p.userData, at = p.position; let dx = 0, dz = 0; if (q.f) { dx = at.x - px(q.f.from[0]); dz = at.z - px(q.f.from[1]); const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; }
    if (q.how === "crush") { cast.crush(p); fx.shatter(at.x, .4, at.z, null, 16); fx.wave(at.x, at.z, 0xffe2b0, 1.8, .25); snd.fx((v, t, to) => { v.drum(46, t, 1, .4, to); v.tick(t, .4, 600, .16, to); }); }
    else if (q.how === "pit") { cast.fell(p, 0, 0, true); snd.fx((v, t, to) => v.tone(500, t, .2, .6, "triangle", .15, to)); }
    else if (q.how !== "gone") { if (u.dead) return; cast.fell(p, dx, dz, false); }
    if (q.how !== "pit" && q.how !== "gone") fx.burst(at.x, at.z, q.f ? Math.atan2(dz, dx) : null, i, q.f ? TINT[q.f.type] : 0xffd9a0); if (!q.n) return;
    const end = last && many > 1; if (!calm) { freeze = Math.max(freeze, end ? .1 : i ? .03 : .055); if (end) slow = .16; kick.x += dx * (i ? .1 : .17); kick.z += dz * (i ? .1 : .17); punch = Math.min(1, punch + (end ? .75 : .3)); } jolt(end ? .34 : .16 + i * .03); showChain(chain, end);
    snd.fx((v, t, to) => { const f = 294 * 2 ** (SCALE[Math.min(chain - 1, SCALE.length - 1)] / 12); v.drum(98 - Math.min(i, 4) * 7, t, .8, .17, to); v.wood(440 + i * 70, t, .36, to); v.tick(t, .36, 2100, .07, to); v.tick(t + .025, .16, 5400, .05, to); v.pluck(f, t, .25, .42, 3600, to); if (end) { v.drum(38, t + .02, 1, .65, to); v.bell(f * 2, t + .03, .17, 1.7, to); v.whoosh(t, .36, 1900, 180, .32, .8, to); } }); if (end) snd.duck(.4);
  }
  const TINT = { spear: 0xbfd8ff, cannon: 0xb97aff, axe: 0xa8ffa0, bomb: 0xffa04a, ram: 0x8fd4ff, hex: 0xffa62a, leap: 0x5ff0dc, twin: 0xffe2a8, king: 0xffc24a };
  /** 적들이 한꺼번에 치는 순간 */
  function impact(log, fires, order, gap, chain) {
    const has = (t) => log.find((l) => l.t === t), types = new Set(fires.map((f) => f.type)), mine = has("hurt"); fires.forEach(fx.strike); fx.warn(new Map()); fx.mark("gold", []);
    for (const f of fires) if (/ram|leap/.test(f.type) && f.to) { const p = pieces.get(f.id); if (p && !p.userData.dead) { const leap = f.type === "leap"; cast.go(p, px(f.to[0]), px(f.to[1]), leap ? 1.1 : 0, .15); if (!leap) cast.play(p, "Running_C", { speed: 2.4, fade: .04 }); p.userData.next = { in: .2, name: null }; } }
    snd.fx((v, t, to) => { if (types.has("spear")) { v.whoosh(t, .5, 3200, 900, .14, 2, to); v.tick(t + .03, .16, 5200, .06, to); } if (types.has("axe") || types.has("twin")) { v.whoosh(t, .7, 900, 2600, .2, 1, to); } if (types.has("cannon")) { v.tone(1400, t, .16, .3, "sawtooth", .12, to); v.whoosh(t, .5, 2400, 300, .3, 1, to); } if (types.has("bomb")) { v.drum(42, t, 1, .7, to); v.whoosh(t, .9, 1200, 90, .6, .5, to); } if (types.has("ram")) { v.drum(64, t, .7, .24, to); v.tick(t, .3, 800, .12, to); } if (types.has("leap")) { v.drum(58, t + .1, .7, .22, to); v.whoosh(t, .3, 500, 1800, .12, 1, to); } if (types.has("hex")) { v.tone(220, t, .16, .5, "square", .5, to); v.bell(311, t, .16, 1, to); } if (types.has("drum")) for (const d of [0, .09, .18]) v.drum(88 + d * 120, t + d, .8, .22, to); if (types.has("king")) { v.drum(36, t, 1, .6, to); v.whoosh(t, .9, 400, 2600, .34, 1, to); v.bell(146, t, .22, 1.6, to); } });
    if (fires.length) jolt(types.has("bomb") || types.has("king") ? .4 : .14);
    order.forEach((q, i) => { const go = () => strike(q, i, i === order.length - 1 && order.length === chain.total, chain.n + i + 1, chain.total); i ? later(i * gap, go) : go(); }); const kills = log.find((l) => l.t === "die" && l.n);
    if (kills) later(order.length * gap, () => { popup(kills); if (kills.n > 1 && !mine) cast.play(me, "Cheer", { once: true, speed: 1.6, back: null }); });
    if (has("torn") && doll) { fx.shatter(doll.position.x, .5, doll.position.z, null, 8); cast.fell(doll, 0, 0, false); doll = null; }
    for (const l of log.filter((q) => q.t === "boss")) { const p = pieces.get(l.id); if (!p) continue; cast.flash(p, 1); cast.play(p, "Hit_A", { once: true, speed: 1.4, back: null, fade: .04 }); if (!calm) { freeze = .13; slow = .12; punch = 1; } jolt(.5); fx.wave(p.position.x, p.position.z, 0x8a6424, 2.4); fx.burst(p.position.x, p.position.z, null, 4, 0xffc24a); snd.fx((v, t, to) => { v.bell(110, t, .4, 1.6, to); v.drum(44, t, 1, .45, to); v.wood(300, t, .4, to); v.tick(t, .4, 1500, .1, to); }); snd.duck(.4); if (l.hp <= 0) later(120, () => { cast.fell(p, 0, 0, false); fx.shatter(p.position.x, .9, p.position.z, null, 40); }); }
    if (has("guard")) { fx.wave(me.position.x, me.position.z, 0x7fc8ff, 2); cast.flash(me, .8); cast.play(me, "Block_Attack", { once: true, speed: 1.5, back: null, fade: .04 }); fx.spray(me.position.x, .7, me.position.z, 24, { v: 2.6, p: { r: .8, gr: 1.6, b: 2.6, size: .1, g: 4 } }); snd.fx((v, t, to) => { v.bell(520, t, .3, 1.2, to); v.tick(t, .3, 3200, .1, to); }); say("방패가 막았습니다."); }
    if (has("thorn")) fx.wave(me.position.x, me.position.z, 0xff6a5a, 3);
    if (mine) {
      queue = []; // 맞았으면 미리 눌러 둔 것은 버리고 다시 보게 한다
      const by = fires.find((f) => f.cells.some(([x, y]) => px(x) === me.userData.to.x && px(y) === me.userData.to.z)), who = by && [...pieces].find(([id]) => id === by.id)?.[1]; dead = who ? FOE[who.userData.type].name : ""; if (!calm) freeze = .12; jolt(.62); hurt = 1; cast.flash(me, 1); fx.spray(me.position.x, .6, me.position.z, 26, { v: 2.8, p: { r: 3, gr: .3, b: .25, size: .1, g: 6 } }); snd.fx((v, t, to) => { v.drum(50, t, 1, .4, to); v.tone(170, t, .3, .5, "sawtooth", .4, to); v.tick(t, .3, 1200, .12, to); });
      if (s.hp > 0 || s.lesson) cast.play(me, "Hit_A", { once: true, speed: 1.5, back: null, fade: .04 });
    }
    hud();
  }
  /** 방이 움직인다: 다리가 꺼지고, 바닥이 기울고, 기둥이 민다 */
  function stir(log, late, chain) {
    const has = (t) => log.find((l) => l.t === t), crack = has("crack"), tilt = has("tilt"), press = has("press"); fx.mark("flow", []); fx.mark("land", []);
    if (crack) { room.drop(...crack.at); fx.spray(px(crack.at[0]), 0, px(crack.at[1]), 16, { v: 1.5, p: { r: .7, gr: .7, b: .75, size: .16, bright: .5, life: .6, g: 3 } }); jolt(.16); snd.fx((v, t, to) => { v.tick(t, .4, 420, .2, to); v.drum(60, t + .04, .5, .3, to); }); }
    if (tilt) { const d = DIRS[tilt.dir]; if (!calm) { lean.set(...d); leanTo.set(0, 0); } for (const [id, x, y] of tilt.moved) { const p = pieces.get(id); if (p && !p.userData.dead) cast.go(p, px(x), px(y), 0, .2); } if (tilt.me) { const [x, z] = [me.userData.to.x + d[0], me.userData.to.z + d[1]]; cast.go(me, x, z, 0, .2); } jolt(.2); snd.fx((v, t, to) => { v.drum(34, t, .9, .7, to); v.whoosh(t, .5, 160, 700, .4, .7, to); v.tick(t, .2, 380, .3, to); }); }
    if (press) { room.slide(press.moved); jolt(.24); snd.fx((v, t, to) => { v.whoosh(t, .4, 200, 500, .16, .8, to); v.drum(44, t + .14, .9, .3, to); v.tick(t + .14, .3, 500, .14, to); }); }
    late.forEach((q, i) => later(q.how === "crush" ? 90 : tilt ? 150 : 40, () => strike({ ...q, n: 1 }, chain.from + i, i === late.length - 1, chain.n + i + 1, chain.total)));
  }
  function settle(log) {
    const has = (t) => log.find((l) => l.t === t);
    if (s.lesson) return taught(log);
    for (const t of ["clear", "won"]) for (const id of has(t)?.ids ?? []) { const p = pieces.get(id); if (p && !p.userData.dead) cast.fell(p, 0, 0, false); }
    for (const l of log) if (l.t === "die" && (l.twin || !l.n)) for (const id of l.ids) { const p = pieces.get(id); if (p && !p.userData.dead) cast.fell(p, 0, 0, false); }
    if (px(s.x) !== me.userData.to.x || px(s.y) !== me.userData.to.z) cast.go(me, px(s.x), px(s.y), 0, .12);
    sync(); showChain(); if (has("ready")) say("자리 바꾸기가 돌아왔습니다."); if (has("over")) return finish(false); if (has("won")) return finish(true); if (has("clear")) return cleared(has("clear").clean); hint(log);
  }
  /** 연쇄 숫자는 판 밖에 둔다. 끊기기 직전 한 박자는 흐려진다 */
  function showChain(n, big) { if (n === undefined) { chainEl.classList.toggle("on", s.chain > 1 && view === "play"); chainEl.classList.toggle("thin", s.cold > 0); return; } if (n < 2) return; chainEl.firstChild.textContent = n; chainEl.classList.add("on"); chainEl.classList.remove("thin", "hit", "big"); void chainEl.offsetWidth; chainEl.classList.add("hit"); if (big) chainEl.classList.add("big"); }
  function popup({ n, chain }) { if (s.lesson) return; const e = el("b", "pop" + (n > 1 ? " big" : ""), root, `${n > 1 ? `<i>${["", "", "둘", "셋", "넷", "다섯", "여섯"][n] ?? n} 한 번에</i>` : ""}+${(n * n * 10 + (chain - n) * 5).toLocaleString()}`); setTimeout(() => e.remove(), 1100); }

  // ---------- 안내 ----------
  const told = new Set((k.keep("told") ?? "").split(",").filter(Boolean)); let tipAt = 0;
  const tip = (t) => { k.tip(t); tipAt = clock; }, say = tip, once = (key, t) => { if (told.has(key)) return false; told.add(key); k.keep("told", [...told].join(",")); tip(t); return true; };
  function hint(log = []) {
    const fresh = s.next.find((n) => n.type !== "spear" && !told.has(n.type)) ?? s.enemies.find((n) => n.type !== "spear" && !boss(n) && !told.has(n.type)); if (s.rule && once(s.rule, `<b>${RULE[s.rule].name}</b>: ${RULE[s.rule].what}.`)) return; if (fresh && once(fresh.type, `<b>${FOE[fresh.type].name}</b>: ${FOE[fresh.type].what}.`)) return;
    if (s.map.includes("o") && once("pit", "구덩이로는 걸을 수 없지만, 방패병은 달리다 빠집니다.")) return; if (s.map.includes("#") && once("wall", "기둥은 창과 마법을 막습니다.")) return;
    if (s.wait === 0 && !s.enemies.some((e) => Math.abs(e.x - s.x) + Math.abs(e.y - s.y) === 1) && [0, 1, 2, 3].some((d) => inLine(s, d)?.aim) && once("far", touch ? "같은 줄이면 떨어진 적과도 자리를 바꿉니다. 그 적을 누르세요." : "같은 줄이면 떨어진 적과도 자리를 바꿉니다. <kbd>Shift</kbd> + 방향.")) return;
    if (log.some((l) => l.t === "die" && l.n > 1) && once("many", "한 번에 여럿을 잡을수록 점수가 훨씬 커집니다.")) return; if (clock - tipAt > 4) k.tip("");
  }

  // ---------- 첫 세 턴 ----------
  // 한 장면에 한 줄. 할 수 있는 일이 하나뿐인 장면 셋을 이어서 겪고, 그 자리에서 첫 방이 시작된다
  const KEYCAP = ["→", "←", "↓", "↑"];
  function point(n) {
    for (const g of glyphs) g.e.remove(); glyphs = []; if (!n) { fx.mark("goal", []); fx.mark("teal", []); root.removeAttribute("data-lesson"); if (s?.lesson) k.tip(""); return; } root.dataset.lesson = n;
    const go = [2, 3].filter((d) => legal(s, { kind: n === 3 ? "swap" : "move", dir: d })), at = go.map((d) => [s.x + DIRS[d][0], s.y + DIRS[d][1]]); fx.mark(n === 3 ? "teal" : "goal", at);
    glyphs = go.map((d, i) => ({ e: el("i", "glyph" + (touch ? " tap" : ""), root, touch ? "<u></u>" : `<kbd>${KEYCAP[d]}</kbd>${n === 3 ? SWAP : ""}`), x: px(at[i][0]), z: px(at[i][1]) - (d === 3 ? .15 : -.1), y: n === 3 ? 1.45 : d === 3 ? .75 : .1 })); glyphs.forEach((g) => g.e.setAttribute("aria-hidden", "true"));
    k.tip([touch ? "붉은 칸은 곧 베이는 자리입니다. <b>빛나는 칸</b>을 눌러 비키세요." : "붉은 칸은 곧 베이는 자리입니다. <b>위나 아래로</b> 비키세요.", "비키면 적의 마법이 <b>한 줄로 선 적들</b>을 맞힙니다.", touch ? "<b>적을 누르면</b> 자리가 바뀌고, 그 적이 대신 맞습니다." : "적이 있는 쪽으로 가면 <b>자리가 바뀌고</b>, 그 적이 대신 맞습니다."][n - 1]);
    aloud.textContent = n === 3 ? "위나 아래의 적과 자리를 바꾸세요." : "위나 아래로 비키세요.";
  }
  function teach(n, spot, again) {
    for (const [id, p] of pieces) { if (!p.userData.dead) again ? cast.release(p) : cast.fell(p, 0, 0, false); pieces.delete(id); } s = lesson(n, spot); spot0 = spot; if (again) cast.put(me, px(s.x), px(s.y)); cast.play(me, "Idle"); me.userData.turn = n === 3 ? Math.PI : -Math.PI / 2; busy = clock + .2; queue = []; sync(false); point(n);
  }
  function taught(log) {
    const n = s.lesson, good = learned(s, log); point(0); fx.mark("gold", []); fx.warn(new Map()); busy = clock + 9; root.dataset.lesson = n;
    later(good ? 520 : 760, () => { busy = 0; if (!good) return teach(n, spot0, true); if (n < LESSONS) return teach(n + 1, [s.x, s.y]); k.keep("taught", 1); point(0); newRun([s.x, s.y]); });
    if (good) snd.fx((v, t, to) => { v.bell([587, 659, 880][n - 1], t, .2, 1, to); v.bell([880, 988, 1175][n - 1], t + .1, .18, 1.1, to); });
  }

  // ---------- 방과 방 사이 ----------
  function wipe() { k.close(false); for (const p of pieces.values()) cast.release(p); for (const g of [...cast.live]) if (g !== me && !title.includes(g)) cast.release(g); pieces.clear(); doll = null; lean.set(0, 0); leanTo.set(0, 0); kick.set(0, 0, 0); point(0); chainEl.classList.remove("on"); fx.clear(); jobs.length = 0; busy = 0; queue = []; mode = false; freeze = slow = 0; card.hidden = true; }
  const fade = (fn, ms = 260) => { jobs.length = 0; queue = []; k.veil.classList.add("on"); busy = clock + 99; later(ms, () => { busy = 0; fn(); k.veil.classList.remove("on"); }); };
  function shout(big, small2) { banner.innerHTML = `<b>${big}</b><span>${small2}</span>`; banner.classList.remove("on"); void banner.offsetWidth; banner.classList.add("on"); }
  const grade = () => { S.grade.cool.value.setRGB(...room.theme.cool); S.grade.hot.value.setRGB(...room.theme.hot2); };
  function practice() { wipe(); room.build(s = create(1)); room.open(null); grade(); drop0 = 1; shown = 0; view = "play"; camK = 3; snap("play", 1.06); snd.scene("fight"); me.visible = true; me.userData.mats.forEach((m) => { m.userData.u.gone.value = 0; }); cast.put(me, px(2), px(3)); teach(1, [2, 3], true); shown = 0; scoreEl.firstChild.textContent = "0"; }
  /** spot이 있으면 배우던 자리에서 끊김 없이 첫 방으로 이어진다 */
  function newRun(spot = null) { const seed = Date.now() & 0x7fffffff; if (spot) { for (const [id, p] of pieces) { if (!p.userData.dead) cast.fell(p, 0, 0, false); pieces.delete(id); } s = create(seed, level, spot); dead = ""; chainEl.classList.remove("on"); busy = clock + .5; queue = []; sync(false); tipAt = clock; shout(`${NTH[1]} 방`, `${need(s)}명을 잡으면 문이 열립니다`); later(1900, () => hint()); return; } s = create(seed, level); shown = 0; scoreEl.firstChild.textContent = "0"; dead = ""; enterRoom(); }
  function enterRoom() {
    wipe(); room.build(s); room.open(null); const T = room.theme; grade(); view = "play"; camK = 3.2; snd.scene(s.depth === LAST || s.depth === MID ? "king" : "fight"); snap("play", 1.12);
    cast.put(me, px(s.x), px(s.y)); me.visible = true; me.userData.turn = Math.PI; me.userData.mats.forEach((m) => { m.userData.u.gone.value = 0; }); cast.play(me, "Idle"); drop0 = calm ? 1 : 0; k.tip(""); tipAt = clock; sync(false); shout(s.depth === LAST ? "왕좌" : s.depth === MID ? "문지기 형제" : s.rule ? RULE[s.rule].name : `${NTH[s.depth]} 방`, s.depth === LAST ? "왕은 다른 적의 공격에만 다칩니다" : s.depth === MID ? "형은 가로로, 아우는 세로로 벱니다. 서로를 베게 하세요" : s.rule ? RULE[s.rule].what : `${T.name}, ${need(s)}명을 잡으면 문이 열립니다`);
    busy = clock + .55; later(DROP_HIT, () => { if (calm) return; jolt(.3); fx.wave(me.position.x, me.position.z, 0x3bf0d8, 2.4); fx.spray(me.position.x, .05, me.position.z, 26, { v: 2.2, flat: true, p: { r: .6, gr: .7, b: .8, size: .2, life: .5, bright: .5, drag: 3 } }); snd.fx((v, t, to) => v.drum(55, t, .8, .3, to)); }); later(1900, () => hint());
  }
  let drop0 = 1;
  function cleared(clean) {
    snd.scene("doors"); snd.danger(0); fx.warn(new Map()); hud(); snd.fx((v, t, to) => [0, 4, 7, 12].forEach((n, i) => v.bell(294 * 2 ** (n / 12), t + i * .09, .2, 1.3, to))); shout(clean ? "한 대도 맞지 않았습니다" : "방을 비웠습니다", `+${s.depth * (clean ? 40 : 20)}`); cast.play(me, "Cheer", { once: true, speed: 1.2, back: null });
    chainEl.classList.remove("on"); fx.mark("flow", []); fx.mark("land", []); leanTo.set(0, 0); later(800, () => { view = "doors"; camK = 2.4; room.open(s.doors.map((d) => GLOW[d.foe])); snd.fx((v, t, to) => { v.drum(38, t, .8, .8, to); v.whoosh(t, .4, 200, 700, .8, .7, to); }); }); later(1500, pickDoor);
  }
  function pickDoor() {
    const o = k.open({ cls: "doors", html: `<div><h2>${s.doors[0].foe === "king" ? "왕좌가 눈앞입니다" : s.doors[0].foe === "twin" ? "문지기가 길을 막았습니다" : "어느 문으로 갈까요?"}</h2><p>${s.doors[0].foe === "king" ? "두 문 모두 해골 왕에게 갑니다. 가져갈 보물을 고르세요." : s.doors[0].foe === "twin" ? "두 문 모두 문지기 형제에게 갑니다. 가져갈 보물을 고르세요." : "문에 그려진 적은 앞으로도 계속 나옵니다. 적이 곧 무기입니다."}</p><div class="pair">${s.doors.map((d, i) => `<button type="button" class="door" style="--c:#${GLOW[d.foe].toString(16).padStart(6, "0")}" data-i="${i}"><img alt="" src="${face[d.foe === "twin" ? `twin${i}` : d.foe]}"><strong>${d.foe === "twin" ? "문지기 형제" : FOE[d.foe].name}</strong><span>${d.foe === "twin" ? "서로의 칼에 다칩니다" : FOE[d.foe].what}</span>${s.doors.some((q) => q.rule) ? `<em class="where">${d.rule ? `${RULE[d.rule].icon}<span><b>${RULE[d.rule].name}</b>${RULE[d.rule].what}</span>` : `<span class="plain">여느 방</span>`}</em>` : ""}<em>${RELIC[d.gift].icon}<span><b>${RELIC[d.gift].name}</b>${RELIC[d.gift].what}</span></em></button>`).join("")}</div></div>` });
    const list = [...o.querySelectorAll(".door")]; list.forEach((b, i) => { b.onclick = () => leave(i); });
    o.onkeydown = (e) => { const i = { ArrowLeft: 0, KeyA: 0, Digit1: 0, ArrowRight: 1, KeyD: 1, Digit2: 1 }[e.code]; if (i === undefined) return; e.preventDefault(); list[i].focus(); if (e.code.startsWith("Digit")) leave(i); };
  }
  function leave(i) {
    if (view !== "doors") return; view = "leave"; k.close(); hud(); busy = clock + 99; const gift = s.doors[i].gift, x = DOOR_X[i]; snd.fx((v, t, to) => { v.bell(660, t, .2, 1, to); v.bell(990, t + .08, .16, 1, to); }); fx.spray(me.position.x, .5, me.position.z, 30, { v: 1.4, up: 2, p: { r: 2.4, gr: 1.8, b: .6, size: .12, life: .9 } });
    const steps = [[x, -2.4], [x, BACK + .1]]; let at = 0; const walk = () => { const [tx, tz] = steps[at], d = Math.hypot(tx - me.position.x, tz - me.position.z); me.userData.turn = Math.atan2(tx - me.position.x, tz - me.position.z); cast.go(me, tx, tz, 0, d / 6.5); cast.play(me, "Running_C", { speed: 1.5 }); later(d / 6.5 * 700, () => { if (++at < steps.length) walk(); else fade(() => { choose(s, i); enterRoom(); if (gift === "heal") snd.fx((v, t, to) => v.bell(784, t, .2, 1.2, to)); }); }); }; walk();
  }
  function finish(won) {
    snd.danger(0); snd.scene("title"); view = won ? "win" : "dead"; camK = 1.6; k.tip(""); const fresh = k.record(s.score), next = won && level >= top && level < LEVELS; if (next) k.keep("level", level + 1);
    if (won) { cast.play(me, "Cheer", { speed: 1 }); me.userData.turn = 0; snd.fx((v, t, to) => [0, 4, 7, 12, 16, 19].forEach((n, i) => { v.bell(294 * 2 ** (n / 12), t + i * .13, .24, 2, to); })); fx.spray(me.position.x, 2, me.position.z, 90, { v: 3, up: 1.4, p: { r: 3, gr: 2, b: .6, size: .1, g: 2.4, life: 1.8 } }); jolt(.5); }
    else { cast.play(me, "Death_A", { once: true, speed: 1, fade: .05 }); snd.fx((v, t, to) => { v.tone(196, t, .3, 1.4, "sawtooth", .35, to); v.bell(98, t + .1, .3, 2.4, to); }); }
    later(1500, () => k.open({ cls: won ? "end won" : "end", wait: 350, html: `<div><h2>${won ? "왕이 쓰러졌습니다" : "여기까지입니다"}</h2><p>${won ? (next ? `${level + 1}단계가 열렸습니다.` : "끝까지 내려갔습니다.") : `${s.depth === LAST ? "왕좌" : s.depth === MID ? "문지기의 방" : `${NTH[s.depth]} 방`}에서 ${dead ? `${dead}에게 ` : ""}쓰러졌습니다.`}</p><dl><div><dt>점수</dt><dd>${s.score.toLocaleString()}</dd></div><div><dt>최고</dt><dd>${k.best.toLocaleString()}</dd></div><div><dt>잡은 적</dt><dd>${s.kills}</dd></div><div><dt>한 번에</dt><dd>${s.best}</dd></div><div><dt>긴 연쇄</dt><dd>${s.long}</dd></div></dl>${s.relics.length ? `<ul class="relics">${s.relics.map((r) => `<li title="${RELIC[r].name}">${RELIC[r].icon}</li>`).join("")}</ul>` : ""}${fresh ? '<p class="fresh">최고 기록입니다</p>' : ""}<button type="button" class="btn">${next ? "다음 단계" : "다시 하기"}</button></div>` }).querySelector(".btn").onclick = () => { if (next) level++; k.close(); fade(() => newRun()); });
  }

  /** ?bench: 가장 붐비는 장면 셋을 저절로 돌리며 프레임을 잰다. 결과는 window.__bench */
  async function bench() {
    const out = window.__bench = { done: false, size: "", scenes: [] }, rest = (ms) => new Promise((r) => setTimeout(r, ms)), CASE = [["적 아홉, 기울어지는 방", 6, "tilt", "slope", "forge"], ["적 아홉, 움직이는 기둥", 7, "press", "mill", "frost"], ["왕좌, 적 여덟", LAST, "", "throne", "throne"]];
    await rest(400); splash.remove(); root.classList.remove("intro"); begun = true; title.forEach((g) => cast.release(g)); title = [];
    for (const [name, depth, rule, map, look] of CASE) {
      s = create(11); s.pool = { spear: 2, cannon: 2, axe: 2, bomb: 1, ram: 1, hex: 1, leap: 1, drum: 1 }; Object.assign(s, { depth: depth - 1, phase: "doors", doors: [{ foe: "cannon", map, rule, gift: "gold" }], looks: Array(LAST).fill(look) }); choose(s, 0); s.relics = ["sight", "decoy"]; s.turn = 60; enterRoom();
      const auto = setInterval(() => { if (busy > clock || view !== "play") return; s.hp = 3; s.max = 3; s.down = -1e6; const king = s.enemies.find((e) => e.type === "king"); if (king) king.hp = kingHp(s); const all = [wait, ...[0, 1, 2, 3].flatMap((dir) => [{ kind: "move", dir }, { kind: "swap", dir }])].filter((a) => legal(s, a)).map((a) => { const c = clone(s); step(c, a); return [a, c.hp * 10 + c.kills + Math.random()]; }).sort((p, q) => q[1] - p[1]); const a = all[0][0]; act(a.kind === "wait" ? { wait: true } : { dir: a.dir, swap: a.kind === "swap" }); }, 40);
      await rest(5000); const info = S.r.info; info.autoReset = false; info.reset(); const times = [], calls = []; await new Promise((done) => { let last = performance.now(); const from = last, tick = (now) => { times.push(now - last); last = now; calls.push([info.render.calls, info.render.triangles]); info.reset(); now - from < 8000 ? requestAnimationFrame(tick) : done(); }; requestAnimationFrame(tick); }); info.autoReset = true; clearInterval(auto);
      times.shift(); const sort = [...times].sort((a, b) => a - b), n = times.length, sum = times.reduce((a, b) => a + b, 0), mid = calls[n >> 1]; out.scenes.push({ name, frames: n, fps: +(1000 * n / sum).toFixed(1), avg: +(sum / n).toFixed(2), p99: +sort[Math.floor(n * .99)].toFixed(2), worst: +sort[n - 1].toFixed(2), over20ms: times.filter((x) => x > 20).length, calls: mid[0], triangles: mid[1] });
    }
    out.size = `${k.board.clientWidth}x${k.board.clientHeight} @${S.r.getPixelRatio()}`; out.done = true; console.log("bench", JSON.stringify(out)); k.tip(out.scenes.map((q) => `${q.name}: ${q.fps}프레임, 최악 ${q.worst}ms`).join("<br>")); view = "leave";
  }

  // ---------- 조작 ----------
  function aimSwap() { if (!begun || s.over || s.wait || view !== "play") return; mode = !mode; buttons(); snd.fx((v, t, to) => v.wood(mode ? 900 : 600, t, .2, to)); if (mode) tip([0, 1, 2, 3].some((d) => inLine(s, d)?.aim) ? "바꿀 적이 있는 쪽을 고르세요. <b>겨누던 적을 옮기면 때리는 칸도 함께 옮겨집니다.</b>" : "바꿀 적이 있는 쪽을 고르세요."); else k.tip(""); }
  k.menuItems = () => begun ? [["처음부터 다시", () => fade(() => newRun())], ["첫 장면 다시 보기", () => fade(practice)]] : [];
  const KEY = { ArrowRight: 0, KeyD: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowUp: 3, KeyW: 3 }; // 한글 입력 상태에서도 되게 자판 위치로 본다
  k.listen(window, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || k.paused || !begun) return; const dir = KEY[e.code];
    if (dir !== undefined) { e.preventDefault(); if (document.activeElement !== dom) k.focus(); if (!e.repeat || busy < clock) act({ dir, swap: e.shiftKey }); }
    else if (e.code === "Space" && !/^(BUTTON|A|INPUT)$/.test(e.target.tagName)) { e.preventDefault(); if (!e.repeat) act({ wait: true }); }
    else if (e.key === "Escape" && mode) { e.preventDefault(); mode = false; k.tip(""); buttons(); }
  }, { capture: true });
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), tall = new THREE.Box3(), dom = S.r.domElement;
  /** 누른 곳. 적의 몸은 뒤 칸 위에 겹쳐 보이므로, 몸과 바닥이 겹치면 화면에서 더 가까운 쪽으로 본다. 내 몸은 칸을 가리지 않는다 */
  function cellAt(e) {
    const b = dom.getBoundingClientRect(), mx = (e.clientX - b.left) / b.width * 2 - 1, my = 1 - (e.clientY - b.top) / b.height * 2; ray.setFromCamera(new THREE.Vector2(mx, my), camera); let near = Infinity, id, cell = null;
    if (ray.ray.intersectPlane(floor, hit)) { cell = { x: Math.round(hit.x + (N - 1) / 2), y: Math.round(hit.z + (N - 1) / 2) }; if (cell.x < 0 || cell.y < 0 || cell.x >= N || cell.y >= N) cell = null; }
    for (const [q, p] of pieces) { if (p.userData.dead) continue; const o = p.userData.to, h = /king|twin/.test(p.userData.type) ? 1.7 : 1.15; tall.min.set(o.x - .28, 0, o.z - .28); tall.max.set(o.x + .28, h, o.z + .28); if (ray.ray.intersectBox(tall, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < near) { near = d; id = q; } } }
    if (id === undefined) return cell; const foe = pieces.get(id).userData, on = { x: Math.round(foe.to.x + (N - 1) / 2), y: Math.round(foe.to.z + (N - 1) / 2), id }, far = (x, y, z) => { hit.set(x, y, z).project(camera); return Math.hypot((hit.x - mx) * b.width, (hit.y - my) * b.height); };
    if (cell && (cell.x !== on.x || cell.y !== on.y) && Math.abs(cell.x - s.x) + Math.abs(cell.y - s.y) === 1 && far(px(cell.x), 0, px(cell.y)) < far(foe.to.x, .55, foe.to.z)) return cell; return on;
  }
  k.listen(dom, "pointerdown", (e) => { if (!begun || view !== "play" || e.button) return; const c = cellAt(e); if (c) act({ tap: c }); }); // 움직이는 중에 눌렀으면 차례가 왔을 때 그 판을 보고 정한다
  k.listen(dom, "pointermove", (e) => { // 마우스를 올리면 무슨 적인지 알려 준다
    if (e.pointerType === "touch" || view !== "play") return; const c = cellAt(e), f = c?.id !== undefined && c && s.enemies.find((q) => q.id === c.id); card.hidden = !f; if (!f) return; const b = dom.getBoundingClientRect(); card.innerHTML = `<b>${FOE[kindOf(f)].name}</b>${FOE[kindOf(f)].what}`; card.style.left = Math.min(b.width - 250, e.clientX - b.left + 18) + "px"; card.style.top = Math.max(8, e.clientY - b.top - 64) + "px";
  }); k.listen(dom, "pointerleave", () => { card.hidden = true; });

  // ---------- 카메라 ----------
  const VIEW = {
    play() { const d = Math.max(12.9, 3.3 + 6.7 / (.536 * ratio)); goal.l.set(0, 0, ratio < .8 ? -.5 : -.42); goal.p.set(0, d * .735, d * .678 - .4); },
    doors() { const d = ratio < .8 ? 15 : 8.6; goal.l.set(0, ratio < .8 ? -.6 : .5, -4.6); goal.p.set(0, d * .34 + .7, d * .94 - 4.6); },
    leave() { VIEW.doors(); }, title() { ratio < .8 ? (goal.p.set(-.2, 1.7, 8.7), goal.l.set(.15, .45, 0)) : (goal.p.set(.1, 1.25, 6.7), goal.l.set(-.62, .98, 0)); },
    dead() { const d = ratio < .8 ? 9.4 : 6.8; const z = me.position.z + (ratio < .8 ? 1.5 : 1.25); goal.l.set(me.position.x, 0, z); goal.p.set(me.position.x * .7, d * .74, z + d * .72); }, win() { VIEW.dead(); goal.p.y *= .55; goal.p.z += .6; goal.l.y = -.1; },
  };
  function snap(v, far = 1) { VIEW[v](); camP.copy(goal.p).multiplyScalar(far); camL.copy(goal.l); }
  const fit = (r) => { ratio = r; }, resize = () => S.size(fit), ro = new ResizeObserver(() => requestAnimationFrame(() => { resize(); S.comp.render(); })); ro.observe(k.board); k.onStop(() => ro.disconnect());

  // ---------- 문에 걸 초상화 ----------
  const face = {}; {
    const ps = new THREE.Scene(), pc = new THREE.PerspectiveCamera(24, 1, .1, 20); ps.background = new THREE.Color(0x120e1a); ps.add(new THREE.HemisphereLight(0x9fb0ff, 0x402a3a, 1.6)); const a = new THREE.DirectionalLight(0xffe0b8, 3.4), b = new THREE.DirectionalLight(0x6f9dff, 2.6); a.position.set(2, 2.4, 3); b.position.set(-3, 2, -2); ps.add(a, b);
    S.r.setPixelRatio(1); S.r.setSize(512, 512, false); S.r.domElement.style.visibility = "hidden";
    for (const type of ["cannon", "axe", "bomb", "ram", "hex", "leap", "drum", "twin0", "twin1", "king"]) { const g = cast.person(type), h = /king|twin0/.test(type) ? 1.5 : type === "twin1" ? 1.3 : type === "bomb" ? 1.22 : 1; cast.play(g, FOE[type].rest); g.userData.mix.update(.4); ps.add(g); g.rotation.y = .35; g.position.set(0, 0, 0); pc.position.set(.05, h * .92, 3.1 * (/king|twin/.test(type) ? 1.42 : type === "cannon" || type === "bomb" ? 1.32 : 1)); pc.lookAt(0, h * .68, 0); g.updateMatrixWorld(true); S.r.render(ps, pc); face[type] = S.r.domElement.toDataURL("image/webp", .86); g.rotation.set(0, 0, 0); cast.release(g); }
    S.r.domElement.style.visibility = "";
  }

  // ---------- 시작 화면 ----------
  const splash = el("div", "title", root); splash.innerHTML = `<h2>한 박자</h2><p>공격할 수 없습니다.<br>적이 적을 베게 하세요.</p>${top > 1 ? `<div class="step"><button type="button" aria-label="단계 내리기">−</button><b role="status"></b><button type="button" aria-label="단계 올리기">+</button></div>` : ""}<button type="button" class="btn">${k.keep("taught") ? "내려가기" : "시작"}</button>${k.best ? `<small>최고 ${k.best.toLocaleString()}점</small>` : ""}`; root.classList.add("intro");
  if (top > 1) { const [a, b] = splash.querySelectorAll(".step button"), paint = () => { splash.querySelector(".step b").textContent = `${level}단계`; a.disabled = level <= 1; b.disabled = level >= top; }; a.onclick = () => { level--; paint(); }; b.onclick = () => { level++; paint(); }; paint(); }
  function pose() { // 어둠 속에 늘어선 적 앞에 내가 서 있다
    room.build({ ...create(1), depth: 4 }); grade(); cast.put(me, .55, 1.75); me.userData.turn = me.rotation.y = -.12; cast.play(me, "Idle_Combat");
    title = [["king", .75, -1.5, 0], ["cannon", -.75, -.9, .25], ["axe", 2.25, -.55, -.35], ["hex", 2.75, -2.1, -.3], ["spear", -1.6, -2.1, .3], ["ram", 1.75, -2.7, -.1], ["bomb", -.25, -2.7, .1], ["drum", 2.05, -1.55, -.5]].map(([type, x, z, a]) => { const g = cast.person(type); cast.put(g, x, z); g.userData.turn = g.rotation.y = a; cast.play(g, FOE[type].hit, { hold: FOE[type].wind }); cast.tint(g, true); return g; });
  }
  const lamp = new THREE.SpotLight(0xffe2bd, 0, 9, .42, .8, 1.3); lamp.position.set(-1.2, 3.2, 4.6); scene.add(lamp, lamp.target);
  const enter = () => { if (begun) return; begun = true; snd.wake(); snd.fx((v, t, to) => { v.drum(40, t, 1, 1, to); v.bell(147, t, .3, 2.4, to); }); root.classList.remove("intro"); splash.classList.add("off"); splash.inert = true; setTimeout(() => splash.remove(), 700); k.focus(); fade(() => { title.forEach((g) => cast.release(g)); title = []; if (k.keep("taught")) return newRun(); practice(); }, 450); };
  splash.querySelector(".btn").addEventListener("click", enter); splash.querySelector(".btn").focus({ preventScroll: true });
  resize(); pose(); snap("title"); hud(); if (/[?&]bench/.test(location.search)) bench();

  k.loop((dt, t, real) => {
    S.watch(dt, fit); if (freeze > 0) { freeze -= real; dt = 0; real = 0; } else if (slow > 0) { slow -= real; dt *= .35; real *= .35; } if (!k.paused) clock += real; else real = 0; // 메뉴를 열어 두는 동안에는 모든 예약이 멈춘다
    for (const j of [...jobs].sort((a, b) => a.at - b.at)) if (j.at <= clock && jobs.includes(j)) { jobs.splice(jobs.indexOf(j), 1); j.fn(); }
    if (queue.length && busy <= clock) act(queue.shift());
    cast.run(dt, t); if (drop0 < 1) { drop0 = Math.min(1, drop0 + dt * 1000 / DROP_HIT); me.position.y = (1 - drop0 ** 2) * 6; }
    for (const p of cast.live) { const u = p.userData; // 겨누는 마법사의 기운과 도화선
      if (u.aim && (u.type === "cannon" || u.type === "hex") && Math.random() < dt * 34) glow.add({ x: p.position.x + Math.sin(p.rotation.y) * .3 + (Math.random() - .5) * .5, y: .4 + Math.random() * .8, z: p.position.z + Math.cos(p.rotation.y) * .3 + (Math.random() - .5) * .5, vx: 0, vy: .5, vz: 0, ...(u.type === "hex" ? { r: 2.6, gr: 1.1, b: .2 } : { r: 1.2, gr: .4, b: 2.6 }), life: .5, size: .09 });
      if (u.fuse?.visible && Math.random() < dt * (u.aim ? 60 : 14)) { u.fuse.getWorldPosition(hit); glow.add({ x: hit.x, y: hit.y + .1, z: hit.z, vx: (Math.random() - .5) * 1.4, vy: 1 + Math.random(), vz: (Math.random() - .5) * 1.4, r: 3, gr: 1.5, b: .4, life: .35, size: .06, g: 5 }); } }
    if (shown !== s.score && view !== "title") { const d = s.score - shown; shown = d < 2 ? s.score : shown + Math.ceil(d * Math.min(1, dt * 9)); scoreEl.firstChild.textContent = shown.toLocaleString(); }
    if (begun && view === "play" && !s.over) { if (mine0 !== drag || !mineOn) { fx.mark("mine", []); fx.mark("hot", []); mine0 = drag; mineOn = true; ringNow = drag ? "hot" : "mine"; fx.mark(ringNow, [[s.x, s.y]]); } } else if (mineOn) { fx.mark("mine", []); fx.mark("hot", []); mineOn = false; } if (mineOn) { fx.follow(ringNow, me.position.x, me.position.z); }
    room.run(dt, t); fx.run(dt, t); glow.run(dt, t); glow.m.uniforms.px.value = S.r.domElement.height * 1.8;
    VIEW[view](); scene.fog.density = .03 * Math.min(1, 14 / camP.length()); const q = 1 - Math.exp(-(k.paused ? dt : real) * camK); camP.lerp(goal.p, q); camL.lerp(goal.l, q); if (view === "play") { goal.l.x = me.position.x * .06; } camera.position.copy(camP).add(kick); kick.multiplyScalar(Math.exp(-dt * 12)); const wide = 30 - (calm ? 0 : punch * 1.1); if (Math.abs(camera.fov - wide) > .01) { camera.fov = wide; camera.updateProjectionMatrix(); } if (!calm) { camera.position.x += Math.sin(t * .25) * (view === "title" ? .16 : .06); camera.position.y += Math.sin(t * .31) * .05; }
    shake = Math.max(0, shake - dt * 1.9); hurt = Math.max(0, hurt - dt * 1.7); punch = Math.max(0, punch - dt * 4); const w = shake * shake * 1.1; camera.position.x += Math.sin(t * 71) * w; camera.position.y += Math.cos(t * 57) * w; camera.lookAt(camL); if (!calm) { lean.lerp(leanTo, 1 - Math.exp(-dt * 4.5)); camera.rotation.z += Math.sin(t * 63) * w * .05 - lean.x * .06; camera.rotation.x += lean.y * .035; }
    for (const g of glyphs) { hit.set(g.x, g.y, g.z).project(camera); g.e.style.transform = `translate(${((hit.x + 1) * dom.clientWidth / 2).toFixed(1)}px, ${((1 - hit.y) * dom.clientHeight / 2).toFixed(1)}px) translate(-50%, -50%)`; }
    lamp.intensity += ((view === "title" ? 46 : 0) - lamp.intensity) * Math.min(1, dt * 5); lamp.target.position.copy(me.position).setY(.7); S.grade.t.value = t % 10; S.grade.hurt.value = Math.max(hurt, view === "dead" ? .5 : 0); S.grade.punch.value = calm ? 0 : punch; S.comp.render();
  });
  var mine0 = -1, mineOn = false, ringNow = "mine";
  return { stop: k.stop, enter, act, k, S, cast, fx, room, jobs, sync, bench, hud, get mode() { return mode; }, get queue() { return queue; }, get view() { return view; }, set view(v) { view = v; }, get state() { return s; }, set state(v) { s = v; }, get busy() { return busy > clock; }, warp(sec) { for (let i = 0; i < sec * 30; i++) { cast.run(1 / 30, i / 30); glow.run(1 / 30, i / 30); } }, cellAt, camera, practice, enterRoom, leave, snap, aimSwap, finish, get info() { return { ...S.r.info.memory, programs: S.r.info.programs.length }; } };
}
