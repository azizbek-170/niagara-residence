"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ApartmentStatus,
  ApartmentUnit,
  BUILDINGS,
  FLOORS,
  STATUS_LABEL,
  formatUzs,
} from "../../shared/demo-apartments";
import { FloorPlan } from "./FloorPlan";
import { LandingInquiry, LeadForm, SubmitResult } from "./LeadForm";
import s from "./landing.module.css";

export interface Filters {
  building: number; // 0 — barcha bloklar
  rooms: number[];
  floorFrom: number;
  floorTo: number;
  areaFrom: string;
  areaTo: string;
  status: ApartmentStatus | "all";
  onlyFavorites: boolean;
}

export const EMPTY_FILTERS: Filters = {
  building: 0,
  rooms: [],
  floorFrom: 1,
  floorTo: 7,
  areaFrom: "",
  areaTo: "",
  status: "all",
  onlyFavorites: false,
};

const PAGE = 8;
const STATUS_CLASS: Record<ApartmentStatus, string> = {
  available: s.statusAvailable,
  reserved: s.statusReserved,
  sold: s.statusSold,
};

function StatusChip({ status }: { status: ApartmentStatus }) {
  return <span className={`${s.status} ${STATUS_CLASS[status]}`}>{STATUS_LABEL[status]}</span>;
}

