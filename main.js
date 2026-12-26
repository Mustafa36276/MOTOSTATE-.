import { newCar, stepCar } from './car.js';
import * as world from './world.js';

const B = BABYLON, $ = (id) => document.getElementById(id);
const engine = new B.Engine($('c'), true);
engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 1.5));
const scene = new B.Scene(engine);
const sky = B.Color3.FromHexString('#f0a77a');
scene.clearColor = new B.Color4(sky.r, sky.g, sky.b, 1);
scene.fogMode = B.Scene.FOGMODE_LINEAR; scene.fogColor = sky;
scene.fogStart = 90; scene.fogEnd = 330;
new B.HemisphericLight('h', new B.Vector3(0, 1, 0), scene).intensity = 0.75;
new B.DirectionalLight('d', new B.Vector3(-0.6, -0.7, 0.3), scene).intensity = 0.6;
world.build(scene);

// araba: kök (konum/eğim) > gövde (süspansiyon) + tekerler
const mat = (hex) => { const m = new B.StandardMaterial('c', scene); m.diffuseColor = B.Color3.FromHexString(hex); return m; };
const root = new B.TransformNode('car', scene), body = new B.TransformNode('body', scene);
body.parent = root;
const part = (m, w, h, d, y, z, parent = body) => {
  const b = B.MeshBuilder.CreateBox('p', { width: w, height: h, depth: d }, scene);
  b.position.set(0, y, z); b.material = m; b.parent = parent; return b;
};
part(mat('#f7b500'), 1.9, 0.6, 4.2, 0.75, 0);
part(mat('#1d2733'), 1.7, 0.55, 2, 1.3, -0.3);
part(mat('#f7b500'), 1.75, 0.08, 1.6, 1.62, -0.4);
part(mat('#ff3030'), 1.7, 0.15, 0.05, 0.85, -2.12);
part(mat('#fff6cc'), 1.7, 0.15, 0.05, 0.85, 2.12);
const tyre = mat('#15161a');
const wheels = [[-0.95, 1.35], [0.95, 1.35], [-0.95, -1.35], [0.95, -1.35]].map(([x, z]) => {
  const hub = new B.TransformNode('hub', scene); hub.parent = root; hub.position.set(x, 0.4, z);
  const w = B.MeshBuilder.CreateCylinder('w', { diameter: 0.8, height: 0.35, tessellation: 14 }, scene);
  w.rotation.z = Math.PI / 2; w.parent = hub; w.material = tyre;
  part(mat('#c8ccd2'), 0.37, 0.12, 0.5, 0, 0, hub);
  return { hub, front: z > 0 };
});

const cam = new B.FreeCamera('cam', new B.Vector3(0, 5, -12), scene);
cam.fov = 0.9;

const input = {}, keys = {};
for (const id of ['left', 'right', 'gas', 'brake', 'hand']) {
  const el = $(id);
  const set = (on) => (e) => { e.preventDefault(); input[id] = on; el.classList.toggle('on', on); };
  el.addEventListener('pointerdown', set(true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, set(false));
}
const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'gas', ArrowDown: 'brake', Space: 'hand' };
addEventListener('keydown', (e) => { if (map[e.code]) keys[map[e.code]] = true; });
addEventListener('keyup', (e) => { if (map[e.code]) keys[map[e.code]] = false; });
addEventListener('contextmenu', (e) => e.preventDefault());

let car = newCar(), acc = 0, sus = 0, susV = 0, spin = 0;
$('reset').onclick = () => { car = newCar(); };
$('cfg').onclick = () => { $('panel').hidden = !$('panel').hidden; };
const DT = 1 / 120;

engine.runRenderLoop(() => {
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
  const on = (k) => input[k] || keys[k];
  const ctl = { steer: (on('right') ? 1 : 0) - (on('left') ? 1 : 0), gas: on('gas'), brake: on('brake'), hand: on('hand') };
  const tune = { assist: +$('assist').value, grip: +$('grip').value, power: +$('power').value };
  for (acc += dt; acc >= DT; acc -= DT) {
    stepCar(car, ctl, tune, world, DT);
    if (car.landed > 2) susV -= car.landed * 0.12;
  }
  susV += (-90 * sus - 10 * susV) * dt; sus = Math.max(-0.25, Math.min(0.25, sus + susV * dt));
  const u = car.vx * Math.sin(car.yaw) + car.vz * Math.cos(car.yaw);
  const k = 1 - Math.exp(-10 * dt);
  root.position.set(car.x, car.y, car.z);
  root.rotation.set(root.rotation.x + (-car.pitch - root.rotation.x) * k, car.yaw, root.rotation.z + (car.roll - root.rotation.z) * k);
  body.position.y = sus;
  body.rotation.x += (-car.ax * 0.005 - body.rotation.x) * k;
  body.rotation.z += (car.ay * 0.004 - body.rotation.z) * k;
  spin += u / 0.4 * dt;
  for (const w of wheels) w.hub.rotation.set(spin, w.front ? car.steer : 0, 0);

  const dist = 9 + Math.abs(u) * 0.06;
  const goal = new B.Vector3(car.x - Math.sin(car.yaw) * dist, car.y + 3.8, car.z - Math.cos(car.yaw) * dist);
  B.Vector3.LerpToRef(cam.position, goal, 1 - Math.exp(-6 * dt), cam.position);
  cam.setTarget(new B.Vector3(car.x + Math.sin(car.yaw) * 4, car.y + 1.2, car.z + Math.cos(car.yaw) * 4));
  cam.fov = 0.9 + Math.abs(u) * 0.004;
  $('speed').firstChild.nodeValue = Math.round(Math.abs(u) * 3.6);
  $('fps').textContent = Math.round(engine.getFps()) + ' FPS';
  scene.render();
});
addEventListener('resize', () => engine.resize());
