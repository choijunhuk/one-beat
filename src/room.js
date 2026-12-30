// 던전의 방: 바닥, 벽, 문, 심연, 불빛. 깊이에 따라 색과 소품이 바뀐다
import { THREE, stone, assemble, drop } from "./stage3d.js";
import { N, LAST } from "./rules.js";

export const px = (v) => v - (N - 1) / 2;
export const DOOR_X = [-2, 2], BACK = -5.2;
const C = (h, m = 1) => new THREE.Color(h).multiplyScalar(m);
/** 방의 빛깔. 어느 방도 바탕에 붉은색을 크게 쓰지 않는다. 붉은색은 맞을 칸의 것이다 */
const THEMES = {
  crypt: { name: "납골당", key: 0xbcd0ff, power: 215, sky: 0x86a2ea, land: 0x1c2c50, hemi: 1.15, fog: 0x0a1430, deep: C(0x04091c), hot: C(0x3f7dff, .9), crack: 0, torch: 0xff9d4e, wall: 0x9aa3c4, floor: 0xaeb2c8, banner: "banner_patternB_blue", cool: [.92, .98, 1.12], hot2: [1.06, 1, .94] },
  garden: { name: "물에 잠긴 뜰", key: 0xd8ffe6, power: 205, sky: 0x86d8bc, land: 0x0f3a38, hemi: 1.1, fog: 0x06231f, deep: C(0x021a1b), hot: C(0x2fe0b0, .8), crack: .25, torch: 0xffb45e, wall: 0x92ac9d, floor: 0x9fb0a6, banner: "banner_patternB_blue", cool: [.92, 1.05, 1.02], hot2: [1.04, 1.02, .92] },
  forge: { name: "금 녹이는 방", key: 0xfff0cf, power: 190, sky: 0x9a9a8c, land: 0x4a3608, hemi: 1.1, fog: 0x1a1406, deep: C(0x120c02), hot: C(0xd99a12, 1.05), crack: 1, torch: 0xffc060, wall: 0x9c9788, floor: 0x9aa0a4, banner: "banner_patternB_blue", cool: [.96, .99, 1.02], hot2: [1.03, 1.01, .92] },
  frost: { name: "얼음 창고", key: 0xe8f6ff, power: 225, sky: 0xb6d8f0, land: 0x2a4458, hemi: 1.25, fog: 0x16262f, deep: C(0x06141c), hot: C(0x9fe4ff, .75), crack: .55, torch: 0xffd9a0, wall: 0xb4c4cc, floor: 0xc2ccd2, banner: "banner_patternB_blue", cool: [.95, 1.02, 1.08], hot2: [1.01, 1.01, 1] },
  gate: { name: "문지기의 방", key: 0xfff2dc, power: 215, sky: 0x8f9bb0, land: 0x24303c, hemi: 1.05, fog: 0x0c1218, deep: C(0x04080c), hot: C(0x6f8fae, .7), crack: 0, torch: 0xffb864, wall: 0x9ea4ac, floor: 0xa9adb4, banner: "banner_patternB_blue", cool: [.95, 1, 1.07], hot2: [1.06, 1.02, .93] },
  throne: { name: "왕좌", key: 0xe6d2ff, power: 215, sky: 0xa38ae0, land: 0x3a1a4e, hemi: 1.1, fog: 0x160a26, deep: C(0x0b0418), hot: C(0x8a4dff, 1.1), crack: .5, torch: 0xffb24a, wall: 0xa595b8, floor: 0xb6a8c4, banner: "banner_patternB_blue", cool: [.97, .94, 1.12], hot2: [1.08, 1.01, .9] },
};
export const themeOf = (s) => THEMES[s.looks?.[Math.max(0, s.depth - 1)] ?? "crypt"];

