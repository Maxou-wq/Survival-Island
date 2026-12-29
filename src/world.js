import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let seed = 1337;
const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = (seed * 16807) % 2147483647) / 2147483647);
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = THREE.MathUtils.smoothstep(x - i, 0, 1), v = THREE.MathUtils.smoothstep(z - j, 0, 1);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(i, j), hash(i + 1, j), u), THREE.MathUtils.lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export function height(x, z) {
  const d = Math.hypot(x, z) + (noise(x / 25, z / 25) - .5) * 26;
  const land = 1 - THREE.MathUtils.smoothstep(d, 55, 98);
  const hills = noise(x / 34 + 9, z / 34) ** 2 * 15 * (1 - THREE.MathUtils.smoothstep(d, 35, 75));
  return -5 + land * 7 + hills + noise(x / 7, z / 7) * .7;
}

const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide });
function paint(g, hex, vary = .08) {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(hex).offsetHSL(0, 0, (hash(p.getX(i) * 3, p.getZ(i) * 3 + p.getY(i)) - .5) * vary).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
// Déforme une sphère : la base des rochers, feuillages et corps
function blob(r, hex, rough = .35, detail = 2) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (noise(x * 2 / r + y, z * 2 / r - y) - .5) * rough * 2;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  g.computeVertexNormals();
  return paint(g, hex);
}
// Tube effilé le long d'une courbe : troncs, cou, queue, pattes
function limb(points, r0, r1, hex) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, 10, 1, 8), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 9) / 10;
    curve.getPointAt(t, c); v.fromBufferAttribute(p, i).sub(c).multiplyScalar(THREE.MathUtils.lerp(r0, r1, t)).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return paint(g, hex);
}
// Feuille courbe et pointue
function leaf(len, width, angle, y, x, hex, rise = .35) {
  const g = new THREE.PlaneGeometry(len, width, 8, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i) / len + .5, w = p.getY(i) * Math.sin(Math.PI * Math.min(.95, t + .05));
    p.setXYZ(i, t * len, len * (rise * Math.sin(t * 2.4) - .2 * t * t) - Math.abs(w) * .4, w);
  }
  g.rotateY(angle); g.translate(x, y, 0); g.computeVertexNormals();
  return paint(g, hex);
}
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));

const models = {
  palm: () => mergeGeometries([limb([[0, -.3, 0], [.2, 2, 0], [.7, 4, 0], [1.3, 5.6, 0]], .32, .17, '#8a6a45'),
    ...many(9, i => leaf(3.2, 1, i * .7, 5.6, 1.3, '#3f9442', .3 + (i % 3) * .12))]),
  tree: () => mergeGeometries([limb([[0, -.3, 0], [.1, 2, .1], [0, 4, 0]], .5, .25, '#6b4a32'),
    ...[[0, 4.8, 0, 2], [1.4, 4, .3, 1.3], [-1.2, 4.2, -.6, 1.5], [.2, 4, 1.3, 1.2]].map(([x, y, z, r]) => blob(r, '#2f7a3d', .4).translate(x, y, z))]),
  rock: () => blob(1.1, '#8b8e89', .5).scale(1.2, .85, 1).translate(0, .4, 0),
  bush: () => mergeGeometries(many(16, i => leaf(1.1, .45, i * 2.4, .1 + (i % 4) * .12, 0, '#4b9c48', .7))),
  berry: () => mergeGeometries([blob(.6, '#356e38', .5).translate(0, .45, 0),
    ...many(14, i => blob(.09, '#e23d5b', 0, 0).translate(Math.cos(i * 2.4) * .58, .35 + (i % 5) * .13, Math.sin(i * 2.4) * .58))]),
  grass: () => mergeGeometries(many(7, i => leaf(.55 + (i % 3) * .15, .09, i * .9, 0, 0, '#72ad45', 1.3))),
};

