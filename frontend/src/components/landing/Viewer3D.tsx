"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { ApartmentUnit, BUILDINGS, FLOORS } from "../../shared/demo-apartments";
import { Specs } from "./ApartmentPicker";
import type { ViewMode3D } from "./complexStage";
import { FloorPlan } from "./FloorPlan";
import { useI18n } from "./i18n";
import { PHOTOS, SITE } from "./site";
import s from "./landing.module.css";

const Walkthrough = dynamic(() => import("./Walkthrough"), { ssr: false });

function Loading() {
  const { t } = useI18n();
  return <p className={s.empty}>{t.viewer.loading}</p>;
}

// three.js faqat kerak bo‘lganda yuklanadi.
const ResidenceThreeScene = dynamic(
  () => import("../../ResidenceThreeScene").then((m) => m.ResidenceThreeScene),
  { ssr: false, loading: () => <Loading /> },
);

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const subscribeMotion = (notify: () => void) => {
  const media = window.matchMedia(MOTION_QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};
const subscribeNever = () => () => {};

let webglCache: boolean | undefined;
function hasWebgl() {
  if (webglCache === undefined) {
    const canvas = document.createElement("canvas");
    webglCache = Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  }
  return webglCache;
}

export function Viewer3D({
  apartments,
  selectedId,
  mode,
  onSelect,
  onMode,
  onOpen,
}: {
  apartments: ApartmentUnit[];
  selectedId: string;
  mode: ViewMode3D;
  onSelect: (id: string) => void;
  onMode: (mode: ViewMode3D) => void;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(MOTION_QUERY).matches,
    () => false,
  );
  const webgl = useSyncExternalStore(subscribeNever, hasWebgl, () => true);
  const [near, setNear] = useState(false);
  const [touring, setTouring] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const selected = apartments.find((a) => a.id === selectedId) ?? apartments[0];
  const building = selected.buildingIndex;
  const floor = selected.floor;
  const neighbours = apartments.filter((a) => a.buildingIndex === building && a.floor === floor);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setNear(true);
      },
      { rootMargin: "300px" },
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Maketda bosilganda: majmuadan binoga o‘tiladi, ichki ko‘rinish esa saqlanadi.
  const pickInScene = (id: string) => {
    onSelect(id);
    if (mode === "complex") onMode("block");
  };
  const pickBlock = (b: number) => {
    onSelect(`apt-${b}-${floor}-1`);
    onMode(mode === "inside" ? "inside" : "block");
  };

  return (
    <section id="maket" className={s.section} aria-labelledby="maket-title">
      <h2 id="maket-title" className={s.title}>
        {t.viewer.title}
      </h2>
      <p className={s.viewerHint}>{t.viewer.hint}</p>

      <div className={`${s.chips} ${s.viewerTabs}`}>
        <button type="button" aria-pressed={mode === "complex"} onClick={() => onMode("complex")}>
          {t.viewer.whole}
        </button>
        {BUILDINGS.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={mode !== "complex" && building === i + 1}
            onClick={() => pickBlock(i + 1)}
          >
            {t.block(i + 1)}
          </button>
        ))}
      </div>

      <div className={s.viewerGrid}>
        <div ref={boxRef} className={s.stageWrap}>
          {!webgl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={PHOTOS.aerial} alt={t.viewer.fallbackAlt} />
              <p className={s.empty}>{t.viewer.noWebgl}</p>
            </>
          ) : near ? (
            <ResidenceThreeScene
              apartments={apartments}
              selected={selected}
              mode={mode}
              reducedMotion={reducedMotion}
              onPick={pickInScene}
            />
          ) : null}
          {mode !== "complex" && (
            <div className={s.floorRail} role="group" aria-label={t.viewer.floorGroup}>
              {[...FLOORS].reverse().map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={floor === f}
                  aria-label={t.viewer.floor(f)}
                  onClick={() => onSelect(`apt-${building}-${f}-${selected.id.split("-").pop()}`)}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>

        <aside className={s.unitPanel} aria-live="polite">
          {mode === "complex" ? (
            <>
              <h3>{t.viewer.chooseBlock}</h3>
              <ul className={s.blockList}>
                {BUILDINGS.map((name, i) => (
                  <li key={name}>
                    <button type="button" onClick={() => pickBlock(i + 1)}>
                      <span>{t.block(i + 1)}</span>
                      <span>
                        {t.viewer.free(
                          apartments.filter((a) => a.buildingIndex === i + 1 && a.status === "available").length,
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              <h3>
                {t.block(building)}, {t.viewer.floor(floor)}
              </h3>
              <div className={s.chips}>
                {neighbours.map((a) => (
                  <button key={a.id} type="button" aria-pressed={a.id === selected.id} onClick={() => onSelect(a.id)}>
                    №{a.number}
                    {SITE.showAvailability && ` · ${t.status[a.status]}`}
                  </button>
                ))}
              </div>
              <FloorPlan rooms={selected.rooms} mirrored={Number(selected.id.split("-").pop()) % 2 === 0} className={s.panelPlan} />
              <Specs apartment={selected} />
              {webgl && (
                <button type="button" className={s.outlineButton} onClick={() => setTouring(true)}>
                  {t.viewer.tour.open}
                </button>
              )}
              <button
                type="button"
                className={s.outlineButton}
                onClick={() => onMode(mode === "inside" ? "block" : "inside")}
              >
                {mode === "inside" ? t.viewer.outside : t.viewer.inside}
              </button>
              <button type="button" className={s.solidButton} onClick={() => onOpen(selected.id)}>
                {selected.status === "sold" ? t.viewer.details : t.viewer.apply}
              </button>
            </>
          )}
        </aside>
      </div>

      {touring && <Walkthrough apartment={selected} onClose={() => setTouring(false)} />}

      <p className={s.legend}>
        {SITE.showAvailability && (
          <>
            <span className={s.legendAvailable}>{t.status.available}</span>
            <span className={s.legendReserved}>{t.status.reserved}</span>
            <span className={s.legendSold}>{t.status.sold}</span>
          </>
        )}
        <span>{t.viewer.note}</span>
      </p>
    </section>
  );
}
