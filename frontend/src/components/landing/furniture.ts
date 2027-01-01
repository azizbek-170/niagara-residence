// Xonadon mebellari (konsept). O‘lchamlar metrda; maket ham, 3D sayr ham shu modulni ishlatadi.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

export type Side = "n" | "s" | "e" | "w"; // n = -z, s = +z, e = +x, w = -x

/* ---------- Teksturalar va materiallar ---------- */

function canvasTexture(size: number, draw: (g: CanvasRenderingContext2D, random: () => number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  draw(canvas.getContext("2d")!, random);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Archasimon (herringbone) parket: taxtalar ikki yo‘nalishda navbatlashadi.
const parquetTexture = () =>
  canvasTexture(512, (g, random) => {
    const u = 32; // taxta eni; uzunligi 4 ta en
    g.fillStyle = "#9c744c";
    g.fillRect(0, 0, 512, 512);
    const tones = Array.from({ length: 64 }, () => `hsl(28 ${32 + random() * 8}% ${42 + random() * 9}%)`);
    const plank = (x: number, y: number, w: number, h: number, tone: number) => {
      for (const ox of [-512, 0, 512]) {
        for (const oy of [-512, 0, 512]) {
          g.fillStyle = tones[tone % tones.length];
          g.fillRect(x + ox, y + oy, w, h);
          g.strokeStyle = "rgba(70,45,22,.4)";
          g.strokeRect(x + ox, y + oy, w, h);
        }
      }
    };
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 2; j++) {
        const x = (i + j * 8) * u;
        const y = i * u;
        plank(x % 512, y % 512, 4 * u, u, i * 5 + j * 11);
        plank((x + 4 * u) % 512, (y - 3 * u + 512) % 512, u, 4 * u, i * 7 + j * 3 + 1);
      }
    }
  });

const tileTexture = (color: string) => () =>
  canvasTexture(256, (g, random) => {
    g.fillStyle = color;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(120,110,100,${random() * 0.07})`;
      g.fillRect(random() * 256, random() * 256, 3, 3);
    }
    g.strokeStyle = "rgba(140,130,120,.55)";
    g.lineWidth = 3;
    for (const p of [0, 128, 256]) {
      g.strokeRect(p, 0, 0.1, 256);
      g.strokeRect(0, p, 256, 0.1);
    }
  });

const rugTexture = () =>
  canvasTexture(256, (g, random) => {
    g.fillStyle = "#d8cfbd";
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = "#a2957c";
    for (const [inset, width] of [[12, 6], [28, 2]]) {
      g.lineWidth = width;
      g.strokeRect(inset, inset, 256 - 2 * inset, 256 - 2 * inset);
    }
    g.lineWidth = 2;
    for (let r = 70; r > 10; r -= 18) {
      g.beginPath();
      g.moveTo(128, 128 - r);
      g.lineTo(128 + r, 128);
      g.lineTo(128, 128 + r);
      g.lineTo(128 - r, 128);
      g.closePath();
      g.stroke();
    }
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = `rgba(110,95,70,${random() * 0.12})`;
      g.fillRect(random() * 256, random() * 256, 2, 2);
    }
  });

const fabricTexture = () =>
  canvasTexture(128, (g, random) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(0,0,0,${random() * 0.13})`;
      g.fillRect(random() * 128, random() * 128, random() > 0.5 ? 5 : 1, random() > 0.5 ? 1 : 5);
    }
  });

const shadowTexture = () =>
  canvasTexture(128, (g) => {
    const gradient = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    gradient.addColorStop(0, "rgba(0,0,0,.42)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gradient;
    g.fillRect(0, 0, 128, 128);
  });

const pictureTexture = () =>
  canvasTexture(256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, "#e9d9c0");
    sky.addColorStop(1, "#c98f6d");
    g.fillStyle = sky;
    g.fillRect(0, 0, 256, 256);
    for (const [color, base, peak] of [["#8a6a72", 190, 90], ["#54384a", 225, 140], ["#2f2633", 256, 195]] as const) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, base);
      g.quadraticCurveTo(90, peak - 30, 150, peak + 30);
      g.quadraticCurveTo(210, peak - 10, 256, base - 20);
      g.lineTo(256, 256);
      g.lineTo(0, 256);
      g.fill();
    }
  });