const NOISE2 = "float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+1.), f.x), f.y); } float fb(vec2 p){ return n(p) * .5 + n(p * 2.1 + 3.) * .27 + n(p * 4.3) * .15 + n(p * 8.7) * .08; }";
const PLAIN = "varying vec2 v; varying vec3 w; void main(){ v = uv; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }";
/** 발밑의 심연: 안개, 물, 용암이 모두 같은 셰이더에서 색만 다르다 */
const ABYSS = { transparent: false, uniforms: { t: { value: 0 }, deep: { value: C(0) }, hot: { value: C(0) }, crack: { value: 0 }, fogC: { value: C(0) } }, vertexShader: PLAIN,
  fragmentShader: `varying vec3 w; uniform float t, crack; uniform vec3 deep, hot, fogC; ${NOISE2} void main(){ vec2 p = w.xz * .42; vec2 q = vec2(fb(p + t * .05), fb(p + 5.2 - t * .04)); float a = fb(p * 1.3 + q * 1.9 + t * .03), b = fb(p * 2.9 - q * 1.2);
    float vein = 1. - smoothstep(0., .13, abs(a - .5)), soft = smoothstep(.35, .8, a); vec3 c = deep + hot * mix(soft * .32, vein * vein * (.3 + b), crack) + hot * soft * .1; float d = length(w.xz * vec2(.8, 1.)); c = mix(c, fogC, smoothstep(5.5, 13., d)); gl_FragColor = vec4(c, 1.); }` };
export const FLAME = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } }, vertexShader: "varying vec2 v; varying float id; uniform float t; void main(){ v = uv; id = modelMatrix[3].x * 3.1 + modelMatrix[3].z; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); gl_Position = projectionMatrix * c; }",
  fragmentShader: `varying vec2 v; varying float id; uniform float t; ${NOISE2} void main(){ vec2 p = v; float y = p.y, w = n(vec2(p.x * 3. + id, y * 3. - t * 3.4)) - .5; p.x += w * .42 * y; float b = n(vec2(p.x * 6. + id, y * 5. - t * 5.)), s = 1. - smoothstep(0., .34 * (1. - y) + .04, abs(p.x - .5)), a = s * smoothstep(0., .12, y) * smoothstep(1., .25, y + b * .35); vec3 c = mix(vec3(1.9, .32, .05), vec3(3.6, 1.9, .55), smoothstep(.2, .9, a)); gl_FragColor = vec4(c * a, 1.); }` });
export const fireGeo = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
/** 문 안쪽의 빛 */
const GATE = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, on: { value: 0 }, c: { value: C(c) } }, vertexShader: PLAIN, fragmentShader: `varying vec2 v; uniform float t, on; uniform vec3 c; ${NOISE2} void main(){ vec2 p = v - vec2(.5, .42); float r = length(p * vec2(1.25, 1.)), a = fb(v * vec2(3., 2.) + vec2(0., -t * .35)); gl_FragColor = vec4(c * on * (smoothstep(.62, .0, r) * (.5 + a * 1.5) + smoothstep(.3, 0., r) * 1.2), 1.); }` });

