// Procedural three.js models for the cupcake scene: cupcakes and glossy hearts, and for the
// Christmas theme (data-theme="kerst"): Christmas cupcakes, mini kransekage towers, stars and snow.
// Geometry and materials are shared where possible and registered with `track`
// so the scene can dispose everything when the page is left.

type Three = typeof import('three');
type Obj3D = import('three').Object3D;
type Track = <T extends { dispose(): void }>(x: T) => T;

const WRAPPERS = [0xf2a0aa, 0xffffff, 0xbde0c7, 0xcdb4f5, 0xffd6a5, 0xe8788a];
const FROSTINGS = [0xfff5f7, 0xf7b8c4, 0xffffff, 0xe8788a, 0xf9d7e0, 0x8a5a44];
const SPRINKLES = [0xe8788a, 0xffffff, 0xffd6a5, 0xbde0c7, 0xcdb4f5, 0xd45a6a];
export const HEART_COLORS = [0xe8788a, 0xf2a0aa, 0xffffff, 0xd45a6a];

export type Theme = 'default' | 'kerst';

// Christmas: red, green, white and gold
const KERST_WRAPPERS = [0xc8323f, 0xffffff, 0x2f6b45, 0xe9c46a, 0xa61e2d, 0x3f8a5a];
const KERST_FROSTINGS = [0xffffff, 0xfff7f0, 0xe63946, 0xffffff, 0x7fb88f, 0xfff5f7];
const KERST_SPRINKLES = [0xc8323f, 0xffffff, 0x2f6b45, 0xe9c46a, 0xe63946, 0x7fb88f];
export const STAR_COLORS = [0xe9c46a, 0xffffff, 0xc8323f, 0xf2d48a];

