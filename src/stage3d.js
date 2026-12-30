// 무대: 조명, 후처리, 돌 질감, 입자. 게임 규칙은 모른다
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export { THREE };

export const load = (() => { const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); return (name) => l.loadAsync(new URL(`../assets/models/${name}.glb`, import.meta.url).href); })();

const NOISE = `
float h3(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i), h3(i+vec3(1,0,0)), f.x), mix(h3(i+vec3(0,1,0)), h3(i+vec3(1,1,0)), f.x), f.y), mix(mix(h3(i+vec3(0,0,1)), h3(i+vec3(1,0,1)), f.x), mix(h3(i+vec3(0,1,1)), h3(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ return n3(p)*.5 + n3(p*2.1)*.25 + n3(p*4.3)*.15 + n3(p*9.1)*.1; }`;

/** 단색 모델에 돌의 얼룩, 젖은 자리, 잔 요철을 입힌다. 요철은 화면 미분으로 구해 잡음을 한 번만 계산한다 */
export function stone(mat, { scale = 1.6, bump = .3, stain = .5, wet = .35, moss = .4 } = {}) {
  mat.roughness = .88; mat.metalness = 0;
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW;${NOISE}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float g0 = fbm(vW * ${scale.toFixed(2)}), g1 = n3(vW * ${(scale * 11).toFixed(2)} + 7.) * .6 + n3(vW * ${(scale * 23).toFixed(2)}) * .4, g2 = n3(vW * .9 + 11.);
        diffuseColor.rgb *= mix(1., .5 + g0 * 1.05, ${stain.toFixed(2)}) * (.92 + g1 * .16);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.7, .88, .72), smoothstep(.5, .75, g2) * ${moss.toFixed(2)});`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor - smoothstep(.45, .7, g2) * ${wet.toFixed(2)} + (g1 - .5) * .25, .3, 1.);`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { vec3 X = dFdx(vViewPosition), Y = dFdy(vViewPosition), a = cross(Y, normal), b = cross(normal, X); float d = dot(X, a), H = (g0 * 1.6 + g1 * .5) * ${(bump * .05).toFixed(4)}; vec3 gr = sign(d) * (dFdx(H) * a + dFdy(H) * b); normal = normalize(abs(d) * normal + clamp(gr, -abs(d) * .7, abs(d) * .7)); }`);
  };
  mat.customProgramCacheKey = () => `stone${scale},${bump},${stain},${wet},${moss}`; return mat;
}
/** 인물 재질: 어두운 곳에서도 윤곽이 살도록 가장자리에 빛을 두른다 */
export function rim(src, color = 0x7fa8ff, power = .55) {
  const m = src.clone(); m.roughness = .72; m.metalness = 0; const u = { rimC: { value: new THREE.Color(color) }, rimP: { value: power }, flash: { value: 0 }, gone: { value: 0 } };
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform vec3 rimC; uniform float rimP, flash, gone; varying vec3 vL;${NOISE}`)
      .replace("#include <map_fragment>", "#include <map_fragment>\nfloat burn = n3(vL * 9.) - gone * 1.15; if (gone > 0. && burn < 0.) discard; diffuseColor.rgb *= .84 + .3 * n3(vL * vec3(30., 26., 30.)) * (.6 + .4 * n3(vL * 7.));")
      .replace("#include <opaque_fragment>", `float fr = pow(1. - max(0., dot(normalize(vViewPosition), normal)), 2.6); outgoingLight += rimC * fr * rimP; outgoingLight = mix(outgoingLight, vec3(1.5, 1.35, 1.25), flash); if (gone > 0.) outgoingLight += vec3(4., 1.3, .3) * smoothstep(.09, 0., burn);\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => "rim"; m.userData.u = u; return m;
}

const plain = (g) => { const o = new THREE.BufferGeometry(); for (const n of ["position", "normal", "uv"]) { const a = g.attributes[n]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); o.setAttribute(n, new THREE.BufferAttribute(f, a.itemSize)); } if (g.index) o.setIndex(Array.from(g.index.array)); return o.index ? o.toNonIndexed() : o; };
/** 부품을 늘어놓고 한 덩어리로 합쳐 한 번에 그린다 */
export function assemble(kitScene) {
  const parts = {}, list = []; kitScene.updateMatrixWorld(true); let map;
  kitScene.traverse((o) => { if (!o.name.startsWith("part")) return; const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), gs = []; o.traverse((m) => { if (!m.isMesh) return; map ??= m.material.map; gs.push(plain(m.geometry).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); }); parts[o.name.replace(/^part:?/, "")] = mergeGeometries(gs); });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  return {
    parts, get map() { return map; },
    put(name, x, y, z, turn = 0, size = .5, tilt = 0, high = 1) { const g = parts[name]; if (!g) throw new Error("부품 없음: " + name); list.push(g.clone().applyMatrix4(M.compose(new THREE.Vector3(x, y, z), Q.setFromEuler(E.set(tilt, turn, 0)), new THREE.Vector3(size, size * high, size)))); },
    build(mat) { const m = new THREE.Mesh(mergeGeometries(list), mat); list.length = 0; m.castShadow = m.receiveShadow = true; return m; },
  };
}

const GRADE = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, hurt: { value: 0 }, dim: { value: 0 }, punch: { value: 0 }, cool: { value: new THREE.Color(.94, .98, 1.08) }, hot: { value: new THREE.Color(1.06, 1, .94) } }, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float t, hurt, dim, punch; uniform vec3 cool, hot; varying vec2 v;
  void main(){ vec2 c = v - .5; float r = dot(c, c); vec2 o = c * (r * (.004 + hurt * .035) + punch * .006); vec3 k = vec3(texture2D(tDiffuse, v + o).r, texture2D(tDiffuse, v).g, texture2D(tDiffuse, v - o).b);
    float l = dot(k, vec3(.299, .587, .114)); k = mix(vec3(l), k, 1.1); k *= mix(cool, hot, smoothstep(.05, .6, l)); k = mix(k, k * k * (3. - 2. * k), .32);
    k *= 1. - smoothstep(.2, .7, r) * .55; k = mix(k, k * vec3(1.25, .3, .25) + vec3(.1, 0., 0.), hurt * smoothstep(.04, .4, r)); k *= 1. - dim;
    k += (fract(sin(dot(v * 917. + t, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016; gl_FragColor = vec4(k, 1.); }` };

