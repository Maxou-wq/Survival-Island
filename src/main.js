import * as THREE from 'three';
import './style.css';
import { createWorld, height } from './world.js';
import { createPlayer } from './player.js';

const $ = s => document.querySelector(s), KEY = 'survival-island-v1';
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color('#9fd8e6'); scene.fog = new THREE.Fog('#9fd8e6', 45, 190);
const camera = new THREE.PerspectiveCamera(72, 1, .1, 320);
const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
scene.add(new THREE.HemisphereLight('#cdf3ff', '#5a6b35', 1.5));
const sun = new THREE.DirectionalLight('#ffe8bd', 2.4);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.001;
Object.assign(sun.shadow.camera, { left: -35, right: 35, top: 35, bottom: -35, far: 150 });
scene.add(sun, sun.target);

const fresh = () => ({ health: 100, hunger: 100, thirst: 100, stamina: 100 });
const stats = fresh(), inventory = { wood: 0, stone: 0 }, taken = {};
const world = createWorld(scene), player = createPlayer(camera, world, stats);
const items = { wood: 'Bois', stone: 'Pierre' }; // ajouter ici les futurs objets
const labels = { health: ['Santé', '#ef6461'], hunger: ['Faim', '#f2a541'], thirst: ['Soif', '#48b8e8'], stamina: ['Endurance', '#a6e36e'] };

try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (s) {
    Object.assign(stats, s.stats); Object.assign(inventory, s.inventory); Object.assign(taken, s.taken);
    player.pos.fromArray(s.pos); Object.assign(player.look, s.look);
  }
} catch { /* sauvegarde illisible : nouvelle partie */ }
for (const n of world.nodes) if (taken[n.id] >= (n.type === 'food' ? 1 : 3)) world.deplete(n);
let resetting = false;
function save() {
  if (resetting) return;
  try { localStorage.setItem(KEY, JSON.stringify({ stats, inventory, taken, pos: player.pos.toArray(), look: player.look })); }
  catch { toast('Sauvegarde impossible dans ce navigateur'); }
}
addEventListener('beforeunload', save); setInterval(save, 5000);

let toastTimer;
function toast(text) { $('#toast').textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').textContent = '', 1800); }
function hud() {
  $('#stats').innerHTML = Object.entries(labels).map(([k, [n, c]]) => `<div class="s">${n} ${Math.ceil(stats[k])}<i><b style="width:${stats[k]}%;background:${c}"></b></i></div>`).join('');
  const list = Object.entries(items);
  $('#bar').innerHTML = Array.from({ length: 6 }, (_, i) => list[i] ? `<div class="slot"><b>${inventory[list[i][0]]}</b>${list[i][1]}</div>` : '<div class="slot"></div>').join('');
}

function target() {
  let best = null, dist = 2.6;
  const fx = -Math.sin(player.look.yaw), fz = -Math.cos(player.look.yaw);
  for (const n of world.nodes) {
    if (n.gone) continue;
    const dx = n.x - player.pos.x, dz = n.z - player.pos.z, d = Math.hypot(dx, dz), edge = d - n.r;
    if (edge < dist && (dx * fx + dz * fz) / (d || 1) > .8) { best = n; dist = edge; }
  }
  if (best) return best;
  return height(player.pos.x + fx * 1.5, player.pos.z + fz * 1.5) < 0 ? { type: 'water' } : null;
}
const actions = { wood: 'couper du bois', stone: 'extraire de la pierre', food: 'manger des baies', water: 'boire' };
addEventListener('keydown', e => {
  if (e.code !== 'KeyE' || e.repeat || !document.pointerLockElement) return;
  const n = target(); if (!n) return;
  if (n.type === 'water') { stats.thirst = Math.min(100, stats.thirst + 20); toast('+20 Soif'); }
  else {
    taken[n.id] = (taken[n.id] || 0) + 1;
    if (n.type === 'food') { stats.hunger = Math.min(100, stats.hunger + 20); toast('+20 Faim'); world.deplete(n); }
    else { inventory[n.type]++; toast(`+1 ${items[n.type]}`); if (taken[n.id] >= 3) world.deplete(n); }
  }
  hud(); save();
});

$('#play').onclick = () => renderer.domElement.requestPointerLock();
$('#reset').onclick = () => { if ($('#reset').dataset.sure) { resetting = true; localStorage.removeItem(KEY); location.reload(); } else { $('#reset').dataset.sure = 1; $('#reset').textContent = 'Cliquer encore pour effacer la sauvegarde'; } };
document.addEventListener('pointerlockchange', () => { $('#menu').hidden = !!document.pointerLockElement; player.keys.clear(); save(); });

const clock = new THREE.Clock();
let elapsed = 0, hudTime = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05), playing = !!document.pointerLockElement;
  if (playing) {
    elapsed += dt;
    stats.hunger = Math.max(0, stats.hunger - .18 * dt); stats.thirst = Math.max(0, stats.thirst - .28 * dt);
    const harm = !stats.hunger || !stats.thirst;
    stats.health = THREE.MathUtils.clamp(stats.health + (harm ? -2 : stats.hunger > 50 && stats.thirst > 50 ? 1 : 0) * dt, 0, 100);
    if (!stats.health) { Object.assign(stats, fresh()); player.pos.set(0, height(0, 35), 35); player.vel.set(0, 0, 0); toast('Vous vous êtes évanoui. Retour à la plage.'); }
  }
  player.update(playing ? dt : 0);
  world.update(elapsed);
  sun.position.copy(player.pos).add({ x: 30, y: 50, z: 20 }); sun.target.position.copy(player.pos);
  if ((hudTime += dt) > .2) { hudTime = 0; hud(); const n = playing && target(); $('#hint').textContent = n ? `E : ${actions[n.type]}` : ''; }
  renderer.render(scene, camera);
});
