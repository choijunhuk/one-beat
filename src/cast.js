// 인물: 몸, 무기, 동작. 죽은 인물은 버리지 않고 다음에 다시 쓴다
import { THREE, stone, rim } from "./stage3d.js";
import { FLAME, fireGeo } from "./room.js";
import { ease } from "./kit.js";
import { clone as cloneSkin } from "three/addons/utils/SkeletonUtils.js";

/** 이름과 하는 일. wind는 칼을 치켜든 채 멈추는 순간(초) */
export const FOE = {
  spear: { name: "창병", what: "앞으로 두 칸을 찌릅니다", file: "spear", rest: "2H_Melee_Idle", hit: "2H_Melee_Attack_Stab", wind: .32, rim: 0x6f8dff },
  cannon: { name: "해골 마법사", what: "한 줄 전체를 쏩니다", file: "mage", rest: "Idle", hit: "Spellcast_Shoot", wind: .42, rim: 0xa57bff },
  axe: { name: "도끼병", what: "앞의 세 칸을 휩씁니다", file: "axe", rest: "Idle_Combat", hit: "Dualwield_Melee_Attack_Slice", wind: .34, rim: 0x8fe08a },
  bomb: { name: "화약병", what: "붙으면 터져 둘레를 모두 날립니다", file: "bomber", rest: "Idle", hit: "Taunt", wind: .5, rim: 0xff9a4a },
  ram: { name: "방패병", what: "부딪힐 때까지 달립니다. 구덩이에 빠집니다", file: "brute", rest: "Idle_Combat", hit: "Block_Attack", wind: .2, rim: 0x6fc8ff },
  hex: { name: "호박 주술사", what: "내가 선 칸과 대각선 네 칸을 저주합니다", file: "bomber", rest: "Idle_B", hit: "Spellcast_Raise", wind: .55, rim: 0xffa23a },
  leap: { name: "도약병", what: "내가 선 칸으로 뛰어 그 칸과 양옆을 찍습니다", file: "spear", rest: "Idle_Combat", hit: "Dualwield_Melee_Attack_Slice", wind: .3, rim: 0x3fe0d0, tone: 0x9fe8dc },
  drum: { name: "북잡이", what: "북을 치면 쉬던 적까지 모두 한꺼번에 겨눕니다", file: "bomber", rest: "Idle_B", hit: "Spellcast_Raise", wind: .5, rim: 0xffe08a, tone: 0xffe9b8 },
  twin0: { name: "문지기 형", what: "제 줄을 가로로 모두 벱니다. 다른 적의 공격에만 다칩니다", file: "brute", rest: "2H_Melee_Idle", hit: "Dualwield_Melee_Attack_Slice", wind: .36, rim: 0xffd27a, tone: 0xffe2a8 },
  twin1: { name: "문지기 아우", what: "제 줄을 세로로 모두 벱니다. 다른 적의 공격에만 다칩니다", file: "brute", rest: "2H_Melee_Idle", hit: "Dualwield_Melee_Attack_Slice", wind: .36, rim: 0x8fd4ff, tone: 0xa9d8ff },
  king: { name: "해골 왕", what: "십자와 대각선을 번갈아 벱니다", file: "brute", rest: "2H_Melee_Idle", hit: "Dualwield_Melee_Attack_Slice", wind: .36, rim: 0xffc24a },
};
const HOT = 0xff2a3f, SIZE = { me: .5, spear: .5, cannon: .5, axe: .47, bomb: .5, ram: .55, hex: .5, leap: .47, drum: .46, twin0: .68, twin1: .58, king: .74, doll: .48 };
/** 규칙의 적을 인물 이름으로 */
export const kindOf = (e) => e.type === "twin" ? `twin${e.axis}` : e.type;