export function makeRoom({ scene, dungeon, extra, small, glow }) {
  const D = assemble(dungeon.scene), X = assemble(extra.scene); D.map.colorSpace = X.map.colorSpace = THREE.SRGBColorSpace; D.map.anisotropy = 4;
  const floorM = stone(new THREE.MeshStandardMaterial({ map: D.map }), { scale: 1.8, bump: .5, stain: .42, wet: .45, moss: .35 }), wallM = stone(new THREE.MeshStandardMaterial({ map: D.map }), { scale: 1.1, bump: .3, stain: .62, wet: .5, moss: .5 }), propM = stone(new THREE.MeshStandardMaterial({ map: D.map }), { scale: 3, bump: .15, stain: .3, wet: .15, moss: .1 }), boneM = stone(new THREE.MeshStandardMaterial({ map: X.map }), { scale: 3, bump: .15, stain: .35, wet: .1, moss: .2 });
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1), key = new THREE.SpotLight(0xffffff, 300, 44, .52, .55, 1.5), under = new THREE.DirectionalLight(0xffffff, .5); key.position.set(-4.4, 12, 5.4); key.castShadow = true; key.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); Object.assign(key.shadow, { bias: -.0004, normalBias: .03, radius: 5 }); key.shadow.camera.near = 4; key.shadow.camera.far = 24; under.position.set(0, -3, -6); scene.add(hemi, key, key.target, under);
  const abyss = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.ShaderMaterial(ABYSS)); abyss.position.y = -3.3; scene.add(abyss);
  const TORCH = [[0, .78, BACK + .28], [-4.35, .78, BACK + .28], [4.35, .78, BACK + .28], [-6.3, .5, 1.2], [6.3, .5, 1.2]];
  const lamps = TORCH.map(([x, y, z]) => { const l = new THREE.PointLight(0xffffff, 12, 8.5, 1.7); l.position.set(x * .95, y + .5, z + .3); scene.add(l); return l; });
  const gates = DOOR_X.map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.75), GATE(0x8fd8ff)); m.position.set(x, .86, BACK + .02); m.userData.want = 0; scene.add(m); return m; }), gateL = new THREE.PointLight(0x8fd8ff, 0, 7, 1.6); gateL.position.set(0, 1, BACK + 1.4); scene.add(gateL);
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 11), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, c: { value: C(0) } }, vertexShader: PLAIN, fragmentShader: `varying vec2 v; uniform float t; uniform vec3 c; ${NOISE2} void main(){ float x = abs(v.x - .5) * 2., b = n(vec2(v.x * 9. + t * .06, 1.)) * n(vec2(v.x * 23. - t * .09, 4.)); gl_FragColor = vec4(c * (1. - smoothstep(.3, 1., x)) * smoothstep(0., .6, v.y) * smoothstep(1., .8, v.y) * (.25 + b * 1.6) * .16, 1.); }` })); shaft.position.set(-1.7, 2.6, -1.6); shaft.rotation.set(-.62, 0, -.34); scene.add(shaft);
  let built = [], fires = [], theme = null, ember = 0;
  const fire = (x, y, z, w, h) => { const o = new THREE.Mesh(fireGeo, FLAME); o.position.set(x, y, z); o.scale.set(w, h, 1); scene.add(o); fires.push(o); };

  /** 방 하나를 새로 짓는다. map은 규칙의 지도 */
  function build(s) {
    const shared = new Set([floorM, wallM, propM, boneM, fireGeo, FLAME]); built.forEach((o) => drop(o, shared)); fires.forEach((o) => scene.remove(o)); built = []; fires = [];
    theme = themeOf(s); const T = theme, rnd = ((a) => () => (a = (a * 16807) % 2147483647) / 2147483647)(4242 + s.depth * 977), e = N / 2, any = (a) => a[Math.floor(rnd() * a.length)], done = (A, m) => { const o = A.build(m); scene.add(o); built.push(o); return o; }, P = D.put, at = (x, y) => { const c = x < 0 || y < 0 || x >= N || y >= N ? "" : s.map[y * (N + 1) + x]; return c === "," ? "o" : c; }, moving = new Set((s.movers ?? []).map((m) => m.y * N + m.x)); // 금 간 칸은 구덩이로 짓고 위에 판을 따로 얹는다
    scene.background = C(T.fog, .55); scene.fog = new THREE.FogExp2(C(T.fog, .8), .03);
    hemi.color.set(T.sky); hemi.groundColor.set(T.land); hemi.intensity = T.hemi; key.color.set(T.key); key.intensity = T.power; under.color.copy(T.hot); under.intensity = .55; lamps.forEach((l) => l.color.set(T.torch)); floorM.color.set(T.floor); wallM.color.set(T.wall); shaft.material.uniforms.c.value.set(T.key); const u = abyss.material.uniforms; u.deep.value.copy(T.deep); u.hot.value.copy(T.hot); u.crack.value = T.crack; u.fogC.value.set(T.fog).multiplyScalar(.45);
    // 바닥
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (at(x, y) === "o") continue; const r = rnd(); P(r < .1 ? "floor_tile_small_broken_A" : r < .18 ? "floor_tile_small_broken_B" : r < .22 && T === THEMES.garden ? "floor_tile_small_weeds_A" : "floor_tile_small", px(x), -.025, px(y), Math.floor(rnd() * 4) * Math.PI / 2, .488); }
    for (let x = -5; x <= 5; x += 2) P(rnd() < .25 ? "floor_tile_large_rocks" : "floor_tile_large", x, -.03, -4, Math.floor(rnd() * 4) * Math.PI / 2, .49);
    done(D, floorM);
    // 옆면과 구덩이 안벽
    for (const y of [-1.02, -2.02, -3.02]) for (let i = 0; i < N; i++) { P("floor_foundation_front", px(i), y, e - .5, 0, .5); P("floor_foundation_front", e - .5, y, px(i), Math.PI / 2, .5); P("floor_foundation_front", -e + .5, y, px(i), -Math.PI / 2, .5); if (Math.abs(px(i)) > 0) P("floor_foundation_front", (i < 3 ? -3.5 - i : .5 + i), y, -3.55, 0, .5); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (at(x, y) === "o") for (const [dx, dy, r] of [[0, -1, 0], [0, 1, Math.PI], [-1, 0, Math.PI / 2], [1, 0, -Math.PI / 2]]) if (at(x + dx, y + dy) !== "o") for (const q of [-1.02, -2.02]) P("floor_foundation_front", px(x) + dx, q, px(y) + dy, r, .5);
    // 뒷벽과 옆벽
    for (let x = -8; x <= 8; x += 2) { P(DOOR_X.includes(x) ? "wall_doorway" : x === 0 ? "wall" : any(["wall", "wall", "wall_cracked", "wall_pillar"]), x, -.03, BACK - .25, 0, .5); P(any(["wall", "wall_cracked", "wall_arched"]), x, 1.97, BACK - .25, 0, .5); if (Math.abs(x) > 5) for (const y of [-2.03]) P("wall", x, y, BACK - .25, 0, .5); }
    for (const q of [-1, 1]) for (let z = -4; z <= 6; z += 2) for (const y of [-3.2, -1.2, .8]) P(y > 0 ? any(["wall", "wall_cracked", "wall_arched"]) : "wall", 7.1 * q, y, z, Math.PI / 2 * -q, .5);
    for (const q of [-1, 1]) for (const [x, z, y, k] of [[5.1, .9, -3.6, .72], [5.6, -2, -3.5, .85], [4.9, 4.4, -4.2, .6]]) P("pillar", x * q, y + rnd() * .3, z, rnd(), k * (.92 + rnd() * .2));
    done(D, wallM);
    // 기둥과 소품
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (at(x, y) === "#" && !moving.has(y * N + x)) { P("column", px(x), 0, px(y), 0, .96, 0, .5); if (T === THEMES.throne || (x + y) % 2) { P("candle_triple", px(x) - .04, 1.14 * .59, px(y), rnd() * 6, .42); fire(px(x) + .02, .9, px(y) + .02, .16, .3); } }
    TORCH.forEach(([x, y, z], i) => { P("torch_mounted", i < 3 ? x : x * 1.075, y - .1, i < 3 ? z - .28 : z, i < 3 ? 0 : x < 0 ? Math.PI / 2 : -Math.PI / 2, .8); fire(i < 3 ? x : x * 1.03, y + .22, i < 3 ? z + .02 : z, .46, .86); });
    for (const x of T === THEMES.crypt || T === THEMES.throne ? [-3.2, 3.2, -.95, .95] : [-3.2, 3.2]) P(T.banner, x, .75, BACK - .02, 0, .5);
    const kits = { frost: [["crates_stacked", -5, -4.3, .5, .45], ["barrel_large", 4.9, -4.3, .3, .45], ["rubble_half", 3.9, -4.7, .2, .28]], gate: [["torch_lit", -4.6, -3.9, 0, .6], ["torch_lit", 4.6, -3.9, 0, .6], ["shelf_small_candles", -5.6, -4.7, 0, .5], ["sword_shield", 5.6, -4.8, 0, .5]], crypt: [["candle_triple", -4.9, -3.6, .3, .6], ["rubble_half", 3.6, -4.7, .2, .3], ["barrel_small", 5.4, -4.3, 1, .5]], garden: [["barrel_large", -5, -4.3, .3, .45], ["barrel_small", -4.1, -4.6, 1, .5], ["crates_stacked", 5, -4.2, -.5, .45]], forge: [["crates_stacked", -5, -4.3, .5, .45], ["barrel_small_stack", 4.8, -4.3, -.4, .5], ["box_stacked", 5.7, -3.9, .8, .3]], throne: [["chest_gold", -4.9, -4.2, .5, .5], ["coin_stack_large", -4, -4.4, 0, .5], ["coin_stack_medium", -5.4, -3.5, 1, .5], ["chest_gold", 4.9, -4.2, -.5, .5], ["coin_stack_large", 4, -4.3, 2, .5], ["coin_stack_large", 5.5, -3.6, 1, .45]] };
    for (const [n, x, z, r, k] of kits[Object.keys(THEMES).find((q) => THEMES[q] === T)]) P(n, x, 0, z, r, k); done(D, propM);
    if (T === THEMES.crypt || T === THEMES.throne) { for (const [n, x, z, r, k] of T === THEMES.crypt ? [["coffin_decorated", 4.7, -4, -.5, .5], ["gravestone", -4.2, -4.5, .1, .55], ["gravestone", -5.4, -4.4, -.2, .5], ["bone_A", -4.6, -3.7, 1, .5], ["skull_candle", 3.75, -3.7, -.3, .4]] : [["skull_candle", -3.6, -3.5, .3, .42], ["skull_candle", 3.6, -3.5, -.3, .42]]) X.put(n, x, .03, z, r, k); done(X, boneM); }
  }
  // ---------- 움직이는 방: 떨어지는 판, 메우는 돌, 미끄러지는 기둥 ----------
  const loose = new Map(), posts = [], geo = {}, single = (n) => geo[n] ??= D.parts[n].clone().scale(.488, .488, .488), post = () => geo.post ??= D.parts.column.clone().scale(.96, .96 * .5, .96), rail = new THREE.MeshStandardMaterial({ color: 0x2a2f3a, roughness: .5, metalness: .5 }), crackT = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.strokeStyle = "#05070c"; g.lineCap = "round"; const r = ((a) => () => (a = (a * 16807) % 2147483647) / 2147483647)(77); for (let i = 0; i < 7; i++) { let x = 64 + (r() - .5) * 20, y = 64 + (r() - .5) * 20, d = i / 7 * 6.28 + r() * .6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { d += (r() - .5) * 1.1; x += Math.cos(d) * 15; y += Math.sin(d) * 15; g.lineWidth = 5 - k * .8; g.lineTo(x, y); g.stroke(); g.beginPath(); g.moveTo(x, y); } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); })(), flat = new THREE.PlaneGeometry(.96, .96).rotateX(-Math.PI / 2);
  function slab(x, y, worn) { const g = new THREE.Group(), m = new THREE.Mesh(single(worn ? "floor_tile_small_broken_A" : "floor_tile_small"), floorM); m.castShadow = m.receiveShadow = true; m.position.y = -.025; g.add(m); if (worn) { const c = new THREE.Mesh(flat, crackT); c.position.y = .018; c.renderOrder = 1; g.add(c); } g.position.set(px(x), 0, px(y)); scene.add(g); const o = { g, x, y, v: 0, fall: false, rise: 1, spin: Math.random() - .5 }; loose.set(y * N + x, o); return o; }
  function unload() { for (const o of [...loose.values(), ...gone]) scene.remove(o.g); loose.clear(); gone.length = 0; for (const p of posts) scene.remove(p.m); for (const r of rails) { scene.remove(r); r.geometry.dispose(); } posts.length = rails.length = 0; }
  const gone = [], rails = [];
  function fit(s) { unload(); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (s.map[y * (N + 1) + x] === ",") slab(x, y, true);
    for (const m of s.movers ?? []) { const p = new THREE.Mesh(post(), wallM); p.castShadow = p.receiveShadow = true; p.position.set(px(m.x), 0, px(m.y)); scene.add(p); posts.push({ m: p, x: m.x, y: m.y, from: p.position.clone(), to: p.position.clone(), t: 1 }); for (const k of [-.16, .16]) { const r = new THREE.Mesh(new THREE.BoxGeometry(m.dx ? N : .05, .02, m.dx ? .05 : N), rail); r.position.set(m.dx ? 0 : px(m.x) + k, .012, m.dx ? px(m.y) + k : 0); r.receiveShadow = true; scene.add(r); rails.push(r); } } }
  return {
    build(s) { build(s); fit(s); }, D, X,
    /** 금 간 판이 떨어진다 */
    drop(x, y) { const o = loose.get(y * N + x); if (!o) return; loose.delete(y * N + x); o.fall = true; gone.push(o); },
    /** 구덩이를 돌판이 메운다 */
    fill(x, y) { slab(x, y, false).rise = 0; },
    slide(list) { for (const [x, y, a, b] of list) { const p = posts.find((q) => q.x === x && q.y === y); if (!p) continue; p.x = a; p.y = b; p.from.copy(p.m.position); p.to.set(px(a), 0, px(b)); p.t = 0; } }, get theme() { return theme; }, gates, key,
    open(list) { gates.forEach((g, i) => { g.userData.want = list?.[i] ? 1 : 0; if (list?.[i]) g.material.uniforms.c.value.set(list[i]); }); if (list) gateL.color.set(list[0]); },
    run(dt, t) {
      for (const p of posts) if (p.t < 1) { p.t = Math.min(1, p.t + dt / .16); p.m.position.lerpVectors(p.from, p.to, p.t * p.t); p.m.position.y = p.t < 1 ? .03 : 0; }
      for (const o of loose.values()) if (o.rise < 1) { o.rise = Math.min(1, o.rise + dt / .22); o.g.position.y = ((1 - o.rise) ** 2) * -1.4; }
      for (const o of [...gone]) { o.v += 16 * dt; o.g.position.y -= o.v * dt; o.g.rotation.x += o.spin * dt * 5; o.g.rotation.z += o.spin * dt * 4; if (o.g.position.y < -4) { scene.remove(o.g); gone.splice(gone.indexOf(o), 1); } }
      for (const m of [abyss.material, FLAME, shaft.material]) m.uniforms.t.value = t % 1000; let on = 0;
      for (const g of gates) { const u = g.material.uniforms; u.t.value = t; u.on.value += (g.userData.want - u.on.value) * Math.min(1, dt * 4); on += u.on.value; g.visible = u.on.value > .01; } gateL.intensity = on * 7;
      lamps.forEach((l, i) => { l.intensity = 11 + Math.sin(t * 9 + i * 2) * 1.2 + Math.sin(t * 23 + i * 5) * 1.4; });
      ember += dt * (small ? 8 : 20); while (ember > 1) { ember--; const h = theme.hot, r = Math.random(); if (r < .35) { const q = TORCH[Math.floor(Math.random() * TORCH.length)]; glow.add({ x: q[0] + (Math.random() - .5) * .2, y: q[1] + .7, z: q[2] + .1, vx: (Math.random() - .5) * .3, vy: .6 + Math.random() * .6, vz: .1, r: 3, gr: 1, b: .2, life: 1.6, size: .045, sway: .3 }); } else { const q = Math.random() < .5 ? -1 : 1; glow.add({ x: q * (3.3 + Math.random() * 3), y: -3, z: Math.random() * 9 - 4, vx: 0, vy: .5 + Math.random() * .7, vz: 0, r: h.r * 1.6 + .1, gr: h.g * 1.6 + .1, b: h.b * 1.6 + .1, life: 5, size: .05 + Math.random() * .04, sway: .35, bright: .9, drag: 0 }); } }
    },
  };
}
