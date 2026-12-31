// Majmuaning 3D modeli: bloklar, hovli va xonadon ichi (konsept).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PLANS } from "./FloorPlan";

export const FLOOR_H = 1.15;
export const BLOCK_W = 8;
export const BLOCK_D = 4.8;
export const BASE_Y = 0.35;
export const FLOOR_COUNT = 5; // Bino besh qavatli; 1-qavatda do‘konlar.

// Bloklar hovli atrofida; har birining old tomoni tashqariga qaraydi.
// Ikki blok — A va B — hovlining ikki tomonida, bir-biriga qarab turadi.
export const PLACES = [
  { x: 0, z: -11.5, yaw: Math.PI },
  { x: 0, z: 11.5, yaw: 0 },
];

type Box = [w: number, h: number, d: number, x: number, y: number, z: number];

function boxes(list: Box[]) {
  const parts = list.map(([w, h, d, x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const merged = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  return merged;
}

export function createMaterials() {
  const flat = (color: number) => new THREE.MeshLambertMaterial({ color });
  const vivid = (color: number) => new THREE.MeshBasicMaterial({ color });
  return {
    wall: flat(0xe8dcc6),
    selected: new THREE.MeshLambertMaterial({ color: 0xeab54a, emissive: 0x4a3005 }),
    hover: new THREE.MeshLambertMaterial({ color: 0xf6d996, emissive: 0x241a04 }),
    brick: flat(0xb0643f),
    band: flat(0xf7f2e9),
    frame: flat(0xfcf9f3),
    glass: new THREE.MeshStandardMaterial({ color: 0x3a5874, roughness: 0.2, metalness: 0.4 }),
    rail: new THREE.MeshStandardMaterial({
      color: 0xb4cddd,
      roughness: 0.15,
      transparent: true,
      opacity: 0.55,
    }),
    stone: flat(0xd2c9b8),
    roof: flat(0xaca69c),
    dark: flat(0x484d52),
    outline: new THREE.LineBasicMaterial({ color: 0x3a0515 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffc43d, transparent: true, opacity: 0.38, depthWrite: false }),
    available: vivid(0x16a34a),
    reserved: vivid(0xe08a06),
    sold: vivid(0xdc2626),
    paving: flat(0xe6dfd0),
    walk: flat(0xf3eee3),
    lawn: flat(0xa7c386),
    leaf: flat(0x6d9a55),
    leafLight: flat(0x8cb268),
    hedge: flat(0x86a56a),
    trunk: flat(0x86654b),
    road: flat(0x55575c),
    line: vivid(0xf2efe6),
    water: flat(0x8cc4da),
    wood: flat(0xa9774b),
    parquet: flat(0xd8b287),
    tile: flat(0xebe7de),
    bath: flat(0xcde1ea),
    white: flat(0xfbfaf7),
    sofa: flat(0x6d1f38),
    blanket: flat(0x5d7f9e),
    gold: flat(0xd0ad6b),
    carRed: flat(0x8c2236),
    carBlue: flat(0x33496b),
    carSilver: flat(0xbfc3c8),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

function mesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  shadow = true,
) {
  const item = new THREE.Mesh(geometry, material);
  item.position.set(x, y, z);
  item.castShadow = shadow;
  item.receiveShadow = true;
  parent.add(item);
  return item;
}

const box = (
  parent: THREE.Object3D,
  material: THREE.Material,
  [w, h, d, x, y, z]: Box,
  shadow = true,
) => mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z, shadow);

/* ---------- Bloklar ---------- */

// Bitta qavat fasadi: barcha bloklar shu shablonni ishlatadi.
function facadeTemplate(ground: boolean) {
  const frame: Box[] = [];
  const glass: Box[] = [];
  const brick: Box[] = [];
  const stone: Box[] = [];
  const rail: Box[] = [];
  const front = BLOCK_D / 2;
  const side = BLOCK_W / 2;

  for (const face of [1, -1]) {
    for (const x of [-2.75, -1.05, 1.05, 2.75]) {
      frame.push([1.18, 0.8, 0.06, x, 0.62, face * (front + 0.01)]);
      glass.push([1.02, 0.66, 0.06, x, 0.62, face * (front + 0.035)]);
      frame.push([0.05, 0.66, 0.02, x, 0.62, face * (front + 0.072)]);
    }
    if (!ground) {
      for (const x of [-2.75, 2.75]) {
        stone.push([1.42, 0.08, 0.55, x, 0.19, face * (front + 0.27)]);
        rail.push([1.42, 0.34, 0.04, x, 0.4, face * (front + 0.53)]);
      }
    }
    for (const x of [-(side - 0.2), 0, side - 0.2]) {
      brick.push([0.42, FLOOR_H, 0.1, x, FLOOR_H / 2, face * (front + 0.04)]);
    }
    for (const z of [-1.3, 1.3]) {
      frame.push([0.06, 0.8, 1.02, face * (side + 0.01), 0.62, z]);
      glass.push([0.06, 0.66, 0.86, face * (side + 0.035), 0.62, z]);
    }
    brick.push([0.1, FLOOR_H, 0.6, face * (side + 0.04), FLOOR_H / 2, 0]);
  }

  return {
    frame: boxes(frame),
    glass: boxes(glass),
    brick: boxes(brick),
    band: boxes([[BLOCK_W + 0.16, 0.09, BLOCK_D + 0.16, 0, 0.045, 0]]),
    stone: stone.length ? boxes(stone) : null,
    rail: rail.length ? boxes(rail) : null,
  };
}

function buildRoof(m: Materials) {
  const roof = new THREE.Group();
  const w = BLOCK_W;
  const d = BLOCK_D;
  mesh(roof, boxes([[w + 0.16, 0.12, d + 0.16, 0, 0.06, 0]]), m.band);
  mesh(roof, boxes([[w - 0.2, 0.04, d - 0.2, 0, 0.14, 0]]), m.roof);
  mesh(
    roof,
    boxes([
      [w + 0.16, 0.3, 0.12, 0, 0.27, d / 2 + 0.02],
      [w + 0.16, 0.3, 0.12, 0, 0.27, -d / 2 - 0.02],
      [0.12, 0.3, d + 0.16, w / 2 + 0.02, 0.27, 0],
      [0.12, 0.3, d + 0.16, -w / 2 - 0.02, 0.27, 0],
    ]),
    m.band,
  );
  mesh(
    roof,
    boxes([
      [2.1, 0.7, 2.4, -2.25, 0.5, -0.2],
      [2.8, 0.95, 2.8, 0.35, 0.62, -0.2],
      [1.4, 0.55, 1.9, 2.9, 0.42, -0.3],
    ]),
    m.wall,
  );
  mesh(
    roof,
    boxes([
      [2.3, 0.09, 2.6, -2.25, 0.89, -0.2],
      [3.0, 0.09, 3.0, 0.35, 1.13, -0.2],
      [1.55, 0.09, 2.05, 2.9, 0.73, -0.3],
    ]),
    m.roof,
  );
  mesh(
    roof,
    boxes([
      [2.2, 0.55, 0.05, 0.35, 0.6, 1.23],
      [1.5, 0.4, 0.05, -2.25, 0.5, 1.03],
    ]),
    m.glass,
  );
  return roof;
}

export interface FloorParts {
  group: THREE.Group;
  facade: THREE.Mesh[];
  units: THREE.Mesh[];
  stripes: THREE.Mesh[];
}

export interface BlockParts {
  group: THREE.Group;
  floors: FloorParts[];
  roof: THREE.Group;
}

export function buildBlocks(m: Materials): BlockParts[] {
  const groundFacade = facadeTemplate(true);
  const upperFacade = facadeTemplate(false);
  const unitGeometry = new THREE.BoxGeometry(BLOCK_W - 0.01, FLOOR_H, BLOCK_D);
  // Qavat bo‘ylab bitta chiziq: shu qavatdagi xonadonlar holatini ko‘rsatadi.
  const stripeGeometry = [
    boxes([
      [BLOCK_W - 0.6, 0.11, 0.06, 0, 0.17, BLOCK_D / 2 + 0.1],
      [BLOCK_W - 0.6, 0.11, 0.06, 0, 0.17, -BLOCK_D / 2 - 0.1],
    ]),
  ];

  return PLACES.map((place, index) => {
    const group = new THREE.Group();
    group.position.set(place.x, 0, place.z);
    group.rotation.y = place.yaw;
    group.userData.building = index + 1;

    mesh(group, boxes([[BLOCK_W + 0.3, BASE_Y, BLOCK_D + 0.3, 0, BASE_Y / 2, 0]]), m.stone);
    // Kirish eshigi va soyabon.
    box(group, m.brick, [2.3, 0.1, 0.9, 0, BASE_Y + 1.02, BLOCK_D / 2 + 0.5]);
    box(group, m.glass, [1.2, 0.88, 0.08, 0, BASE_Y + 0.44, BLOCK_D / 2 + 0.13]);
    box(group, m.stone, [1.8, 0.14, 0.8, 0, 0.07, BLOCK_D / 2 + 0.55]);

    const floors: FloorParts[] = [];
    for (let floor = 1; floor <= FLOOR_COUNT; floor++) {
      const floorGroup = new THREE.Group();
      floorGroup.position.y = BASE_Y + (floor - 1) * FLOOR_H;
      floorGroup.userData = { building: index + 1, floor };

      // Qavat bitta hajm bilan ko‘rsatiladi: konsept render aniq xonadon o‘rnini bermaydi.
      const units = [mesh(floorGroup, unitGeometry, m.wall, 0, FLOOR_H / 2, 0)];
      const template = floor === 1 ? groundFacade : upperFacade;
      const facade = (["frame", "glass", "brick", "band", "stone", "rail"] as const).flatMap((key) => {
        const geometry = template[key];
        return geometry ? [mesh(floorGroup, geometry, m[key], 0, 0, 0, key !== "rail")] : [];
      });
      const stripes = stripeGeometry.map((geometry) => {
        const stripe = mesh(floorGroup, geometry, m.available, 0, 0, 0, false);
        stripe.visible = false;
        return stripe;
      });

      group.add(floorGroup);
      floors.push({ group: floorGroup, facade, units, stripes });
    }

    const roof = buildRoof(m);
    roof.position.y = BASE_Y + FLOOR_COUNT * FLOOR_H;
    group.add(roof);
    return { group, floors, roof };
  });
}

/* ---------- Hovli va atrof ---------- */

export function buildLandscape(m: Materials) {
  const land = new THREE.Group();
  const disc = (material: THREE.Material, r: number, h: number, x: number, y: number, z: number) =>
    mesh(land, new THREE.CylinderGeometry(r, r, h, 40), material, x, y, z, h > 0.3);

  box(land, m.paving, [34, 0.6, 34, 0, -0.3, 0], false);
  box(land, m.road, [38, 0.3, 4.6, 0, -0.45, 19.6], false);
  for (let x = -17; x <= 17; x += 2.6) box(land, m.line, [1.2, 0.02, 0.12, x, -0.29, 20.2], false);

  // Markaziy maydon, yo‘laklar va yashil orollar.
  disc(m.walk, 5.4, 0.06, 0, 0.03, 0);
  disc(m.lawn, 3.6, 0.1, 0, 0.05, 0);
  disc(m.stone, 1.5, 0.4, 0, 0.2, 0);
  disc(m.water, 1.25, 0.04, 0, 0.42, 0);
  disc(m.stone, 0.25, 0.9, 0, 0.45, 0);
  for (const place of PLACES) {
    const along = place.x !== 0;
    box(land, m.walk, [along ? 4.4 : 1.6, 0.05, along ? 1.6 : 4.4, place.x * 0.61, 0.035, place.z * 0.61], false);
  }
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) disc(m.lawn, 3, 0.1, x, 0.05, z);

  // Aylana pavilyonlar.
  for (const [x, z] of [[-4.6, 5.4], [5.6, 4.4], [4.4, -5.4]]) {
    disc(m.brick, 1.05, 0.9, x, 0.45, z);
    disc(m.dark, 1.35, 0.14, x, 0.97, z);
  }
  // O‘rindiqlar.
  for (const [x, z, a] of [[-2, 4.6, 0.4], [2, 4.6, -0.4], [-4.8, -1.8, 1.9], [4.8, -1.8, -1.9]]) {
    const bench = new THREE.Group();
    bench.position.set(x, 0, z);
    bench.rotation.y = a;
    box(bench, m.wood, [1.3, 0.1, 0.42, 0, 0.3, 0]);
    box(bench, m.wood, [1.3, 0.34, 0.08, 0, 0.5, -0.2]);
    box(bench, m.dark, [1.1, 0.28, 0.1, 0, 0.14, 0]);
    land.add(bench);
  }

  // Chegara: past butalar va g‘ishtli kirish arkasi.
  box(land, m.hedge, [33, 0.4, 0.5, 0, 0.2, -16.6]);
  box(land, m.hedge, [0.5, 0.4, 33, -16.6, 0.2, 0]);
  box(land, m.hedge, [0.5, 0.4, 33, 16.6, 0.2, 0]);
  box(land, m.hedge, [6.6, 0.4, 0.5, -13.2, 0.2, 16.6]);
  box(land, m.hedge, [23, 0.4, 0.5, 5, 0.2, 16.6]);
  box(land, m.brick, [0.5, 1.9, 0.5, -9.6, 0.95, 16.6]);
  box(land, m.brick, [0.5, 1.9, 0.5, -6.8, 0.95, 16.6]);
  box(land, m.brick, [3.5, 0.45, 0.6, -8.2, 2.05, 16.6]);

  // Yo‘l bo‘yidagi mashinalar.
  const paints = [m.white, m.carSilver, m.carBlue, m.dark, m.carRed];
  [-13, -10.2, -4.6, -1.8, 1, 3.8, 9.4, 12.2].forEach((x, i) => {
    const paint = paints[i % paints.length];
    box(land, paint, [2, 0.42, 1, x, 0.02, 18.4]);
    box(land, paint, [1.05, 0.36, 0.92, x - 0.1, 0.4, 18.4]);
    box(land, m.glass, [1.07, 0.2, 0.94, x - 0.1, 0.42, 18.4], false);
  });

  // Daraxtlar (instancing: yuzlab bo‘lak bir marta chiziladi).
  const spots: [number, number][] = [];
  for (let v = -14.6; v <= 14.6; v += 3.25) {
    spots.push([v, -15.4], [-15.4, v], [15.4, v]);
    if (v < -10.5 || v > -5.5) spots.push([v, 15.2]);
  }
  for (const [x, z] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) {
    spots.push([x - 1.2, z - 0.6], [x + 1.3, z - 0.2], [x - 0.1, z + 1.4]);
  }
  spots.push([-2.2, -0.4], [2.1, 0.9]);

  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.13, 0.8, 6), m.trunk, spots.length);
  const crownGeometry = new THREE.IcosahedronGeometry(0.66, 1);
  const half = Math.ceil(spots.length / 2);
  const crowns = [m.leaf, m.leafLight].map((mat) => new THREE.InstancedMesh(crownGeometry, mat, half));
  const dummy = new THREE.Object3D();
  spots.forEach(([x, z], i) => {
    const size = 0.85 + ((i * 37) % 10) / 30;
    dummy.position.set(x, 0.4, z);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x, 0.8 + size * 0.45, z);
    dummy.scale.set(size, size * 1.12, size);
    dummy.updateMatrix();
    crowns[i % 2].setMatrixAt(Math.floor(i / 2), dummy.matrix);
  });
  if (spots.length % 2) crowns[1].count = half - 1;
  for (const item of [trunk, ...crowns]) {
    item.castShadow = true;
    item.receiveShadow = true;
    land.add(item);
  }

  return land;
}