function createSet() {
  const textures: THREE.Texture[] = [];
  const texture = (make: () => THREE.Texture) => {
    const item = make();
    textures.push(item);
    return item;
  };
  const std = (color: number, roughness = 0.75, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const weave = texture(fabricTexture);
  const materials = {
    parquet: std(0xffffff, 0.55, { map: texture(parquetTexture) }),
    tile: std(0xffffff, 0.3, { map: texture(tileTexture("#e9e4da")) }),
    bathTile: std(0xffffff, 0.2, { map: texture(tileTexture("#cfdfe3")) }),
    rug: std(0xffffff, 0.95, { map: texture(rugTexture) }),
    sofa: std(0x858c70, 0.88),
    cushion: std(0xd9c3b0, 0.95, { map: weave }),
    accent: std(0xc2ac85, 0.9, { map: weave }),
    linen: std(0xf7f4ee, 0.95, { map: weave }),
    blanket: std(0x9aa189, 0.95, { map: weave }),
    curtain: std(0xd8c3a5, 0.95, { map: weave, side: THREE.DoubleSide }),
    wood: std(0xa57c55, 0.5),
    darkWood: std(0x4d3426, 0.45),
    white: std(0xf6f4ef, 0.35),
    stone: std(0x3d3b3a, 0.2),
    marble: std(0xf1ede6, 0.12),
    cabinet: std(0xaeb39c, 0.45),
    black: std(0x17181a, 0.25, { metalness: 0.3 }),
    screen: std(0x0d1117, 0.08, { metalness: 0.6 }),
    steel: std(0xc3c7cb, 0.28, { metalness: 0.85 }),
    brass: std(0xc9a35f, 0.3, { metalness: 0.85 }),
    mirror: std(0xdfe8ee, 0.04, { metalness: 1 }),
    water: std(0xcfe6ea, 0.05, { metalness: 0.2 }),
    leaf: std(0x4f7d3c, 0.8),
    pot: std(0xb7674a, 0.8),
    glow: std(0xfff1cf, 0.6, { emissive: 0xffd58a, emissiveIntensity: 0.9 }),
    picture: std(0xffffff, 0.8, { map: texture(pictureTexture) }),
    shadow: new THREE.MeshBasicMaterial({
      map: texture(shadowTexture),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  };
  return { materials, textures };
}

let cached: ReturnType<typeof createSet> | null = null;
const materials = () => (cached ??= createSet()).materials;

// GPU xotirasini bo‘shatadi; keyingi chizishda three.js o‘zi qayta yuklaydi.
export function disposeFurniture() {
  cached?.textures.forEach((t) => t.dispose());
  if (cached) Object.values(cached.materials).forEach((m) => m.dispose());
  cached = null;
}

/* ---------- Yordamchi shakllar ---------- */

type Kind = keyof ReturnType<typeof createSet>["materials"];
type V3 = [number, number, number];

function kit(set: THREE.Group) {
  const m = materials();
  const put = (geometry: THREE.BufferGeometry, kind: Kind, [x, y, z]: V3) => {
    const item = new THREE.Mesh(geometry, m[kind]);
    item.position.set(x, y, z);
    set.add(item);
    return item;
  };
  // o‘lcham [eni, balandligi, chuqurligi], o‘rni — pastki yuzaning markazi.
  const box = (kind: Kind, [w, h, d]: V3, [x, y, z]: V3, radius = 0.02) =>
    put(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, w / 2, h / 2, d / 2)), kind, [x, y + h / 2, z]);
  const cylinder = (kind: Kind, top: number, bottom: number, h: number, [x, y, z]: V3) =>
    put(new THREE.CylinderGeometry(top, bottom, h, 20), kind, [x, y + h / 2, z]);
  const ball = (kind: Kind, r: number, position: V3, squash = 1) => {
    const item = put(new THREE.SphereGeometry(r, 16, 12), kind, position);
    item.scale.y = squash;
    return item;
  };
  const shadow = (w: number, d: number, x: number, z: number) => {
    put(new THREE.PlaneGeometry(w * 1.3, d * 1.3), "shadow", [x, 0.012, z]).rotation.x = -Math.PI / 2;
  };
  const legs = (kind: Kind, w: number, d: number, h: number, x: number, z: number) => {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) cylinder(kind, 0.025, 0.018, h, [x + (sx * w) / 2, 0, z + (sz * d) / 2]);
    }
  };
  const plant = (x: number, z: number) => {
    shadow(0.4, 0.4, x, z);
    cylinder("pot", 0.17, 0.12, 0.34, [x, 0, z]);
    for (const [dx, y, dz, r] of [[0, 0.72, 0, 0.19], [0.11, 0.56, 0.05, 0.13], [-0.1, 0.6, -0.06, 0.14], [0.02, 0.95, 0.02, 0.12]]) {
      ball("leaf", r, [x + dx, y, z + dz], 1.15);
    }
  };
  return { box, cylinder, ball, shadow, legs, plant, put };
}

