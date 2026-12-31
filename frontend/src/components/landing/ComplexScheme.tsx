"use client";

import React from "react";
import { ApartmentUnit, BUILDINGS } from "../../shared/demo-apartments";
import { useI18n } from "./i18n";
import s from "./landing.module.css";

// Renderdagi joylashuvga mos yuqoridan sxema: [x, y, kenglik, balandlik].
// Ikki blok hovlining ikki tomonida, oralarida yopiq hovli.
const BLOCKS: [number, number, number, number][] = [
  [160, 60, 440, 95],
  [160, 255, 440, 95],
];

export function ComplexScheme({
  apartments,
  onPick,
}: {
  apartments: ApartmentUnit[];
  onPick: (building: number) => void;
}) {
  const { t } = useI18n();
  const free = (b: number) =>
    apartments.filter((a) => a.buildingIndex === b && a.status === "available").length;

  return (
    <section className={s.scheme} aria-labelledby="scheme-title">
      <svg viewBox="0 0 760 420" role="group" aria-label={t.scheme.title}>
        <path d="M-10 400 L770 400" stroke="#c9c2c4" strokeWidth="46" />
        <path d="M-10 400 L770 400" stroke="#fff" strokeWidth="2" strokeDasharray="14 12" />
        {[
          [330, 205, 42],
          [425, 200, 28],
          [505, 207, 32],
          [255, 202, 22],
        ].map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#dfe8d8" />
        ))}
        {BLOCKS.map(([x, y, w, h], i) => (
          <a key={BUILDINGS[i]} href="#apartments" className={s.block} onClick={() => onPick(i + 1)}>
            <rect x={x} y={y} width={w} height={h} rx="6" />
            <text x={x + w / 2} y={y + h / 2 - 4} textAnchor="middle" fontSize="20" fontWeight="700">
              {t.block(i + 1)}
            </text>
            <text x={x + w / 2} y={y + h / 2 + 20} textAnchor="middle" fontSize="13">
              {t.viewer.free(free(i + 1))}
            </text>
          </a>
        ))}
      </svg>
      <div className={s.schemeFooter}>
        <h2 id="scheme-title">{t.scheme.title}</h2>
        <p>{t.scheme.hint}</p>
      </div>
    </section>
  );
}