/* ---------- Xonadon ichi ---------- */

export interface Interior {
  group: THREE.Group;
  // Kameraga qaragan tashqi devor pasaytiriladi.
  walls: { mesh: THREE.Mesh; normal: THREE.Vector3 }[];
  labels: { text: string; position: THREE.Vector3 }[];
}

function furnish(parent: THREE.Group, label: string, w: number, d: number, m: Materials) {
  const set = new THREE.Group();
  const size = Math.min(1, w / 1.35, d / 1.35);
  set.scale.setScalar(size);
  parent.add(set);
  const add = (material: THREE.Material, shape: Box) => box(set, material, shape, false);

  if (label === "Mehmonxona") {
    add(m.gold, [1.15, 0.02, 0.85, 0, 0.08, 0]);
    add(m.sofa, [1.1, 0.2, 0.42, 0, 0.17, 0.4]);
    add(m.sofa, [1.1, 0.26, 0.12, 0, 0.34, 0.58]);
    add(m.sofa, [0.13, 0.22, 0.42, -0.56, 0.28, 0.4]);
    add(m.sofa, [0.13, 0.22, 0.42, 0.56, 0.28, 0.4]);
    add(m.wood, [0.5, 0.16, 0.3, 0, 0.16, -0.05]);
    add(m.dark, [0.9, 0.2, 0.18, 0, 0.17, -0.55]);
    add(m.dark, [0.72, 0.4, 0.04, 0, 0.5, -0.6]);
  } else if (label === "Oshxona") {
    add(m.white, [1.0, 0.36, 0.3, 0, 0.24, -0.48]);
    add(m.wood, [1.02, 0.04, 0.32, 0, 0.44, -0.48]);
    add(m.dark, [0.24, 0.02, 0.2, -0.25, 0.47, -0.48]);
    add(m.wood, [0.6, 0.05, 0.42, 0, 0.32, 0.22]);
    add(m.dark, [0.08, 0.26, 0.08, 0, 0.18, 0.22]);
    for (const x of [-0.46, 0.46]) add(m.sofa, [0.22, 0.24, 0.22, x, 0.18, 0.22]);
  } else if (label === "Yotoqxona") {
    add(m.wood, [0.82, 0.16, 1.05, 0, 0.14, 0.02]);
    add(m.white, [0.76, 0.1, 0.98, 0, 0.27, 0.02]);
    add(m.blanket, [0.78, 0.04, 0.58, 0, 0.34, 0.22]);
    add(m.white, [0.52, 0.08, 0.2, 0, 0.36, -0.34]);
    add(m.wood, [0.82, 0.42, 0.07, 0, 0.27, -0.54]);
    add(m.wood, [0.2, 0.22, 0.22, 0.54, 0.18, -0.38]);
  } else if (label === "Hammom") {
    add(m.white, [0.9, 0.26, 0.48, 0, 0.19, -0.35]);
    add(m.water, [0.76, 0.02, 0.34, 0, 0.33, -0.35]);
    add(m.white, [0.3, 0.3, 0.22, -0.3, 0.21, 0.42]);
    add(m.white, [0.24, 0.2, 0.3, 0.32, 0.16, 0.4]);
  } else {
    add(m.wood, [0.6, 0.5, 0.22, 0, 0.31, -0.42]);
    add(m.gold, [0.34, 0.02, 0.7, 0, 0.08, 0.2]);
  }
}