type Kit = ReturnType<typeof kit>;

/* ---------- Xonalar: asosiy devor +z da, mebel -z ga qaraydi ---------- */

function living({ box, cylinder, ball, shadow, legs, plant, put }: Kit, w: number, d: number) {
  const back = d / 2;
  const sw = Math.min(2.4, w - 0.7);
  const sz = back - 0.55;
  const rug = put(new THREE.PlaneGeometry(Math.min(2.6, w * 0.75), Math.min(1.8, d * 0.5)), "rug", [0, 0.015, sz - 1.05]);
  rug.rotation.x = -Math.PI / 2;
  // Divan
  shadow(sw, 1, 0, sz);
  legs("darkWood", sw - 0.2, 0.7, 0.1, 0, sz);
  box("sofa", [sw, 0.22, 0.92], [0, 0.1, sz], 0.06);
  for (const x of [-1, 0, 1]) {
    box("sofa", [(sw - 0.4) / 3 - 0.01, 0.16, 0.66], [(x * (sw - 0.4)) / 3, 0.3, sz - 0.09], 0.07);
    box("sofa", [(sw - 0.4) / 3 - 0.01, 0.46, 0.2], [(x * (sw - 0.4)) / 3, 0.42, sz + 0.2], 0.09);
  }
  box("sofa", [sw, 0.5, 0.16], [0, 0.3, sz + 0.39], 0.07);
  for (const side of [-1, 1]) {
    box("sofa", [0.2, 0.34, 0.92], [(side * (sw - 0.2)) / 2, 0.3, sz], 0.09);
    box(side < 0 ? "cushion" : "accent", [0.4, 0.36, 0.14], [side * (sw / 2 - 0.42), 0.46, sz + 0.04], 0.07).rotation.z =
      side * 0.18;
  }
  // Yumaloq marmar kofe stoli, jez oyoqlarda
  const tz = sz - 1.1;
  shadow(0.9, 0.9, 0, tz);
  for (const [r, y] of [[0.4, 0.03], [0.43, 0.38]]) {
    put(new THREE.TorusGeometry(r, 0.012, 8, 48).rotateX(Math.PI / 2), "brass", [0, y, tz]);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    cylinder("brass", 0.012, 0.012, 0.38, [Math.cos(a) * 0.41, 0.02, tz + Math.sin(a) * 0.41]);
  }
  cylinder("marble", 0.46, 0.46, 0.035, [0, 0.39, tz]);
  box("cabinet", [0.24, 0.035, 0.18], [-0.18, 0.425, tz]);
  // Vaza va zaytun shoxlari
  cylinder("darkWood", 0.055, 0.075, 0.2, [0.14, 0.425, tz]);
  for (let i = 0; i < 90; i++) {
    const a = i * 2.4;
    const r = 0.02 + (i % 9) * 0.017;
    const leaf = ball("leaf", 0.022, [0.14 + Math.cos(a) * r, 0.64 + (i % 13) * 0.022, tz + Math.sin(a) * r]);
    leaf.scale.set(0.45, 1.3, 0.25);
    leaf.rotation.set(Math.sin(a) * 0.8, a, Math.cos(a) * 0.8);
  }
  // Televizor va tumba
  const fz = -d / 2 + 0.28;
  const tw = Math.min(1.9, w - 0.8);
  shadow(tw, 0.45, 0, fz);
  box("cabinet", [tw, 0.42, 0.42], [0, 0.08, fz]);
  box("marble", [tw + 0.03, 0.025, 0.44], [0, 0.5, fz], 0.006);
  for (const x of [-1, 0, 1]) box("brass", [0.14, 0.015, 0.015], [(x * tw) / 3, 0.33, fz + 0.22], 0.005);
  box("black", [Math.min(1.35, tw), 0.76, 0.045], [0, 0.78, fz - 0.12], 0.008);
  box("screen", [Math.min(1.29, tw - 0.06), 0.7, 0.01], [0, 0.81, fz - 0.092], 0.002);
  // Torsher va o‘simlik
  const lx = -w / 2 + 0.3;
  cylinder("black", 0.14, 0.16, 0.03, [lx, 0, back - 0.3]);
  cylinder("brass", 0.014, 0.014, 1.45, [lx, 0, back - 0.3]);
  cylinder("glow", 0.14, 0.22, 0.28, [lx, 1.38, back - 0.3]);
  if (w > 3) plant(w / 2 - 0.3, back - 0.3);
  // Surat ikki yonida devor chiroqlari
  for (const side of [-1, 1]) {
    const x = side * Math.min(0.85, w / 2 - 0.25);
    box("brass", [0.05, 0.22, 0.03], [x, 1.4, back - 0.09], 0.008);
    cylinder("glow", 0.05, 0.075, 0.13, [x, 1.6, back - 0.15]);
  }
  // Devordagi surat
  box("brass", [1.06, 0.66, 0.03], [0, 1.22, back - 0.09], 0.005);
  box("picture", [1, 0.6, 0.01], [0, 1.25, back - 0.11], 0.002);
}