export function makeCast({ scene, files, arms, moves, extra, dungeonMap, barrelGeo }) {
  const clips = Object.fromEntries(moves.animations.map((c) => [c.name, c])), kit = {}; for (const k of [arms, extra]) k.scene.traverse((o) => { if (o.name.startsWith("part")) kit[o.name.replace(/^part:?/, "")] = o; });
  const wood = stone(new THREE.MeshStandardMaterial({ color: 0x6b4630 }), { scale: 5, bump: .2 }), steel = new THREE.MeshStandardMaterial({ color: 0xdfe6f2, roughness: .28, metalness: .75, emissive: 0x223048 }), gold = new THREE.MeshStandardMaterial({ color: 0xffc34d, roughness: .25, metalness: .8, emissive: 0x8a4a08, emissiveIntensity: .8 }), keg = new THREE.MeshStandardMaterial({ map: dungeonMap, color: 0xff9d7d, roughness: .8 }), hide = new THREE.MeshStandardMaterial({ color: 0xf2dcae, roughness: .7 }), fixed = new Set([wood, steel, gold, keg, hide, FLAME]);
  const pole = new THREE.CylinderGeometry(.035, .04, 3.1, 8), tip = new THREE.ConeGeometry(.15, .7, 4), collar = new THREE.CylinderGeometry(.09, .09, .1, 8), band = new THREE.CylinderGeometry(.42, .38, .2, 20, 1, true), spike = new THREE.ConeGeometry(.1, .3, 4), gem = new THREE.OctahedronGeometry(.09); gold.side = THREE.DoubleSide;
  const free = {}, live = new Set();

  function make(type) {
    const g = new THREE.Group(), body = cloneSkin(files[type === "me" || type === "doll" ? "thief" : FOE[type].file].scene), mats = [], u = g.userData; body.scale.setScalar(SIZE[type]); g.add(body);
    const bone = (n) => body.getObjectByName(n) ?? body.getObjectByName(n.replace(".", "")), give = (slot, o) => { bone(slot)?.add(o); return o; }, prop = (n) => { const o = kit[n].clone(); o.position.set(0, 0, 0); return o; };
    if (type === "spear") { const p = new THREE.Group(), a = new THREE.Mesh(pole, wood), b = new THREE.Mesh(tip, steel), c = new THREE.Mesh(collar, steel); a.position.y = .55; b.position.y = 2.42; c.position.y = 2.08; p.add(a, b, c); give("handslot.r", p); }
    if (type === "cannon") give("handslot.r", prop("Skeleton_Staff"));
    if (type === "ram") { give("handslot.l", prop("Skeleton_Shield_Large_A")); give("handslot.r", prop("Skeleton_Blade")); }
    if (type === "leap") { give("handslot.r", prop("Skeleton_Axe")); give("handslot.l", prop("Skeleton_Axe")); }
    if (type === "drum") { for (const h of ["handslot.r", "handslot.l"]) { const p = new THREE.Mesh(pole, wood); p.scale.set(1, .28, 1); p.position.y = .3; give(h, p); } const b = new THREE.Mesh(barrelGeo, keg); b.scale.set(1.15, .62, 1.15); b.position.set(0, .52, .78); body.add(b); const top = new THREE.Mesh(new THREE.CylinderGeometry(.46, .46, .05, 20), hide); top.position.set(0, 1.16, .78); body.add(top); }
    if (type === "twin0" || type === "twin1") { const w = give("handslot.r", prop("sword_2handed_color")); w.scale.setScalar(1.05); if (type === "twin0") { const r = new THREE.Mesh(band, gold); r.position.y = 1.1; give("head", r); } }
    if (type === "king") {
      const w = give("handslot.r", prop("sword_2handed_color")); w.scale.setScalar(1.15); const crown = new THREE.Group(), ring = new THREE.Mesh(band, gold); crown.add(ring);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, s = new THREE.Mesh(spike, gold), j = new THREE.Mesh(gem, steel); s.position.set(Math.cos(a) * .4, .22, Math.sin(a) * .4); j.position.set(Math.cos(a) * .42, .02, Math.sin(a) * .42); crown.add(s, j); } crown.position.set(0, 1.18, 0); crown.rotation.x = -.08; give("head", crown);
    }
    if (type === "hex") { body.traverse((o) => { if (o.isMesh && /head|eye|jaw/i.test(o.name)) o.visible = false; }); const p = give("head", prop("pumpkin_orange_jackolantern")); p.scale.setScalar(.92); p.position.y = -.08; give("handslot.r", prop("Skeleton_Staff")); u.lantern = p; }
    if (type === "bomb") { const b = new THREE.Mesh(barrelGeo, keg); b.scale.setScalar(.92); b.position.set(0, 1.05, -.12); give("head", b); const f = new THREE.Mesh(fireGeo, FLAME); f.position.set(0, 2.02, -.12); f.scale.set(.35, .7, 1); b.parent?.add(f); u.fuse = f; }
    body.traverse((o) => {
      if (!o.isMesh || o.material === FLAME) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (fixed.has(o.material)) return;
      o.material = rim(o.material, type === "me" ? 0x37e8d2 : type === "doll" ? 0xffd98a : FOE[type].rim, .5); if (type === "doll") o.material.color.set(0xc79a5a); else if (FOE[type]?.tone) o.material.color.set(FOE[type].tone); if (/Eyes/i.test(o.name)) { o.material.emissive = new THREE.Color(0x58b7ff); o.material.emissiveIntensity = 3; o.material.userData.eye = true; }
      if (u.lantern && o.parent === u.lantern || o === u.lantern) { o.material.emissive = new THREE.Color(0xff7a1a); o.material.emissiveIntensity = .22; } mats.push(o.material);
    });
    Object.assign(u, { type, body, mats, mix: new THREE.AnimationMixer(body), from: new THREE.Vector3(), to: new THREE.Vector3(), push: new THREE.Vector3() }); return g;
  }
  function person(type) {
    const g = free[type]?.pop() ?? make(type), u = g.userData; Object.assign(u, { t: 1, dur: .22, hop: 0, turn: 0, now: null, next: null, hold: 0, aim: false, dead: false, flat: 0, spin: 0, idle: type === "me" || type === "doll" ? "Idle" : FOE[type].rest }); u.push.set(0, 0, 0); g.rotation.set(0, 0, 0); u.mix.stopAllAction(); u.mix.timeScale = 1; u.body.rotation.set(0, 0, 0); u.body.position.set(0, 0, 0); u.body.scale.setScalar(SIZE[type]); if (u.fuse) u.fuse.visible = true;
    u.mats.forEach((m) => { m.userData.u.gone.value = 0; m.userData.u.flash.value = 0; }); g.visible = true; scene.add(g); live.add(g); return g;
  }
  const release = (g) => { if (!live.delete(g)) return; g.removeFromParent(); (free[g.userData.type] ??= []).push(g); };
  /** 동작을 이어 붙인다. once면 한 번 하고 back으로 돌아가고, hold면 그 순간에 멈춰 선다 */
  function play(g, name, { once = false, speed = 1, fade = .12, back, at = 0, hold = 0 } = {}) {
    const u = g.userData, a = u.mix.clipAction(clips[name]); if (!once && !hold && u.now === a && !u.hold) return;
    a.reset(); a.time = at; a.setEffectiveTimeScale(speed).setEffectiveWeight(1); a.setLoop(once || hold ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = true; if (u.now && u.now !== a) a.crossFadeFrom(u.now, fade, false); a.play(); u.now = a; u.hold = hold; u.next = once && back !== undefined ? { in: (clips[name].duration - at) / speed - .1, name: back } : null;
  }
  const put = (g, x, z) => { const u = g.userData; g.position.set(x, 0, z); u.to.copy(g.position); u.from.copy(g.position); u.t = 1; };
  const go = (g, x, z, hop = 0, dur = .22) => { const u = g.userData; u.from.copy(g.position).setY(0); u.to.set(x, 0, z); u.t = 0; u.hop = hop; u.dur = dur; };
  const flash = (g, v) => g.userData.mats.forEach((m) => { m.userData.u.flash.value = v; });
  /** 겨누는 동안 붉게, 쉬는 동안 어둡게 */
  function tint(g, aim, tired) { const u = g.userData, c = FOE[u.type]; if (!c) return; u.aim = aim; for (const m of u.mats) { m.userData.u.rimC.value.setHex(aim ? HOT : c.rim); m.userData.u.rimP.value = aim ? 1.7 : tired ? .25 : .6; if (m.userData.eye) m.emissive.setHex(aim ? 0xff2a1f : 0x58b7ff); } if (u.lantern) u.lantern.traverse((o) => { if (o.material) o.material.emissiveIntensity = aim ? .9 : .22; }); }
  /** 쳐서 날려 보낸다. (dx, dz)는 맞은 방향 */
  function fell(g, dx, dz, pit) { const u = g.userData; u.dead = true; u.next = null; u.hold = 0; u.age = 0; u.pit = pit; if (u.fuse) u.fuse.visible = false; play(g, pit ? "Hit_A" : "Death_C_Skeletons", { once: true, speed: 1.5, fade: .04 }); flash(g, 1); u.push.set(dx * 4.6, pit ? .4 : 2.7, dz * 4.6); u.spin = pit ? 0 : (Math.random() < .5 ? -1 : 1) * 3; }
  /** 기둥에 깔린다 */
  const crush = (g) => { const u = g.userData; Object.assign(u, { dead: true, next: null, hold: 0, age: .25, pit: false, flat: 1, spin: 0 }); if (u.fuse) u.fuse.visible = false; u.push.set(0, 0, 0); flash(g, 1); };

  function run(dt, t) {
    for (const g of live) {
      const u = g.userData; u.mix.update(dt);
      if (u.hold && u.now.time >= u.hold) { u.now.timeScale = 0; u.body.position.x = Math.sin(t * 60 + u.hold * 90) * .008; } else u.body.position.x = 0;
      if (u.t < 1) { u.t = Math.min(1, u.t + dt / u.dur); const q = ease(u.t); g.position.lerpVectors(u.from, u.to, q); g.position.y = Math.sin(q * Math.PI) * (u.hop || 0); const k = Math.sin(u.t * Math.PI) * (u.hop ? .12 : 0), b = SIZE[u.type]; u.body.scale.set(b * (1 - k * .5), b * (1 + k), b * (1 - k * .5)); }
      if (u.next && (u.next.in -= dt) <= 0) { const n = u.next.name; u.next = null; play(g, n ?? u.idle, { fade: .16 }); }
      if (!u.dead) { let d = u.turn - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 18); }
      else { u.age += dt; if (u.flat) { const b = SIZE[u.type]; u.flat = Math.max(.08, u.flat - dt * 9); u.body.scale.set(b * 1.35, b * u.flat, b * 1.35); } else if (u.spin) g.rotation.y += u.spin * dt * Math.max(0, 1 - u.age); g.position.addScaledVector(u.push, dt); u.push.y -= 12 * dt; const off = Math.abs(g.position.x) > 3.15 || g.position.z > 3.15; if (!u.pit && !off && g.position.y < 0) { // 판 밖으로 날아가면 심연으로 떨어진다
        g.position.y = 0; u.push.y *= -.3; u.push.x *= .5; u.push.z *= .5; } if (u.pit) g.rotation.x += dt * 5; const v = Math.max(0, (u.age - (u.pit ? .8 : .3)) / .5); u.mats.forEach((m) => { m.userData.u.gone.value = v; }); if (v > 1) { g.rotation.x = 0; release(g); } }
      for (const m of u.mats) m.userData.u.flash.value = Math.max(0, m.userData.u.flash.value - dt * 7);
    }
  }
  return { person, release, play, put, go, flash, tint, fell, crush, run, live, clips };
}
