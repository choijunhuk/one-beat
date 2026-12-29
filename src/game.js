import { kit, ease, calm, touch } from "./kit.js";
import { N, DIRS, create, step, warned, legal, inLine } from "./rules.js";
import { THREE, load, stone, rim, assemble, makeStage, sparks } from "./stage3d.js";
import { clone as cloneSkin } from "three/addons/utils/SkeletonUtils.js";

const WARN = "지금 자리는 다음 박자에 맞습니다.", px = (v) => v - (N - 1) / 2, SIZE = .44;
const CAST = { spear: { rest: "2H_Melee_Idle", aim: "2H_Melee_Idle", hit: "2H_Melee_Attack_Stab", rim: 0x6f8dff }, cannon: { rest: "Idle", aim: "Spellcasting", hit: "Spellcast_Shoot", rim: 0xa57bff }, bomb: { rest: "Idle", aim: "Taunt", hit: "Taunt", rim: 0xff9a4a }, ram: { rest: "Idle_Combat", aim: "Blocking", hit: "Block_Attack", rim: 0x6fc8ff } };
const FILE = { spear: "spear", cannon: "mage", bomb: "bomber", ram: "brute" };

export async function start(root) {
  const k = kit(root, "one-beat", "한 박자"), small = touch || Math.min(innerWidth, innerHeight) < 620;
  const S = makeStage(k.board, { low: small }), { scene, camera } = S; k.onStop(() => S.dispose());
  const [dungeon, arms, moves, ...bodies] = await Promise.all(["dungeon", "arms", "moves", "thief", "spear", "mage", "bomber", "brute"].map(load));
  const clips = Object.fromEntries(moves.animations.map((c) => [c.name, c])), model = Object.fromEntries(["thief", "spear", "mage", "bomber", "brute"].map((n, i) => [n, bodies[i].scene]));

  // ---------- 던전 ----------
  scene.background = new THREE.Color(0x05060d); scene.fog = new THREE.FogExp2(0x070a16, .032);
  const A = assemble(dungeon.scene), rnd = ((a) => () => (a = (a * 16807) % 2147483647) / 2147483647)(4242), P = A.put, edge = N / 2;
  const map = A.map; map.colorSpace = THREE.SRGBColorSpace;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) P(rnd() < .16 ? "floor_tile_small_broken_A" : rnd() < .12 ? "floor_tile_small_broken_B" : rnd() < .08 ? "floor_tile_small_weeds_A" : "floor_tile_small", px(x), -.025, px(y), Math.floor(rnd() * 4) * Math.PI / 2, .49);
  const dais = A.build(stone(new THREE.MeshStandardMaterial({ map, color: 0xd9d2cf }), { scale: 1.8, bump: .55, stain: .5, wet: .4 })); scene.add(dais);
  for (let i = 0; i < N; i++) { P("floor_foundation_front", px(i), -1.02, edge - .5, 0, .5); P("floor_foundation_front", px(i), -1.02, -edge + .5, Math.PI, .5); P("floor_foundation_front", edge - .5, -1.02, px(i), Math.PI / 2, .5); P("floor_foundation_front", -edge + .5, -1.02, px(i), -Math.PI / 2, .5); }
  for (let z = -4; z <= 5; z++) for (let x = -6; x <= 6; x++) { const X = x * 1.96, Z = z * 1.96; if (Math.abs(X) < 2.2 && Math.abs(Z) < 2.2) continue; P(rnd() < .3 ? "floor_tile_large_rocks" : "floor_tile_large", X, -.86 + rnd() * .03, Z, Math.floor(rnd() * 4) * Math.PI / 2, .49); }
  const back = -6.1, side = 7.6;
  for (let i = -4; i <= 4; i++) P(i === 0 ? "wall_archedwindow_gated" : Math.abs(i) === 2 ? "wall_arched" : rnd() < .4 ? "wall_cracked" : "wall", i * 2, -.86, back, 0, .5);
  for (let i = -4; i <= 4; i++) P(rnd() < .3 ? "wall_cracked" : "wall", i * 2, 1.14, back, 0, .5);
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { P(i === 2 ? "wall_arched" : "wall", side * e, -.86, back + 1 + i * 2, Math.PI / 2 * -e, .5); P("wall", side * e, 1.14, back + 1 + i * 2, Math.PI / 2 * -e, .5); }
  for (const x of [-5.1, -3, 3, 5.1]) P("pillar_decorated", x, -.86, back + .75, 0, .5);
  for (const [n, x, z, t, s] of [["barrel_large", -5.6, -4, .3], ["barrel_small", -4.7, -4.5, 1], ["barrel_small_stack", -6.3, -2.2, 1.2], ["box_stacked", 5.7, -4, -.4], ["crates_stacked", 6.2, -1.5, -1.3], ["chest_gold", 4.4, -4.5, -.25], ["coin_stack_large", 5.1, -3.3, .4], ["coin_stack_medium", 3.8, -3.9, 1], ["rubble_half", -6.4, 2.6, 1.4], ["rubble_large", 6.7, 3.4, -1.5], ["column", -4.3, 1.8, 0], ["column", 4.4, 2, 0], ["candle_triple", -4.3, 1.8, 0, "c"], ["candle_triple", 4.4, 2, 1, "c"], ["candle_triple", -4.4, -3.4, .4], ["sword_shield", 0, 0, 0, "w"], ["shelf_small_candles", -6, 0, 0, "w"]]) if (s === "c") P(n, x, -.16, z, t, .5); else if (s !== "w") P(n, x, -.86, z, t, .5);
  for (const [n, x] of [["banner_patternA_red", -2], ["banner_patternA_red", 2]]) P(n, x, -.5, back + .08, 0, .62);
  const torches = [[-4.05, .62, back + .3], [4.05, .62, back + .3], [-side + .32, .55, -1], [side - .32, .55, -1], [-side + .32, .55, 3.2], [side - .32, .55, 3.2]];
  torches.forEach(([x, y, z], i) => P("torch_mounted", x, y - .2, z - (i < 2 ? .05 : 0), i < 2 ? 0 : x < 0 ? Math.PI / 2 : -Math.PI / 2, .75));
  const face = new THREE.SpotLight(0xffd9b0, 0, 9, .5, .8, 1.4); face.position.set(1.6, 2.4, 4.2); scene.add(face, face.target); // 시작 화면에서 얼굴을 비춘다
  scene.add(A.build(stone(new THREE.MeshStandardMaterial({ map, color: 0xb4b6c8 }), { scale: 1.1, bump: .7, stain: .75, wet: .55 })));

  // ---------- 빛 ----------
  scene.add(new THREE.HemisphereLight(0x7f97d6, 0x2a2330, 1.25));
  const moon = new THREE.SpotLight(0xbfd2ff, 260, 40, .5, .7, 1.5); moon.position.set(-3.6, 11.5, 4.6); moon.target.position.set(0, 0, 0); moon.castShadow = true; moon.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); moon.shadow.bias = -.0004; moon.shadow.normalBias = .03; moon.shadow.radius = 4; moon.shadow.camera.near = 4; moon.shadow.camera.far = 22; scene.add(moon, moon.target);
  const warm = new THREE.DirectionalLight(0xffb27a, .7); warm.position.set(7, 4, -5); scene.add(warm);
  const flames = torches.map(([x, y, z], i) => { const l = new THREE.PointLight(0xffa056, 13, 8, 1.8); l.position.set(x * (i < 2 ? 1 : .95), y + .5, z + (i < 2 ? .35 : 0)); scene.add(l); return l; });
  const FLAME = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 v; varying float id; uniform float t; void main(){ v = uv; id = modelMatrix[3].x * 3.1 + modelMatrix[3].z; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * c; }",
    fragmentShader: "varying vec2 v; varying float id; uniform float t; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); } void main(){ vec2 p = v; float y = p.y; float w = n(vec2(p.x * 3. + id, y * 3. - t * 3.4)) - .5; p.x += w * .42 * y; float b = n(vec2(p.x * 6. + id, y * 5. - t * 5.)); float s = 1. - smoothstep(0., .34 * (1. - y) + .04, abs(p.x - .5)); float a = s * smoothstep(0., .12, y) * smoothstep(1., .25, y + b * .35); vec3 c = mix(vec3(1.9, .32, .05), vec3(3.6, 1.9, .55), smoothstep(.2, .9, a)); gl_FragColor = vec4(c * a, 1.); }" });
  const fireGeo = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), fires = [];
  const fire = (x, y, z, w, h) => { const o = new THREE.Mesh(fireGeo, FLAME); o.position.set(x, y, z); o.scale.set(w, h, 1); scene.add(o); fires.push(o); return o; };
  torches.forEach(([x, y, z], i) => fire(x * (i < 2 ? 1 : .955), y + .12, z + (i < 2 ? .28 : 0), .42, .78)); for (const [x, z] of [[-4.3, 1.8], [4.4, 2]]) fire(x + .04, .26, z, .1, .2);
  // 창에서 드는 달빛 줄기
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 9), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; uniform float t; void main(){ float x = abs(v.x - .5) * 2.; float bars = .65 + .35 * sin(v.x * 26. + sin(t * .3)); gl_FragColor = vec4(vec3(.34, .46, .85) * (1. - smoothstep(.2, 1., x)) * smoothstep(0., .5, v.y) * bars * .13, 1.); }" })); shaft.position.set(0, 1.2, back + 3.3); shaft.rotation.x = -.98; scene.add(shaft);
  const glow = sparks(scene, 1100);

  // ---------- 바닥 예고 ----------
  const RUNE = (col) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, on: { value: 0 }, c: { value: new THREE.Color(col) } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; uniform float t, on; uniform vec3 c; void main(){ vec2 p = abs(v - .5) * 2.; float e = max(p.x, p.y), r = length(v - .5) * 2.; float line = smoothstep(.05, .012, abs(e - .9)), edge = smoothstep(.35, .95, e); float x = smoothstep(.1, .05, abs(p.x - p.y)) * smoothstep(.6, .52, e) * smoothstep(.14, .2, e); float w = smoothstep(.07, 0., abs(r - fract(t * .9) * 1.3)) * (1. - fract(t * .9)); float beat = .75 + .25 * sin(t * 6.3); vec3 k = c * (.16 + edge * .55) * beat + c * line * 3.2 + mix(c, vec3(1., .7, .5), .35) * x * 3.2 * beat + c * w * 1.2; float a = max(max(.62 + edge * .2, line), x) * step(e, .955) * on; gl_FragColor = vec4(k, a); }" });
  const flat = new THREE.PlaneGeometry(.98, .98).rotateX(-Math.PI / 2), tiles = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const m = new THREE.Mesh(flat, RUNE(0xff1f3d)); m.position.set(px(x), .035, px(y)); m.userData = { x, y, want: 0 }; m.renderOrder = 2; scene.add(m); tiles.push(m); }
  const ringMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, c: { value: new THREE.Color(c) } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; uniform float t; uniform vec3 c; void main(){ vec2 p = v - .5; float r = length(p) * 2., a = atan(p.y, p.x) + t * 1.4; float k = smoothstep(.07, 0., abs(r - .84)) * step(.25, fract(a * 6. / 6.2832)) * 2.6 + smoothstep(.03, 0., abs(r - .66)) * 1.3 + smoothstep(.9, 0., r) * .22; gl_FragColor = vec4(c * k, 1.); }" });
  const GOLD = ringMat(0xffc04a), TEAL = ringMat(0x2fe6cf), ringGeo = new THREE.PlaneGeometry(1.12, 1.12).rotateX(-Math.PI / 2);
  const ring = (mat, x, y) => { const o = new THREE.Mesh(ringGeo, mat); o.position.set(px(x), .05, px(y)); o.renderOrder = 3; scene.add(o); return o; };
  const mine = ring(ringMat(0x3bf0d8), 0, 0);

  // ---------- 인물 ----------
  const armsBy = {}; arms.scene.traverse((o) => { if (o.name.startsWith("part")) armsBy[o.name.replace(/^part:?/, "")] = o; });
  const wood = stone(new THREE.MeshStandardMaterial({ color: 0x6b4630 }), { scale: 5, bump: .3 }), steel = new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: .28, metalness: .75, emissive: 0x223048 });
  const poleGeo = new THREE.CylinderGeometry(.035, .04, 3.1, 8), tipGeo = new THREE.ConeGeometry(.13, .62, 4), collar = new THREE.CylinderGeometry(.09, .09, .1, 8);
  function person(type) {
    const g = new THREE.Group(), body = cloneSkin(model[type === "me" ? "thief" : FILE[type]]), mats = []; body.scale.setScalar(type === "ram" ? SIZE * 1.12 : SIZE); g.add(body);
    const arm = (slot, o, f) => { const s = body.getObjectByName(slot) ?? body.getObjectByName(slot.replace(".", "")); if (s) { f?.(o); s.add(o); } };
    if (type === "spear") { const p = new THREE.Group(), a = new THREE.Mesh(poleGeo, wood), b = new THREE.Mesh(tipGeo, steel), c = new THREE.Mesh(collar, steel); a.position.y = .55; b.position.y = 2.4; c.position.y = 2.08; p.add(a, b, c); arm("handslot.r", p); }
    if (type === "cannon") arm("handslot.r", armsBy.Skeleton_Staff.clone());
    if (type === "ram") { arm("handslot.l", armsBy.Skeleton_Shield_Large_A.clone()); arm("handslot.r", armsBy.Skeleton_Axe.clone()); }
    if (type === "bomb") { const b = new THREE.Mesh(A.parts.barrel_small, new THREE.MeshStandardMaterial({ map, color: 0xff9d7d, roughness: .8 })); b.scale.setScalar(.92); b.position.set(0, 1.05, -.12); arm("head", b); const f = fire(0, 0, 0, .12, .24); f.removeFromParent(); f.position.set(0, 2.02, -.12); f.scale.set(.35, .7, 1); b.parent?.add(f); g.userData.fuse = f; }
    body.traverse((o) => { if (!o.isMesh || o.material === FLAME) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material !== wood && o.material !== steel) { o.material = rim(o.material, type === "me" ? 0x37e8d2 : CAST[type].rim, type === "me" ? .6 : .5); if (/Eyes/i.test(o.name)) { o.material.emissive = new THREE.Color(type === "me" ? 0 : 0x58b7ff); o.material.emissiveIntensity = 3; o.material.userData.eye = true; } mats.push(o.material); } });
    const mix = new THREE.AnimationMixer(body); Object.assign(g.userData, { body, mats, mix, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 1, dur: .24, turn: 0, now: null, gone: 0, type });
    scene.add(g); return g;
  }
  /** 동작을 이어 붙인다. once면 한 번 하고 쉬는 동작으로 돌아간다 */
  function act3(g, name, { once = false, speed = 1, fade = .12, back, at = 0 } = {}) {
    const u = g.userData, a = u.mix.clipAction(clips[name]); if (!once && u.now === a) return; clearTimeout(u.wait);
    a.reset(); a.time = at; a.setEffectiveTimeScale(speed).setEffectiveWeight(1); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; if (u.now && u.now !== a) a.crossFadeFrom(u.now, fade, false); a.play(); u.now = a;
    if (once && back) u.next = { at: clock + (clips[name].duration - at) / speed - .1, name: back };
  }
  const me = person("me"); let clock = 0; act3(me, "Idle");
  let pieces = new Map(), ghosts = [], rings = [], doom = [], dying = [], fx = [], s, mode = false, busy = 0, queue = null, shake = 0, hurt = 0, slow = 0, jobs = [], intro = 1, begun = false; const taught = new Set();
  const put = (g, x, y) => { g.position.set(px(x), 0, px(y)); g.userData.to.copy(g.position); g.userData.from.copy(g.position); g.userData.t = 1; };
  const go = (g, x, y, hop = 0, dur = .24) => { const u = g.userData; u.from.copy(g.position).setY(0); u.to.set(px(x), 0, px(y)); u.t = 0; u.hop = hop; u.dur = dur; };
  const later = (ms, fn) => jobs.push({ at: performance.now() + ms, fn });
  const puff = (x, y, z, n, o) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random(), v = (o.v ?? 2) * (.4 + Math.random() * .8); glow.add({ x, y, z, vx: Math.cos(a) * v * (o.flat ? 1 : Math.sqrt(1 - e * e)), vy: (o.up ?? 1) * v * e, vz: Math.sin(a) * v * (o.flat ? 1 : Math.sqrt(1 - e * e)), r: 2, gr: 1, b: .4, life: .5 + Math.random() * .5, size: .1, floor: .03, ...o.p }); } };

  function clear() { for (const p of pieces.values()) scene.remove(p); for (const d of dying) scene.remove(d.g); pieces.clear(); dying = []; fx.forEach((f) => scene.remove(f.o)); fx = []; jobs = []; busy = 0; queue = null; mode = false; }
  function begin() { clear(); s = create(Date.now() & 0x7fffffff); put(me, s.x, s.y); me.visible = true; me.userData.turn = begun ? 0 : -.25; me.userData.mats.forEach((m) => { m.userData.u.gone.value = 0; }); act3(me, "Idle"); hurt = 0; k.score(0); k.tip(""); sync(false); hint(); }

  function sync(move = true) {
    const ids = new Set(s.enemies.map((e) => e.id)); for (const [id, p] of pieces) if (!ids.has(id)) { if (!p.userData.dead) scene.remove(p); pieces.delete(id); }
    for (const e of s.enemies) {
      let p = pieces.get(e.id), u;
      if (!p) { p = person(e.type); pieces.set(e.id, p); put(p, e.x, e.y); act3(p, "Spawn_Ground_Skeletons", { once: true, speed: 1.9, back: CAST[e.type].rest }); puff(px(e.x), .05, px(e.y), 14, { v: 1.4, p: { r: .3, gr: .45, b: 1, size: .13 } }); }
      else if (move && (p.userData.to.x !== px(e.x) || p.userData.to.z !== px(e.y))) { go(p, e.x, e.y, .05); act3(p, "Walking_D_Skeletons", { speed: 2.1 }); p.userData.next = { at: clock + .3, name: null }; }
      else if (!move) put(p, e.x, e.y);
      u = p.userData; const [dx, dy] = e.aim && (e.aim[0] || e.aim[1]) ? e.aim : Math.abs(s.x - e.x) > Math.abs(s.y - e.y) ? [Math.sign(s.x - e.x), 0] : [0, Math.sign(s.y - e.y)]; if (dx || dy) u.turn = Math.atan2(dx, dy);
      const c = CAST[e.type]; u.aim = !!e.aim; u.idle = e.aim ? c.aim : c.rest; if (!u.next) act3(p, u.idle, { speed: e.aim ? 1.25 : 1 }); else if (u.next.name !== undefined) u.next.name = u.idle;
      for (const m of u.mats) { m.userData.u.rimC.value.setHex(e.aim ? 0xff2a3f : c.rim); m.userData.u.rimP.value = e.aim ? 1.9 : e.rest ? .25 : .6; if (m.userData.eye) m.emissive.setHex(e.aim ? 0xff2a1f : 0x58b7ff); }
    }
    const hot = new Set(); for (const e of s.enemies) for (const [x, y] of warned(e, s)) hot.add(y * N + x); for (const t of tiles) t.userData.want = hot.has(t.userData.y * N + t.userData.x) ? 1 : 0;
    for (const r of doom) scene.remove(r); doom = s.enemies.filter((e) => s.enemies.some((o) => o !== e && warned(o, s).some(([x, y]) => x === e.x && y === e.y))).map((e) => ring(GOLD, e.x, e.y));
    for (const g of ghosts) scene.remove(g.o); ghosts = s.next.map((n) => { const m = RUNE({ spear: 0x5a7bff, cannon: 0x9a5cff, bomb: 0xff8a2a, ram: 0x35b6ff }[n.type]); m.uniforms.on.value = .7; const o = new THREE.Mesh(ringGeo, m); o.position.set(px(n.x), .04, px(n.y)); scene.add(o); return { o, m, n }; });
    marks(); lifeEl.innerHTML = Array.from({ length: 3 }, (_, i) => `<i class="${i < s.hp ? "on" : ""}"></i>`).join(""); lifeEl.setAttribute("aria-label", `남은 목숨 ${s.hp}`);
    swapBtn.textContent = s.wait ? `${s.wait}턴 뒤 바꾸기` : mode ? "바꿀 방향 고르기" : "자리 바꾸기"; swapBtn.disabled = s.wait > 0; swapBtn.classList.toggle("on", mode);
  }
  function marks() { for (const r of rings) scene.remove(r); rings = []; if (mode) for (const d of [0, 1, 2, 3]) { const e = inLine(s, d); if (e) rings.push(ring(TEAL, e.x, e.y)); } }

  function act(a) {
    if (!begun || s.over || k.paused) return; if (busy > performance.now()) { queue = a; return; }
    if (!legal(s, a)) { k.beep(120, .06, "square", .03); if (a.kind === "swap") { mode = false; sync(); } return; }
    mode = false; const old = [s.x, s.y], log = step(s, a), swap = log.find((l) => l.t === "swap"), fires = log.filter((l) => l.t === "fire"), die = log.filter((l) => l.t === "die"), has = (t) => log.some((l) => l.t === t);
    if (a.kind !== "wait") me.userData.turn = Math.atan2(...DIRS[a.dir]);
    if (swap) { const p = pieces.get(swap.id), q = [me.position.clone(), p.position.clone()]; for (const v of q) puff(v.x, .4, v.z, 26, { v: 1.7, p: { r: .2, gr: 1.6, b: 1.4, size: .16, life: .6, drag: 2.5 } }); put(me, s.x, s.y); put(p, ...old); act3(me, "Spellcast_Raise", { once: true, speed: 2.6, back: "Idle", at: .25 }); flash(me, .9); flash(p, .9); k.beep(420, .2, "sine", .08, 2.2); k.beep(840, .25, "triangle", .04, .5); }
    else if (a.kind === "move") { go(me, s.x, s.y, .06, .26); act3(me, "Dodge_Forward", { once: true, speed: 1.75, back: "Idle", fade: .05 }); puff(me.position.x, .05, me.position.z, 6, { v: .9, flat: true, p: { r: .5, gr: .5, b: .6, size: .16, life: .45, bright: .4, drag: 3 } }); k.beep(240, .08, "triangle", .05, 1.5); } else k.beep(180, .05, "sine", .05);
    const T = fires.length ? 150 : 60; for (const f of fires) { const p = pieces.get(f.id); if (p) { act3(p, CAST[f.type].hit, { once: true, speed: 1.9, back: CAST[f.type].rest, fade: .05, at: f.type === "cannon" ? .2 : .12 }); if (f.type === "ram") { const e = s.enemies.find((q) => q.id === f.id); if (e) { go(p, e.x, e.y, 0, .16); act3(p, "Running_C", { speed: 2.4, fade: .04 }); p.userData.next = { at: clock + .2, name: CAST.ram.rest }; } } } }
    if (fires.length) later(T, () => {
      for (const f of fires) shoot(f); for (const t of tiles) t.userData.want = 0; const big = fires.some((f) => f.type === "bomb"); shake = Math.max(shake, calm ? 0 : big ? .5 : .16); k.beep(big ? 60 : 150, big ? .5 : .2, "sawtooth", .07, .35); if (big) k.beep(38, .6, "square", .06, .6);
      for (const d of die) for (const id of d.ids) { const p = pieces.get(id); if (p) kill(p); } const got = die.reduce((n, d) => n + d.n, 0);
      if (got) { slow = got > 1 ? .32 : .14; k.score(s.score); popup(`+${(got * got * 10).toLocaleString()}`, got); for (let i = 0; i < got; i++) later(70 * i, () => k.beep(520 * 1.19 ** i, .14, "triangle", .09)); if (got > 1 && !has("hurt")) act3(me, "Cheer", { once: true, speed: 1.6, back: "Idle" }); }
      if (has("hurt")) { shake = calm ? 0 : .6; hurt = 1; flash(me, 1); k.beep(80, .4, "square", .08, .5); puff(me.position.x, .6, me.position.z, 22, { v: 2.6, p: { r: 3, gr: .3, b: .25, size: .1, g: 6 } }); if (s.hp > 0) act3(me, "Hit_A", { once: true, speed: 1.5, back: "Idle", fade: .04 }); }
      if (has("heal")) later(200, () => { k.beep(700, .25, "sine", .07, 1.5); puff(me.position.x, .2, me.position.z, 24, { v: 1, up: 2, p: { r: .3, gr: 2, b: .9, size: .13, life: 1 } }); });
    });
    later(T + (fires.length ? 230 : 40), () => { sync(); hint(log); if (s.over) finish(); }); busy = performance.now() + T + (fires.length ? 270 : 110);
  }
  const flash = (g, v) => g.userData.mats.forEach((m) => { m.userData.u.flash.value = v; });
  function kill(p) { const u = p.userData; u.dead = true; u.next = null; act3(p, "Death_C_Skeletons", { once: true, speed: 1.5, fade: .04 }); flash(p, 1); u.fuse?.removeFromParent(); dying.push({ g: p, t: 0 }); puff(p.position.x, .5, p.position.z, 26, { v: 2.8, p: { r: 1.1, gr: 1.2, b: 1.5, size: .09, g: 7, life: .8 } }); }
  const light = (x, y, z, c, power, life) => { const l = new THREE.PointLight(c, power, 7, 1.6); l.position.set(x, y, z); scene.add(l); fx.push({ o: l, life, max: life, run: (t) => { l.intensity = power * (1 - t) ** 2; } }); };
  const beamMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 1 }, c: { value: new THREE.Color(c) } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "varying vec2 v; uniform float a; uniform vec3 c; void main(){ float d = abs(v.y - .5) * 2.; float k = smoothstep(1., 0., d); gl_FragColor = vec4((c * k * k * 2.2 + vec3(1.) * smoothstep(.32, 0., d) * 2.4) * a * smoothstep(0., .06, v.x) * smoothstep(1., .9, v.x), 1.); }" });
  function shoot(f) {
    const ax = px(f.from[0]), az = px(f.from[1]);
    if (f.type === "bomb") { light(ax, .8, az, 0xff8a3a, 90, .55); puff(ax, .4, az, small ? 50 : 110, { v: 4.4, p: { r: 3.4, gr: 1.3, b: .3, size: .22, g: 3, life: .75, drag: 2.2, grow: 1.6 } }); puff(ax, .1, az, 34, { v: 5, flat: true, p: { r: 2.4, gr: .9, b: .3, size: .16, life: .45, drag: 3 } });
      const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.6, .9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); o.position.set(ax, .4, az); scene.add(o); fx.push({ o, life: .26, max: .26, run: (t) => { o.scale.setScalar(.3 + ease(t) * 1.35); o.material.opacity = (1 - t) ** 2; } });
      const r = new THREE.Mesh(ringGeo, ringMat(0xff9a4a)); r.position.set(ax, .08, az); scene.add(r); fx.push({ o: r, life: .4, max: .4, run: (t) => { r.scale.setScalar(.5 + ease(t) * 3.2); r.material.uniforms.c.value.setHex(0xff9a4a).multiplyScalar((1 - t) * 2); } }); return; }
    if (!f.cells.length) return; const [ex, ey] = f.cells[f.cells.length - 1], bx = px(ex), bz = px(ey), len = Math.hypot(bx - ax, bz - az) + .4, dir = Math.atan2(-(bz - az), bx - ax), c = { cannon: 0xa24dff, spear: 0xbfd8ff, ram: 0x4fc4ff }[f.type];
    const w = { cannon: .62, spear: .2, ram: .9 }[f.type]; for (const tilt of [0, Math.PI / 2]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(len, w), beamMat(c)); const g = new THREE.Group(); o.rotation.x = tilt - Math.PI / 4; g.add(o); g.position.set((ax + bx) / 2, f.type === "ram" ? .4 : .62, (az + bz) / 2); g.rotation.y = dir; scene.add(g); const life = f.type === "cannon" ? .36 : .2; fx.push({ o: g, life, max: life, run: (t) => { o.material.uniforms.a.value = (1 - t) ** 1.5 * (f.type === "ram" ? .5 : 1); o.scale.y = 1 - t * .7; } }); }
    if (f.type === "cannon") { light((ax + bx) / 2, .8, (az + bz) / 2, 0xa24dff, 46, .4); for (let i = 0; i < 46; i++) { const q = Math.random(); glow.add({ x: ax + (bx - ax) * q, y: .6, z: az + (bz - az) * q, vx: (Math.random() - .5) * 1.8, vy: Math.random() * 1.7, vz: (Math.random() - .5) * 1.8, r: 1.4, gr: .5, b: 2.8, life: .7, size: .11, g: 0, drag: 2 }); } }
    puff(bx, .5, bz, 12, { v: 2.4, p: { r: 2.4, gr: 1.9, b: 1.4, size: .08, g: 5 } });
  }
  function popup(text, n) { const v = me.position.clone().setY(1.7).project(camera), e = document.createElement("b"); e.className = "pop" + (n > 1 ? " big" : ""); e.textContent = text; e.style.left = (v.x + 1) * 50 + "%"; e.style.top = (1 - v.y) * 50 + "%"; k.board.append(e); setTimeout(() => e.remove(), 1000); }

  function hint(log = []) {
    const once = (key, text) => { if (taught.has(key)) return false; taught.add(key); k.tip(text); return true; };
    const danger = s.enemies.some((e) => e.aim), mineHot = s.enemies.some((e) => warned(e, s).some(([x, y]) => x === s.x && y === s.y));
    if (s.turn === 0) return void (taught.has("start") || once("start", touch ? "가려는 쪽 칸을 누르면 한 칸 움직입니다. 공격 버튼은 없습니다." : "화살표 키로 한 칸씩 움직입니다. 공격 버튼은 없습니다."));
    if (log.some((l) => l.t === "die" && l.n) && once("kill", "적이 적을 맞혔습니다. 한 번에 여럿을 잡으면 점수가 훨씬 커집니다.")) return;
    if (danger && once("danger", "붉은 칸은 다음 박자에 맞습니다. 피하면서 다른 적이 그 칸에 서게 해 보세요.")) return;
    if (s.turn > 5 && !s.wait && taught.has("danger") && once("swap", touch ? "같은 줄의 적을 누르면 자리를 맞바꿉니다. 맞을 자리에 적을 세울 수 있습니다." : "Shift와 방향키를 같이 누르면 그 줄의 적과 자리를 맞바꿉니다. 맞을 자리에 적을 세울 수 있습니다.")) return;
    const fresh = s.next.find((n) => !taught.has(n.type)); if (fresh && fresh.type !== "spear" && once(fresh.type, { cannon: "해골 마법사가 옵니다. 한 줄 전체를 쏩니다.", bomb: "화약통을 멘 해골이 옵니다. 가까이 붙으면 둘레 아홉 칸이 터집니다.", ram: "방패병이 옵니다. 처음 부딪히는 것까지 달려듭니다." }[fresh.type])) return;
    if (mineHot) k.tip(WARN); else if (s.turn > 24 || k.tipText === WARN) k.tip("");
  }
  function finish() { act3(me, "Death_A", { once: true, speed: 1.1, fade: .05 }); k.beep(200, .7, "sawtooth", .07, .25); later(1300, () => k.over(s.score >= k.best && s.score ? "최고 기록입니다" : "여기까지입니다", `${s.turn}턴을 버티고 ${s.kills}명을 잡아 ${s.score.toLocaleString()}점을 냈습니다.`, "다시 하기", begin)); }

  // ---------- 조작 ----------
  const lifeEl = document.createElement("p"); lifeEl.className = "life"; lifeEl.setAttribute("role", "img"); root.querySelector(".hud").append(lifeEl);
  const swapBtn = k.button("자리 바꾸기", function choose() { const wait = busy - performance.now(); if (wait > 0) return later(wait, choose); if (!begun || s.over || s.wait) return; mode = !mode; sync(); if (mode) k.tip("고리가 생긴 적 쪽을 고르세요."); });
  k.button("기다리기", () => act({ kind: "wait" }));
  const KEY = { ArrowRight: 0, KeyD: 0, ArrowLeft: 1, KeyA: 1, ArrowDown: 2, KeyS: 2, ArrowUp: 3, KeyW: 3 }; // 한글 입력 상태에서도 되게 자판 위치로 본다
  k.listen(window, "keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || k.paused || !begun) return; const dir = KEY[e.code];
    if (dir !== undefined) { e.preventDefault(); if (!e.repeat || busy < performance.now()) act({ kind: e.shiftKey || mode ? "swap" : "move", dir }); }
    else if (e.code === "Space" && e.target.tagName !== "BUTTON" && e.target.tagName !== "A") { e.preventDefault(); if (!e.repeat) act({ kind: "wait" }); }
    else if (e.key === "Escape" && mode) { mode = false; k.tip(""); sync(); }
  });
  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), tall = new THREE.Box3(), el = S.r.domElement;
  k.listen(el, "pointerdown", (e) => {
    if (!begun) return; const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), camera);
    let near = Infinity, top = null; for (const p of [me, ...pieces.values()]) { const q = p.userData.to; tall.min.set(q.x - .27, 0, q.z - .27); tall.max.set(q.x + .27, 1.05, q.z + .27); if (ray.ray.intersectBox(tall, hit)) { const d = hit.distanceTo(ray.ray.origin); if (d < near) { near = d; top = p; } } } // 말의 윗부분은 뒤 칸 위에 겹쳐 보이므로 말부터 본다
    if (top) hit.copy(top.userData.to); else if (!ray.ray.intersectPlane(floor, hit)) return;
    const x = Math.round(hit.x + (N - 1) / 2), y = Math.round(hit.z + (N - 1) / 2), dx = x - s.x, dy = y - s.y; if (!dx && !dy) return act({ kind: "wait" });
    const dir = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 0 : 1) : dy > 0 ? 2 : 3, foe = inLine(s, dir); act({ kind: mode || (foe && foe.x === x && foe.y === y) ? "swap" : "move", dir });
  });

  // ---------- 카메라와 시작 화면 ----------
  const play = { p: new THREE.Vector3(), l: new THREE.Vector3() }, title = { p: new THREE.Vector3(), l: new THREE.Vector3() }, look = new THREE.Vector3();
  const fit = (ratio) => { const d = Math.max(14.4, 14.2 / ratio); play.p.set(0, d * .735, d * .678); play.l.set(0, ratio < .8 ? -.2 : 0, ratio < .8 ? .4 : .15); title.p.set(ratio < .8 ? .4 : .1, 1.15, ratio < .8 ? 5.6 : 4.1); title.l.set(ratio < .8 ? -.5 : -1.55, ratio < .8 ? .35 : .95, -.6); };
  const resize = () => S.size(fit), ro = new ResizeObserver(() => requestAnimationFrame(() => { resize(); S.comp.render(); })); ro.observe(k.board); k.onStop(() => ro.disconnect());
  const splash = document.createElement("div"); splash.className = "title"; splash.innerHTML = `<h2>한 박자</h2><p>공격 버튼은 없습니다.<br>적이 적을 베게 하세요.</p><button type="button" class="btn">시작</button>`; root.append(splash); root.classList.add("intro");
  const enter = () => { if (begun) return; begun = true; root.classList.remove("intro"); splash.classList.add("off"); setTimeout(() => splash.remove(), 700); el.focus({ preventScroll: true }); k.beep(110, .5, "sawtooth", .05, 1.6); later(500, () => hint()); };
  splash.querySelector("button").addEventListener("click", enter); splash.querySelector("button").focus({ preventScroll: true });
  resize(); begin(); k.tip("");

  let ember = 0;
  k.loop((dt, t) => {
    S.watch(dt, fit); if (slow > 0) { slow -= dt; dt *= .25; } clock += dt; const now = performance.now();
    for (const j of jobs.filter((j) => j.at <= now)) { jobs.splice(jobs.indexOf(j), 1); j.fn(); } if (queue && busy < now && !s.over) { const a = queue; queue = null; act(a); }
    for (const g of [me, ...pieces.values(), ...dying.map((d) => d.g)]) { const u = g.userData; u.mix.update(dt);
      if (u.t < 1) { u.t = Math.min(1, u.t + dt / u.dur); const q = ease(u.t); g.position.lerpVectors(u.from, u.to, q); g.position.y = Math.sin(q * Math.PI) * (u.hop || 0); }
      if (u.next && clock >= u.next.at) { const n = u.next.name; u.next = null; act3(g, n ?? u.idle ?? "Idle", { fade: .16 }); }
      let d = u.turn - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 16); for (const m of u.mats) m.userData.u.flash.value = Math.max(0, m.userData.u.flash.value - dt * 6);
      if (u.aim && u.type === "cannon" && Math.random() < dt * 40) glow.add({ x: g.position.x + Math.sin(g.rotation.y) * .3 + (Math.random() - .5) * .5, y: .4 + Math.random() * .7, z: g.position.z + Math.cos(g.rotation.y) * .3 + (Math.random() - .5) * .5, vx: 0, vy: .5, vz: 0, r: 1.2, gr: .4, b: 2.6, life: .5, size: .09 });
      if (u.fuse && Math.random() < dt * (u.aim ? 60 : 14)) { u.fuse.getWorldPosition(hit); glow.add({ x: hit.x, y: hit.y + .1, z: hit.z, vx: (Math.random() - .5) * 1.4, vy: 1 + Math.random(), vz: (Math.random() - .5) * 1.4, r: 3, gr: 1.5, b: .4, life: .35, size: .06, g: 5 }); } }
    for (const d of [...dying]) { d.t += dt; const v = Math.max(0, (d.t - .55) / .7); d.g.userData.mats.forEach((m) => { m.userData.u.gone.value = v; }); if (v > 1) { scene.remove(d.g); dying.splice(dying.indexOf(d), 1); } }
    for (const m of tiles) { const u = m.material.uniforms; u.t.value = t; u.on.value += (m.userData.want - u.on.value) * Math.min(1, dt * 16); m.visible = u.on.value > .01; }
    for (const m of [GOLD, TEAL, mine.material, FLAME, shaft.material]) m.uniforms.t.value = t % 100; for (const g of ghosts) g.m.uniforms.t.value = t;
    mine.position.x = me.position.x; mine.position.z = me.position.z; mine.visible = begun && !s.over; mine.material.uniforms.c.value.setHex(0x3bf0d8).multiplyScalar(.38);
    flames.forEach((l, i) => { l.intensity = 12 + Math.sin(t * 9 + i * 2) * 1.4 + Math.sin(t * 23 + i * 5) * 1.6; });
    ember += dt * (small ? 7 : 16); while (ember > 1) { ember--; const q = torches[Math.floor(Math.random() * torches.length)]; if (Math.random() < .5) glow.add({ x: q[0] * .97 + (Math.random() - .5) * .2, y: q[1] + .6, z: q[2] + .2, vx: (Math.random() - .5) * .3, vy: .6 + Math.random() * .6, vz: .15, r: 3, gr: 1, b: .2, life: 1.6, size: .045, sway: .3 }); else glow.add({ x: (Math.random() - .5) * 11, y: Math.random() * 3, z: (Math.random() - .5) * 9, vx: .05, vy: .03, vz: .02, r: .55, gr: .62, b: .8, life: 6, size: .035, sway: .08, bright: .6 }); }
    glow.run(dt, t); glow.m.uniforms.px.value = S.r.domElement.height * 1.8;
    for (const f of [...fx]) { f.life -= dt; if (f.life <= 0) { scene.remove(f.o); fx.splice(fx.indexOf(f), 1); } else f.run(1 - f.life / f.max); }
    intro += ((begun ? 0 : 1) - intro) * Math.min(1, dt * 2.4); const q = intro < .001 ? 0 : intro, m = q * q * (3 - 2 * q); camera.position.lerpVectors(play.p, title.p, m); look.lerpVectors(play.l, title.l, m); camera.position.x += Math.sin(t * .25) * .3 * (m + .25); camera.position.y += Math.sin(t * .31) * .08;
    face.intensity = 34 * m; face.target.position.copy(me.position).setY(.75);
    shake = Math.max(0, shake - dt); hurt = Math.max(0, hurt - dt * 1.6); camera.position.x += Math.sin(t * 71) * shake * .35; camera.position.y += Math.cos(t * 57) * shake * .35; camera.lookAt(look);
    S.grade.t.value = t % 10; S.grade.hurt.value = hurt; S.comp.render();
  });
  return { stop: k.stop, enter, act, get state() { return s; }, set state(v) { s = v; }, sync, get busy() { return busy > performance.now(); } };
}