function kitchen({ box, cylinder, ball, shadow, legs, put }: Kit, w: number, d: number) {
  const back = d / 2;
  const fridge = w > 2.4 ? 0.68 : 0;
  const run = Math.min(3, w - fridge - 0.2);
  const x0 = -w / 2 + 0.1 + run / 2;
  const cz = back - 0.38;
  const units = Math.max(3, Math.round(run / 0.55));
  const step = run / units;
  shadow(run, 0.62, x0, cz);
  box("darkWood", [run, 0.1, 0.52], [x0, 0, cz + 0.03]);
  box("cabinet", [run, 0.76, 0.58], [x0, 0.1, cz], 0.012);
  box("marble", [run + 0.02, 0.05, 0.62], [x0, 0.86, cz - 0.01], 0.008);
  box("bathTile", [run, 0.55, 0.02], [x0, 0.91, back - 0.08], 0.002);
  for (let i = 0; i < units; i++) {
    const x = x0 - run / 2 + step * (i + 0.5);
    box("cabinet", [step - 0.02, 0.7, 0.02], [x, 0.13, cz - 0.295], 0.006);
    box("steel", [0.14, 0.015, 0.02], [x, 0.74, cz - 0.32], 0.005);
    box("cabinet", [step - 0.015, 0.62, 0.34], [x, 1.48, back - 0.23], 0.008);
    box("brass", [0.015, 0.14, 0.02], [x + step / 2 - 0.07, 1.52, back - 0.41], 0.005);
  }
  // Plita, duxovka va yuvgich
  const stove = x0 - step;
  box("black", [0.52, 0.012, 0.48], [stove, 0.91, cz - 0.01], 0.004);
  for (const [dx, dz] of [[-0.12, -0.11], [0.12, -0.11], [-0.12, 0.11], [0.12, 0.11]]) {
    cylinder("steel", 0.075, 0.075, 0.008, [stove + dx, 0.92, cz - 0.01 + dz]);
  }
  box("screen", [step - 0.08, 0.4, 0.015], [stove, 0.28, cz - 0.31], 0.004);
  const sink = x0 + step;
  box("steel", [0.5, 0.015, 0.4], [sink, 0.91, cz - 0.02], 0.004);
  box("black", [0.38, 0.016, 0.28], [sink, 0.912, cz - 0.04], 0.004);
  cylinder("steel", 0.016, 0.016, 0.26, [sink, 0.91, cz + 0.17]);
  box("steel", [0.03, 0.025, 0.18], [sink, 1.15, cz + 0.09], 0.008);
  cylinder("cushion", 0.07, 0.06, 0.17, [x0 + run / 2 - 0.14, 0.91, cz + 0.08]);
  if (fridge) {
    const fx = w / 2 - 0.42;
    shadow(0.66, 0.66, fx, cz);
    box("steel", [0.64, 1.85, 0.64], [fx, 0, cz - 0.01], 0.035);
    box("black", [0.64, 0.012, 0.012], [fx, 1.18, cz - 0.335], 0.002);
    for (const y of [0.62, 1.32]) box("black", [0.025, 0.42, 0.035], [fx - 0.24, y, cz - 0.35], 0.008);
  }
  // Ovqat stoli va stullar
  const tz = -d / 2 + Math.min(1, d * 0.3);
  const tw = Math.min(1.4, w - 1);
  if (d > 2.4) {
    shadow(tw + 0.4, 1.3, 0, tz);
    legs("darkWood", tw - 0.14, 0.62, 0.72, 0, tz);
    box("wood", [tw, 0.05, 0.8], [0, 0.72, tz], 0.02);
    for (const sx of [-0.3, 0.3]) {
      for (const side of [-1, 1]) {
        const z = tz + side * 0.55;
        legs("darkWood", 0.34, 0.34, 0.44, sx * tw, z);
        box("accent", [0.42, 0.07, 0.42], [sx * tw, 0.43, z], 0.03);
        box("darkWood", [0.4, 0.46, 0.045], [sx * tw, 0.5, z + side * 0.2], 0.02);
      }
      cylinder("white", 0.13, 0.11, 0.015, [sx * tw, 0.77, tz]);
    }
    cylinder("brass", 0.07, 0.09, 0.14, [0, 0.77, tz]);
    ball("leaf", 0.11, [0, 0.98, tz]);
    cylinder("black", 0.006, 0.006, 0.7, [0, 1.95, tz]);
    put(new THREE.ConeGeometry(0.22, 0.2, 24, 1, true), "curtain", [0, 1.9, tz]);
    ball("glow", 0.07, [0, 1.83, tz]);
  }
}

