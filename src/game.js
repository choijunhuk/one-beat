import { kit, space, ease, calm, touch } from "./kit.js";
import { N, DIRS, create, step, cells, warned, legal, inLine } from "./rules.js";

const RED = 0xc8174c, INK = 0x231f20, GREY = 0xa9a1a4;
const WARN = "지금 자리는 다음 박자에 맞습니다.";

export async function start(root) {
  const k = kit(root, "one-beat", "한 박자");
  const { THREE, renderer, scene, camera, watch } = await space(k, (c, ratio) => {
    const d = Math.max(14.2, 12.9 / ratio); // 좁은 화면에서는 판 전체가 들어오게 물러난다
    c.position.set(0, d * .8, d * .6); c.lookAt(0, 0, ratio < .8 ? .2 : .25);
  });
  scene.background = new THREE.Color(0xffffff);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cfd2, 1.55));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-4, 9, 5); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); sun.shadow.radius = 5; scene.add(sun);

  const px = (v) => v - (N - 1) / 2, mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, ...o });
  // 판
  const tile = new THREE.BoxGeometry(.94, .16, .94), tiles = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const m = new THREE.Mesh(tile, mat((x + y) % 2 ? 0xe6e0e2 : 0xd9d1d4)); m.position.set(px(x), -.08, px(y)); m.receiveShadow = true; m.userData = { x, y, base: m.material.color.clone() };
    scene.add(m); tiles.push(m);
  }
  const red = new THREE.Color(0xe8336a), white = new THREE.Color(0xffffff);

  // 말
  const G = {
    pawn: new THREE.LatheGeometry([[0, 0], [.27, 0], [.29, .06], [.24, .13], [.13, .2], [.1, .42], [.16, .47], [.1, .5]].map(([a, b]) => new THREE.Vector2(a, b)), 28), head: new THREE.SphereGeometry(.18, 24, 16),
    base: new THREE.CylinderGeometry(.26, .3, .14, 24), cone: new THREE.ConeGeometry(.2, .5, 24), rod: new THREE.CylinderGeometry(.03, .03, .8, 8), tip: new THREE.ConeGeometry(.075, .2, 12),
    body: new THREE.BoxGeometry(.5, .26, .5), barrel: new THREE.CylinderGeometry(.11, .14, .62, 20), ball: new THREE.SphereGeometry(.29, 28, 20), fuse: new THREE.CylinderGeometry(.035, .035, .16, 8),
    wedge: new THREE.CylinderGeometry(.36, .36, .34, 3), cube: new THREE.BoxGeometry(.13, .13, .13), beam: new THREE.BoxGeometry(1, 1, 1), ring: new THREE.TorusGeometry(.4, .025, 8, 40),
  };
  function piece(type) {
    const g = new THREE.Group(), m = mat(type === "me" ? RED : INK, { transparent: true }), add = (geo, x, y, z, rx = 0, rz = 0, ry = 0) => { const p = new THREE.Mesh(geo, m); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); p.castShadow = true; g.add(p); return p; };
    if (type === "me") { add(G.pawn, 0, 0, 0); add(G.head, 0, .64, 0); }
    if (type === "spear") { add(G.base, 0, .07, 0); add(G.cone, 0, .38, 0); add(G.rod, .2, .34, .1, Math.PI / 2); add(G.tip, .2, .34, .58, Math.PI / 2); }
    if (type === "cannon") { add(G.body, 0, .15, 0); add(G.barrel, 0, .38, .14, Math.PI / 2); }
    if (type === "bomb") { add(G.ball, 0, .3, 0); add(G.fuse, 0, .63, 0); }
    if (type === "ram") { add(G.wedge, 0, .19, 0, 0, 0, 0); }
    g.userData = { m, from: new THREE.Vector3(), to: new THREE.Vector3() };
    scene.add(g); return g;
  }
  const me = piece("me");
  let pieces = new Map(), ghosts = [], fx = [], rings = [], doom = [];
  let s, mode = false, busy = 0, queue = null, shake = 0, taught = new Set(), jobs = [];

  const put = (g, x, y) => { g.position.set(px(x), 0, px(y)); g.userData.to.copy(g.position); g.userData.from.copy(g.position); };
  const go = (g, x, y, hop = 0) => { const u = g.userData; u.from.copy(g.position); u.from.y = 0; u.to.set(px(x), 0, px(y)); u.t = 0; u.hop = hop; };
  const later = (ms, fn) => jobs.push({ at: performance.now() + ms, fn });

  function begin() {
    for (const p of pieces.values()) scene.remove(p); pieces.clear(); fx.forEach((f) => scene.remove(f.o)); fx = []; jobs = []; busy = 0; queue = null; mode = false;
    s = create(Date.now() & 0x7fffffff); put(me, s.x, s.y); me.visible = true; k.score(0); k.tip(""); sync(false); hint();
  }

  /** 규칙의 상태를 화면에 맞춘다 */
  function sync(move = true) {
    const ids = new Set(s.enemies.map((e) => e.id));
    for (const [id, p] of pieces) if (!ids.has(id)) { scene.remove(p); pieces.delete(id); }
    for (const e of s.enemies) {
      let p = pieces.get(e.id);
      if (!p) { p = piece(e.type); pieces.set(e.id, p); put(p, e.x, e.y); p.scale.setScalar(.01); p.userData.grow = 0; }
      else if (move && (p.userData.to.x !== px(e.x) || p.userData.to.z !== px(e.y))) go(p, e.x, e.y);
      else if (!move) put(p, e.x, e.y);
      const [dx, dy] = e.aim && (e.aim[0] || e.aim[1]) ? e.aim : [Math.sign(s.x - e.x), Math.abs(s.x - e.x) > 0 ? 0 : Math.sign(s.y - e.y)];
      if (dx || dy) p.userData.face = Math.atan2(dx, dy);
      p.userData.aim = !!e.aim; p.userData.m.color.setHex(e.aim ? 0x7a1030 : e.rest ? GREY : INK);
    }
    // 다음 박자에 맞을 칸
    const hot = new Set(); for (const e of s.enemies) for (const [x, y] of warned(e, s)) hot.add(y * N + x);
    for (const t of tiles) { const { x, y, base } = t.userData; t.userData.hot = hot.has(y * N + x); t.userData.want = t.userData.hot ? red : base; }
    // 다음 박자에 맞을 적에는 고리를 씌운다
    for (const r of doom) scene.remove(r);
    doom = s.enemies.filter((e) => s.enemies.some((o) => o !== e && warned(o, s).some(([x, y]) => x === e.x && y === e.y))).map((e) => { const r = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: 0xffffff })); r.rotation.x = Math.PI / 2; r.position.set(px(e.x), .04, px(e.y)); scene.add(r); return r; });
    for (const g of ghosts) scene.remove(g);
    ghosts = s.next.map((n) => { const g = piece(n.type); put(g, n.x, n.y); g.userData.m.opacity = .22; g.traverse((o) => { o.castShadow = false; }); g.userData.ghost = true; return g; });
    marks();
    lifeEl.textContent = "●".repeat(s.hp) + "○".repeat(3 - s.hp); lifeEl.setAttribute("aria-label", `남은 목숨 ${s.hp}`);
    swapBtn.textContent = s.wait ? `${s.wait}턴 뒤 바꾸기` : mode ? "바꿀 방향 고르기" : "자리 바꾸기"; swapBtn.disabled = s.wait > 0; swapBtn.classList.toggle("on", mode);
  }
  function marks() {
    for (const r of rings) scene.remove(r); rings = [];
    if (mode) for (const d of [0, 1, 2, 3]) { const e = inLine(s, d); if (!e) continue; const r = new THREE.Mesh(G.ring, new THREE.MeshBasicMaterial({ color: RED })); r.rotation.x = Math.PI / 2; r.position.set(px(e.x), .03, px(e.y)); scene.add(r); rings.push(r); }
  }

  function act(a) {
    if (s.over || k.paused) return;
    if (busy > performance.now()) { queue = a; return; } // 한 박자 먼저 누른 것은 기억해 둔다
    if (!legal(s, a)) { k.beep(120, .06, "square", .03); if (a.kind === "swap") { mode = false; sync(); } return; }
    mode = false;
    const old = [s.x, s.y], log = step(s, a), swap = log.find((l) => l.t === "swap"), fires = log.filter((l) => l.t === "fire"), die = log.filter((l) => l.t === "die"), has = (t) => log.some((l) => l.t === t);
    if (a.kind !== "wait") go(me, s.x, s.y, swap ? .7 : .22);
    if (swap) { const p = pieces.get(swap.id); go(p, ...old, .7); k.beep(420, .16, "sine", .07, 1.8); } else k.beep(a.kind === "wait" ? 200 : 300, .05, "sine", .05);
    const T = fires.length ? 130 : 60;
    if (fires.length) later(T, () => {
      for (const f of fires) shoot(f);
      for (const t of tiles) t.userData.want = t.userData.base;
      k.beep(fires.some((f) => f.type === "bomb") ? 70 : 150, .22, "sawtooth", .06, .4);
      for (const d of die) for (const id of d.ids) { const p = pieces.get(id); if (p) burst(p, INK); }
      const got = die.reduce((n, d) => n + d.n, 0);
      if (got) { k.score(s.score); popup(`+${(got * got * 10).toLocaleString()}`); for (let i = 0; i < got; i++) later(70 * i, () => k.beep(520 * 1.19 ** i, .12, "triangle", .08)); }
      if (has("hurt")) { shake = calm ? 0 : .35; me.userData.flash = 1; k.beep(90, .35, "square", .07, .5); }
      if (has("heal")) later(200, () => k.beep(700, .2, "sine", .07, 1.5));
    });
    later(T + (fires.length ? 170 : 30), () => { sync(); hint(log); if (s.over) finish(); });
    busy = performance.now() + T + (fires.length ? 230 : 90);
  }

  function shoot(f) {
    const m = new THREE.MeshBasicMaterial({ color: RED, transparent: true });
    if (f.type === "bomb") { const o = new THREE.Mesh(G.ball, m); o.position.set(px(f.from[0]), .2, px(f.from[1])); scene.add(o); fx.push({ o, life: .3, max: .3, run: (t) => { o.scale.setScalar(1 + t * 5); m.opacity = .7 * (1 - t); } }); return; }
    if (!f.cells.length) return;
    const [ax, ay] = f.from, [bx, by] = f.cells[f.cells.length - 1], o = new THREE.Mesh(G.beam, m), w = Math.abs(bx - ax) + .5, d = Math.abs(by - ay) + .5;
    o.position.set((px(ax) + px(bx)) / 2, .32, (px(ay) + px(by)) / 2); scene.add(o);
    fx.push({ o, life: .22, max: .22, run: (t) => { const th = .2 * (1 - t) + .01; o.scale.set(ax === bx ? th : w, th, ax === bx ? d : th); m.opacity = 1 - t * .6; } });
  }
  function burst(p, color) {
    p.visible = false; if (calm) return;
    for (let i = 0; i < 14; i++) {
      const o = new THREE.Mesh(G.cube, mat(color)); o.position.copy(p.position); o.position.y = .3; o.castShadow = true; scene.add(o);
      const v = new THREE.Vector3((Math.random() - .5) * 5, 2 + Math.random() * 3.5, (Math.random() - .5) * 5);
      fx.push({ o, life: .8, max: .8, run: (t, dt) => { v.y -= 14 * dt; o.position.addScaledVector(v, dt); if (o.position.y < .07) { o.position.y = .07; v.set(v.x * .6, -v.y * .3, v.z * .6); } o.rotation.x += v.x * dt * 2; o.scale.setScalar(1 - t ** 3); } });
    }
  }
  function popup(text) {
    const v = me.position.clone().setY(1.2).project(camera), e = document.createElement("b"); e.className = "pop"; e.textContent = text;
    e.style.left = (v.x + 1) * 50 + "%"; e.style.top = (1 - v.y) * 50 + "%"; k.board.append(e); setTimeout(() => e.remove(), 900);
  }

  function hint(log = []) {
    const once = (key, text) => { if (taught.has(key)) return false; taught.add(key); k.tip(text); return true; };
    const danger = s.enemies.some((e) => e.aim), mine = s.enemies.some((e) => cells(e, s).some(([x, y]) => x === s.x && y === s.y));
    if (s.turn === 0) return void (taught.has("start") || once("start", touch ? "가려는 쪽 칸을 누르면 한 칸 움직입니다. 공격 버튼은 없습니다." : "화살표 키로 한 칸씩 움직입니다. 공격 버튼은 없습니다."));
    const killed = log.find((l) => l.t === "die" && l.n);
    if (killed && once("kill", "적이 적을 맞혔습니다. 한 번에 여럿을 잡으면 점수가 훨씬 커집니다.")) return;
    if (danger && once("danger", "빨간 칸은 다음 박자에 맞습니다. 피하면서 다른 적이 그 칸에 서게 해 보세요.")) return;
    if (s.turn > 5 && !s.wait && taught.has("danger") && once("swap", touch ? "같은 줄의 적을 누르면 자리를 맞바꿉니다. 맞을 자리에 적을 세울 수 있습니다." : "Shift와 방향키를 같이 누르면 그 줄의 적과 자리를 맞바꿉니다. 맞을 자리에 적을 세울 수 있습니다.")) return;
    const fresh = s.next.find((n) => !taught.has(n.type));
    if (fresh && fresh.type !== "spear" && once(fresh.type, { cannon: "대포가 옵니다. 한 줄 전체를 쏩니다.", bomb: "폭탄이 옵니다. 가까이 붙으면 둘레 아홉 칸이 터집니다.", ram: "돌진병이 옵니다. 처음 부딪히는 것까지 달려듭니다." }[fresh.type])) return;
    if (mine) k.tip(WARN); else if (s.turn > 24 || k.tipText === WARN) k.tip("");
  }
  function finish() {
    burst(me, RED); me.visible = false; k.beep(200, .7, "sawtooth", .07, .25);
    later(650, () => k.over(s.score >= k.best && s.score ? "최고 기록입니다" : "여기까지입니다", `${s.turn}턴을 버티고 ${s.kills}명을 잡아 ${s.score.toLocaleString()}점을 냈습니다.`, "다시 하기", begin));
  }

  // 조작
  const lifeEl = document.createElement("p"); lifeEl.className = "life"; lifeEl.setAttribute("role", "img"); root.querySelector(".hud").append(lifeEl);
  const swapBtn = k.button("자리 바꾸기", function choose() {
    const wait = busy - performance.now(); if (wait > 0) return later(wait, choose); // 연출이 끝나기 전에 결과가 보이지 않게
    if (s.over || s.wait) return;
    mode = !mode; sync(); if (mode) k.tip("동그라미가 생긴 적 쪽을 고르세요.");
  });
  k.button("기다리기", () => act({ kind: "wait" }));
  const KEY = { ArrowRight: 0, KeyD: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowUp: 3, KeyW: 3 }; // 한글 입력 상태에서도 되게 자판 위치로 본다
  k.listen(window, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || k.paused) return;
    const dir = KEY[e.code];
    if (dir !== undefined) { e.preventDefault(); if (!e.repeat || busy < performance.now()) act({ kind: e.shiftKey || mode ? "swap" : "move", dir }); }
    else if (e.code === "Space" && e.target.tagName !== "BUTTON" && e.target.tagName !== "A") { e.preventDefault(); if (!e.repeat) act({ kind: "wait" }); }
    else if (e.key === "Escape" && mode) { mode = false; sync(); }
  });
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
  k.listen(renderer.domElement, "pointerdown", (e) => {
    const b = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera);
    const top = ray.intersectObjects([me, ...pieces.values()])[0]?.object.parent; // 말의 윗부분은 뒤 칸 위에 겹쳐 보이므로 말부터 본다
    if (top) hit.copy(top.userData.to); else if (!ray.ray.intersectPlane(floor, hit)) return;
    const x = Math.round(hit.x + (N - 1) / 2), y = Math.round(hit.z + (N - 1) / 2), dx = x - s.x, dy = y - s.y;
    if (!dx && !dy) return act({ kind: "wait" });
    const dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 1) : (dy > 0 ? 2 : 3), foe = inLine(s, dir);
    act({ kind: mode || (foe && foe.x === x && foe.y === y) ? "swap" : "move", dir });
  });

  begin();
  k.loop((dt, t) => {
    watch(dt);
    const now = performance.now();
    for (const j of jobs.filter((j) => j.at <= now)) { jobs.splice(jobs.indexOf(j), 1); j.fn(); }
    if (queue && busy < now && !s.over) { const a = queue; queue = null; act(a); }
    for (const p of [me, ...pieces.values()]) {
      const u = p.userData;
      if (u.t !== undefined && u.t < 1) { u.t = Math.min(1, u.t + dt / .13); const q = ease(u.t); p.position.lerpVectors(u.from, u.to, q); p.position.y = Math.sin(q * Math.PI) * (u.hop || .08); }
      if (u.grow !== undefined && u.grow < 1) { u.grow = Math.min(1, u.grow + dt / .22); p.scale.setScalar(ease(u.grow)); }
      if (u.face !== undefined) { let d = u.face - p.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); p.rotation.y += d * Math.min(1, dt * 14); }
      if (u.aim && !calm) p.position.x = u.to.x + Math.sin(t * 42) * .012;
    }
    if (me.userData.flash > 0) { me.userData.flash -= dt * 3; me.visible = s.over ? me.visible : Math.sin(t * 60) > -.2 || me.userData.flash <= 0; }
    for (const m of tiles) { const c = m.material.color; c.lerp(m.userData.want ?? m.userData.base, Math.min(1, dt * 16)); if (m.userData.hot && !calm) c.lerp(white, (.5 + .5 * Math.sin(t * 6)) * .05); }
    for (const f of [...fx]) { f.life -= dt; if (f.life <= 0) { scene.remove(f.o); fx.splice(fx.indexOf(f), 1); } else f.run(1 - f.life / f.max, dt); }
    for (const r of rings) r.scale.setScalar(1 + Math.sin(t * 6) * .06);
    shake = Math.max(0, shake - dt); scene.position.set(Math.sin(t * 71) * shake * .3, 0, Math.cos(t * 57) * shake * .3);
    renderer.render(scene, camera);
  });
  return { stop: k.stop, get state() { return s; } };
}