/** 장면에서 빼고, 이 물건만 쓰던 그래픽 메모리를 돌려준다. keep에 든 것은 함께 쓰는 것이라 남긴다 */
export function drop(o, keep) {
  o.removeFromParent(); o.traverse((m) => { if (m.geometry && !keep?.has(m.geometry)) m.geometry.dispose(); for (const q of m.material ? [m.material].flat() : []) if (!keep?.has(q)) q.dispose(); m.skeleton?.dispose(); if (m.isInstancedMesh) m.dispose(); });
}
/** 잠깐 번쩍이는 빛. 빛의 개수가 바뀌면 셰이더를 모두 다시 만들어야 해서, 정해진 개수를 돌려 쓴다 */
export function flashes(scene, n = 2) {
  const list = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xffffff, 0, 9, 1.5); scene.add(l); return { l, t: 0, life: 1, power: 0 }; });
  return { at(x, y, z, color, power, life) { const q = list.reduce((a, b) => a.t <= b.t ? a : b); q.l.position.set(x, y, z); q.l.color.set(color); q.power = power; q.t = q.life = life; }, run(dt) { for (const q of list) { q.t = Math.max(0, q.t - dt); q.l.intensity = q.power * (q.t / q.life) ** 2; } } };
}

export function makeStage(holder, { low = false, label = '' } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.25; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; Object.assign(r.domElement, { tabIndex: 0 }); r.domElement.setAttribute('role', 'application'); r.domElement.setAttribute('aria-label', label); holder.append(r.domElement);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .5, 90);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: low ? 2 : 4 }), comp = new EffectComposer(r, rt);
  comp.addPass(new RenderPass(scene, camera)); const ao = new GTAOPass(scene, camera, 4, 4); ao.blendIntensity = .9; ao.updateGtaoMaterial({ radius: .45, distanceExponent: 1.4, thickness: 1, scale: 1.1, samples: 12, screenSpaceRadius: false }); ao.enabled = !low; comp.addPass(ao);
  ao.overrideVisibility = function () { this.scene.traverse((o) => { this._visibilityCache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.material?.blending === THREE.AdditiveBlending || o.userData.noAO) o.visible = false; }); }; // 빛무리와 불꽃은 그늘 계산에서 뺀다
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .42, .6, .86); comp.addPass(bloom); const grade = new ShaderPass(GRADE); comp.addPass(new OutputPass()); comp.addPass(grade);
  let pr = Math.min(devicePixelRatio || 1, low ? 1.4 : 1.75), n = 0, spent = 0, fixed = /[?&](q=high|bench)/.test(location.search);
  const size = (fit) => { const w = holder.clientWidth, h = holder.clientHeight; if (!w || !h) return; r.setPixelRatio(pr); r.setSize(w, h, false); comp.setPixelRatio(pr); comp.setSize(w, h); camera.aspect = w / h; fit?.(w / h); camera.updateProjectionMatrix(); };
  return { r, scene, camera, comp, bloom, ao, grade: grade.uniforms, size,
    /** 느린 기기에서는 그림자 다듬기를 끄고 해상도를 낮춘다 */
    watch(dt, fit) { if (fixed) return; spent += dt; if (++n < 70) return; const a = spent / n; n = spent = 0; if (a < .024) return; if (ao.enabled) ao.enabled = false; else if (pr > .8) pr *= .8; else return; size(fit); },
    dispose() { comp.dispose(); r.dispose(); } };
}

