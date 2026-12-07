/* Strike Night — bowling physics (cannon-es). Real-world sizes in metres.
   simulate(CANNON, standing[10], throw) runs the whole roll at once and returns
   { knocked: [pin numbers], replay: { f: frames } } so every phone can watch the same roll. */
export const LANE = { halfW: 0.527, gutterW: 0.235, headZ: -18.29, deckEnd: -19.25, ballR: 0.108 };
const ROW = 0.2635, COL = 0.1524;
export const PIN_SPOTS = [
  [0, 0], [-COL, -ROW], [COL, -ROW], [-2 * COL, -2 * ROW], [0, -2 * ROW], [2 * COL, -2 * ROW],
  [-3 * COL, -3 * ROW], [-COL, -3 * ROW], [COL, -3 * ROW], [3 * COL, -3 * ROW]
].map(([x, z]) => [x, LANE.headZ + z]);
export const PIN_COM = 0.14;   // pin centre of mass above the base

export function createSim(CANNON, standing, t, tune) {
  const T = Object.assign({ pinLane: 0.2, pinPin: 0.7, ballPin: 0.35, pinMass: 1.4, iters: 10 }, tune || {});
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.solver.iterations = T.iters;
  world.allowSleep = true;
  const laneM = new CANNON.Material('lane'), ballM = new CANNON.Material('ball'), pinM = new CANNON.Material('pin');
  world.addContactMaterial(new CANNON.ContactMaterial(laneM, ballM, { friction: 0.03, restitution: 0.05 }));
  world.addContactMaterial(new CANNON.ContactMaterial(laneM, pinM, { friction: T.pinLane, restitution: 0.25 }));
  world.addContactMaterial(new CANNON.ContactMaterial(pinM, pinM, { friction: 0.25, restitution: T.pinPin }));
  world.addContactMaterial(new CANNON.ContactMaterial(ballM, pinM, { friction: 0.12, restitution: T.ballPin }));
  const box = (hx, hy, hz, x, y, z, mat) => { const b = new CANNON.Body({ mass: 0, material: mat });
    b.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, hz))); b.position.set(x, y, z); world.addBody(b); return b; };
  const L = LANE, len = (2 - L.deckEnd) / 2, midZ = (2 + L.deckEnd) / 2;
  box(L.halfW, 0.05, len, 0, -0.05, midZ, laneM);                                    // lane + deck
  for (const s of [-1, 1]) {
    box(L.gutterW / 2, 0.05, len + 0.6, s * (L.halfW + L.gutterW / 2), -0.11, midZ - 0.6, laneM); // gutters
    box(0.03, 0.35, len + 1.2, s * (L.halfW + L.gutterW + 0.03), 0.2, midZ - 0.8, laneM);        // side walls
  }
  box(1.4, 0.05, 1.2, 0, -0.45, L.deckEnd - 1.2, laneM);                             // pit floor
  box(1.4, 0.6, 0.05, 0, 0.1, L.deckEnd - 1.6, pinM);                                // back cushion

  const pins = [];
  standing.forEach((up, i) => {
    if (!up) { pins.push(null); return; }
    const b = new CANNON.Body({ mass: T.pinMass, material: pinM, linearDamping: 0.05, angularDamping: 0.08, allowSleep: true, sleepSpeedLimit: 0.05, sleepTimeLimit: 0.6 });
    // real pins stand on a narrow base and widen at the belly, which is why they topple
    b.addShape(new CANNON.Cylinder(0.06, 0.03, 0.14, 10), new CANNON.Vec3(0, 0.07 - PIN_COM, 0));
    b.addShape(new CANNON.Cylinder(0.038, 0.06, 0.11, 10), new CANNON.Vec3(0, 0.195 - PIN_COM, 0));
    b.addShape(new CANNON.Cylinder(0.028, 0.026, 0.13, 8), new CANNON.Vec3(0, 0.315 - PIN_COM, 0));
    b.position.set(PIN_SPOTS[i][0], PIN_COM, PIN_SPOTS[i][1]);
    world.addBody(b); b.sleep(); pins.push(b);
  });
  const ball = new CANNON.Body({ mass: 6.4, material: ballM, linearDamping: 0.01, angularDamping: 0.01, allowSleep: false });
  ball.addShape(new CANNON.Sphere(L.ballR));
  const x0 = Math.max(-L.halfW + L.ballR, Math.min(L.halfW - L.ballR, t.x || 0));
  const sp = Math.max(4, Math.min(10, t.speed || 7)), ang = Math.max(-0.08, Math.min(0.08, t.angle || 0));
  ball.position.set(x0, L.ballR, 0.6);
  ball.velocity.set(Math.sin(ang) * sp, 0, -Math.cos(ang) * sp);
  ball.angularVelocity.set(-sp / L.ballR, 0, 0);
  world.addBody(ball);
  const hook = Math.max(-1, Math.min(1, t.hook || 0));

  const dt = 1 / 120, frames = [], q = v => Math.round(v * 1000);
  let tEnd = null, inGutter = false, stepN = 0, done = false;
  function stepOnce() {
    const z = ball.position.z;
    if (!inGutter && Math.abs(ball.position.x) > L.halfW + 0.02 && z > L.headZ + 0.5) inGutter = true;
    if (inGutter) { ball.position.x = Math.sign(ball.position.x) * (L.halfW + L.gutterW / 2); ball.velocity.x = 0; }
    else if (z < -5 && z > L.headZ + 1) ball.applyForce(new CANNON.Vec3(hook * 6.4 * 0.9, 0, 0), ball.position);
    world.step(dt);
    if (stepN % 4 === 0) {
      const f = [q(ball.position.x), q(ball.position.y), q(ball.position.z)];
      for (const p of pins) if (p) f.push(q(p.position.x), q(p.position.y), q(p.position.z), q(p.quaternion.x), q(p.quaternion.y), q(p.quaternion.z), q(p.quaternion.w));
      frames.push(f);
    }
    if (tEnd === null && (ball.position.z < L.headZ - 0.6 || ball.position.y < -0.3)) tEnd = stepN + 120 * 2.6;
    stepN++;
    if ((tEnd !== null && stepN > tEnd) || stepN >= 120 * 8) done = true;
  }
  function result() {
    const knocked = [];
    pins.forEach((p, i) => {
      if (!p) return;
      const up = new CANNON.Vec3(0, 1, 0); p.quaternion.vmult(up, up);
      if (up.y < 0.85 || p.position.y < PIN_COM - 0.08 || Math.abs(p.position.x) > L.halfW + 0.05) knocked.push(i);
    });
    return { knocked, replay: { pins: standing.map(Boolean), f: frames } };
  }
  return {
    ball, pins, frames,
    /* advance by `steps` physics steps (120 per second); returns true when the roll is over */
    advance(steps) { for (let i = 0; i < steps && !done; i++) stepOnce(); return done; },
    get done() { return done; },
    result
  };
}
export function simulate(CANNON, standing, t, tune) { const s = createSim(CANNON, standing, t, tune); s.advance(1e9); return s.result(); }
