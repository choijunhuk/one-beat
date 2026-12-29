// 한 박자: 화면과 조작. 규칙은 rules.js, 방은 room.js, 인물은 cast.js, 연출은 fx.js에 있다
import { kit, ease, calm, touch, el } from "./kit.js";
import { N, DIRS, LAST, LEVELS, LESSONS, create, step, choose, warned, doomed, legal, inLine, need, kingHp, lesson, learned } from "./rules.js";
import { tap } from "./tap.js";
import { THREE, load, makeStage, sparks } from "./stage3d.js";
import { makeRoom, px, DOOR_X, BACK, themeOf } from "./room.js";
import { makeCast, FOE } from "./cast.js";
import { makeFx } from "./fx.js";
import { track } from "./music.js";
import { RELIC, SKULL, HEART, SWAP, WAIT } from "./icons.js";

const NTH = ["", "첫 번째", "두 번째", "세 번째", "네 번째", "다섯 번째", "여섯 번째", "일곱 번째"], GLOW = { cannon: 0x9a6bff, axe: 0x6fe07a, bomb: 0xff8a3a, ram: 0x4fb8ff, hex: 0xffa62a, king: 0xffc24a };
const DROP_HIT = 380, wait = { kind: "wait" };

export async function start(root) {
  const k = kit(root, "one-beat", "한 박자", track), small = touch || Math.min(innerWidth, innerHeight) < 620;
  const S = makeStage(k.board, { low: small, label: "게임 판. 화살표 키로 움직이고, 스페이스로 기다리고, Shift와 화살표로 자리를 바꿉니다." }), { scene, camera } = S; k.onStop(() => S.dispose());
  const names = ["dungeon", "arms", "moves", "extra", "thief", "spear", "mage", "bomber", "brute", "axe"], files = Object.fromEntries((await Promise.all(names.map(load))).map((f, i) => [names[i], f]));
  const glow = sparks(scene, 1300), room = makeRoom({ scene, dungeon: files.dungeon, extra: files.extra, small, glow });
  const cast = makeCast({ scene, files, arms: files.arms, moves: files.moves, extra: files.extra, dungeonMap: room.D.map, barrelGeo: room.D.parts.barrel_small }), fx = makeFx({ scene, glow, small }), snd = k.sound;
  S.bloom.strength = .38; S.bloom.radius = .6; S.bloom.threshold = .9; S.r.toneMappingExposure = 1.22;

  // ---------- 위쪽 표시와 단추 ----------
  const lifeEl = el("p", "life", k.hud), goalEl = el("div", "goal", k.hud), scoreEl = el("p", "score", k.hud, "<b>0</b>"), relicEl = el("ul", "relics", k.hud); lifeEl.setAttribute("role", "img");
  const banner = el("div", "banner", root), card = el("div", "card", k.board); card.hidden = true;
  const swapBtn = k.button("", () => aimSwap(), "swap"), waitBtn = k.button(`${WAIT}<span>기다리기</span>${touch ? "" : "<kbd>Space</kbd>"}`, () => act({ wait: true }));
  let shown = 0;

  // ---------- 판의 상태 ----------
  const me = cast.person("me"), pieces = new Map(), jobs = [], camP = new THREE.Vector3(), camL = new THREE.Vector3(), goal = { p: new THREE.Vector3(), l: new THREE.Vector3() }, hit = new THREE.Vector3();
  let s = create(1), mode = false, clock = 0, busy = 0, queue = [], view = "title", begun = false, freeze = 0, slow = 0, shake = 0, kick = new THREE.Vector3(), hurt = 0, punch = 0, dead = "", level = 1, camK = 2, ratio = 1, drag = 0, title = [];
  const later = (ms, fn) => jobs.push({ at: clock + ms / 1000, fn }), jolt = (v) => { if (k.tremble) shake = Math.max(shake, v); };
  const top = Math.max(1, Math.min(LEVELS, +k.keep("level") || 1)); level = top;

  // ---------- 화면을 규칙에 맞추기 ----------
  function hud() {
    lifeEl.innerHTML = Array.from({ length: s.max }, (_, i) => `<i class="${i < s.hp ? "on" : ""}">${HEART}</i>`).join("") + (s.guard ? `<i class="guard">${RELIC.shield.icon}</i>` : ""); lifeEl.setAttribute("aria-label", `목숨 ${s.max}개 중 ${s.hp}개${s.guard ? ", 방패 있음" : ""}`);
    const king = s.enemies.find((e) => e.type === "king"); goalEl.innerHTML = s.lesson ? `<b>연습</b><span>${s.lesson} / ${LESSONS}</span>` : king || s.depth === LAST ? `<b>해골 왕</b><span class="bar" role="img" aria-label="왕의 남은 힘 ${king?.hp ?? 0}">${Array.from({ length: kingHp(s) }, (_, i) => `<i class="${i < (king?.hp ?? 0) ? "on" : ""}"></i>`).join("")}</span>` : `<b>${NTH[s.depth]} 방</b><span>${SKULL}${Math.min(s.down, need(s))} / ${need(s)}</span>`;
    relicEl.innerHTML = s.relics.map((r) => `<li title="${RELIC[r].name}: ${RELIC[r].what}" aria-label="${RELIC[r].name}">${RELIC[r].icon}</li>`).join(""); scoreEl.setAttribute("aria-label", `점수 ${s.score}`); buttons();
  }
  function buttons() { swapBtn.innerHTML = `${SWAP}<span>${s.wait ? `${s.wait}턴 뒤` : "자리 바꾸기"}</span>${touch || s.wait ? "" : "<kbd>Shift</kbd>"}`; swapBtn.disabled = s.wait > 0; swapBtn.classList.toggle("on", mode); swapBtn.setAttribute("aria-pressed", mode); fx.mark("teal", mode ? [0, 1, 2, 3].map((d) => inLine(s, d)).filter(Boolean).map((e) => [e.x, e.y]) : []); }
  /** 규칙의 상태대로 말과 예고를 놓는다. move가 거짓이면 그 자리에 바로 세운다 */
  function sync(move = true) {
    const ids = new Set(s.enemies.map((e) => e.id)); for (const [id, p] of pieces) if (!ids.has(id)) { if (!p.userData.dead) cast.release(p); pieces.delete(id); }
    for (const e of s.enemies) {
      let p = pieces.get(e.id); const x = px(e.x), z = px(e.y), c = FOE[e.type];
      if (!p) { p = cast.person(e.type); pieces.set(e.id, p); cast.put(p, x, z); cast.play(p, "Spawn_Ground_Skeletons", { once: true, speed: 2.1, back: null }); fx.spray(x, .05, z, 16, { v: 1.5, p: { r: .3, gr: .45, b: 1, size: .13 } }); if (e.type === "king") { cast.play(p, "Taunt", { once: true, speed: 1, back: null }); } }
      else if (move && (p.userData.to.x !== x || p.userData.to.z !== z)) { cast.go(p, x, z, .05); cast.play(p, "Walking_D_Skeletons", { speed: 2.2 }); p.userData.next = { in: .24, name: null }; }
      else if (!move) cast.put(p, x, z);
      const u = p.userData, dx = s.x - e.x, dy = s.y - e.y, [ax, ay] = e.aim && (e.aim[0] || e.aim[1]) ? e.aim : Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)]; if (ax || ay) u.turn = Math.atan2(ax, ay);
      u.idle = c.rest; if (e.aim && !u.aim) { cast.play(p, c.hit, { hold: c.wind, speed: 1.1 }); u.next = null; } else if (!e.aim && !u.next && u.now?.getClip().name !== c.rest) cast.play(p, c.rest); cast.tint(p, !!e.aim, e.rest);
    }
    telegraph(); fx.mark("next", s.next.map((n) => [n.x, n.y, n.type])); hud();
  }
  function telegraph() {
    const hot = new Map(); for (const e of s.enemies) for (const [x, y] of warned(e, s)) hot.set(y * N + x, e.type === "king" || e.type === "hex" || e.type === "bomb" || hot.has(y * N + x) ? [0, 0] : e.aim);
    const mine = s.y * N + s.x; fx.warn(hot, mine); fx.mark("gold", [...doomed(s)].map((id) => s.enemies.find((e) => e.id === id)).map((e) => [e.x, e.y]));
    const danger = hot.has(mine); lifeEl.classList.toggle("alarm", danger && !s.guard); drag = danger ? 1 : 0; snd.danger((danger ? .35 : 0) + s.enemies.filter((e) => e.aim).length * .12 + (s.hp === 1 ? .25 : 0) + (s.depth - 1) * .05);
  }

  // ---------- 한 턴 ----------
  /** 무엇을 하려는지만 담아 두고, 실제 행동은 차례가 왔을 때 정한다. 그래야 움직이는 중에 누른 자리 바꾸기도 살아 있다 */
  // 두 개까지 차례로 담는다. 빨리 누른 앞의 입력이 뒤의 입력에 지워지지 않는다
  function act(want) {
    if (!begun || view !== "play" || s.over || k.paused || s.phase !== "fight") return; if (!want.wait) want = want.tap ? { ...want, mode } : { ...want, swap: want.swap || mode }; if (mode && !want.wait) { mode = false; buttons(); }
    if (busy > clock) { if (queue.length < 2) queue.push(want); return; }
    if (want.tap) { want = tap(s, want.tap, want.mode); if (!want) { snd.fx((v, t, to) => v.wood(170, t, .3, to)); return tip("같은 줄에서 바로 보이는 적만 바꿀 수 있습니다."); } }
    const a = want.wait ? wait : { kind: want.swap ? "swap" : "move", dir: want.dir }; if (mode) { mode = false; buttons(); }
    if (!legal(s, a)) { snd.fx((v, t, to) => v.wood(170, t, .3, to)); if (a.kind === "move") { me.userData.turn = Math.atan2(...DIRS[a.dir]); cast.go(me, px(s.x) + DIRS[a.dir][0] * .001, px(s.y), .04, .16); } else if (a.kind === "swap" && !s.wait) tip("그쪽에는 바꿀 적이 없습니다."); return; }
    turn(a);
  }
  function turn(a) {
    const old = { x: s.x, y: s.y }, foes = new Map(s.enemies.map((e) => [e.id, { ...e }])), log = step(s, a), get = (t) => log.find((l) => l.t === t), fires = log.filter((l) => l.t === "fire"), dies = log.filter((l) => l.t === "die");
    card.hidden = true; if (a.kind !== "wait") me.userData.turn = Math.atan2(...DIRS[a.dir]);
    if (a.kind === "swap") {
      const p = pieces.get(get("swap").id); for (const g of [me, p]) fx.spray(g.position.x, .4, g.position.z, 26, { v: 1.7, p: { r: .2, gr: 1.6, b: 1.4, size: .16, life: .6, drag: 2.5 } }); fx.wave(px(old.x), px(old.y), 0x2fe6cf, 1.5); fx.wave(px(s.x), px(s.y), 0x2fe6cf, 1.5); fx.lights.at(px(s.x), .8, px(s.y), 0x2fe6cf, 26, .3);
      cast.put(me, px(s.x), px(s.y)); cast.put(p, px(old.x), px(old.y)); cast.play(me, "Spellcast_Raise", { once: true, speed: 2.6, back: null, at: .25 }); cast.flash(me, .9); cast.flash(p, .9); snd.fx((v, t, to) => { v.tone(320, t, .16, .22, "sine", 2.4, to); v.bell(880, t + .05, .1, .7, to); v.whoosh(t, .2, 700, 3200, .18, 1, to); });
    } else if (a.kind === "move") {
      cast.go(me, px(s.x), px(s.y), .1, .2); cast.play(me, "Dodge_Forward", { once: true, speed: 1.9, back: null, fade: .05 }); fx.spray(px(old.x), .05, px(old.y), 7, { v: .9, flat: true, p: { r: .5, gr: .5, b: .6, size: .16, life: .45, bright: .4, drag: 3 } }); snd.fx((v, t, to) => { v.whoosh(t, .16, 500, 1400, .12, 1, to); v.drum(110, t + .13, .16, .08, to); });
      const push = get("push"); if (push) { const p = pieces.get(push.id), [dx, dz] = DIRS[a.dir]; if (push.fall) { cast.fell(p, dx * .55, dz * .55, true); } else cast.go(p, px(push.to[0]), px(push.to[1]), .08, .16); cast.play(me, "Block_Attack", { once: true, speed: 2, back: null, at: .1 }); jolt(.16); snd.fx((v, t, to) => { v.drum(70, t, .5, .2, to); v.tick(t, .2, 900, .1, to); }); }
    } else snd.fx((v, t, to) => v.wood(620, t, .16, to));
    fx.warn(new Map(hotNow())); // 치는 순간까지 붉은 칸을 남긴다
    const T = fires.length ? 170 : 90; for (const f of fires) { const p = pieces.get(f.id); if (!p) continue; const u = p.userData; u.aim = false; u.hold = 0; u.now.timeScale = 2.4; u.next = { in: .34, name: null }; }
    const hit = fires.length || dies.length; if (hit) later(T, () => impact(a, log, fires, dies, foes));
    later(T + (hit ? 210 : 30), () => settle(log)); busy = clock + (T + (hit ? 250 : 90)) / 1000;
    function* hotNow() { for (const f of fires) for (const [x, y] of f.cells) yield [y * N + x, f.aim]; }
  }
  /** 적들이 한꺼번에 치는 순간 */
  function impact(a, log, fires, dies, foes) {
    const has = (t) => log.find((l) => l.t === t), types = new Set(fires.map((f) => f.type)), got = dies.reduce((n, d) => n + d.n, 0), mine = has("hurt"); fires.forEach(fx.strike); fx.warn(new Map());
    for (const f of fires) if (f.type === "ram" && f.to) { const p = pieces.get(f.id); if (p) { cast.go(p, px(f.to[0]), px(f.to[1]), 0, .15); cast.play(p, "Running_C", { speed: 2.4, fade: .04 }); p.userData.next = { in: .2, name: null }; } }
    snd.fx((v, t, to) => { if (types.has("spear")) { v.whoosh(t, .5, 3200, 900, .14, 2, to); v.tick(t + .03, .16, 5200, .06, to); } if (types.has("axe")) { v.whoosh(t, .7, 900, 2600, .2, 1, to); } if (types.has("cannon")) { v.tone(1400, t, .16, .3, "sawtooth", .12, to); v.whoosh(t, .5, 2400, 300, .3, 1, to); } if (types.has("bomb")) { v.drum(42, t, 1, .7, to); v.whoosh(t, .9, 1200, 90, .6, .5, to); } if (types.has("ram")) { v.drum(64, t, .7, .24, to); v.tick(t, .3, 800, .12, to); } if (types.has("hex")) { v.tone(220, t, .16, .5, "square", .5, to); v.bell(311, t, .16, 1, to); } if (types.has("king")) { v.drum(36, t, 1, .6, to); v.whoosh(t, .9, 400, 2600, .34, 1, to); v.bell(146, t, .22, 1.6, to); } });
    if (fires.length) jolt(types.has("bomb") || types.has("king") ? .5 : .2);
    // 맞은 적은 맞은 쪽으로 날아간다
    for (const d of dies) for (const id of d.ids) { const p = pieces.get(id), e = foes.get(id); if (!p || p.userData.dead) continue; const f = fires.find((q) => q.id !== id && q.cells.some(([x, y]) => px(x) === p.userData.to.x && px(y) === p.userData.to.z)); let dx = 0, dz = 0; if (f) { dx = p.position.x - px(f.from[0]); dz = p.position.z - px(f.from[1]); const n = Math.hypot(dx, dz) || 1; dx /= n; dz /= n; } if (d.fell.includes(id) && p.userData.t < 1) { p.userData.dead = false; later(150, () => { cast.fell(p, 0, 0, true); snd.fx((v, t, to) => v.tone(500, t, .2, .6, "triangle", .15, to)); }); } else cast.fell(p, dx, dz, false); fx.spray(p.position.x, .6, p.position.z, 24, { v: 3.4, dir: f ? Math.atan2(dz, dx) : undefined, fan: 1.6, p: { r: 1.2, gr: 1.2, b: 1.5, size: .085, g: 7, life: .8 } }); }
    if (got) {
      freeze = calm ? 0 : .05 + Math.min(4, got) * .025; slow = got > 1 && !calm ? .28 : .08; punch = Math.min(1, .3 + got * .2); jolt(.16 + got * .1); popup(got); snd.fx((v, t, to) => { for (let i = 0; i < got; i++) { v.pluck(294 * 1.2599 ** i * (i > 2 ? 1.05 : 1), t + i * .075, .26, .4, 3400, to); v.drum(90, t + i * .075, .5, .16, to); v.tick(t + i * .075, .2, 2400, .08, to); } });
      if (got > 1 && !mine) cast.play(me, "Cheer", { once: true, speed: 1.6, back: null });
    }
    if (has("king")) { const p = pieces.get(has("king").id); cast.flash(p, 1); cast.play(p, "Hit_A", { once: true, speed: 1.4, back: null, fade: .04 }); freeze = calm ? 0 : .12; jolt(.5); fx.wave(p.position.x, p.position.z, 0xffc24a, 3); fx.spray(p.position.x, 1.2, p.position.z, 40, { v: 3.6, p: { r: 3, gr: 2, b: .5, size: .11, g: 7 } }); snd.fx((v, t, to) => { v.bell(110, t, .4, 1.6, to); v.drum(48, t, .9, .4, to); }); }
    if (has("guard")) { fx.wave(me.position.x, me.position.z, 0x7fc8ff, 2); cast.flash(me, .8); cast.play(me, "Block_Attack", { once: true, speed: 1.5, back: null, fade: .04 }); fx.spray(me.position.x, .7, me.position.z, 24, { v: 2.6, p: { r: .8, gr: 1.6, b: 2.6, size: .1, g: 4 } }); snd.fx((v, t, to) => { v.bell(520, t, .3, 1.2, to); v.tick(t, .3, 3200, .1, to); }); say("방패가 막았습니다."); }
    if (has("thorn")) fx.wave(me.position.x, me.position.z, 0xff6a5a, 3);
    if (mine) {
      queue = []; // 맞았으면 미리 눌러 둔 것은 버리고 다시 보게 한다
      const by = fires.find((f) => f.cells.some(([x, y]) => x === s.x && y === s.y)); dead = by ? FOE[by.type].name : ""; freeze = calm ? 0 : .11; jolt(.62); hurt = 1; cast.flash(me, 1); fx.spray(me.position.x, .6, me.position.z, 26, { v: 2.8, p: { r: 3, gr: .3, b: .25, size: .1, g: 6 } }); snd.fx((v, t, to) => { v.drum(50, t, 1, .4, to); v.tone(170, t, .3, .5, "sawtooth", .4, to); v.tick(t, .3, 1200, .12, to); });
      if (s.hp > 0) cast.play(me, "Hit_A", { once: true, speed: 1.5, back: null, fade: .04 });
    }
    hud();
  }
  function settle(log) {
    const has = (t) => log.find((l) => l.t === t);
    if (s.lesson) return taught(log);
    for (const t of ["clear", "won"]) for (const id of has(t)?.ids ?? []) { const p = pieces.get(id); if (p && !p.userData.dead) cast.fell(p, 0, 0, false); }
    sync(); if (has("ready")) say("자리 바꾸기가 돌아왔습니다."); if (has("over")) return finish(false); if (has("won")) return finish(true); if (has("clear")) return cleared(has("clear").clean); hint(log);
  }
  function popup(n) { const v = hit.copy(me.position).setY(1.9).project(camera), e = el("b", "pop" + (n > 1 ? " big" : ""), k.board, `${n > 1 ? `<i>${["", "", "둘", "셋", "넷", "다섯"][n] ?? n} 한 번에</i>` : ""}+${(n * n * 10).toLocaleString()}`); e.style.left = Math.max(14, Math.min(86, (v.x + 1) * 50)) + "%"; e.style.top = (1 - v.y) * 50 + "%"; setTimeout(() => e.remove(), 1200); }

  // ---------- 안내 ----------
  const told = new Set((k.keep("told") ?? "").split(",").filter(Boolean)); let tipAt = 0;
  const tip = (t) => { k.tip(t); tipAt = clock; }, say = tip, once = (key, t) => { if (told.has(key)) return false; told.add(key); k.keep("told", [...told].join(",")); tip(t); return true; };
  function hint(log = []) {
    const fresh = s.next.find((n) => n.type !== "spear" && !told.has(n.type)) ?? s.enemies.find((n) => n.type !== "spear" && !told.has(n.type)); if (fresh && once(fresh.type, `<b>${FOE[fresh.type].name}</b>: ${FOE[fresh.type].what}.`)) return;
    if (s.map.includes("o") && once("pit", "구덩이로는 걸을 수 없지만, 방패병은 달리다 빠집니다.")) return; if (s.map.includes("#") && once("wall", "기둥은 창과 마법을 막습니다.")) return;
    if (log.some((l) => l.t === "die" && l.n > 1) && once("many", "한 번에 여럿을 잡을수록 점수가 훨씬 커집니다.")) return; if (clock - tipAt > 4) k.tip("");
  }
  // 배우는 판
  const TEACH = [null,
    { tip: touch ? "붉은 칸은 다음 박자에 맞습니다. <b>옆 칸을 눌러 비키세요.</b>" : "붉은 칸은 다음 박자에 맞습니다. <b><kbd>←</kbd> <kbd>→</kbd> 로 비키세요.</b>", at: [[1, 4], [3, 4]], no: "맞았습니다. 붉은 칸 밖으로 나가야 합니다." },
    { tip: touch ? "공격은 할 수 없습니다. <b>위나 아래로 비키면 적이 적을 맞힙니다.</b>" : "공격은 할 수 없습니다. <b><kbd>↑</kbd> <kbd>↓</kbd> 로 비키면 적이 적을 맞힙니다.</b>", at: [[2, 2], [2, 4]], no: "마법사가 쏘는 줄에서 벗어나세요." },
    { tip: touch ? "같은 줄의 적과 자리를 바꿀 수 있습니다. <b>위쪽 창병을 누르세요.</b>" : "같은 줄의 적과 자리를 바꿀 수 있습니다. <b><kbd>Shift</kbd> + <kbd>↑</kbd></b>", at: [[1, 2]], no: "창병과 자리를 바꿔 붉은 칸에 대신 세우세요." }];
  function teach(n, again) { wipe(); s = lesson(n); cast.put(me, px(s.x), px(s.y)); me.visible = true; me.userData.mats.forEach((m) => { m.userData.u.gone.value = 0; }); me.userData.turn = n === 2 ? 0 : Math.PI; cast.play(me, "Idle"); sync(false); fx.mark("goal", TEACH[n].at); tip(again ? TEACH[n].no : TEACH[n].tip); }
  function taught(log) {
    const n = s.lesson, good = learned(s, log); hud(); fx.mark("goal", []); fx.mark("gold", []);
    busy = clock + 9; later(good ? 750 : 900, () => { busy = 0; if (!good) return teach(n, true); if (n < LESSONS) return fade(() => teach(n + 1)); k.keep("taught", 1); fade(() => { newRun(); }); });
    if (good) { tip(["", "좋습니다.", "바로 그겁니다.", "이제 시작합니다."][n]); snd.fx((v, t, to) => { v.bell(587, t, .2, .9, to); v.bell(880, t + .1, .2, 1, to); }); }
  }

  // ---------- 방과 방 사이 ----------
  function wipe() { k.close(false); for (const p of pieces.values()) cast.release(p); for (const g of [...cast.live]) if (g !== me && !title.includes(g)) cast.release(g); pieces.clear(); fx.clear(); jobs.length = 0; busy = 0; queue = []; mode = false; freeze = slow = 0; card.hidden = true; }
  const fade = (fn, ms = 330) => { jobs.length = 0; queue = []; k.veil.classList.add("on"); busy = clock + 99; later(ms, () => { busy = 0; fn(); k.veil.classList.remove("on"); }); };
  function shout(big, small2) { banner.innerHTML = `<b>${big}</b><span>${small2}</span>`; banner.classList.remove("on"); void banner.offsetWidth; banner.classList.add("on"); }
  const grade = () => { S.grade.cool.value.setRGB(...room.theme.cool); S.grade.hot.value.setRGB(...room.theme.hot2); };
  function practice() { wipe(); room.build(s = create(1)); room.open(null); grade(); drop0 = 1; shown = 0; view = "play"; camK = 3; snap("play", 1.12); snd.scene("fight"); teach(1); }
  function newRun() { s = create(Date.now() & 0x7fffffff, level); shown = 0; scoreEl.firstChild.textContent = "0"; dead = ""; enterRoom(); }
  function enterRoom() {
    wipe(); room.build(s); room.open(null); const T = room.theme; grade(); view = "play"; camK = 3.2; snd.scene(s.depth === LAST ? "king" : "fight"); snap("play", 1.12);
    cast.put(me, px(s.x), px(s.y)); me.visible = true; me.userData.turn = Math.PI; me.userData.mats.forEach((m) => { m.userData.u.gone.value = 0; }); cast.play(me, "Idle"); drop0 = calm ? 1 : 0; k.tip(""); tipAt = clock; sync(false); shout(s.depth === LAST ? "왕좌" : `${NTH[s.depth]} 방`, s.depth === LAST ? "왕은 다른 적의 공격에만 다칩니다" : `${T.name}, ${need(s)}명을 잡으면 문이 열립니다`);
    busy = clock + .55; later(DROP_HIT, () => { if (calm) return; jolt(.3); fx.wave(me.position.x, me.position.z, 0x3bf0d8, 2.4); fx.spray(me.position.x, .05, me.position.z, 26, { v: 2.2, flat: true, p: { r: .6, gr: .7, b: .8, size: .2, life: .5, bright: .5, drag: 3 } }); snd.fx((v, t, to) => v.drum(55, t, .8, .3, to)); }); later(1900, () => hint());
  }
  let drop0 = 1;
  function cleared(clean) {
    snd.scene("doors"); snd.danger(0); fx.warn(new Map()); hud(); snd.fx((v, t, to) => [0, 4, 7, 12].forEach((n, i) => v.bell(294 * 2 ** (n / 12), t + i * .09, .2, 1.3, to))); shout(clean ? "한 대도 맞지 않았습니다" : "방을 비웠습니다", `+${s.depth * (clean ? 40 : 20)}`); cast.play(me, "Cheer", { once: true, speed: 1.2, back: null });
    later(800, () => { view = "doors"; camK = 2.4; room.open(s.doors.map((d) => GLOW[d.foe])); snd.fx((v, t, to) => { v.drum(38, t, .8, .8, to); v.whoosh(t, .4, 200, 700, .8, .7, to); }); }); later(1500, pickDoor);
  }
  function pickDoor() {
    const o = k.open({ cls: "doors", html: `<div><h2>${s.doors[0].foe === "king" ? "왕좌가 눈앞입니다" : "어느 문으로 갈까요?"}</h2><p>${s.doors[0].foe === "king" ? "두 문 모두 해골 왕에게 갑니다. 가져갈 보물을 고르세요." : "문에 그려진 적은 앞으로도 계속 나옵니다. 적이 곧 무기입니다."}</p><div class="pair">${s.doors.map((d, i) => `<button type="button" class="door" style="--c:#${GLOW[d.foe].toString(16).padStart(6, "0")}" data-i="${i}"><img alt="" src="${face[d.foe]}"><strong>${FOE[d.foe].name}</strong><span>${FOE[d.foe].what}</span><em>${RELIC[d.gift].icon}<span><b>${RELIC[d.gift].name}</b>${RELIC[d.gift].what}</span></em></button>`).join("")}</div></div>` });
    const list = [...o.querySelectorAll(".door")]; list.forEach((b, i) => { b.onclick = () => leave(i); });
    o.onkeydown = (e) => { const i = { ArrowLeft: 0, KeyA: 0, Digit1: 0, ArrowRight: 1, KeyD: 1, Digit2: 1 }[e.code]; if (i === undefined) return; e.preventDefault(); list[i].focus(); if (e.code.startsWith("Digit")) leave(i); };
  }
  function leave(i) {
    if (view !== "doors") return; view = "leave"; k.close(); hud(); busy = clock + 99; const gift = s.doors[i].gift, x = DOOR_X[i]; snd.fx((v, t, to) => { v.bell(660, t, .2, 1, to); v.bell(990, t + .08, .16, 1, to); }); fx.spray(me.position.x, .5, me.position.z, 30, { v: 1.4, up: 2, p: { r: 2.4, gr: 1.8, b: .6, size: .12, life: .9 } });
    const steps = [[x, -2.4], [x, BACK + .1]]; let at = 0; const walk = () => { const [tx, tz] = steps[at], d = Math.hypot(tx - me.position.x, tz - me.position.z); me.userData.turn = Math.atan2(tx - me.position.x, tz - me.position.z); cast.go(me, tx, tz, 0, d / 6.5); cast.play(me, "Running_C", { speed: 1.5 }); later(d / 6.5 * 700, () => { if (++at < steps.length) walk(); else fade(() => { choose(s, i); enterRoom(); if (gift === "vital" || gift === "heal") snd.fx((v, t, to) => v.bell(784, t, .2, 1.2, to)); }); }); }; walk();
  }
  function finish(won) {
    snd.danger(0); snd.scene("title"); view = won ? "win" : "dead"; camK = 1.6; k.tip(""); const fresh = k.record(s.score), next = won && level >= top && level < LEVELS; if (next) k.keep("level", level + 1);
    if (won) { cast.play(me, "Cheer", { speed: 1 }); me.userData.turn = 0; snd.fx((v, t, to) => [0, 4, 7, 12, 16, 19].forEach((n, i) => { v.bell(294 * 2 ** (n / 12), t + i * .13, .24, 2, to); })); fx.spray(me.position.x, 2, me.position.z, 90, { v: 3, up: 1.4, p: { r: 3, gr: 2, b: .6, size: .1, g: 2.4, life: 1.8 } }); jolt(.5); }
    else { cast.play(me, "Death_A", { once: true, speed: 1, fade: .05 }); snd.fx((v, t, to) => { v.tone(196, t, .3, 1.4, "sawtooth", .35, to); v.bell(98, t + .1, .3, 2.4, to); }); }
    later(1500, () => k.open({ cls: won ? "end won" : "end", wait: 350, html: `<div><h2>${won ? "왕이 쓰러졌습니다" : "여기까지입니다"}</h2><p>${won ? (next ? `${level + 1}단계가 열렸습니다.` : "끝까지 내려갔습니다.") : `${s.depth === LAST ? "왕좌" : `${NTH[s.depth]} 방`}에서 ${dead ? `${dead}에게 ` : ""}쓰러졌습니다.`}</p><dl><div><dt>점수</dt><dd>${s.score.toLocaleString()}</dd></div><div><dt>최고</dt><dd>${k.best.toLocaleString()}</dd></div><div><dt>잡은 적</dt><dd>${s.kills}</dd></div><div><dt>한 번에</dt><dd>${s.best}</dd></div></dl>${s.relics.length ? `<ul class="relics">${s.relics.map((r) => `<li title="${RELIC[r].name}">${RELIC[r].icon}</li>`).join("")}</ul>` : ""}${fresh ? '<p class="fresh">최고 기록입니다</p>' : ""}<button type="button" class="btn">${next ? "다음 단계" : "다시 하기"}</button></div>` }).querySelector(".btn").onclick = () => { if (next) level++; k.close(); fade(() => newRun()); });
  }

  // ---------- 조작 ----------
  function aimSwap() { if (!begun || s.over || s.wait || view !== "play") return; mode = !mode; buttons(); snd.fx((v, t, to) => v.wood(mode ? 900 : 600, t, .2, to)); if (mode) tip([0, 1, 2, 3].some((d) => inLine(s, d)?.aim) ? "바꿀 적이 있는 쪽을 고르세요. <b>겨누던 적을 옮기면 때리는 칸도 함께 옮겨집니다.</b>" : "바꿀 적이 있는 쪽을 고르세요."); else k.tip(""); }
  k.menuItems = () => begun ? [["처음부터 다시", () => fade(() => newRun())], ["연습 다시 하기", () => fade(practice)]] : [];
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
    for (const [q, p] of pieces) { if (p.userData.dead) continue; const o = p.userData.to, h = p.userData.type === "king" ? 1.7 : 1.15; tall.min.set(o.x - .28, 0, o.z - .28); tall.max.set(o.x + .28, h, o.z + .28); if (ray.ray.intersectBox(tall, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < near) { near = d; id = q; } } }
    if (id === undefined) return cell; const foe = pieces.get(id).userData, on = { x: Math.round(foe.to.x + (N - 1) / 2), y: Math.round(foe.to.z + (N - 1) / 2), id }, far = (x, y, z) => { hit.set(x, y, z).project(camera); return Math.hypot((hit.x - mx) * b.width, (hit.y - my) * b.height); };
    if (cell && (cell.x !== on.x || cell.y !== on.y) && Math.abs(cell.x - s.x) + Math.abs(cell.y - s.y) === 1 && far(px(cell.x), 0, px(cell.y)) < far(foe.to.x, .55, foe.to.z)) return cell; return on;
  }
  k.listen(dom, "pointerdown", (e) => { if (!begun || view !== "play" || e.button) return; const c = cellAt(e); if (c) act({ tap: c }); }); // 움직이는 중에 눌렀으면 차례가 왔을 때 그 판을 보고 정한다
  k.listen(dom, "pointermove", (e) => { // 마우스를 올리면 무슨 적인지 알려 준다
    if (e.pointerType === "touch" || view !== "play") return; const c = cellAt(e), f = c?.id !== undefined && c && s.enemies.find((q) => q.id === c.id); card.hidden = !f; if (!f) return; const b = dom.getBoundingClientRect(); card.innerHTML = `<b>${FOE[f.type].name}</b>${FOE[f.type].what}`; card.style.left = Math.min(b.width - 250, e.clientX - b.left + 18) + "px"; card.style.top = Math.max(8, e.clientY - b.top - 64) + "px";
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
    for (const type of ["cannon", "axe", "bomb", "ram", "hex", "king"]) { const g = cast.person(type), h = type === "king" ? 1.55 : type === "bomb" ? 1.22 : 1; cast.play(g, FOE[type].rest); g.userData.mix.update(.4); ps.add(g); g.rotation.y = .35; g.position.set(0, 0, 0); pc.position.set(.05, h * .92, 3.1 * (type === "king" ? 1.45 : type === "cannon" || type === "bomb" ? 1.32 : 1)); pc.lookAt(0, h * .68, 0); g.updateMatrixWorld(true); S.r.render(ps, pc); face[type] = S.r.domElement.toDataURL("image/webp", .86); g.rotation.set(0, 0, 0); cast.release(g); }
    S.r.domElement.style.visibility = "";
  }

  // ---------- 시작 화면 ----------
  const splash = el("div", "title", root); splash.innerHTML = `<h2>한 박자</h2><p>공격할 수 없습니다.<br>적이 적을 베게 하세요.</p>${top > 1 ? `<div class="step"><button type="button" aria-label="단계 내리기">−</button><b role="status"></b><button type="button" aria-label="단계 올리기">+</button></div>` : ""}<button type="button" class="btn">${k.keep("taught") ? "내려가기" : "시작"}</button>${k.best ? `<small>최고 ${k.best.toLocaleString()}점</small>` : ""}`; root.classList.add("intro");
  if (top > 1) { const [a, b] = splash.querySelectorAll(".step button"), paint = () => { splash.querySelector(".step b").textContent = `${level}단계`; a.disabled = level <= 1; b.disabled = level >= top; }; a.onclick = () => { level--; paint(); }; b.onclick = () => { level++; paint(); }; paint(); }
  function pose() { // 어둠 속에 늘어선 적 앞에 내가 서 있다
    room.build({ ...create(1), depth: 5 }); grade(); cast.put(me, .55, 1.75); me.userData.turn = me.rotation.y = -.12; cast.play(me, "Idle_Combat");
    title = [["king", .75, -1.5, 0], ["cannon", -.75, -.9, .25], ["axe", 2.25, -.55, -.35], ["hex", 2.75, -2.1, -.3], ["spear", -1.6, -2.1, .3], ["ram", 1.75, -2.7, -.1], ["bomb", -.25, -2.7, .1]].map(([type, x, z, a]) => { const g = cast.person(type); cast.put(g, x, z); g.userData.turn = g.rotation.y = a; cast.play(g, FOE[type].hit, { hold: FOE[type].wind }); cast.tint(g, true); return g; });
  }
  const lamp = new THREE.SpotLight(0xffe2bd, 0, 9, .42, .8, 1.3); lamp.position.set(-1.2, 3.2, 4.6); scene.add(lamp, lamp.target);
  const enter = () => { if (begun) return; begun = true; snd.wake(); snd.fx((v, t, to) => { v.drum(40, t, 1, 1, to); v.bell(147, t, .3, 2.4, to); }); root.classList.remove("intro"); splash.classList.add("off"); splash.inert = true; setTimeout(() => splash.remove(), 700); k.focus(); fade(() => { title.forEach((g) => cast.release(g)); title = []; if (k.keep("taught")) return newRun(); practice(); }, 450); };
  splash.querySelector(".btn").addEventListener("click", enter); splash.querySelector(".btn").focus({ preventScroll: true });
  resize(); pose(); snap("title"); hud();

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
    VIEW[view](); scene.fog.density = .03 * Math.min(1, 14 / camP.length()); const q = 1 - Math.exp(-(k.paused ? dt : real) * camK); camP.lerp(goal.p, q); camL.lerp(goal.l, q); if (view === "play") { goal.l.x = me.position.x * .06; } camera.position.copy(camP); if (!calm) { camera.position.x += Math.sin(t * .25) * (view === "title" ? .16 : .06); camera.position.y += Math.sin(t * .31) * .05; }
    shake = Math.max(0, shake - dt * 1.9); hurt = Math.max(0, hurt - dt * 1.7); punch = Math.max(0, punch - dt * 4); const w = shake * shake * 1.1; camera.position.x += Math.sin(t * 71) * w; camera.position.y += Math.cos(t * 57) * w; camera.lookAt(camL); if (!calm) camera.rotation.z += Math.sin(t * 63) * w * .05;
    lamp.intensity += ((view === "title" ? 46 : 0) - lamp.intensity) * Math.min(1, dt * 5); lamp.target.position.copy(me.position).setY(.7); S.grade.t.value = t % 10; S.grade.hurt.value = Math.max(hurt, view === "dead" ? .5 : 0); S.grade.punch.value = calm ? 0 : punch; S.comp.render();
  });
  var mine0 = -1, mineOn = false, ringNow = "mine";
  return { stop: k.stop, enter, act, k, S, cast, fx, jobs, sync, hud, get mode() { return mode; }, get queue() { return queue; }, get view() { return view; }, set view(v) { view = v; }, get state() { return s; }, set state(v) { s = v; }, get busy() { return busy > clock; }, warp(sec) { for (let i = 0; i < sec * 30; i++) { cast.run(1 / 30, i / 30); glow.run(1 / 30, i / 30); } }, cellAt, camera, practice, enterRoom, leave, snap, aimSwap, finish, get info() { return { ...S.r.info.memory, programs: S.r.info.programs.length }; } };
}
