"use client";

import React, { useEffect, useRef } from "react";
import { Stage, ViewMode3D, createStage } from "./components/landing/complexStage";
import { DICT, useI18n } from "./components/landing/i18n";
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
  const { lang, t } = useI18n();

  useEffect(() => {
    pickRef.current = onPick;
  }, [onPick]);

  // Sahna bir marta quriladi; tanlov o‘zgarsa faqat ko‘rinish yangilanadi.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const text = DICT[lang];
    const stage = createStage(host, {
      apartments,
      reducedMotion,
      classNames: { labels: s.labels, blockLabel: s.blockLabel, aptLabel: s.aptLabel, roomLabel: s.roomLabel },
      onPick: (id) => pickRef.current(id),
      text: {
        block: text.block,
        free: text.viewer.free,
        apartment: (a) => `№${a.number} · ${text.status[a.status]}`,
        room: (label) => text.room[label] ?? label,
      },
    });
    stageRef.current = stage;
    return () => {
      stage.dispose();
      stageRef.current = null;
    };
  }, [apartments, reducedMotion, lang]);

  useEffect(() => {
    stageRef.current?.show(mode, selected);
  }, [mode, selected, apartments, reducedMotion, lang]);

  const camera = t.viewer.camera;
  const buttons: [string, string, (stage: Stage) => void][] = [
    ["⟲", camera.left, (stage) => stage.rotate(-45)],
    ["⟳", camera.right, (stage) => stage.rotate(45)],
    ["180°", camera.opposite, (stage) => stage.rotate(180)],
    ["+", camera.zoomIn, (stage) => stage.zoom(0.8)],
    ["−", camera.zoomOut, (stage) => stage.zoom(1.25)],
    ["⊤", camera.top, (stage) => stage.top()],
    ["⌂", camera.reset, (stage) => stage.reset()],
  ];

  return (
    <>
      <div
        ref={hostRef}
        className={s.stage}
        role="img"
        aria-label={t.viewer.stage(t.picker.heading(t.block(selected.buildingIndex), selected.floor, selected.number))}
      />
      <div className={s.camera} role="group" aria-label={camera.group}>
        {buttons.map(([icon, label, act]) => (
          <button
            key={icon}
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
