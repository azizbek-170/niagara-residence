"use client";

import React, { useEffect, useRef } from "react";
import { Stage, ViewMode3D, createStage } from "./components/landing/complexStage";
import s from "./components/landing/landing.module.css";
import type { ApartmentUnit } from "./shared/demo-apartments";

export function ResidenceThreeScene({
  apartments,
  selected,
  mode,
  reducedMotion,
  onPick,
}: {
  apartments: ApartmentUnit[];
  selected: ApartmentUnit;
  mode: ViewMode3D;
  reducedMotion: boolean;
  onPick: (apartmentId: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Stage | null>(null);
  const pickRef = useRef(onPick);

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  // Sahna bir marta quriladi; tanlov o‘zgarsa faqat ko‘rinish yangilanadi.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const stage = createStage(host, {
      apartments,
      reducedMotion,
      classNames: { labels: s.labels, blockLabel: s.blockLabel, aptLabel: s.aptLabel, roomLabel: s.roomLabel },
      onPick: (id) => pickRef.current(id),
    });
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, [apartments, reducedMotion]);

  useEffect(() => {
    stageRef.current?.show(mode, selected);
  }, [mode, selected, apartments, reducedMotion]);

  const buttons: [string, string, (stage: Stage) => void][] = [
    ["⟲", "Chapga burish", (stage) => stage.rotate(-45)],
    ["⟳", "O‘ngga burish", (stage) => stage.rotate(45)],
    ["180°", "Narigi tomon", (stage) => stage.rotate(180)],
    ["+", "Yaqinlashtirish", (stage) => stage.zoom(0.8)],
    ["−", "Uzoqlashtirish", (stage) => stage.zoom(1.25)],
    ["⊤", "Yuqoridan ko‘rish", (stage) => stage.top()],
    ["⌂", "Ko‘rinishni tiklash", (stage) => stage.reset()],
  ];

  return (
    <>
      <div
        ref={hostRef}
        className={s.stage}
        role="img"
        aria-label={`Majmuaning 3D maketi. Tanlangan: ${selected.buildingName}, ${selected.floor}-qavat, №${selected.number}`}
      />
      <div className={s.camera} role="group" aria-label="Kamera">
        {buttons.map(([icon, label, act]) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            onClick={() => stageRef.current && act(stageRef.current)}
          >
            {icon}
          </button>
        ))}
      </div>
    </>
  );
}
