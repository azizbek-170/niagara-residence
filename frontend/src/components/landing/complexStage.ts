// Sahna boshqaruvi: kamera, tanlash, yozuvlar. React’dan mustaqil.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import { ApartmentUnit } from "../../shared/demo-apartments";
import {
  BASE_Y,
  BLOCK_D,
  BLOCK_W,
  FLOOR_COUNT,
  FLOOR_H,
  Interior,
  PLACES,
  buildBlocks,
  buildInterior,
  buildLandscape,
  createMaterials,
} from "./complexModel";

export type ViewMode3D = "complex" | "block" | "inside";

interface Pose {
  az: number;
  el: number;
  dist: number;
  target: THREE.Vector3;
}

export interface StageOptions {
  apartments: ApartmentUnit[];
  reducedMotion: boolean;
  classNames: { labels: string; blockLabel: string; aptLabel: string; roomLabel: string };
  onPick: (apartmentId: string) => void;
  // Sahnadagi yozuvlar tanlangan tilda keladi.
  text: {
    block: (index: number) => string;
    free: (count: number) => string;
    apartment: (apartment: ApartmentUnit) => string;
    room: (label: string) => string;
  };
}

const rad = THREE.MathUtils.degToRad;

export function createStage(host: HTMLElement, options: StageOptions) {
  const { apartments, reducedMotion, classNames } = options;
  const small = host.clientWidth < 700;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false; // soya faqat model o‘zgarganda qayta hisoblanadi
  host.appendChild(renderer.domElement);

  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = classNames.labels;
  host.appendChild(labelRenderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 400);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbb9a2, 1.9));
  const sun = new THREE.DirectionalLight(0xfff0da, 1.7);
  sun.position.set(22, 36, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -28, right: 28, top: 28, bottom: -28, near: 5, far: 90 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const m = createMaterials();
  const blocks = buildBlocks(m);
  scene.add(buildLandscape(m), ...blocks.map((b) => b.group));

  // Tanlangan xonadon: sarg‘ish qobiq va to‘q qirralar.
  const outlineBox = new THREE.BoxGeometry(BLOCK_W + 0.08, FLOOR_H + 0.02, BLOCK_D + 1.2);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(outlineBox), m.outline);
  outline.add(new THREE.Mesh(outlineBox, m.glow));

  /* ---------- Yozuvlar ---------- */
  const element = (tag: string, className: string, text = "") => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };

  const blockLabels = blocks.map((block, i) => {
    const button = element("button", classNames.blockLabel) as HTMLButtonElement;
    button.type = "button";
    const free = apartments.filter((a) => a.buildingIndex === i + 1 && a.status === "available").length;
    button.append(element("strong", "", options.text.block(i + 1)), element("span", "", options.text.free(free)));
    button.addEventListener("click", () => options.onPick(`apt-${i + 1}-${current.apt?.floor ?? 4}-1`));
    const label = new CSS2DObject(button);
    label.position.set(0, BASE_Y + FLOOR_COUNT * FLOOR_H + 3.4, 0);
    block.group.add(label);
    return label;
  });

  const aptElement = element("div", classNames.aptLabel);
  const aptLabel = new CSS2DObject(aptElement);

  /* ---------- Holat ---------- */
  const current: { mode: ViewMode3D; apt: ApartmentUnit | null } = { mode: "complex", apt: null };
  let interior: (Interior & { objects: CSS2DObject[] }) | null = null;
  let hovered: { building: number; floor: number } | null = null;

  const paintUnits = () => {
    const apt = current.apt;
    blocks.forEach((block, b) =>
      block.floors.forEach((floor, f) =>
        floor.units.forEach((unit) => {
          const isSelected =
            current.mode !== "complex" && apt?.buildingIndex === b + 1 && apt.floor === f + 1;
          const isHovered =
            hovered?.building === b + 1 && (current.mode === "complex" || hovered.floor === f + 1);
          unit.material = isSelected ? m.selected : isHovered ? m.hover : m.wall;
        }),
      ),
    );
  };

  const removeInterior = () => {
    if (!interior) return;
    interior.objects.forEach((label) => label.element.remove());
    interior.group.traverse((node) => {
      if (node instanceof THREE.Mesh) node.geometry.dispose();
    });
    interior.group.removeFromParent();
    interior = null;
  };

  const collapsed = blocks.map(() => false);

  // Ko‘rinishni to‘sib qolgan blok vaqtincha birinchi qavatigacha tushiriladi.
  const clearSight = () => {
    if (!current.apt || current.mode === "complex") return;
    const chosen = current.apt.buildingIndex - 1;
    const sx = controls.target.x - camera.position.x;
    const sz = controls.target.z - camera.position.z;
    const steep = (camera.position.y - controls.target.y) / camera.position.distanceTo(controls.target) > 0.75;
    blocks.forEach((block, i) => {
      if (i === chosen) return;
      const bx = PLACES[i].x - camera.position.x;
      const bz = PLACES[i].z - camera.position.z;
      const along = (bx * sx + bz * sz) / (sx * sx + sz * sz);
      const hide = !steep && along > 0 && along < 0.9 && Math.hypot(bx - sx * along, bz - sz * along) < 5;
      if (hide === collapsed[i]) return;
      collapsed[i] = hide;
      block.floors.forEach((floor, f) => (floor.group.visible = f === 0 || !hide));
      block.roof.visible = !hide;
      renderer.shadowMap.needsUpdate = true;
    });
  };

  const rebuild = () => {
    const apt = current.apt;
    if (!apt) return;
    collapsed.fill(false);
    const inside = current.mode === "inside";
    // Juft raqamli rejalar ichki ko‘rinishda oynadek aks ettiriladi.
    const unit = Number(apt.id.split("-").pop()) % 2 === 0 ? 2 : 1;

    removeInterior();
    outline.removeFromParent();
    aptLabel.removeFromParent();
    aptElement.remove();

    blocks.forEach((block, b) => {
      const chosen = apt.buildingIndex === b + 1;
      block.roof.visible = !(inside && chosen);
      block.floors.forEach((floor, f) => {
        const onFloor = chosen && apt.floor === f + 1;
        floor.group.visible = !(inside && chosen && f + 1 > apt.floor);
        floor.facade.forEach((part) => (part.visible = !(inside && onFloor)));
        floor.units.forEach((wall) => {
          const low = inside && onFloor;
          wall.visible = !low;
          wall.scale.y = low ? 0.45 : 1;
          wall.position.y = (FLOOR_H * wall.scale.y) / 2;
        });
        const onThisFloor = apartments.filter((a) => a.buildingIndex === b + 1 && a.floor === f + 1);
        floor.stripes.forEach((stripe) => {
          stripe.visible = chosen && current.mode === "block" && onThisFloor.length > 0;
          if (!onThisFloor.length) return;
          // Qavat chizig‘i: bitta bo‘sh xonadon ham bo‘lsa — bo‘sh rangda.
          stripe.material = onThisFloor.some((a) => a.status === "available")
            ? m.available
            : onThisFloor.some((a) => a.status === "reserved")
              ? m.reserved
              : m.sold;
        });
      });
    });

    blockLabels.forEach((label) => (label.visible = current.mode === "complex"));

    const floor = blocks[apt.buildingIndex - 1].floors[apt.floor - 1];
    const x = 0;
    if (current.mode === "block") {
      outline.position.set(x, FLOOR_H / 2, 0);
      aptElement.textContent = options.text.apartment(apt);
      aptElement.dataset.status = apt.status;
      aptLabel.position.set(x, FLOOR_H + 0.45, BLOCK_D / 2 + 0.7);
      floor.group.add(outline, aptLabel);
    }
    if (inside) {
      const built = buildInterior(apt.rooms, unit, m);
      const objects = built.labels.map(({ text, position }) => {
        const label = new CSS2DObject(element("span", classNames.roomLabel, options.text.room(text)));
        label.position.copy(position);
        built.group.add(label);
        return label;
      });
      floor.group.add(built.group);
      interior = { ...built, objects };
    }

    paintUnits();
    renderer.shadowMap.needsUpdate = true;
  };

  /* ---------- Kamera ---------- */
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableZoom = false; // g‘ildirak sahifani aylantirsin; yaqinlashtirish tugmalar bilan
  controls.enableDamping = !reducedMotion;
  controls.dampingFactor = 0.09;
  controls.minPolarAngle = 0.03;
  controls.maxPolarAngle = Math.PI / 2 - 0.1;
  renderer.domElement.style.touchAction = "pan-y"; // telefonda vertikal surish sahifaga qoladi

  const fit = (radius: number) => {
    const v = rad(camera.fov / 2);
    const h = Math.atan(Math.tan(v) * camera.aspect);
    return radius / Math.sin(Math.min(v, h));
  };

  const poseFor = (mode: ViewMode3D, apt: ApartmentUnit): Pose => {
    const place = PLACES[apt.buildingIndex - 1];
    if (mode === "complex") {
      return { az: rad(40), el: rad(38), dist: fit(17), target: new THREE.Vector3(-3.5, 0.5, -1.5) };
    }
    if (mode === "block") {
      return {
        az: place.yaw + rad(26),
        el: rad(17),
        dist: fit(6.8),
        target: new THREE.Vector3(place.x, BASE_Y + FLOOR_H * 3.7, place.z),
      };
    }
    const x = 0;
    return {
      az: place.yaw,
      el: rad(58),
      dist: fit(3.3),
      target: new THREE.Vector3(
        place.x + Math.cos(place.yaw) * x,
        BASE_Y + (apt.floor - 1) * FLOOR_H + 0.2,
        place.z - Math.sin(place.yaw) * x,
      ),
    };
  };

  const readPose = (): Pose => {
    const sphere = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    return { az: sphere.theta, el: Math.PI / 2 - sphere.phi, dist: sphere.radius, target: controls.target.clone() };
  };

  const applyPose = ({ az, el, dist, target }: Pose) => {
    controls.target.copy(target);
    camera.position.setFromSphericalCoords(dist, Math.PI / 2 - el, az).add(target);
    camera.lookAt(target);
  };

  let goal: Pose | null = null;
  let raf = 0;
  let last = 0;

  const request = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const viewDirection = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  function frame(now: number) {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;

    if (goal) {
      const pose = readPose();
      const k = 1 - Math.exp(-dt * 6);
      const turn = THREE.MathUtils.euclideanModulo(goal.az - pose.az + Math.PI, Math.PI * 2) - Math.PI;
      pose.az += turn * k;
      pose.el += (goal.el - pose.el) * k;
      pose.dist += (goal.dist - pose.dist) * k;
      pose.target.lerp(goal.target, k);
      const done =
        Math.abs(turn) < 0.002 &&
        Math.abs(goal.el - pose.el) < 0.002 &&
        Math.abs(goal.dist - pose.dist) < 0.02 &&
        pose.target.distanceTo(goal.target) < 0.01;
      applyPose(done ? goal : pose);
      if (done) goal = null;
      else request();
    }
    controls.update();

    if (interior && current.apt) {
      const yaw = PLACES[current.apt.buildingIndex - 1].yaw;
      viewDirection.copy(camera.position).sub(controls.target).normalize();
      for (const wall of interior.walls) {
        const facing = normal.copy(wall.normal).applyAxisAngle(up, yaw).dot(viewDirection) > 0.2;
        wall.mesh.scale.y = facing ? 0.2 : 1;
      }
    }

    clearSight();
    renderer.render(scene, camera);
    labelRenderer.render(scene, camera);
  }

  const go = (pose: Pose, instant = false) => {
    if (instant || reducedMotion) {
      goal = null;
      applyPose(pose);
    } else {
      goal = pose;
      last = 0;
    }
    request();
  };

  controls.addEventListener("change", request);
  controls.addEventListener("start", () => {
    goal = null;
  });

  /* ---------- Sichqoncha va barmoq ---------- */
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  const hitTest = (event: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(blocks.map((b) => b.group), true);
    for (const hit of hits) {
      if (!(hit.object instanceof THREE.Mesh)) continue;
      let node: THREE.Object3D | null = hit.object;
      let floor = 0;
      let building = 0;
      let visible = true;
      while (node) {
        visible = visible && node.visible;
        floor = floor || node.userData.floor || 0;
        building = building || node.userData.building || 0;
        node = node.parent;
      }
      if (!visible) continue;
      if (!floor) return null; // tom yoki poydevor
      // Xonadonsiz qavat (do‘konlar) tanlanmaydi.
      if (!apartments.some((a) => a.buildingIndex === building && a.floor === floor)) return null;
      return { building, floor };
    }
    return null;
  };

  const setHover = (next: typeof hovered) => {
    if (next?.building === hovered?.building && next?.floor === hovered?.floor) return;
    hovered = next;
    renderer.domElement.style.cursor = next ? "pointer" : "grab";
    paintUnits();
    request();
  };

  let down: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const hit = hitTest(e);
    if (hit) options.onPick(`apt-${hit.building}-${hit.floor}-1`);
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && !e.buttons) setHover(hitTest(e));
  };
  const onLeave = () => setHover(null);
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);
  renderer.domElement.addEventListener("pointermove", onMove);
  renderer.domElement.addEventListener("pointerleave", onLeave);
  renderer.domElement.style.cursor = "grab";

  /* ---------- O‘lcham ---------- */
  const resize = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    if (!width || !height) return;
    const before = fit(1);
    renderer.setSize(width, height);
    labelRenderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (current.apt) {
      const ratio = fit(1) / before;
      const pose = goal ?? readPose();
      pose.dist *= ratio;
      go(pose, true);
    }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  return {
    show(mode: ViewMode3D, apt: ApartmentUnit) {
      const previous = current.apt;
      const first = !previous;
      const moved =
        first ||
        mode !== current.mode ||
        (mode === "block" && previous.buildingIndex !== apt.buildingIndex) ||
        (mode === "inside" && previous.id !== apt.id);
      current.mode = mode;
      current.apt = apt;
      hovered = null;
      rebuild();
      if (moved) go(poseFor(mode, apt), first);
      else request();
    },
    rotate(degrees: number) {
      const pose = goal ?? readPose();
      go({ ...pose, az: pose.az + rad(degrees) });
    },
    zoom(factor: number) {
      const pose = goal ?? readPose();
      go({ ...pose, dist: THREE.MathUtils.clamp(pose.dist * factor, 8, 160) });
    },
    top() {
      const pose = goal ?? readPose();
      go({ ...pose, el: rad(88) });
    },
    reset() {
      if (current.apt) go(poseFor(current.mode, current.apt));
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onDown);
      renderer.domElement.removeEventListener("pointerup", onUp);
      renderer.domElement.removeEventListener("pointermove", onMove);
      renderer.domElement.removeEventListener("pointerleave", onLeave);
      removeInterior();
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) node.geometry.dispose();
      });
      outline.geometry.dispose();
      outlineBox.dispose();
      Object.values(m).forEach((material) => material.dispose());
      renderer.dispose();
      // Brauzer WebGL kontekstlari sonini cheklaydi: eskisini darhol bo‘shatamiz.
      renderer.forceContextLoss();
      renderer.domElement.remove();
      labelRenderer.domElement.remove();
    },
  };
}

export type Stage = ReturnType<typeof createStage>;
