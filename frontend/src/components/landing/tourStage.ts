// Xonadon ichida ko‘z balandligida yurish (konsept). O‘lchamlar metrda.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { createMaterials } from "./complexModel";
import { PLANS } from "./FloorPlan";
import { curtainMaterial, disposeFurniture, floorPlane, furnishRoom, Side } from "./furniture";

const HEIGHT = 3; // shift balandligi
const EYE = 1.6;
const DOOR = 1.1;
const DOOR_H = 2.2;
const WALL = 0.12;
const BODY = 0.18; // devorga yaqinlashish chegarasi

export interface TourRoom {
  label: string;
  x1: number;
  x2: number;
  z1: number;
  z2: number;
  spawn: { x: number; z: number };
}

// Devor chizig‘i: axis "x" — chiziq x o‘qi bo‘ylab yotadi (z = at).
type Line = { axis: "x" | "z"; at: number; spans: [number, number][] };
type Door = { axis: "x" | "z"; at: number; from: number; to: number };

export function createTour(
  host: HTMLElement,
  options: { rooms: number; area: number; mirrored: boolean; onRoom: (index: number) => void },
) {
  const plan = PLANS[options.rooms] ?? PLANS[1];
  const k = Math.sqrt(options.area / (180 * 130)); // reja birligi → metr
  const rooms: TourRoom[] = plan.map(([px, py, pw, ph, label]) => {
    const left = options.mirrored ? 200 - px - pw : px;
    const x1 = (left - 100) * k;
    const z1 = (py - 75) * k;
    const x2 = x1 + pw * k;
    const z2 = z1 + ph * k;
    return { label, x1, x2, z1, z2, spawn: { x: (x1 + x2) / 2, z: (z1 + z2) / 2 } };
  });
  const bounds = { x1: -90 * k, x2: 90 * k, z1: -65 * k, z2: 65 * k };
  const same = (a: number, b: number) => Math.abs(a - b) < 0.01;

  // Eshiklar: dahlizdan boshlab har bir xonaga bittadan yo‘l ochiladi.
  const hall = Math.max(0, rooms.findIndex((r) => r.label === "Dahliz"));
  const doors: Door[] = [];
  const reached = new Set([hall]);
  const queue = [hall];
  while (queue.length) {
    const a = rooms[queue.shift()!];
    rooms.forEach((b, i) => {
      if (reached.has(i)) return;
      let shared: Door | null = null;
      for (const at of [a.x1, a.x2]) {
        if (same(at, b.x1) || same(at, b.x2)) {
          shared = { axis: "z", at, from: Math.max(a.z1, b.z1), to: Math.min(a.z2, b.z2) };
          if (shared.to - shared.from >= DOOR + 0.2) break;
          shared = null;
        }
      }
      for (const at of shared ? [] : [a.z1, a.z2]) {
        if (same(at, b.z1) || same(at, b.z2)) {
          shared = { axis: "x", at, from: Math.max(a.x1, b.x1), to: Math.min(a.x2, b.x2) };
          if (shared.to - shared.from >= DOOR + 0.2) break;
          shared = null;
        }
      }
      if (!shared) return;
      const middle = (shared.from + shared.to) / 2;
      doors.push({ ...shared, from: middle - DOOR / 2, to: middle + DOOR / 2 });
      // Xonaga kirganda eshik oldida turiladi.
      const inward = 0.55;
      b.spawn =
        shared.axis === "z"
          ? { x: shared.at + (same(shared.at, b.x1) ? inward : -inward), z: middle }
          : { x: middle, z: shared.at + (same(shared.at, b.z1) ? inward : -inward) };
      reached.add(i);
      queue.push(i);
    });
  }
  const entrance = rooms[hall];
  entrance.spawn = { x: (entrance.x1 + entrance.x2) / 2, z: entrance.z2 - 0.6 };

  // Xonalar chegaralarini bitta devorga birlashtirish.
  const lines: Line[] = [];
  const addSpan = (axis: "x" | "z", at: number, from: number, to: number) => {
    let line = lines.find((l) => l.axis === axis && same(l.at, at));
    if (!line) lines.push((line = { axis, at, spans: [] }));
    line.spans.push([from, to]);
  };
  for (const r of rooms) {
    addSpan("x", r.z1, r.x1, r.x2);
    addSpan("x", r.z2, r.x1, r.x2);
    addSpan("z", r.x1, r.z1, r.z2);
    addSpan("z", r.x2, r.z1, r.z2);
  }

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbe7ef);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 100);
  camera.rotation.order = "YXZ";
  // Muhit aksi: metall, ko‘zgu va yaltiroq yuzalar jonli ko‘rinadi.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xfff6e8, 0x8d7a66, 0.8));

  const m = createMaterials();
  const paint = new THREE.MeshLambertMaterial({ color: 0xf1ece3 });
  const ceiling = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555350 });
  const sky = new THREE.MeshBasicMaterial({ color: 0xbfdcf0 });
  const green = new THREE.MeshBasicMaterial({ color: 0x8fb27a });

  const box = (material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const item = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    item.position.set(x, y, z);
    scene.add(item);
    return item;
  };

  const solids: { x1: number; x2: number; z1: number; z2: number }[] = [];
  const segment = (line: Line, from: number, to: number) => {
    const length = to - from;
    if (length < 0.02) return;
    const mid = (from + to) / 2;
    const [x, z, w, d] = line.axis === "x" ? [mid, line.at, length, WALL] : [line.at, mid, WALL, length];
    box(paint, w, HEIGHT, d, x, HEIGHT / 2, z);
    box(m.white, w + 0.02, 0.09, d + 0.02, x, 0.045, z); // plintus
    solids.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2 });
  };

  for (const line of lines) {
    const merged: [number, number][] = [];
    for (const [from, to] of [...line.spans].sort((a, b) => a[0] - b[0])) {
      const last = merged[merged.length - 1];
      if (last && from <= last[1] + 0.01) last[1] = Math.max(last[1], to);
      else merged.push([from, to]);
    }
    const gaps = doors.filter((d) => d.axis === line.axis && same(d.at, line.at)).sort((a, b) => a.from - b.from);
    for (const [from, to] of merged) {
      let start = from;
      for (const gap of gaps) {
        if (gap.from < from || gap.to > to) continue;
        segment(line, start, gap.from);
        start = gap.to;
      }
      segment(line, start, to);
    }
    for (const gap of gaps) {
      const mid = (gap.from + gap.to) / 2;
      const along = line.axis === "x";
      box(paint, along ? DOOR : WALL, HEIGHT - DOOR_H, along ? WALL : DOOR, along ? mid : line.at, (HEIGHT + DOOR_H) / 2, along ? line.at : mid);
      for (const side of [gap.from, gap.to]) {
        box(m.wood, along ? 0.07 : WALL + 0.04, DOOR_H, along ? WALL + 0.04 : 0.07, along ? side : line.at, DOOR_H / 2, along ? line.at : side);
      }
    }
  }

  rooms.forEach((room) => {
    const w = room.x2 - room.x1;
    const d = room.z2 - room.z1;
    const x = (room.x1 + room.x2) / 2;
    const z = (room.z1 + room.z2) / 2;
    const floor = floorPlane(room.label, w, d);
    floor.position.set(x, 0, z);
    scene.add(floor);
    box(ceiling, w, 0.04, d, x, HEIGHT + 0.02, z);
    box(m.gold, 0.5, 0.04, 0.5, x, HEIGHT - 0.03, z); // chiroq
    const lamp = new THREE.PointLight(0xffdfae, 4, 7);
    lamp.position.set(x, HEIGHT - 0.4, z);
    scene.add(lamp);

    // Eshik bor devorlar: asosiy mebel ularning oldiga qo‘yilmaydi.
    const blocked = doors.flatMap((door): Side[] => {
      const middle = (door.from + door.to) / 2;
      if (door.axis === "z") {
        if (middle < room.z1 || middle > room.z2) return [];
        return same(door.at, room.x1) ? ["w"] : same(door.at, room.x2) ? ["e"] : [];
      }
      if (middle < room.x1 || middle > room.x2) return [];
      return same(door.at, room.z1) ? ["n"] : same(door.at, room.z2) ? ["s"] : [];
    });
    if (room === entrance) blocked.push("s");
    const furniture = furnishRoom(room.label, w - WALL, d - WALL, blocked);
    furniture.position.set(x, 0, z);
    scene.add(furniture);

    // Derazalar 2D sxemadagidek old devorda.
    if (same(room.z1, bounds.z1)) {
      const width = w * 0.5;
      const face = room.z1 + WALL / 2;
      box(m.white, width + 0.16, 1.7, 0.04, x, 1.65, face + 0.01);
      box(sky, width, 1.1, 0.02, x, 1.84, face + 0.035);
      box(green, width, 0.42, 0.02, x, 1.08, face + 0.035);
      box(m.white, 0.05, 1.54, 0.02, x, 1.62, face + 0.05);
      box(m.white, width + 0.3, 0.06, 0.18, x, 0.82, face + 0.08);
      // Parda
      box(m.gold, width + 0.7, 0.03, 0.03, x, 2.58, face + 0.14);
      for (const side of [-1, 1]) {
        for (let fold = 0; fold < 4; fold++) {
          const item = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 2.5, 10), curtainMaterial());
          item.position.set(x + side * (width / 2 + 0.04 + fold * 0.07), 1.32, face + 0.14);
          scene.add(item);
        }
      }
    }
  });
  // Kirish eshigi.
  box(m.wood, DOOR, DOOR_H, 0.05, entrance.spawn.x, DOOR_H / 2, entrance.z2 - WALL / 2 - 0.02);
  box(m.gold, 0.06, 0.06, 0.06, entrance.spawn.x + 0.32, 1.05, entrance.z2 - WALL / 2 - 0.07);

  let yaw = 0;
  let pitch = -0.08;
  const position = new THREE.Vector3(0, EYE, 0);
  let current = -1;
  let raf = 0;
  let last = 0;
  const move = { forward: 0, turn: 0 };

  const request = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const free = (x: number, z: number) =>
    !solids.some((s) => x > s.x1 - BODY && x < s.x2 + BODY && z > s.z1 - BODY && z < s.z2 + BODY);
  const walk = (distance: number) => {
    // O‘qlar alohida tekshiriladi: devor bo‘ylab sirg‘anib yurish mumkin.
    const x = position.x - Math.sin(yaw) * distance;
    if (free(x, position.z)) position.x = x;
    const z = position.z - Math.cos(yaw) * distance;
    if (free(position.x, z)) position.z = z;
  };

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (move.turn) yaw += move.turn * dt * 1.8;
    if (move.forward) walk(move.forward * dt * 2.2);
    camera.position.copy(position);
    camera.rotation.set(pitch, yaw, 0);
    const room = rooms.findIndex((r) => position.x >= r.x1 && position.x <= r.x2 && position.z >= r.z1 && position.z <= r.z2);
    if (room !== -1 && room !== current) {
      current = room;
      options.onRoom(room);
    }
    renderer.render(scene, camera);
    if (move.turn || move.forward) request();
    else last = 0;
  }

  const go = (index: number) => {
    const room = rooms[index];
    position.set(room.spawn.x, EYE, room.spawn.z);
    const dx = (room.x1 + room.x2) / 2 - room.spawn.x;
    const dz = (room.z1 + room.z2) / 2 - room.spawn.z;
    yaw = Math.atan2(-dx, -dz);
    pitch = -0.2;
    request();
  };

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Tor (telefon) ekranda ko‘rish burchagi kengaytiriladi.
    camera.fov = w < h ? 85 : 68;
    camera.updateProjectionMatrix();
    request();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  // Sudrab atrofga qarash.
  let drag: { x: number; y: number } | null = null;
  const canvas = renderer.domElement;
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    drag = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    yaw += (e.clientX - drag.x) * 0.005;
    pitch = THREE.MathUtils.clamp(pitch + (e.clientY - drag.y) * 0.004, -1, 0.8);
    drag = { x: e.clientX, y: e.clientY };
    request();
  });
  const release = () => (drag = null);
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);

  go(hall);
  resize();

  return {
    rooms,
    go,
    // Bosib turilganda uzluksiz harakat; 0 — to‘xtash.
    move(forward: number, turn: number) {
      move.forward = forward;
      move.turn = turn;
      request();
    },
    // Klaviaturadan bir marta bosish.
    step(forward: number, turn: number) {
      yaw += turn * 0.4;
      walk(forward * 0.5);
      request();
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh) node.geometry.dispose();
      });
      [...Object.values(m), paint, ceiling, sky, green].forEach((material) => material.dispose());
      environment.dispose();
      disposeFurniture();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
