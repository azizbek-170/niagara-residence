// 3D sayr bezagi: devor ramkalari, karniz, qandil, parda va deraza manzarasi.
import * as THREE from "three";

export function createDecor() {
  const std = (color: number, roughness: number, extra: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, ...extra });

  // Deraza ortidagi manzara: osmon va daraxtlar.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, "#cfe3f5");
  sky.addColorStop(0.7, "#fff6e6");
  g.fillStyle = sky;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    g.fillStyle = `hsl(${85 + (i % 5) * 7} 25% ${48 + (i % 7) * 4}%)`;
    g.beginPath();
    g.arc((i * 47) % 256, 215 + ((i * 29) % 40), 6 + ((i * 13) % 9), 0, Math.PI * 2);
    g.fill();
  }
  const view = new THREE.CanvasTexture(canvas);
  view.colorSpace = THREE.SRGBColorSpace;

  // Hammom devori uchun och marmar kafel.
  const stone = document.createElement("canvas");
  stone.width = stone.height = 256;
  const s = stone.getContext("2d")!;
  s.fillStyle = "#ece7de";
  s.fillRect(0, 0, 256, 256);
  s.strokeStyle = "rgba(150,135,115,.22)";
  for (let i = 0; i < 14; i++) {
    const y = (i * 71) % 256;
    s.beginPath();
    s.moveTo(0, y);
    s.bezierCurveTo(80, y + 30 - ((i * 17) % 60), 170, y - 30 + ((i * 23) % 60), 256, y + 10);
    s.stroke();
  }
  s.strokeStyle = "#c9c1b3";
  s.lineWidth = 3;
  s.strokeRect(0, 0, 256, 256);
  const marble = new THREE.CanvasTexture(stone);
  marble.colorSpace = THREE.SRGBColorSpace;

  const materials = {
    marble: std(0xffffff, 0.18, { map: marble }),
    wall: std(0xa7ae97, 0.92),
    trim: std(0xe9e6da, 0.55),
    ceiling: std(0xf7f4ec, 0.9, { emissive: 0x2a2825 }),
    gold: std(0xcfa968, 0.28, { metalness: 0.9 }),
    crystal: std(0xfff6e0, 0.05, { metalness: 0.4, emissive: 0xffdfa0, emissiveIntensity: 0.55 }),
    bulb: std(0xfff3d6, 0.5, { emissive: 0xffd28a, emissiveIntensity: 2 }),
    drape: std(0xe4d6bd, 0.92, { side: THREE.DoubleSide }),
    sheer: std(0xffffff, 0.8, { side: THREE.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false }),
    view: new THREE.MeshBasicMaterial({ map: view }),
  };

  const mesh = (scene: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const item = new THREE.Mesh(geometry, material);
    item.position.set(x, y, z);
    item.receiveShadow = true;
    scene.add(item);
    return item;
  };
  const box = (scene: THREE.Object3D, material: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number) =>
    mesh(scene, new THREE.BoxGeometry(w, h, d), material, x, y, z);

  // Devor yuzasidagi ramkali panellar. Guruhning +z tomoni xona ichiga qaraydi, x — devor bo‘ylab.
  function moldings(wall: THREE.Group, from: number, to: number) {
    const length = to - from;
    if (length < 0.55) return;
    const count = Math.max(1, Math.round(length / 1.15));
    const step = length / count;
    const frame = (x: number, width: number, bottom: number, top: number) => {
      for (const y of [bottom, top]) box(wall, materials.trim, width, 0.028, 0.022, x, y, 0.011);
      for (const side of [-1, 1]) box(wall, materials.trim, 0.028, top - bottom, 0.022, x + (side * width) / 2, (bottom + top) / 2, 0.011);
    };
    for (let i = 0; i < count; i++) {
      const x = from + step * (i + 0.5);
      frame(x, step - 0.2, 0.26, 0.78);
      frame(x, step - 0.2, 1.02, 2.62);
    }
    box(wall, materials.trim, length, 0.05, 0.035, (from + to) / 2, 0.9, 0.018);
  }

  // Butun balandlikdagi kafel: har bir plita 0,6 × 0,6 m.
  function tiles(wall: THREE.Group, from: number, to: number) {
    const length = to - from;
    if (length < 0.05) return;
    const geometry = new THREE.PlaneGeometry(length, 2.86);
    const uv = geometry.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * length) / 0.6, (uv.getY(i) * 2.86) / 0.6);
    mesh(wall, geometry, materials.marble, (from + to) / 2, 1.43, 0.003);
  }
  marble.wrapS = marble.wrapT = THREE.RepeatWrapping;

  // Shift chetidagi pog‘onali karniz.
  function cornice(scene: THREE.Object3D, x: number, z: number, w: number, d: number, height: number) {
    for (const [drop, depth] of [[0.04, 0.14], [0.1, 0.07]]) {
      for (const side of [-1, 1]) {
        box(scene, materials.trim, w, 0.06, depth, x, height - drop, z + side * (d / 2 - depth / 2));
        box(scene, materials.trim, depth, 0.06, d, x + side * (w / 2 - depth / 2), height - drop, z);
      }
    }
  }

  // Uch qavatli billur qandil.
  function chandelier(scene: THREE.Object3D, x: number, z: number, height: number, radius: number) {
    const ring = (r: number, y: number) => {
      mesh(scene, new THREE.TorusGeometry(r, 0.014, 8, 48).rotateX(Math.PI / 2), materials.gold, x, y, z);
      const count = Math.round(r * 110);
      const prisms = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.006, 0.13, 6), materials.crystal, count);
      const place = new THREE.Matrix4();
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        prisms.setMatrixAt(i, place.makeTranslation(x + Math.cos(a) * r, y - 0.075, z + Math.sin(a) * r));
      }
      scene.add(prisms);
    };
    mesh(scene, new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), materials.gold, x, height - 0.21, z);
    ring(radius * 0.5, height - 0.28);
    ring(radius, height - 0.43);
    ring(radius * 0.62, height - 0.6);
    mesh(scene, new THREE.SphereGeometry(0.06, 16, 12), materials.bulb, x, height - 0.45, z);
    mesh(scene, new THREE.TorusGeometry(radius * 1.15, 0.022, 8, 48).rotateX(Math.PI / 2), materials.trim, x, height - 0.012, z);
  }

  function ceilingLamp(scene: THREE.Object3D, x: number, z: number, height: number) {
    mesh(scene, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 32), materials.gold, x, height - 0.02, z);
    mesh(scene, new THREE.CylinderGeometry(0.16, 0.12, 0.05, 32), materials.bulb, x, height - 0.06, z);
  }

  // Burmali mato: sinus bo‘yicha to‘lqinlangan tekislik.
  function drape(scene: THREE.Object3D, material: THREE.Material, width: number, x: number, z: number) {
    const geometry = new THREE.PlaneGeometry(width, 2.66, Math.ceil(width * 60), 1);
    const points = geometry.getAttribute("position");
    for (let i = 0; i < points.count; i++) points.setZ(i, Math.sin(points.getX(i) * 42) * 0.035);
    geometry.computeVertexNormals();
    mesh(scene, geometry, material, x, 1.37, z);
  }

  // face — derazali devorning ichki yuzasi (z). Deraza xona ichiga (+z) qaraydi.
  function window(scene: THREE.Object3D, x: number, face: number, width: number) {
    box(scene, materials.trim, width + 0.18, 2.2, 0.04, x, 1.4, face + 0.01);
    mesh(scene, new THREE.PlaneGeometry(width, 2.04), materials.view, x, 1.4, face + 0.033);
    for (const dx of [-width / 2, 0, width / 2]) box(scene, materials.trim, 0.05, 2.08, 0.03, x + dx, 1.4, face + 0.045);
    box(scene, materials.trim, width, 0.05, 0.03, x, 1.9, face + 0.045);
    box(scene, materials.gold, width + 0.8, 0.03, 0.03, x, 2.72, face + 0.15);
    for (const side of [-1, 1]) {
      drape(scene, materials.sheer, width * 0.3, x + side * width * 0.36, face + 0.09);
      drape(scene, materials.drape, 0.36, x + side * (width / 2 + 0.17), face + 0.15);
    }
  }

  return {
    materials,
    moldings,
    tiles,
    cornice,
    chandelier,
    ceilingLamp,
    window,
    dispose() {
      view.dispose();
      marble.dispose();
      Object.values(materials).forEach((material) => material.dispose());
    },
  };
}
