// 인물 하나를 한 번에 그리게 합친다. 몸의 조각, 손에 든 것, 머리에 쓴 것이 모두 뼈를 따라 움직이는 그물 하나가 된다.
// 재질마다 달랐던 색, 거칠기, 빛은 꼭짓점에 적어 두고, 그림은 셋까지 함께 읽는다
import { THREE, rim } from "./stage3d.js";

const white = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; })();
const shapes = new Map(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), V = new THREE.Vector3(), NM = new THREE.Matrix3();

/** 합친 인물의 재질. 가장자리 빛과 사라지기는 rim 그대로 쓰고, 눈과 등불의 빛만 따로 바꾼다 */
function skin(maps, both, color) {
  const src = new THREE.MeshStandardMaterial({ side: both ? THREE.DoubleSide : THREE.FrontSide }), m = rim(src, color, .5), u = m.userData.u, base = m.onBeforeCompile; src.dispose(); Object.assign(u, { eyeC: { value: new THREE.Color(0x58b7ff) }, lampI: { value: .22 }, mA: { value: maps[0] ?? white }, mB: { value: maps[1] ?? white }, mC: { value: maps[2] ?? white } });
  m.onBeforeCompile = (s) => {
    base(s); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 baseUv; attribute vec4 tone, surf; attribute vec3 shine; varying vec2 vB; varying vec4 vTone, vSurf; varying vec3 vShine;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvB = baseUv; vTone = tone; vSurf = surf; vShine = shine;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D mA, mB, mC; uniform vec3 eyeC; uniform float lampI; varying vec2 vB; varying vec4 vTone, vSurf; varying vec3 vShine;")
      .replace("#include <map_fragment>", "{ vec3 a = texture2D(mA, vB).rgb, b = texture2D(mB, vB).rgb, c = texture2D(mC, vB).rgb; float k = floor(vTone.a + .5); diffuseColor.rgb = vTone.rgb * (k < .5 ? vec3(1.) : k < 1.5 ? a : k < 2.5 ? b : c); }")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurf.x;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.y;").replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vShine + eyeC * 3. * step(.5, vSurf.z) + vec3(1., .194, .01) * lampI * step(.5, vSurf.w);");
  }; m.customProgramCacheKey = () => "skin"; return m;
}

/** body 안의 그물을 모두 거두어 하나로 만든다. skip에 든 재질(불꽃)은 남긴다. 같은 종류의 인물은 그물을 함께 쓴다 */
export function bake(type, body, color, skip) {
  body.updateMatrixWorld(true); const nodes = []; body.traverse((o) => nodes.push(o)); const parts = nodes.filter((o) => o.isMesh && o.visible && o.material !== skip); let shape = shapes.get(type);
  if (!shape) {
    const bones = [], inverses = [], maps = [], out = { position: [], normal: [], baseUv: [], skinIndex: [], skinWeight: [], tone: [], surf: [], shine: [] }, index = []; let at = 0, both = false;
    const joint = (bone, inverse) => { const i = bones.indexOf(bone); if (i >= 0) return i; bones.push(bone); inverses.push(inverse.clone()); return bones.length - 1; };
    for (const o of parts) {
      const g = o.geometry, m = o.material, P = g.attributes.position, N = g.attributes.normal, T = g.attributes.uv, n = P.count, B = new THREE.Matrix4(); let slot = null, weights = null;
      if (o.isSkinnedMesh) { // 조각마다 압축 눈금이 달라 뼈의 기준 자세가 다르다. 첫 조각의 기준에 맞춘다
        const sk = o.skeleton, known = sk.bones.findIndex((b) => bones.includes(b)); if (known >= 0) B.copy(inverses[bones.indexOf(sk.bones[known])]).invert().multiply(sk.boneInverses[known]); const back = M.copy(B).invert().clone(); slot = sk.bones.map((b, i) => joint(b, I.multiplyMatrices(sk.boneInverses[i], back))); weights = g.attributes.skinWeight; I.identity();
      } else { let bone = o.parent; while (bone && !bone.isBone) bone = bone.parent; const holder = bone ?? body, i = joint(holder, I.identity()); B.copy(inverses[i]).invert().multiply(M.copy(holder.matrixWorld).invert().multiply(o.matrixWorld)); slot = i; }
      NM.getNormalMatrix(B); const map = m.map; let k = 0; if (map) { k = maps.findIndex((q) => q.source === map.source) + 1; if (!k) { maps.push(map); k = maps.length; } map.updateMatrix(); } both ||= m.side === THREE.DoubleSide; const eye = m.userData.eye ? 1 : 0, lamp = m.userData.lamp ? 1 : 0, e = eye || lamp ? [0, 0, 0] : (m.emissive ?? new THREE.Color(0)).toArray().map((v) => v * (m.emissiveIntensity ?? 1)), uv = new THREE.Vector2();
      for (let i = 0; i < n; i++) {
        V.fromBufferAttribute(P, i).applyMatrix4(B); out.position.push(V.x, V.y, V.z); V.fromBufferAttribute(N, i).applyMatrix3(NM).normalize(); out.normal.push(V.x, V.y, V.z); if (T) { uv.fromBufferAttribute(T, i); if (map) uv.applyMatrix3(map.matrix); } out.baseUv.push(uv.x, uv.y);
        if (weights) for (let c = 0; c < 4; c++) { out.skinIndex.push(slot[g.attributes.skinIndex.getComponent(i, c)]); out.skinWeight.push(weights.getComponent(i, c)); } else { out.skinIndex.push(slot, 0, 0, 0); out.skinWeight.push(1, 0, 0, 0); }
        out.tone.push(m.color.r, m.color.g, m.color.b, k); out.surf.push(m.roughness, m.metalness, eye, lamp); out.shine.push(...e);
      }
      const flip = B.determinant() < 0; for (let i = 0, c = g.index ? g.index.count : n; i < c; i += 3) { const q = [0, 1, 2].map((d) => at + (g.index ? g.index.getX(i + d) : i + d)); index.push(q[0], q[flip ? 2 : 1], q[flip ? 1 : 2]); } at += n;
    }
    const geo = new THREE.BufferGeometry(), size = { position: 3, normal: 3, baseUv: 2, skinIndex: 4, skinWeight: 4, tone: 4, surf: 4, shine: 3 }; for (const k in out) geo.setAttribute(k, new THREE.BufferAttribute(k === "skinIndex" ? new Uint16Array(out[k]) : new Float32Array(out[k]), size[k])); geo.setIndex(index);
    if (maps.length > 3) throw new Error(`${type}: 그림이 셋을 넘는다`); shapes.set(type, shape = { geo, maps, both, inverses, bones: bones.map((b) => nodes.indexOf(b)) });
  }
  for (const o of parts) { o.removeFromParent(); if (o.isSkinnedMesh) o.skeleton.dispose(); if (o.material.userData.own) o.material.dispose(); }
  const mesh = new THREE.SkinnedMesh(shape.geo, skin(shape.maps, shape.both, color)); body.add(mesh); mesh.bind(new THREE.Skeleton(shape.bones.map((i) => nodes[i]), shape.inverses), new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}