function bedroom({ box, cylinder, shadow, legs, plant }: Kit, w: number, d: number) {
  const back = d / 2;
  const bw = Math.min(1.6, w - 0.8);
  const bl = Math.min(2.05, d - 0.6);
  const bz = back - 0.12 - bl / 2;
  box("rug", [Math.min(w - 0.3, bw + 0.9), 0.012, 1.1], [0, 0.005, bz - bl / 2 + 0.35], 0.004);
  shadow(bw, bl, 0, bz);
  box("darkWood", [bw + 0.1, 0.26, bl], [0, 0.07, bz], 0.03);
  legs("black", bw - 0.1, bl - 0.2, 0.07, 0, bz);
  box("linen", [bw, 0.2, bl - 0.08], [0, 0.3, bz], 0.08);
  box("blanket", [bw + 0.06, 0.09, bl * 0.62], [0, 0.45, bz - bl * 0.18], 0.04);
  box("accent", [bw + 0.08, 0.035, 0.36], [0, 0.535, bz - bl * 0.34], 0.015);
  for (const x of [-1, 1]) box("linen", [bw / 2 - 0.12, 0.15, 0.42], [(x * bw) / 4, 0.49, bz + bl / 2 - 0.32], 0.07);
  box("cushion", [0.44, 0.13, 0.26], [0, 0.55, bz + bl / 2 - 0.55], 0.06);
  // Yumshoq bosh taxta
  for (let i = 0; i < 5; i++) {
    box("sofa", [(bw + 0.12) / 5 - 0.012, 0.8, 0.1], [((i - 2) * (bw + 0.12)) / 5, 0.3, back - 0.13], 0.04);
  }
  for (const side of [-1, 1]) {
    const x = side * (bw / 2 + 0.3);
    if (Math.abs(x) + 0.22 > w / 2) continue;
    shadow(0.42, 0.4, x, back - 0.3);
    box("wood", [0.42, 0.46, 0.4], [x, 0.05, back - 0.3], 0.015);
    box("brass", [0.12, 0.014, 0.02], [x, 0.38, back - 0.51], 0.004);
    cylinder("brass", 0.04, 0.07, 0.24, [x, 0.51, back - 0.3]);
    cylinder("glow", 0.09, 0.14, 0.18, [x, 0.72, back - 0.3]);
  }
  // Shkaf oyoq tomonda, chapda
  const ww = Math.min(1.5, w - 1.4);
  const fz = -d / 2 + 0.34;
  if (ww > 0.6 && bz - bl / 2 - fz > 0.45) {
    const x = -w / 2 + ww / 2 + 0.1;
    shadow(ww, 0.55, x, fz);
    box("white", [ww, 2.15, 0.52], [x, 0, fz], 0.015);
    box("black", [0.01, 2.05, 0.01], [x, 0.05, fz + 0.265], 0.002);
    for (const dx of [-0.07, 0.07]) box("brass", [0.02, 0.5, 0.025], [x + dx, 0.85, fz + 0.27], 0.006);
    plant(w / 2 - 0.3, fz);
  }
}