/** Returns a function that builds cupcake #i (each centred on its own pivot) */
export function createCupcakeFactory(THREE: Three, rand: () => number, track: Track, theme: Theme = 'default') {
  const kerst = theme === 'kerst';
  const WRAP = kerst ? KERST_WRAPPERS : WRAPPERS;
  const FROST = kerst ? KERST_FROSTINGS : FROSTINGS;
  const SPRINK = kerst ? KERST_SPRINKLES : SPRINKLES;
  // Paper wrapper: a lathe (tapered cup) with pleats pushed out radially
  const wrapperProfile = [
    new THREE.Vector2(0.0, 0.0), new THREE.Vector2(0.52, 0.0), new THREE.Vector2(0.72, 0.78), new THREE.Vector2(0.7, 0.8),
  ];
  const wrapperGeo = track(new THREE.LatheGeometry(wrapperProfile, 72));
  {
    const pos = wrapperGeo.attributes.position;
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const r = Math.hypot(v.x, v.z);
      if (r < 0.01) continue;
      const a = Math.atan2(v.z, v.x);
      const pleat = 1 + 0.045 * Math.abs(Math.sin(a * 12));
      pos.setXYZ(i, (v.x / r) * r * pleat, v.y, (v.z / r) * r * pleat);
    }
    wrapperGeo.computeVertexNormals();
  }
  // Cake top peeking out of the wrapper
  const cakeGeo = track(new THREE.SphereGeometry(0.7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2));
  // Frosting swirl: stacked, shrinking tori + a soft tip
  const swirlGeos = [
    track(new THREE.TorusGeometry(0.5, 0.27, 20, 48)),
    track(new THREE.TorusGeometry(0.34, 0.24, 20, 44)),
    track(new THREE.TorusGeometry(0.18, 0.2, 18, 36)),
  ];
  const tipGeo = track(new THREE.ConeGeometry(0.17, 0.32, 24));
  const cherryGeo = track(new THREE.SphereGeometry(0.15, 24, 16));
  const stemGeo = track(new THREE.CylinderGeometry(0.012, 0.018, 0.28, 6));
  const sprinkleGeo = track(new THREE.CapsuleGeometry(0.018, 0.075, 3, 6));

  const cakeMat = track(new THREE.MeshStandardMaterial({ color: 0xc98b58, roughness: 0.85 }));
  const cherryMat = track(new THREE.MeshPhysicalMaterial({ color: 0xc81e3a, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const stemMat = track(new THREE.MeshStandardMaterial({ color: 0x5c7a3a, roughness: 0.7 }));
  const sprinkleMat = track(new THREE.MeshStandardMaterial({ roughness: 0.4 }));

  // Christmas toppers: holly (two leaves + three berries) and a little tree with a gold star
  const leafGeo = track(new THREE.SphereGeometry(0.16, 16, 10));
  const leafMat = track(new THREE.MeshPhysicalMaterial({ color: 0x2f6b45, roughness: 0.35, clearcoat: 0.6 }));
  const berryGeo = track(new THREE.SphereGeometry(0.075, 16, 12));
  const treeGeo = track(new THREE.ConeGeometry(0.22, 0.5, 20));
  const treeMat = track(new THREE.MeshStandardMaterial({ color: 0x2f6b45, roughness: 0.6 }));
  const goldMat = track(new THREE.MeshPhysicalMaterial({ color: 0xe9c46a, metalness: 0.6, roughness: 0.25, clearcoat: 1 }));
  const treeStarGeo = track(new THREE.OctahedronGeometry(0.075));

  return function makeCupcake(i: number): Obj3D {
    const group = new THREE.Group();
    const wrapperMat = track(new THREE.MeshStandardMaterial({ color: WRAP[i % WRAP.length], roughness: 0.55, side: THREE.DoubleSide }));
    const frostMat = track(new THREE.MeshPhysicalMaterial({
      color: FROST[(i * 2 + 1) % FROST.length], roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color(0xffffff),
    }));
    const wrapper = new THREE.Mesh(wrapperGeo, wrapperMat);
    const cake = new THREE.Mesh(cakeGeo, cakeMat);
    cake.position.y = 0.72;
    cake.scale.set(1, 0.45, 1);
    group.add(wrapper, cake);

    const levels = [0.95, 1.2, 1.42];
    swirlGeos.forEach((g, l) => {
      const ring = new THREE.Mesh(g, frostMat);
      ring.rotation.x = Math.PI / 2;
      ring.rotation.z = l * 0.9; // offset seams so it reads as one swirl
      ring.position.y = levels[l];
      group.add(ring);
    });
    const tip = new THREE.Mesh(tipGeo, frostMat);
    tip.position.y = 1.66;
    tip.rotation.z = 0.25;
    group.add(tip);

    if (kerst) {
      if (i % 2 === 0) {
        // Holly
        [-1, 1].forEach((side) => {
          const leaf = new THREE.Mesh(leafGeo, leafMat);
          leaf.scale.set(1.5, 0.35, 0.7);
          leaf.position.set(side * 0.17, 1.84, 0);
          leaf.rotation.z = side * 0.35;
          group.add(leaf);
        });
        [[0, 1.9, 0.07], [-0.07, 1.88, -0.05], [0.07, 1.88, -0.05]].forEach(([x, y, z]) => {
          const berry = new THREE.Mesh(berryGeo, cherryMat);
          berry.position.set(x, y, z);
          group.add(berry);
        });
      } else {
        // Little tree with a gold star
        const tree = new THREE.Mesh(treeGeo, treeMat);
        tree.position.y = 2.0;
        const star = new THREE.Mesh(treeStarGeo, goldMat);
        star.position.y = 2.3;
        group.add(tree, star);
      }
    } else if (i % 3 !== 2) {
      // Cherry on most cupcakes, extra sprinkles on the others
      const cherry = new THREE.Mesh(cherryGeo, cherryMat);
      cherry.position.set(0.04, 1.9, 0);
      const stem = new THREE.Mesh(stemGeo, stemMat);
      stem.position.set(0.08, 2.1, 0);
      stem.rotation.z = -0.4;
      group.add(cherry, stem);
    }

    // Sprinkles scattered over the frosting surface
    const n = i % 3 === 2 ? 42 : 26;
    const sprinkles = new THREE.InstancedMesh(sprinkleGeo, sprinkleMat, n);
    const d = new THREE.Object3D();
    const c = new THREE.Color();
    for (let s = 0; s < n; s++) {
      const level = Math.floor(rand() * 3);
      const R = [0.5, 0.34, 0.18][level] + [0.27, 0.24, 0.2][level] * 0.75;
      const a = rand() * Math.PI * 2;
      d.position.set(Math.cos(a) * R, levels[level] + 0.1 + rand() * 0.08, Math.sin(a) * R);
      d.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      d.updateMatrix();
      sprinkles.setMatrixAt(s, d.matrix);
      sprinkles.setColorAt(s, c.setHex(SPRINK[s % SPRINK.length]));
    }
    group.add(sprinkles);
    track(sprinkles);
    group.position.y = -0.9; // center the cupcake on its pivot
    const pivot = new THREE.Group();
    pivot.add(group);
    return pivot;
  };
}

/** One instanced mesh holding all hearts (a single draw call) */
export function createHearts(THREE: Three, count: number, track: Track) {
  const heartShape = new THREE.Shape();
  heartShape.moveTo(0, -0.35);
  heartShape.bezierCurveTo(-0.05, -0.25, -0.5, 0.0, -0.5, 0.25);
  heartShape.bezierCurveTo(-0.5, 0.5, -0.22, 0.6, 0, 0.38);
  heartShape.bezierCurveTo(0.22, 0.6, 0.5, 0.5, 0.5, 0.25);
  heartShape.bezierCurveTo(0.5, 0.0, 0.05, -0.25, 0, -0.35);
  const heartGeo = track(new THREE.ExtrudeGeometry(heartShape, { depth: 0.16, bevelEnabled: true, bevelSegments: 4, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 20 }));
  heartGeo.center();
  const heartMat = track(new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const hearts = track(new THREE.InstancedMesh(heartGeo, heartMat, count));
  for (let i = 0; i < count; i++) hearts.setColorAt(i, new THREE.Color(HEART_COLORS[i % HEART_COLORS.length]));
  return hearts;
}

/** Builds a mini kransekage: stacked almond rings, each with a white icing line, and a top */
export function createKransekageFactory(THREE: Three, track: Track) {
  const RINGS = 9;
  const ringGeos = Array.from({ length: RINGS }, (_, r) => track(new THREE.TorusGeometry(0.95 - r * 0.095, 0.11, 14, 48)));
  const icingGeos = Array.from({ length: RINGS }, (_, r) => track(new THREE.TorusGeometry(0.95 - r * 0.095 + 0.07, 0.022, 8, 64)));
  const topGeo = track(new THREE.ConeGeometry(0.17, 0.4, 24));
  const cookieMat = track(new THREE.MeshStandardMaterial({ color: 0xd9a36a, roughness: 0.8 }));
  const icingMat = track(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.35, clearcoat: 0.5 }));
  const bowMat = track(new THREE.MeshPhysicalMaterial({ color: 0xc8323f, roughness: 0.3, clearcoat: 1 }));
  const bowGeo = track(new THREE.SphereGeometry(0.09, 16, 12));

  return function makeKransekage(): Obj3D {
    const group = new THREE.Group();
    for (let r = 0; r < RINGS; r++) {
      const y = r * 0.2;
      const ring = new THREE.Mesh(ringGeos[r], cookieMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = y;
      const icing = new THREE.Mesh(icingGeos[r], icingMat);
      icing.rotation.x = Math.PI / 2;
      icing.position.y = y + 0.06;
      group.add(ring, icing);
    }
    const top = new THREE.Mesh(topGeo, icingMat);
    top.position.y = RINGS * 0.2 + 0.05;
    const bow = new THREE.Mesh(bowGeo, bowMat);
    bow.position.y = RINGS * 0.2 + 0.28;
    group.add(top, bow);
    group.position.y = -0.95;
    const pivot = new THREE.Group();
    pivot.add(group);
    return pivot;
  };
}

/** One instanced mesh holding all stars (replaces the hearts in the Christmas theme) */
export function createStars(THREE: Three, count: number, track: Track) {
  const shape = new THREE.Shape();
  for (let p = 0; p < 10; p++) {
    const r = p % 2 === 0 ? 0.5 : 0.22;
    const a = Math.PI / 2 + (p * Math.PI) / 5;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (p === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = track(new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSegments: 3, bevelSize: 0.05, bevelThickness: 0.05 }));
  geo.center();
  const mat = track(new THREE.MeshPhysicalMaterial({ roughness: 0.2, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const stars = track(new THREE.InstancedMesh(geo, mat, count));
  for (let i = 0; i < count; i++) stars.setColorAt(i, new THREE.Color(STAR_COLORS[i % STAR_COLORS.length]));
  return stars;
}

/** Soft falling snow: one instanced mesh of small white spheres */
export function createSnow(THREE: Three, count: number, track: Track) {
  const geo = track(new THREE.IcosahedronGeometry(0.07, 1));
  const mat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, emissive: 0xffffff, emissiveIntensity: 0.35 }));
  return track(new THREE.InstancedMesh(geo, mat, count));
}
