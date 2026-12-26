// New York esintili test bölgesi: zemin, binalar, rampa, toprak alan.
const boxes = [];                    // çarpışma kutuları [x1,x2,z1,z2]
const ramps = [{ x: 0, z: 90, w: 7, len: 14, h: 1.7 }, { x: -250, z: 0, w: 12, len: 16, h: 2.6 }];

export const isDirt = (x) => x < -200;
export function height(x, z) {
  for (const r of ramps) {
    const t = (z - r.z) / r.len;
    if (Math.abs(x - r.x) < r.w / 2 && t >= 0 && t <= 1) return t * r.h;
  }
  if (x < -200) return Math.sin(x * 0.35) * Math.sin(z * 0.3) * 0.3 * Math.min(1, (-200 - x) / 12);
  return 0;
}
export function collide(c) {
  const fx = Math.sin(c.yaw) * 1.2, fz = Math.cos(c.yaw) * 1.2;
  for (const k of [1, -1]) for (const [x1, x2, z1, z2] of boxes) {
    const px = c.x + fx * k, pz = c.z + fz * k;
    let dx = px - Math.max(x1, Math.min(x2, px)), dz = pz - Math.max(z1, Math.min(z2, pz));
    const d = Math.hypot(dx, dz);
    if (d >= 1 || d === 0) continue;
    dx /= d; dz /= d;
    c.x += dx * (1 - d); c.z += dz * (1 - d);
    const into = c.vx * dx + c.vz * dz;
    if (into < 0) { c.vx -= 1.3 * into * dx; c.vz -= 1.3 * into * dz; c.r *= 0.6; }
  }
  c.x = Math.max(-318, Math.min(214, c.x));
  c.z = Math.max(-200, Math.min(200, c.z));
}

export function build(scene) {
  const B = BABYLON;
  const mat = (hex, glow = 0) => {
    const m = new B.StandardMaterial('m', scene);
    m.diffuseColor = B.Color3.FromHexString(hex);
    m.emissiveColor = m.diffuseColor.scale(glow);
    m.specularColor = B.Color3.Black();
    return m;
  };
  const groups = new Map();
  const box = (m, w, h, d, x, y, z, faceUV) => {
    const b = B.MeshBuilder.CreateBox('b', { width: w, height: h, depth: d, faceUV, wrap: true }, scene);
    b.position.set(x, y, z);
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(b);
  };
  const windows = (wall) => {
    const t = new B.DynamicTexture('w', 64, scene, true), g = t.getContext();
    g.fillStyle = wall; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = (i * 7 + j * 3) % 5 ? '#27364a' : '#ffd98a';
      g.fillRect(i * 16 + 4, j * 16 + 3, 8, 11);
    }
    t.update();
    const m = mat('#ffffff'); m.diffuseTexture = t; return m;
  };
  const walls = ['#8a4b3a', '#b7a58b', '#6d7684', '#4a5568'].map(windows);
  const asphalt = mat('#3a3d44'), walk = mat('#9a978f'), line = mat('#f2b705', 0.4),
    water = mat('#2f6f8f', 0.2), rail = mat('#cfd4da'), ramp = mat('#e8742c', 0.2), dirt = mat('#8c6b45');

  box(asphalt, 420, 1, 420, 10, -0.5, 0);
  box(water, 200, 1, 420, 320, -0.8, 0);
  box(rail, 0.5, 1, 420, 216, 0.5, 0);
  let n = 0;
  for (let i = -3; i < 3; i++) for (let j = -3; j < 3; j++) {
    const x = i * 60 + 30, z = j * 60 + 30;
    box(walk, 42, 0.06, 42, x, 0.03, z);
    for (const [ox, oz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
      const h = 14 + ((n++ * 37) % 50) + (Math.abs(i) + Math.abs(j) < 2 ? 25 : 0);
      const u = new B.Vector4(0, 0, 2, h / 12), top = new B.Vector4(0, 0, 0.02, 0.02);
      box(walls[n % 4], 16, h, 16, x + ox, h / 2, z + oz, [u, u, u, u, top, top]);
    }
    boxes.push([x - 17, x + 17, z - 17, z + 17]);
  }
  for (let s = -180; s <= 180; s += 60) for (let t = -190; t < 190; t += 8) {
    if (((t % 60) + 60) % 60 < 10 || ((t % 60) + 60) % 60 > 50) continue;
    box(line, 0.3, 0.02, 4, s, 0.02, t); box(line, 4, 0.02, 0.3, t, 0.02, s);
  }
  for (let t = -200; t < 200; t += 10) box(line, 0.3, 0.02, 5, 198, 0.02, t);
  for (const r of ramps) {
    const a = Math.atan2(r.h, r.len);
    box(ramp, r.w, 0.2, Math.hypot(r.len, r.h), r.x, r.h / 2 - 0.1, r.z + r.len / 2);
    groups.get(ramp).at(-1).rotation.x = -a;
  }
  for (const [m, list] of groups) {
    const merged = B.Mesh.MergeMeshes(list, true, true);
    merged.material = m; merged.freezeWorldMatrix();
  }
  const g = B.MeshBuilder.CreateGround('dirt', { width: 120, height: 420, subdivisionsX: 80, subdivisions: 200, updatable: true }, scene);
  const p = g.getVerticesData('position');
  for (let i = 0; i < p.length; i += 3) p[i + 1] = height(p[i] - 260.01, p[i + 2] > 0 && Math.abs(p[i] - 10) < 7 && p[i + 2] < 17 ? -1 : p[i + 2]);
  g.updateVerticesData('position', p);
  g.createNormals(false); g.position.x = -260; g.material = dirt;
}
