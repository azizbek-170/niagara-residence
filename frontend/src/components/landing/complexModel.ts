// Majmuaning 3D modeli: bloklar, hovli va xonadon ichi (konsept).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PLANS } from "./FloorPlan";

export const FLOOR_H = 1.15;
export const BLOCK_W = 8;
export const BLOCK_D = 4.8;
export const BASE_Y = 0.35;
export const FLOOR_COUNT = 5; // Bino besh qavatli; 1-qavatda do‘konlar.

// Renderdagidek bitta burchakli bino: A va B qanotlari burchakda tutashadi.
// Hovli burchak ichida, qanotlarning old tomoni tashqariga qaraydi.
const CORNER = -7.6; // Burchak markazi (x va z bir xil).
const WING = CORNER + (BLOCK_D + BLOCK_W) / 2;
export const PLACES = [
  { x: WING, z: CORNER, yaw: Math.PI, corner: 1 },
  { x: CORNER, z: WING, yaw: -Math.PI / 2, corner: -1 }, // corner: burchak qanotning qaysi uchida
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
    wall: flat(0xf3f1ec),
    trim: flat(0xfffdf9),
    base: flat(0xd5cdbf),
    iron: flat(0x25272b),
    slate: flat(0x3b3331),
    solar: new THREE.MeshStandardMaterial({ color: 0x25406b, roughness: 0.3, metalness: 0.5 }),
    selected: new THREE.MeshLambertMaterial({ color: 0xeab54a, emissive: 0x4a3005 }),
    hover: new THREE.MeshLambertMaterial({ color: 0xf6d996, emissive: 0x241a04 }),
    brick: flat(0xb0643f),
    band: flat(0xf7f2e9),
    frame: flat(0xfcfbf8),
    glass: new THREE.MeshStandardMaterial({ color: 0x3a5874, roughness: 0.2, metalness: 0.4 }),
    stone: flat(0xd2c9b8),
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
    water: flat(0x5f9fbc),
    play: flat(0xc4584a),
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
// Quruvchi renderidagidek: oq devor, arkali balkonli chiqiqlar, pastda do‘konlar.
type FacadeKind = "ground" | "upper" | "top";
const BAYS = [-2.35, 2.35]; // Balkonli chiqiqlar markazi.

function facadeTemplate(kind: FacadeKind) {
  const frame: THREE.BufferGeometry[] = [];
  const glass: THREE.BufferGeometry[] = [];
  const trim: THREE.BufferGeometry[] = [];
  const base: THREE.BufferGeometry[] = [];
  const iron: THREE.BufferGeometry[] = [];
  const front = BLOCK_D / 2;
  const side = BLOCK_W / 2;

  // Har bir devorning o‘z koordinatasi: x — devor bo‘ylab, z — devordan tashqariga.
  const walls = [
    { angle: 0, out: front },
    { angle: Math.PI, out: front },
    { angle: Math.PI / 2, out: side },
    { angle: -Math.PI / 2, out: side },
  ];
  walls.forEach(({ angle, out }, index) => {
    const place = (list: THREE.BufferGeometry[], geometry: THREE.BufferGeometry, x: number, y: number, z: number) =>
      list.push(geometry.translate(x, y, out + z).rotateY(angle));
    const add = (list: THREE.BufferGeometry[], [w, h, d, x, y, z]: Box) =>
      place(list, new THREE.BoxGeometry(w, h, d), x, y, z);
    // Arka: yarim doira oyna va uning oq gardishi.
    const arch = (x: number, y: number, r: number, z: number) => {
      place(glass, new THREE.CircleGeometry(r, 14, 0, Math.PI), x, y, z);
      place(trim, new THREE.TorusGeometry(r + 0.03, 0.04, 4, 14, Math.PI), x, y, z + 0.01);
    };
    const window = (x: number, z: number) => {
      const top = kind === "top";
      add(frame, [0.46, top ? 0.62 : 0.78, 0.04, x, top ? 0.47 : 0.6, z]);
      add(glass, [0.36, top ? 0.54 : 0.68, 0.04, x, top ? 0.47 : 0.6, z + 0.015]);
      add(iron, [0.025, top ? 0.54 : 0.68, 0.02, x, top ? 0.47 : 0.6, z + 0.04]);
      if (top) arch(x, 0.76, 0.19, z + 0.04);
      else add(trim, [0.54, 0.05, 0.08, x, 1.03, z + 0.01]);
    };

    const long = index < 2;
    if (kind === "ground") {
      for (const x of long ? [-3.3, -2.3, -1.3, 1.3, 2.3, 3.3] : [-1.3, 1.3]) {
        add(frame, [0.8, 0.74, 0.04, x, 0.41, 0.01]);
        add(glass, [0.7, 0.68, 0.04, x, 0.4, 0.025]);
        add(trim, [0.14, 0.86, 0.1, x + 0.5, 0.43, 0.04]);
      }
      // Do‘kon peshlavhasi.
      add(iron, [(long ? BLOCK_W : BLOCK_D) + 0.14, 0.2, 0.08, 0, 0.93, 0.05]);
      add(base, [long ? BLOCK_W : BLOCK_D, 0.1, 0.06, 0, 0.05, 0.03]);
      return;
    }

    for (const x of long ? [-0.72, 0, 0.72, -3.7, 3.7] : [-1.3, 1.3]) window(x, 0.01);
    for (const x of long ? [-1.1, 1.1] : [-0.45, 0.45]) add(trim, [0.1, FLOOR_H, 0.07, x, FLOOR_H / 2, 0.03]);
    if (!long) return;

    for (const bay of BAYS) {
      add(trim, [1.96, FLOOR_H, 0.14, bay, FLOOR_H / 2, 0.06]);
      for (const x of [bay - 0.47, bay + 0.47]) {
        const top = kind === "top";
        add(iron, [0.58, top ? 0.62 : 0.82, 0.02, x, top ? 0.45 : 0.55, 0.135]);
        add(glass, [0.5, top ? 0.58 : 0.76, 0.02, x, top ? 0.45 : 0.55, 0.15]);
        add(frame, [0.035, top ? 0.58 : 0.76, 0.02, x, top ? 0.45 : 0.55, 0.165]);
        if (top) arch(x, 0.76, 0.27, 0.165);
        // Balkon va temir panjara.
        add(trim, [0.74, 0.07, 0.3, x, 0.1, 0.28]);
        add(iron, [0.72, 0.035, 0.03, x, 0.43, 0.41]);
        for (let i = 0; i <= 8; i++) add(iron, [0.018, 0.3, 0.018, x - 0.35 + i * 0.0875, 0.28, 0.41]);
      }
      for (const x of [bay - 0.91, bay, bay + 0.91]) add(trim, [0.14, FLOOR_H, 0.2, x, FLOOR_H / 2, 0.1]);
    }
  });

  const merge = (list: THREE.BufferGeometry[]) => {
    if (!list.length) return null;
    const merged = mergeGeometries(list);
    list.forEach((part) => part.dispose());
    return merged;
  };
  return {
    frame: merge(frame),
    glass: merge(glass),
    trim: merge(trim),
    base: merge(base),
    iron: merge(iron),
    band: boxes([[BLOCK_W + 0.16, 0.07, BLOCK_D + 0.16, 0, 0.035, 0]]),
  };
}

// To‘rt nishabli to‘q tom: pastki to‘rtburchak va ustki qirra.
function hipRoof(w: number, d: number, h: number) {
  const x = w / 2;
  const z = d / 2;
  const r = x - z; // qirraning yarim uzunligi
  const a = [-x, 0, z], b = [x, 0, z], c = [x, 0, -z], e = [-x, 0, -z];
  const p = [-r, h, 0], q = [r, h, 0];
  const points = [a, b, q, a, q, p, c, e, p, c, p, q, b, c, q, e, a, p].flat();
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function buildRoof(m: Materials) {
  const roof = new THREE.Group();
  const w = BLOCK_W + 0.5;
  const d = BLOCK_D + 0.5;
  const h = 1.35;
  mesh(roof, boxes([[BLOCK_W + 0.34, 0.2, BLOCK_D + 0.34, 0, 0.1, 0]]), m.trim);
  mesh(roof, hipRoof(w, d, h), m.slate, 0, 0.2, 0);

  // Quyosh panellari ikki uzun nishabda.
  const tilt = Math.atan2(h, d / 2);
  for (const face of [1, -1]) {
    for (const x of [-2.1, -0.7, 0.7, 2.1]) {
      const panel = mesh(roof, new THREE.BoxGeometry(0.95, 0.05, 1.05), m.solar);
      panel.position.set(x, 0.2 + h * 0.5 + 0.04, (face * d) / 4);
      panel.rotation.x = face * tilt;
    }
  }

  // Balkonli chiqiqlar ustidagi peshtoq va temir toj.
  const trim: Box[] = [];
  const iron: Box[] = [];
  for (const face of [1, -1]) {
    for (const bay of BAYS) {
      const z = face * (BLOCK_D / 2 + 0.14);
      trim.push([2.04, 0.5, 0.22, bay, 0.34, z]);
      trim.push([2.18, 0.08, 0.34, bay, 0.63, z]);
      iron.push([2.04, 0.035, 0.03, bay, 0.93, z]);
      for (let i = 0; i <= 16; i++) iron.push([0.025, 0.26, 0.025, bay - 1.01 + i * 0.126, 0.79, z]);
    }
  }
  mesh(roof, boxes(trim), m.trim);
  mesh(roof, boxes(iron), m.iron);
  return roof;
}

// Ikki qanotni bog‘lovchi burchak qismi.
function buildCorner(m: Materials) {
  const corner = new THREE.Group();
  corner.position.set(CORNER, 0, CORNER);
  const size = BLOCK_D;
  const height = FLOOR_COUNT * FLOOR_H;
  box(corner, m.stone, [size + 0.3, BASE_Y, size + 0.3, 0, BASE_Y / 2, 0]);
  box(corner, m.wall, [size, height, size, 0, BASE_Y + height / 2, 0]);
  const trim: Box[] = [];
  const glass: Box[] = [];
  for (let floor = 0; floor < FLOOR_COUNT; floor++) {
    const y = BASE_Y + floor * FLOOR_H;
    trim.push([size + 0.16, 0.07, size + 0.16, 0, y + 0.035, 0]);
    for (const offset of [-1.2, 0, 1.2]) {
      const tall = floor === 0 ? 0.66 : 0.74;
      for (const face of [1, -1]) {
        glass.push([0.5, tall, 0.04, offset, y + 0.56, face * (size / 2 + 0.02)]);
        glass.push([0.04, tall, 0.5, face * (size / 2 + 0.02), y + 0.56, offset]);
      }
    }
  }
  trim.push([size + 0.34, 0.2, size + 0.34, 0, BASE_Y + height + 0.1, 0]);
  mesh(corner, boxes(trim), m.trim);
  mesh(corner, boxes(glass), m.glass);
  return corner;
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
  const groundFacade = facadeTemplate("ground");
  const upperFacade = facadeTemplate("upper");
  const topFacade = facadeTemplate("top");
  const unitGeometry = new THREE.BoxGeometry(BLOCK_W - 0.01, FLOOR_H, BLOCK_D);
  // Qavat bo‘ylab bitta chiziq: shu qavatdagi xonadonlar holatini ko‘rsatadi.
  const stripeGeometry = [
    boxes([
      [BLOCK_W - 0.6, 0.11, 0.06, 0, 0.17, BLOCK_D / 2 + 0.19],
      [BLOCK_W - 0.6, 0.11, 0.06, 0, 0.17, -BLOCK_D / 2 - 0.19],
    ]),
  ];

  return PLACES.map((place, index) => {
    const group = new THREE.Group();
    group.position.set(place.x, 0, place.z);
    group.rotation.y = place.yaw;
    group.userData.building = index + 1;

    mesh(group, boxes([[BLOCK_W + 0.3, BASE_Y, BLOCK_D + 0.3, 0, BASE_Y / 2, 0]]), m.stone);
    // Kirish eshigi va soyabon.
    box(group, m.slate, [1.6, 0.1, 0.8, 0, BASE_Y + 1.02, BLOCK_D / 2 + 0.5]);
    box(group, m.glass, [1.2, 0.88, 0.08, 0, BASE_Y + 0.44, BLOCK_D / 2 + 0.13]);
    box(group, m.stone, [1.8, 0.14, 0.8, 0, 0.07, BLOCK_D / 2 + 0.55]);

    const floors: FloorParts[] = [];
    for (let floor = 1; floor <= FLOOR_COUNT; floor++) {
      const floorGroup = new THREE.Group();
      floorGroup.position.y = BASE_Y + (floor - 1) * FLOOR_H;
      floorGroup.userData = { building: index + 1, floor };

      // Qavat bitta hajm bilan ko‘rsatiladi: konsept render aniq xonadon o‘rnini bermaydi.
      const units = [mesh(floorGroup, unitGeometry, m.wall, 0, FLOOR_H / 2, 0)];
      const template = floor === 1 ? groundFacade : floor === FLOOR_COUNT ? topFacade : upperFacade;
      const facade = (["frame", "glass", "trim", "base", "iron", "band"] as const).flatMap((key) => {
        const geometry = template[key];
        return geometry ? [mesh(floorGroup, geometry, m[key])] : [];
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
    // Tom qirrasi burchakkacha davom etadi (ichki ko‘rinishda tom bilan birga yashirinadi).
    const reach = WING - CORNER;
    const depth = BLOCK_D + 0.5;
    mesh(roof, hipRoof(reach - 1.6 + depth, depth, 1.35), m.slate, (place.corner * (reach + 1.6)) / 2, 0.2, 0);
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

  land.add(buildCorner(m));

  const car = (paint: THREE.Material, x: number, y: number, z: number, angle = 0) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.rotation.y = angle;
    box(group, paint, [2, 0.42, 1, 0, 0.22, 0]);
    box(group, paint, [1.05, 0.36, 0.92, -0.1, 0.6, 0]);
    box(group, m.glass, [1.07, 0.2, 0.94, -0.1, 0.62, 0], false);
    land.add(group);
  };
  const paints = [m.white, m.carSilver, m.carBlue, m.dark, m.carRed];

  // Hovli (burchak ichi): avtoturargoh.
  box(land, m.road, [14.2, 0.04, 14.2, 2, 0.02, 2], false);
  for (let i = 0; i <= 7; i++) {
    const v = -3.6 + i * 1.6;
    box(land, m.line, [0.08, 0.02, 2.4, v, 0.05, 7.6], false);
    box(land, m.line, [2.4, 0.02, 0.08, 7.6, 0.05, v], false);
  }
  [0, 1, 3, 4, 6].forEach((i) => car(paints[i % paints.length], -2.8 + i * 1.6, 0.04, 7.6, Math.PI / 2));
  [0, 2, 3, 5].forEach((i) => car(paints[(i + 2) % paints.length], 7.6, 0.04, -2.8 + i * 1.6));

  // Bolalar maydonchasi: yashil hoshiya, rezina qoplama, uycha, sirpanchiq va arg‘imchoq.
  box(land, m.walk, [6, 0.14, 5, 0.6, 0.07, 0.6], false);
  box(land, m.lawn, [5.6, 0.04, 4.6, 0.6, 0.16, 0.6], false);
  box(land, m.play, [4.6, 0.04, 3.6, 0.6, 0.19, 0.6], false);
  for (const dx of [-0.45, 0.45]) {
    for (const dz of [-0.45, 0.45]) box(land, m.wood, [0.12, 1.3, 0.12, -0.5 + dx, 0.84, 0.1 + dz]);
  }
  box(land, m.wood, [1.1, 0.1, 1.1, -0.5, 0.75, 0.1]);
  const cap = mesh(land, new THREE.ConeGeometry(0.95, 0.55, 4), m.slate, -0.5, 1.76, 0.1);
  cap.rotation.y = Math.PI / 4;
  const slide = box(land, m.water, [1.3, 0.07, 0.45, 0.6, 0.5, 0.1]);
  slide.rotation.z = -0.45;
  for (const x of [1.1, 2.7]) box(land, m.dark, [0.1, 1.2, 0.1, x, 0.8, 1.6]);
  box(land, m.dark, [1.7, 0.09, 0.09, 1.9, 1.4, 1.6]);
  for (const x of [1.55, 2.25]) {
    box(land, m.dark, [0.03, 0.75, 0.03, x, 0.98, 1.6], false);
    box(land, m.gold, [0.4, 0.06, 0.24, x, 0.6, 1.6]);
  }

  // Sport maydonchasi.
  box(land, m.dark, [4.4, 0.04, 6.4, 12.6, 0.03, 2], false);
  box(land, m.play, [1.3, 0.02, 2.4, 12.6, 0.07, 2], false);
  for (const z of [-0.9, 4.9]) {
    box(land, m.stone, [0.12, 1.5, 0.12, 12.6, 0.75, z]);
    box(land, m.white, [0.9, 0.55, 0.06, 12.6, 1.6, z]);
  }

  for (const [x, z] of [[9.5, -9], [-8.5, 9], [12, 12]]) disc(m.lawn, 2.8, 0.1, x, 0.05, z);

  // Daryo tomondagi bog‘: maysazor, yo‘lak va olti qirrali shiyponlar.
  box(land, m.lawn, [6, 0.06, 32, -13.4, 0.03, 0], false);
  box(land, m.walk, [1.2, 0.04, 32, -11.3, 0.07, 0], false);
  for (const z of [-11, -5, 1, 7]) {
    disc(m.walk, 1.6, 0.05, -13.4, 0.09, z);
    mesh(land, new THREE.CylinderGeometry(1.1, 1.1, 0.24, 6), m.wood, -13.4, 0.2, z);
    for (let i = 0; i < 6; i++) {
      const angle = (i * Math.PI) / 3;
      box(land, m.wood, [0.11, 1.25, 0.11, -13.4 + Math.sin(angle) * 0.95, 0.9, z + Math.cos(angle) * 0.95]);
    }
    mesh(land, new THREE.ConeGeometry(1.5, 0.8, 6), m.slate, -13.4, 1.92, z);
  }

  // Qorasuv: beton qirg‘oqlar orasidagi suv va panjara.
  box(land, m.water, [4.4, 0.1, 38, -19.6, -0.45, 0], false);
  box(land, m.stone, [0.6, 0.7, 38, -17.2, -0.25, 0]);
  box(land, m.stone, [0.6, 0.7, 38, -22.0, -0.25, 0]);
  for (let z = -18; z <= 18; z += 1.5) box(land, m.iron, [0.08, 0.55, 0.08, -17.15, 0.37, z]);
  box(land, m.iron, [0.07, 0.07, 36, -17.15, 0.66, 0], false);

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
  [-13, -10.2, -4.6, -1.8, 1, 3.8, 9.4, 12.2].forEach((x, i) => car(paints[i % paints.length], x, -0.3, 18.4));

  // Daraxtlar (instancing: yuzlab bo‘lak bir marta chiziladi).
  const spots: [number, number][] = [];
  for (let v = -14.6; v <= 14.6; v += 3.25) {
    spots.push([v, -15.4], [-15.6, v], [15.4, v]);
    if (v < -10.5 || v > -5.5) spots.push([v, 15.2]);
  }
  for (const [x, z] of [[9.5, -9], [-8.5, 9], [12, 12]]) {
    spots.push([x - 1.2, z - 0.6], [x + 1.3, z - 0.2], [x - 0.1, z + 1.4]);
  }
  // Shiyponlar orasidagi daraxtlar.
  for (const z of [-8, -2, 4, 10, 13]) spots.push([-13.8, z]);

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

export function furnish(parent: THREE.Group, label: string, w: number, d: number, m: Materials) {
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