export function Specs({ apartment }: { apartment: ApartmentUnit }) {
  const rows: [string, React.ReactNode][] = [
    ["Xonadon raqami", apartment.number],
    ["Maydoni", `${apartment.areaM2} m²`],
    ["Xonalar", apartment.rooms],
    ["Blok, qavat", `${apartment.buildingName}, ${apartment.floor}`],
    ["Narxi (demo)", formatUzs(apartment.priceUzs)],
    ["Holati", <StatusChip key="status" status={apartment.status} />],
  ];
  return (
    <dl className={s.specs}>
      {rows.map(([term, value]) => (
        <div key={term}>
          <dt>{term}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ApartmentPicker({
  apartments,
  filters,
  onFilters,
  favorites,
  onToggleFavorite,
  onView3d,
  onSubmit,
  openId,
  onOpen,
}: {
  apartments: ApartmentUnit[];
  filters: Filters;
  onFilters: (next: Filters) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onView3d: (id: string) => void;
  onSubmit: (lead: LandingInquiry) => SubmitResult;
  openId: string | null;
  onOpen: (id: string | null) => void;
}) {
  const [visible, setVisible] = useState(PAGE);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const opened = apartments.find((a) => a.id === openId);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (opened && dialog && !dialog.open) dialog.showModal();
  }, [opened]);

  const update = (patch: Partial<Filters>) => {
    setVisible(PAGE);
    onFilters({ ...filters, ...patch });
  };

  const found = apartments.filter(
    (a) =>
      (filters.building === 0 || a.buildingIndex === filters.building) &&
      (filters.rooms.length === 0 || filters.rooms.includes(a.rooms)) &&
      a.floor >= filters.floorFrom &&
      a.floor <= filters.floorTo &&
      (filters.areaFrom === "" || a.areaM2 >= Number(filters.areaFrom)) &&
      (filters.areaTo === "" || a.areaM2 <= Number(filters.areaTo)) &&
      (filters.status === "all" || a.status === filters.status) &&
      (!filters.onlyFavorites || favorites.includes(a.id)),
  );

  return (
    <section id="apartments" className={s.section} aria-labelledby="apartments-title">
      <h2 id="apartments-title" className={s.title}>
        Xonadon tanlash
      </h2>

      <div className={s.filters}>
        <label className={s.filterBox}>
          <span>Blok</span>
          <select value={filters.building} onChange={(e) => update({ building: Number(e.target.value) })}>
            <option value={0}>Barcha bloklar</option>
            {BUILDINGS.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <fieldset className={s.filterBox}>
          <legend>Xonalar</legend>
          <div className={s.roomButtons}>
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={filters.rooms.includes(n)}
                onClick={() =>
                  update({
                    rooms: filters.rooms.includes(n)
                      ? filters.rooms.filter((r) => r !== n)
                      : [...filters.rooms, n],
                  })
                }
              >
                {n}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={s.filterBox}>
          <legend>Qavat</legend>
          <div className={s.range}>
            <select
              aria-label="Qavat, dan"
              value={filters.floorFrom}
              onChange={(e) => {
                const value = Number(e.target.value);
                update({ floorFrom: value, floorTo: Math.max(value, filters.floorTo) });
              }}
            >
              {FLOORS.map((f) => (
                <option key={f} value={f}>
                  {f} dan
                </option>
              ))}
            </select>
            <select
              aria-label="Qavat, gacha"
              value={filters.floorTo}
              onChange={(e) => {
                const value = Number(e.target.value);
                update({ floorTo: value, floorFrom: Math.min(value, filters.floorFrom) });
              }}
            >
              {FLOORS.map((f) => (
                <option key={f} value={f}>
                  {f} gacha
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <fieldset className={s.filterBox}>
          <legend>Maydon, m²</legend>
          <div className={s.range}>
            <input
              type="number"
              inputMode="numeric"
              aria-label="Maydon, dan"
              placeholder="dan"
              value={filters.areaFrom}
              onChange={(e) => update({ areaFrom: e.target.value })}
            />
            <input
              type="number"
              inputMode="numeric"
              aria-label="Maydon, gacha"
              placeholder="gacha"
              value={filters.areaTo}
              onChange={(e) => update({ areaTo: e.target.value })}
            />
          </div>
        </fieldset>

        <div className={s.filterFooter}>
          <div className={s.chips}>
            {(["all", "available", "reserved", "sold"] as const).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filters.status === status}
                onClick={() => update({ status })}
              >
                {status === "all" ? "Hammasi" : STATUS_LABEL[status]}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={filters.onlyFavorites}
              onClick={() => update({ onlyFavorites: !filters.onlyFavorites })}
            >
              ♥ Saqlanganlar
            </button>
          </div>
          <button type="button" className={s.outlineButton} onClick={() => update(EMPTY_FILTERS)}>
            Filtrni tozalash
          </button>
          <p className={s.found} aria-live="polite">
            Topildi: {found.length} ta
          </p>
        </div>
      </div>

      {found.length === 0 ? (
        <p className={s.empty}>Bu shartlarga mos xonadon yo‘q. Filtrni tozalab ko‘ring.</p>
      ) : (
        <ul className={s.cards}>
          {found.slice(0, visible).map((a) => (
            <li key={a.id} className={s.card}>
              <button
                type="button"
                className={s.heart}
                aria-pressed={favorites.includes(a.id)}
                aria-label={`№${a.number} xonadonni saqlash`}
                onClick={() => onToggleFavorite(a.id)}
              >
                {favorites.includes(a.id) ? "♥" : "♡"}
              </button>
              <FloorPlan rooms={a.rooms} mirrored={a.id.endsWith("-2")} className={s.plan} />
              <Specs apartment={a} />
              <button type="button" className={s.outlineButton} onClick={() => onOpen(a.id)}>
                Batafsil<span className={s.srOnly}> — №{a.number}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {found.length > visible && (
        <button type="button" className={s.moreButton} onClick={() => setVisible(visible + PAGE)}>
          Yana ko‘rsatish ({found.length - visible})
        </button>
      )}

      <dialog
        ref={dialogRef}
        className={s.dialog}
        aria-label="Xonadon tafsilotlari"
        onClose={() => onOpen(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {opened && (
          <div className={s.dialogBody}>
            <header className={s.dialogHeader}>
              <h3>
                {opened.buildingName}, {opened.floor}-qavat, №{opened.number}
              </h3>
              <button type="button" className={s.outlineButton} onClick={() => dialogRef.current?.close()}>
                Yopish
              </button>
            </header>
            <div className={s.dialogGrid}>
              <div>
                <FloorPlan rooms={opened.rooms} mirrored={opened.id.endsWith("-2")} className={s.planLarge} />
                <p className={s.hint}>Konsept sxema, rasmiy texnik reja emas. {opened.interiorSummary}</p>
                <Specs apartment={opened} />
                <button
                  type="button"
                  className={s.outlineButton}
                  onClick={() => {
                    const id = opened.id;
                    dialogRef.current?.close();
                    onView3d(id);
                  }}
                >
                  3D maketda ko‘rish
                </button>
              </div>
              <div>
                {opened.status === "sold" ? (
                  <p className={s.empty}>Bu xonadon sotilgan. Boshqasini tanlang.</p>
                ) : (
                  <>
                    <p className={s.hint}>Shu xonadon bo‘yicha ariza qoldiring.</p>
                    <LeadForm key={opened.id} apartment={opened} onSubmit={onSubmit} stacked />
                  </>
                )}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
