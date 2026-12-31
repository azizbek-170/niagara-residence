"use client";

// Xonadon ichida yurib ko‘rish oynasi.
import React, { useEffect, useRef, useState } from "react";
import type { ApartmentUnit } from "../../shared/demo-apartments";
import { useI18n } from "./i18n";
import { createTour } from "./tourStage";
import s from "./landing.module.css";

const KEYS: Record<string, [forward: number, turn: number]> = {
  ArrowUp: [1, 0],
  KeyW: [1, 0],
  ArrowDown: [-1, 0],
  KeyS: [-1, 0],
  ArrowLeft: [0, 1],
  KeyA: [0, 1],
  ArrowRight: [0, -1],
  KeyD: [0, -1],
};

export default function Walkthrough({ apartment, onClose }: { apartment: ApartmentUnit; onClose: () => void }) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const tourRef = useRef<ReturnType<typeof createTour> | null>(null);
  const [labels, setLabels] = useState<string[]>([]);
  const [room, setRoom] = useState(0);
  const mirrored = Number(apartment.id.split("-").pop()) % 2 === 0;

  useEffect(() => {
    dialogRef.current?.showModal();
    const tour = createTour(hostRef.current!, {
      rooms: apartment.rooms,
      area: apartment.areaM2,
      mirrored,
      onRoom: setRoom,
    });
    tourRef.current = tour;
    setLabels(tour.rooms.map((r) => r.label));
    return () => {
      tour.dispose();
      tourRef.current = null;
    };
  }, [apartment.rooms, apartment.areaM2, mirrored]);

  // Tugmaning yo‘nalishi data-move atributida: "oldinga,burilish".
  const read = (button: HTMLButtonElement) => button.dataset.move!.split(",").map(Number) as [number, number];
  const stop = () => tourRef.current?.move(0, 0);
  const pad = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      tourRef.current?.move(...read(e.currentTarget));
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    // detail === 0 — tugma klaviaturadan bosilgan.
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) tourRef.current?.step(...read(e.currentTarget));
    },
  };

  return (
    <dialog
      ref={dialogRef}
      className={s.tour}
      aria-label={t.viewer.tour.title(apartment.number)}
      onClose={onClose}
      onKeyDown={(e) => {
        const key = KEYS[e.code];
        if (!key) return;
        e.preventDefault();
        tourRef.current?.move(...key);
      }}
      onKeyUp={(e) => {
        if (KEYS[e.code]) tourRef.current?.move(0, 0);
      }}
    >
      <header>
        <div>
          <strong>{t.viewer.tour.title(apartment.number)}</strong>
          <span>
            {labels[room] ? t.room[labels[room] as keyof typeof t.room] : ""} · {apartment.areaM2} m²
          </span>
        </div>
        <button type="button" onClick={() => dialogRef.current?.close()}>
          {t.viewer.tour.close}
        </button>
      </header>
      <div ref={hostRef} className={s.tourStage} />
      <footer>
        <div className={s.tourRooms}>
          {labels.map((label, i) => (
            <button key={i} type="button" aria-pressed={room === i} onClick={() => tourRef.current?.go(i)}>
              {t.room[label as keyof typeof t.room]}
            </button>
          ))}
        </div>
        <div className={s.tourPad}>
          <button type="button" aria-label={t.viewer.tour.left} data-move="0,1" {...pad}>
            ◀
          </button>
          <button type="button" aria-label={t.viewer.tour.forward} data-move="1,0" {...pad}>
            ▲
          </button>
          <button type="button" aria-label={t.viewer.tour.back} data-move="-1,0" {...pad}>
            ▼
          </button>
          <button type="button" aria-label={t.viewer.tour.right} data-move="0,-1" {...pad}>
            ▶
          </button>
        </div>
        <p>{t.viewer.tour.hint}</p>
      </footer>
    </dialog>
  );
}
