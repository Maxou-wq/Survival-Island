import * as THREE from 'three';
import { height } from './world.js';

export function createPlayer(camera, world, stats) {
  const keys = new Set(), pos = new THREE.Vector3(0, height(0, 35), 35), vel = new THREE.Vector3(), wish = new THREE.Vector3();
  const look = { yaw: 0, pitch: 0 };
  let grounded = true, tired = false;
  addEventListener('keydown', e => { keys.add(e.code); if (e.code === 'Space') e.preventDefault(); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  addEventListener('mousemove', e => {
    if (!document.pointerLockElement) return;
    look.yaw -= e.movementX * .002;
    look.pitch = THREE.MathUtils.clamp(look.pitch - e.movementY * .002, -1.5, 1.5);
  });
  return {
    pos, look, vel, keys,
    update(dt) {
      // e.code désigne la position physique : KeyW/A/S/D = Z/Q/S/D sur AZERTY
      const k = c => keys.has(c) ? 1 : 0;
      wish.set(k('KeyD') - k('KeyA'), 0, k('KeyS') - k('KeyW')).normalize().applyAxisAngle(camera.up, look.yaw);
      if (stats.stamina <= 0) tired = true; else if (stats.stamina > 20) tired = false;
      const sprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !tired && wish.lengthSq() > 0;
      stats.stamina = THREE.MathUtils.clamp(stats.stamina + (sprint ? -18 : 12) * dt, 0, 100);
      const speed = (sprint ? 8 : 4.5) * (pos.y < 0 ? .55 : 1), a = 1 - Math.exp(-(grounded ? 10 : 2) * dt);
      vel.x += (wish.x * speed - vel.x) * a; vel.z += (wish.z * speed - vel.z) * a;
      if (grounded && keys.has('Space')) { vel.y = 6.5; grounded = false; }
      vel.y -= 18 * dt;
      const nx = pos.x + vel.x * dt, nz = pos.z + vel.z * dt;
      if (height(nx, nz) > -1.1) { pos.x = nx; pos.z = nz; } else vel.x = vel.z = 0;
      for (const b of world.obstacles) {
        const dx = pos.x - b.x, dz = pos.z - b.z, d = Math.hypot(dx, dz), min = b.r + .35;
        if (b.r && d < min && d > .001) { pos.x = b.x + dx / d * min; pos.z = b.z + dz / d * min; }
      }
      pos.y += vel.y * dt;
      const floor = height(pos.x, pos.z);
      if (pos.y <= floor || (grounded && vel.y <= 0 && pos.y - floor < .35)) { pos.y = floor; vel.y = 0; grounded = true; } else grounded = false;
      camera.position.set(pos.x, pos.y + 1.7, pos.z);
      camera.rotation.set(look.pitch, look.yaw, 0, 'YXZ');
    },
  };
}
