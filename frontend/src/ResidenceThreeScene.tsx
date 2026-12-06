"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface SceneApartmentItem {
  id: string;
  buildingIndex: number;
  buildingName: string;
  floor: number;
  number: string;
  rooms: number;
  areaM2: number;
  priceUzs: number;
  status: "available" | "reserved" | "sold";
}

interface ResidenceThreeSceneProps {
  apartments: SceneApartmentItem[];
  selectedBuilding: number;
  selectedFloor: number;
  selectedApartment: SceneApartmentItem;
  onSelectApartment: (apt: SceneApartmentItem) => void;
  darkMode: boolean;
  reducedMotion: boolean;
  yawDeg: number;
  pitchDeg: number;
  viewPreset: "exterior" | "top" | "interior";
  spinNonce: number;
  resetNonce: number;
  onStepFloorNext: () => void;
  onOppositeSide: () => void;
  onResetView: () => void;
}

const STATUS_COLOR: Record<SceneApartmentItem["status"], number> = {
  available: 0x16a34a,
  reserved: 0xd97706,
  sold: 0xdc2626,
};

export function ResidenceThreeScene({
  apartments,
  selectedBuilding,
  selectedFloor,
  selectedApartment,
  onSelectApartment,
  darkMode,
  reducedMotion,
  yawDeg,
  pitchDeg,
  viewPreset,
  spinNonce,
  resetNonce,
  onStepFloorNext,
  onOppositeSide,
  onResetView,
}: ResidenceThreeSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cameraMode, setCameraMode] = useState<"exterior" | "top" | "interior">(
    viewPreset
  );
  const [orbitYawOffset, setOrbitYawOffset] = useState<number>(0);

  useEffect(() => {
    setCameraMode(viewPreset);
  }, [viewPreset]);

  useEffect(() => {
    if (spinNonce > 0) {
      setOrbitYawOffset((prev) => prev + 45);
    }
  }, [spinNonce]);

  useEffect(() => {
    if (resetNonce > 0) {
      setCameraMode("exterior");
      setOrbitYawOffset(0);
    }
  }, [resetNonce]);

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;

    const width = Math.max(280, host.clientWidth || 520);
    const height = Math.max(260, host.clientHeight || 340);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(darkMode ? 0x12161f : 0xeae6de);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 200);
    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = width >= 560;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.innerHTML = "";
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reducedMotion;
    controls.dampingFactor = 0.08;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const ambient = new THREE.AmbientLight(0xffffff, darkMode ? 0.85 : 1.0);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    dirLight.position.set(18, 28, 16);
    dirLight.castShadow = width >= 560;
    scene.add(dirLight);

    // 3D maket rasmini (/image_61af8ec2.jpg) maydon teksturasi sifatida yuklash
    const textureLoader = new THREE.TextureLoader();
    const complexTexture = textureLoader.load("/image_61af8ec2.jpg", () => {
      wakeRender();
    });
    complexTexture.colorSpace = THREE.SRGBColorSpace;

    const groundGeo = new THREE.BoxGeometry(28, 0.4, 28);
    const groundMat = new THREE.MeshStandardMaterial({
      map: complexTexture,
      color: darkMode ? 0xcbd5e1 : 0xffffff,
      roughness: 0.75,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.position.set(0, -0.2, 0);
    ground.receiveShadow = width >= 560;
    scene.add(ground);

    const buildingPositions: Record<number, { x: number; z: number }> = {
      1: { x: -8.5, z: -4.2 },
      2: { x: 8.5, z: -4.2 },
      3: { x: -8.5, z: 4.2 },
      4: { x: 8.5, z: 4.2 },
    };

    const interactiveMeshes: {
      mesh: THREE.Object3D;
      apt: SceneApartmentItem;
    }[] = [];

    const floorHeight = 1.45;
    const blockWidth = 6.2;
    const blockDepth = 4.2;

    for (let b = 1; b <= 4; b++) {
      if (b !== selectedBuilding) continue;

      const bPos = buildingPositions[b];
      const buildingGroup = new THREE.Group();
      buildingGroup.position.set(bPos.x, 0, bPos.z);

      for (let fl = 1; fl <= 7; fl++) {
        if (fl !== selectedFloor) continue;

        const floorY = (fl - 1) * floorHeight + floorHeight / 2;
        const slabGeo = new THREE.BoxGeometry(
          blockWidth,
          floorHeight - 0.14,
          blockDepth
        );
        const slabMat = new THREE.MeshStandardMaterial({
          color: darkMode ? 0x2b3342 : 0xf4efe6,
          roughness: 0.55,
          metalness: 0.1,
          transparent: true,
          opacity: cameraMode === "interior" ? 0.25 : 0.85,
        });
        const slab = new THREE.Mesh(slabGeo, slabMat);
        slab.position.set(0, floorY, 0);
        slab.castShadow = width >= 560;
        slab.receiveShadow = width >= 560;
        buildingGroup.add(slab);

        const accentGeo = new THREE.BoxGeometry(
          0.18,
          floorHeight - 0.1,
          blockDepth + 0.12
        );
        const accentMat = new THREE.MeshStandardMaterial({
          color: 0xb87333,
          roughness: 0.4,
          metalness: 0.65,
        });
        const accentBar = new THREE.Mesh(accentGeo, accentMat);
        accentBar.position.set(0, floorY, 0);
        buildingGroup.add(accentBar);

        const aptsOnFloor = apartments.filter(
          (a) => a.buildingIndex === b && a.floor === fl
        );

        aptsOnFloor.forEach((apt, idx) => {
          const isSelected = apt.id === selectedApartment.id;
          const sideX = idx % 2 === 0 ? -1.45 : 1.45;
          const unitGeo = new THREE.BoxGeometry(2.5, floorHeight - 0.36, 1.55);
          const unitMat = new THREE.MeshStandardMaterial({
            color: isSelected
              ? darkMode
                ? 0x7fb0e8
                : 0x1e3a5f
              : darkMode
                ? 0x394457
                : 0xe6dfd3,
            roughness: 0.5,
          });
          const unitMesh = new THREE.Mesh(unitGeo, unitMat);
          unitMesh.position.set(sideX, floorY, 0);
          buildingGroup.add(unitMesh);
          interactiveMeshes.push({ mesh: unitMesh, apt });

          const stripeGeo = new THREE.BoxGeometry(2.4, 0.12, 0.08);
          const stripeMat = new THREE.MeshStandardMaterial({
            color: STATUS_COLOR[apt.status],
            emissive: STATUS_COLOR[apt.status],
            emissiveIntensity: 0.2,
          });
          const stripe = new THREE.Mesh(stripeGeo, stripeMat);
          stripe.position.set(
            sideX,
            floorY - floorHeight / 2 + 0.22,
            blockDepth / 2 + 0.05
          );
          buildingGroup.add(stripe);
        });
      }

      scene.add(buildingGroup);
    }

    const activeBPos = buildingPositions[selectedBuilding] || { x: -8.5, z: -4.2 };
    const activeFloorY = (selectedFloor - 1) * floorHeight + 0.15;
    const interiorGroup = new THREE.Group();
    interiorGroup.position.set(activeBPos.x, activeFloorY, activeBPos.z);

    const sofa = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.36, 0.42),
      new THREE.MeshStandardMaterial({ color: 0xede8df, roughness: 0.8 })
    );
    sofa.position.set(-1.5, 0.18, -0.4);
    interiorGroup.add(sofa);

    const kitchen = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.45, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x8c5a2b, roughness: 0.6 })
    );
    kitchen.position.set(-1.3, 0.225, 0.45);
    interiorGroup.add(kitchen);

    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.3, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x4b6b88, roughness: 0.75 })
    );
    bed.position.set(1.45, 0.15, -0.35);
    interiorGroup.add(bed);

    const bath = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 0.28, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35 })
    );
    bath.position.set(1.5, 0.14, 0.48);
    interiorGroup.add(bath);

    scene.add(interiorGroup);

    const totalYawRad = THREE.MathUtils.degToRad(yawDeg + orbitYawOffset);
    const pitchRad = THREE.MathUtils.degToRad(
      Math.max(5, Math.min(75, pitchDeg))
    );

    const targetPos = new THREE.Vector3(
      activeBPos.x,
      activeFloorY + 0.45,
      activeBPos.z
    );
    const desiredCamPos = new THREE.Vector3();

    if (cameraMode === "top") {
      desiredCamPos.set(
        activeBPos.x,
        activeFloorY + 14.5,
        activeBPos.z + 0.01
      );
    } else if (cameraMode === "interior") {
      desiredCamPos.set(
        activeBPos.x + Math.sin(totalYawRad) * 2.2,
        activeFloorY + 1.1,
        activeBPos.z + Math.cos(totalYawRad) * 2.2
      );
    } else {
      const radius = 11.5;
      desiredCamPos.set(
        activeBPos.x + Math.sin(totalYawRad) * Math.cos(pitchRad) * radius,
        activeFloorY + Math.sin(pitchRad) * radius + 2.2,
        activeBPos.z + Math.cos(totalYawRad) * Math.cos(pitchRad) * radius
      );
    }

    controls.target.copy(targetPos);

    let rafId = 0;
    let lastRenderTime = performance.now();
    let settledFrames = 0;

    function animate(now: number) {
      const dt = Math.min(0.05, (now - lastRenderTime) / 1000);
      lastRenderTime = now;

      const alpha = reducedMotion ? 1 : 1 - Math.exp((-dt / 0.85) * 4);
      camera.position.lerp(desiredCamPos, alpha);
      controls.update();
      renderer.render(scene, camera);

      const dist = camera.position.distanceTo(desiredCamPos);
      if (dist < 0.015) {
        settledFrames += 1;
      } else {
        settledFrames = 0;
      }

      if (settledFrames < 12) {
        rafId = window.requestAnimationFrame(animate);
      }
    }

    function wakeRender() {
      settledFrames = 0;
      window.cancelAnimationFrame(rafId);
      lastRenderTime = performance.now();
      rafId = window.requestAnimationFrame(animate);
    }

    controls.addEventListener("change", wakeRender);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handlePointerDown = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = interactiveMeshes.map((item) => item.mesh);
      const hits = raycaster.intersectObjects(targets, false);
      if (hits.length > 0) {
        const matched = interactiveMeshes.find(
          (i) => i.mesh === hits[0].object
        );
        if (matched) {
          onSelectApartment(matched.apt);
          wakeRender();
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", handlePointerDown);

    const handleResize = () => {
      if (!containerRef.current) return;
      const nextW = Math.max(280, containerRef.current.clientWidth || 520);
      const nextH = Math.max(260, containerRef.current.clientHeight || 340);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
      renderer.shadowMap.enabled = nextW >= 560;
      wakeRender();
    };

    window.addEventListener("resize", handleResize);
    wakeRender();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", handleResize);
      controls.removeEventListener("change", wakeRender);
      renderer.domElement.removeEventListener("pointerdown", handlePointerDown);
      controls.dispose();

      complexTexture.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else if (obj.material) {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [
    apartments,
    selectedBuilding,
    selectedFloor,
    selectedApartment,
    onSelectApartment,
    darkMode,
    reducedMotion,
    yawDeg,
    pitchDeg,
    cameraMode,
    orbitYawOffset,
  ]);

  return (
    <div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          marginBottom: 10,
        }}
      >
        <button
          type="button"
          onClick={() => setCameraMode("top")}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid currentColor",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Yuqoridan ko‘rish
        </button>
        <button
          type="button"
          onClick={() => {
            setCameraMode("interior");
            setOrbitYawOffset((prev) => prev + 35);
          }}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid currentColor",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Interyerni aylantirish
        </button>
        <button
          type="button"
          onClick={() => {
            setCameraMode("exterior");
            setOrbitYawOffset(0);
            onResetView();
          }}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid currentColor",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Ko‘rinishni tiklash
        </button>
        <button
          type="button"
          onClick={onStepFloorNext}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid currentColor",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Keyingi
        </button>
        <button
          type="button"
          onClick={onOppositeSide}
          style={{
            padding: "6px 10px",
            borderRadius: 6,
            border: "1px solid currentColor",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Narigi tomon
        </button>
      </div>

      <div
        ref={containerRef}
        role="img"
        aria-label={`${selectedApartment.buildingName}, ${selectedApartment.floor}-qavat 3D maketi`}
        style={{
          width: "100%",
          height: 340,
          borderRadius: 12,
          overflow: "hidden",
        }}
      />

      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
          fontSize: 12,
          marginTop: 8,
        }}
      >
        <span>● Yashil — mavjud</span>
        <span>◐ Sariq — bron</span>
        <span>■ Qizil — sotilgan</span>
        <span>
          Konsept 3D maket va interyer ({selectedApartment.buildingName} ·{" "}
          {selectedApartment.floor}-q · №{selectedApartment.number})
        </span>
      </div>
    </div>
  );
}