/** 불씨, 먼지, 파편을 한꺼번에 그리는 입자 */
export function sparks(scene, max = 900) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), siz = new Float32Array(max), P = [], g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("c", new THREE.BufferAttribute(col, 4)); g.setAttribute("s", new THREE.BufferAttribute(siz, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 } }, vertexShader: "attribute vec4 c; attribute float s; varying vec4 k; uniform float px; void main(){ k = c; vec4 p = modelViewMatrix * vec4(position, 1.); gl_PointSize = s * px / -p.z; gl_Position = projectionMatrix * p; }", fragmentShader: "varying vec4 k; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d); gl_FragColor = vec4(k.rgb * k.a * (a * a + smoothstep(.35, 0., d)), 1.); }" });
  const o = new THREE.Points(g, m); o.frustumCulled = false; scene.add(o);
  return { o, m, add(q) { if (P.length >= max) P.shift(); P.push({ g: 0, drag: 1, size: .1, life: 1, sway: 0, ...q, age: 0 }); },
    run(dt, t) { let i = 0; for (let j = P.length - 1; j >= 0; j--) { const p = P[j]; p.age += dt; if (p.age >= p.life) { P.splice(j, 1); continue; } p.vy -= p.g * dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= p.g ? 1 : k; p.vz *= k; p.x += (p.vx + Math.sin(t * 2 + j) * p.sway) * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.floor !== undefined && p.y < p.floor) { p.y = p.floor; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } }
      for (const p of P) { const a = p.age / p.life, f = Math.min(1, a * 8) * (1 - a); pos.set([p.x, p.y, p.z], i * 3); col.set([p.r, p.gr, p.b, f * (p.bright ?? 1)], i * 4); siz[i] = p.size * (p.grow ? 1 + a * p.grow : 1); i++; }
      g.setDrawRange(0, i); for (const n of ["position", "c", "s"]) g.attributes[n].needsUpdate = true; } };
}
