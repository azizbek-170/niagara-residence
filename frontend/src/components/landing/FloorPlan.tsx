"use client";

// Xonalar soniga qarab chiziladigan konsept sxema (texnik reja emas).
import { useI18n } from "./i18n";

type Room = [x: number, y: number, w: number, h: number, label: string];

// 2D sxema va 3D ichki ko‘rinish bitta rejadan chiziladi.
export const PLANS: Record<number, Room[]> = {
  2: [
    [10, 10, 100, 80, "Mehmonxona"],
    [110, 10, 80, 60, "Oshxona"],
    [10, 90, 100, 50, "Yotoqxona"],
    [110, 70, 40, 70, "Dahliz"],
    [150, 70, 40, 70, "Hammom"],
  ],
  3: [
    [10, 10, 80, 75, "Mehmonxona"],
    [90, 10, 50, 75, "Oshxona"],
    [140, 10, 50, 75, "Yotoqxona"],
    [10, 85, 70, 55, "Yotoqxona"],
    [80, 85, 60, 55, "Dahliz"],
    [140, 85, 50, 55, "Hammom"],
  ],
  4: [
    [10, 10, 80, 65, "Mehmonxona"],
    [90, 10, 50, 65, "Oshxona"],
    [140, 10, 50, 65, "Yotoqxona"],
    [10, 75, 180, 20, "Dahliz"],
    [10, 95, 60, 45, "Yotoqxona"],
    [70, 95, 60, 45, "Yotoqxona"],
    [130, 95, 60, 45, "Hammom"],
  ],
};

export function FloorPlan({
  rooms,
  mirrored = false,
  className,
}: {
  rooms: number;
  mirrored?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const plan = PLANS[rooms] ?? PLANS[2];
  return (
    <svg
      viewBox="0 0 200 150"
      className={className}
      role="img"
      aria-label={t.planAlt(rooms)}
    >
      {plan.map(([x, y, w, h, label], i) => {
        const left = mirrored ? 200 - x - w : x;
        return (
          <g key={i}>
            <rect x={left} y={y} width={w} height={h} fill="#fff" stroke="#3A0515" strokeWidth="1.6" />
            {y === 10 && (
              <line x1={left + w * 0.25} x2={left + w * 0.75} y1="10" y2="10" stroke="#D0AD6B" strokeWidth="4" />
            )}
            <text x={left + w / 2} y={y + h / 2 + 3} textAnchor="middle" fontSize="8" fill="#6E4A55">
              {t.room[label]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