function makeDino(scene) {
  const skin = '#667f5a', dino = new THREE.Group();
  const g = mergeGeometries([blob(1.7, skin, .1, 3).scale(1.6, 1, 1).translate(0, 3.2, 0),
    limb([[1.8, 3.4, 0], [3.4, 4.6, 0], [4, 6.5, 0], [4.8, 7.2, 0]], .9, .28, skin),
    blob(.45, skin, .1).scale(1.5, .8, .9).translate(5.1, 7.2, 0),
    limb([[-1.8, 3.2, 0], [-4, 2.7, .4], [-6.5, 1.4, -.3]], .9, .03, skin),
    ...[[1.4, .9], [1.4, -.9], [-1.4, .9], [-1.4, -.9]].map(([x, z]) => limb([[x, 3, z * .8], [x + .15, 1.5, z], [x, 0, z]], .6, .38, skin)),
    ...[.3, -.3].map(z => blob(.08, '#181a12', 0, 1).translate(5.45, 7.35, z * 1.2))]);
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = true; dino.add(mesh); scene.add(dino);
  return t => {
    const a = t * .025, x = 12 + Math.cos(a) * 16, z = -22 + Math.sin(a) * 16;
    dino.position.set(x, height(x, z) + Math.abs(Math.sin(t * 1.5)) * .06, z);
    dino.rotation.y = -a - Math.PI / 2;
    return dino.position;
  };
}

export function createWorld(scene) {
  const ground = new THREE.PlaneGeometry(240, 240, 220, 220).rotateX(-Math.PI / 2), p = ground.attributes.position;
  const col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = height(x, z); p.setY(i, h);
    c.set(h < 1 ? '#e5cf94' : h < 8 ? '#4f8a3a' : '#7d8266').offsetHSL(0, 0, (noise(x / 3, z / 3) - .5) * .12).toArray(col, i * 3);
  }
  ground.setAttribute('color', new THREE.BufferAttribute(col, 3)); ground.computeVertexNormals();
  const land = new THREE.Mesh(ground, mat); land.receiveShadow = true; scene.add(land);

  const water = new THREE.MeshPhongMaterial({ color: '#19b7b4', transparent: true, opacity: .76, shininess: 90 });
  const time = { value: 0 };
  water.onBeforeCompile = s => {
    s.uniforms.time = time;
    s.vertexShader = 'uniform float time;\n' + s.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(-.08*cos(position.x*.35+time),-.08*cos(position.y*.28+time*1.3),1.));')
      .replace('#include <begin_vertex>', 'vec3 transformed=position;transformed.z+=.12*(sin(position.x*.35+time)+sin(position.y*.28+time*1.3));');
  };
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 200, 200), water);
  sea.rotation.x = -Math.PI / 2; scene.add(sea);

  const nodes = [], obstacles = [], o = new THREE.Object3D();
  // [modèle, quantité, hauteur min, max, rayon solide, type récoltable]
  [['palm', 70, .4, 2.2, .4, 'wood'], ['tree', 220, 1.8, 10, .6, 'wood'], ['rock', 100, .2, 16, 1.1, 'stone'],
   ['berry', 45, 1.2, 8, 0, 'food'], ['bush', 600, 1.3, 11, 0], ['grass', 4500, 1.1, 11, 0]].forEach(([name, n, lo, hi, radius, type]) => {
    const mesh = new THREE.InstancedMesh(models[name](), mat, n);
    mesh.castShadow = name !== 'grass'; mesh.receiveShadow = true;
    let i = 0;
    for (let tries = 0; i < n && tries < n * 60; tries++) {
      const x = rnd(-90, 90), z = rnd(-90, 90), h = height(x, z);
      if (h < lo || h > hi || Math.hypot(x, z - 35) < 4) continue;
      if (radius && obstacles.some(b => Math.hypot(b.x - x, b.z - z) < b.r + radius + .8)) continue;
      const s = rnd(.7, 1.3);
      o.position.set(x, h - .05, z); o.rotation.set(0, rnd(0, 6.28), 0); o.scale.setScalar(s); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      const solid = radius ? { x, z, r: radius * s } : null;
      if (solid) obstacles.push(solid);
      if (type) nodes.push({ id: `${name}${i}`, type, x, z, r: radius * s, mesh, i, solid });
      i++;
    }
    mesh.count = i; mesh.computeBoundingSphere(); scene.add(mesh);
  });
  const moveDino = makeDino(scene), dinoSolid = { x: 0, z: 0, r: 2.5 };
  obstacles.push(dinoSolid);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  return {
    nodes, obstacles,
    deplete(node) {
      node.gone = true; node.mesh.setMatrixAt(node.i, zero); node.mesh.instanceMatrix.needsUpdate = true;
      if (node.solid) node.solid.r = 0;
    },
    update(t) { time.value = t; const d = moveDino(t); dinoSolid.x = d.x; dinoSolid.z = d.z; },
  };
}
