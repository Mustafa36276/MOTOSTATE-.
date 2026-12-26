// Araç fiziği: iki akslı lastik modeli + basit zıplama. Babylon'dan bağımsız.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const newCar = () => ({ x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, vy: 0, r: 0,
  steer: 0, pitch: 0, roll: 0, ax: 0, ay: 0, air: false, landed: 0 });

export function stepCar(c, input, tune, world, dt) {
  const s = Math.sin(c.yaw), co = Math.cos(c.yaw);
  let u = c.vx * s + c.vz * co;      // ileri hız
  let v = c.vx * co - c.vz * s;      // yana hız
  const off = world.isDirt(c.x, c.z);
  const max = 0.6 / (1 + Math.abs(u) / 18);  // hızlandıkça direksiyon yumuşar
  c.steer += clamp(input.steer * max - c.steer, -2.2 * dt, 2.2 * dt);
  let ax = 0, ay = 0;

  if (!c.air) {
    const mu = 1.15 * tune.grip * (off ? 0.65 : 1);
    const den = Math.max(Math.abs(u), 4), L = 1.35;
    const slipF = (v + L * c.r - u * c.steer) / den;
    const slipR = (v - L * c.r) / den;
    const rearMu = input.hand ? mu * 0.35 : mu * (1 + 0.15 * tune.assist);
    const ff = -mu * 4.9 * clamp(slipF * 8, -1, 1);
    const fr = -rearMu * 4.9 * clamp(slipR * 8, -1, 1);
    ay = ff + fr;
    c.r += (ff - fr) * L / 1.7 * dt;
    if (!input.hand) {               // arcade yardımı
      const lim = mu * 9 / den;
      const want = clamp(u * c.steer / (2 * L), -lim, lim);
      c.r += (want - c.r) * tune.assist * 4 * dt;
    }
    if (input.gas) ax += u < -0.5 ? 11 : Math.min(8, 170 / Math.max(u, 1)) * tune.power;
    if (input.brake) ax += u > 0.5 ? -11 : (u > -10 ? -4 : 0);
  }
  const drag = 0.0022 * u * Math.abs(u) +
    (c.air ? 0 : Math.sign(u) * ((off ? 1.2 : 0.15) + (input.hand ? 4 : 0)));
  const nu = u + (ax - drag) * dt;
  u = (!input.gas && !input.brake && u * nu < 0) ? 0 : nu;
  if (!input.gas && !input.brake && Math.abs(u) < 0.05) u = 0;
  v += ay * dt;
  c.vx = u * s + v * co;
  c.vz = u * co - v * s;
  c.yaw += c.r * dt;
  c.ax = ax; c.ay = c.r * u;

  const px = c.x, pz = c.z;
  c.x += c.vx * dt; c.z += c.vz * dt;
  world.collide(c);

  // dört tekerin altındaki zemin yüksekliği
  const fx = Math.sin(c.yaw) * 1.35, fz = Math.cos(c.yaw) * 1.35;
  const rx = Math.cos(c.yaw) * 0.85, rz = -Math.sin(c.yaw) * 0.85;
  const h = (f, r) => world.height(c.x + fx * f + rx * r, c.z + fz * f + rz * r);
  const fl = h(1, -1), fr = h(1, 1), bl = h(-1, -1), br = h(-1, 1);
  const ground = (fl + fr + bl + br) / 4;

  if (ground - c.y > 0.6) {          // rampanın yanı/arkası duvar gibi davranır
    c.x = px; c.z = pz; c.vx *= -0.3; c.vz *= -0.3; return;
  }
  c.vy -= 14 * dt;
  c.y += c.vy * dt;
  c.landed = 0;
  if (c.y <= ground + 0.03) {
    if (c.air) c.landed = -c.vy;
    const climb = clamp((ground - c.y + c.vy * dt) / dt, -3, 8);
    c.y = ground; c.vy = Math.max(climb, 0); c.air = false;
    c.pitch = Math.atan2((fl + fr - bl - br) / 2, 2.7);
    c.roll = Math.atan2((fr + br - fl - bl) / 2, 1.7);
  } else if (c.y > ground + 0.12) {
    c.air = true; c.pitch -= 0.25 * dt;
  }
}