export function buildInterior(rooms: number, unit: number, m: Materials): Interior {
  const width = BLOCK_W / 2 - 0.14;
  const depth = BLOCK_D - 0.14;
  const group = new THREE.Group();
  group.position.x = 0;
  const walls: Interior["walls"] = [];
  const labels: Interior["labels"] = [];
  const seen = new Set<string>();

  box(group, m.stone, [width + 0.14, 0.1, depth + 0.14, 0, 0.02, 0], false);

  const wall = (x1: number, z1: number, x2: number, z2: number) => {
    const key = [x1, z1, x2, z2].map((v) => v.toFixed(2)).join();
    if (seen.has(key)) return;
    seen.add(key);
    const horizontal = Math.abs(z1 - z2) < 0.01;
    let normal: THREE.Vector3 | null = null;
    if (horizontal && Math.abs(Math.abs(z1) - depth / 2) < 0.03) normal = new THREE.Vector3(0, 0, Math.sign(z1));
    if (!horizontal && Math.abs(Math.abs(x1) - width / 2) < 0.03) normal = new THREE.Vector3(Math.sign(x1), 0, 0);
    const thickness = normal ? 0.11 : 0.07;
    const height = normal ? 0.8 : 0.55;
    const length = (horizontal ? Math.abs(x2 - x1) : Math.abs(z2 - z1)) + thickness;
    const geometry = new THREE.BoxGeometry(
      horizontal ? length : thickness,
      height,
      horizontal ? thickness : length,
    ).translate(0, height / 2, 0);
    const item = mesh(group, geometry, normal ? m.brick : m.band, (x1 + x2) / 2, 0.07, (z1 + z2) / 2, false);
    if (normal) walls.push({ mesh: item, normal });
  };

  for (const [px, py, pw, ph, label] of PLANS[rooms] ?? PLANS[1]) {
    const left = unit === 2 ? 200 - px - pw : px;
    const w = (pw / 180) * width;
    const d = (ph / 130) * depth;
    const x = -width / 2 + ((left - 10) / 180) * width + w / 2;
    // Kamera old tomondan qaraydi: reja yon paneldagi 2D sxema bilan bir xil yo‘nalishda ko‘rinadi.
    const z = -depth / 2 + ((py - 10) / 130) * depth + d / 2;
    const floor = label === "Hammom" ? m.bath : label === "Oshxona" || label === "Dahliz" ? m.tile : m.parquet;
    box(group, floor, [w, 0.02, d, x, 0.08, z], false);
    wall(x - w / 2, z - d / 2, x + w / 2, z - d / 2);
    wall(x - w / 2, z + d / 2, x + w / 2, z + d / 2);
    wall(x - w / 2, z - d / 2, x - w / 2, z + d / 2);
    wall(x + w / 2, z - d / 2, x + w / 2, z + d / 2);

    const holder = new THREE.Group();
    holder.position.set(x, 0.02, z);
    group.add(holder);
    furnish(holder, label, w, d, m);
    labels.push({ text: label, position: new THREE.Vector3(x, 0.75, z) });
  }

  return { group, walls, labels };
}