function bathroom({ box, cylinder, ball, shadow, put }: Kit, w: number, d: number) {
  const back = d / 2;
  const tw = Math.min(1.7, w - 0.15);
  const tz = back - 0.46;
  shadow(tw, 0.75, 0, tz);
  box("white", [tw, 0.55, 0.75], [0, 0, tz], 0.14);
  box("water", [tw - 0.2, 0.02, 0.53], [0, 0.55, tz], 0.008);
  cylinder("steel", 0.018, 0.018, 0.3, [tw / 2 - 0.12, 0.55, back - 0.12]);
  box("steel", [0.14, 0.025, 0.03], [tw / 2 - 0.18, 0.84, back - 0.13], 0.008);
  // Qo‘l yuvgich, ko‘zgu bilan (chap devorda)
  const sx = -w / 2 + 0.34;
  const sz = -d / 2 + 0.5;
  shadow(0.5, 0.7, sx, sz);
  box("wood", [0.46, 0.48, 0.66], [sx, 0.32, sz], 0.012);
  box("white", [0.48, 0.07, 0.68], [sx, 0.8, sz], 0.02);
  const basin = cylinder("white", 0.19, 0.13, 0.11, [sx, 0.87, sz]);
  basin.scale.z = 1.25;
  cylinder("water", 0.16, 0.16, 0.005, [sx, 0.975, sz]).scale.z = 1.25;
  cylinder("steel", 0.014, 0.014, 0.24, [sx - 0.18, 0.87, sz]);
  box("steel", [0.13, 0.02, 0.025], [sx - 0.12, 1.09, sz], 0.006);
  box("brass", [0.03, 0.75, 0.62], [-w / 2 + 0.085, 1.18, sz], 0.01);
  box("mirror", [0.012, 0.69, 0.56], [-w / 2 + 0.105, 1.21, sz], 0.004);
  // Hojatxona (o‘ng devorda)
  const ux = w / 2 - 0.38;
  shadow(0.5, 0.42, ux, sz);
  box("white", [0.18, 0.72, 0.4], [w / 2 - 0.18, 0.12, sz], 0.04);
  cylinder("white", 0.19, 0.12, 0.4, [ux - 0.08, 0, sz]);
  cylinder("white", 0.2, 0.2, 0.035, [ux - 0.08, 0.4, sz]);
  ball("steel", 0.025, [w / 2 - 0.18, 0.86, sz]);
  const mat = put(new THREE.PlaneGeometry(0.8, 0.45), "linen", [0, 0.016, tz - 0.68]);
  mat.rotation.x = -Math.PI / 2;
}

function hall({ box, cylinder, shadow, plant }: Kit, w: number, d: number) {
  const back = d / 2;
  const cw = Math.min(1.2, w * 0.45);
  shadow(cw, 0.36, 0, back - 0.26);
  box("wood", [cw, 0.55, 0.32], [0, 0.08, back - 0.26], 0.015);
  box("black", [0.01, 0.48, 0.01], [0, 0.11, back - 0.425], 0.002);
  box("brass", [0.6, 0.9, 0.025], [0, 0.85, back - 0.09], 0.01);
  box("mirror", [0.55, 0.85, 0.01], [0, 0.875, back - 0.108], 0.003);
  cylinder("cushion", 0.05, 0.07, 0.18, [cw / 2 - 0.15, 0.63, back - 0.26]);
  box("rug", [Math.min(1.5, w * 0.6), 0.012, Math.min(0.75, d * 0.45)], [0, 0.005, back - 1], 0.004);
  if (w > 2.4) plant(w / 2 - 0.28, back - 0.3);
}

const ROOMS: Record<string, { build: (k: Kit, w: number, d: number) => void; walls: Side[] }> = {
  Mehmonxona: { build: living, walls: ["w", "e", "s", "n"] },
  Oshxona: { build: kitchen, walls: ["e", "w", "s", "n"] },
  Yotoqxona: { build: bedroom, walls: ["w", "e", "s", "n"] },
  Hammom: { build: bathroom, walls: ["s", "e", "w", "n"] },
  Dahliz: { build: hall, walls: ["w", "e", "s", "n"] },
};

// w, d — xona o‘lchami (m). blocked — eshik bor devorlar: asosiy mebel u yerga qo‘yilmaydi.
export function furnishRoom(label: string, w: number, d: number, blocked: Side[] = []) {
  const set = new THREE.Group();
  const room = ROOMS[label] ?? ROOMS.Dahliz;
  const wall = room.walls.find((side) => !blocked.includes(side)) ?? room.walls[0];
  set.rotation.y = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 }[wall];
  const turned = wall === "e" || wall === "w";
  room.build(kit(set), turned ? d : w, turned ? w : d);
  return set;
}

export type FloorKind = "parquet" | "tile" | "bathTile";

export const floorKind = (label: string): FloorKind =>
  label === "Hammom" ? "bathTile" : label === "Oshxona" || label === "Dahliz" ? "tile" : "parquet";

// Pol: naqsh xona o‘lchamiga mos takrorlanadi (2 m da bir marta).
export function floorPlane(label: string, w: number, d: number, meters = 1) {
  const geometry = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / meters / 2, (uv.getY(i) * d) / meters / 2);
  const mesh = new THREE.Mesh(geometry, materials()[floorKind(label)]);
  mesh.receiveShadow = true;
  return mesh;
}

export const curtainMaterial = () => materials().curtain;
