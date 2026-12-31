"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ApartmentStatus,
  ApartmentUnit,
  BUILDINGS,
  FLOORS,
} from "../../shared/demo-apartments";
import { FloorPlan } from "./FloorPlan";
import { useI18n } from "./i18n";
import { SITE } from "./site";
import { LeadForm } from "./LeadForm";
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
  const { t } = useI18n();
  return <span className={`${s.status} ${STATUS_CLASS[status]}`}>{t.status[status]}</span>;
}

export function Specs({ apartment }: { apartment: ApartmentUnit }) {
  const { t } = useI18n();
  const rows: [string, React.ReactNode][] = [
    [t.spec.number, apartment.number],
    [t.spec.area, `${apartment.areaM2} m²`],
    [t.spec.rooms, apartment.rooms],
    [t.spec.place, `${t.block(apartment.buildingIndex)}, ${apartment.floor}`],
    [SITE.demoPrices ? t.spec.demoPrice : t.spec.price, t.money(apartment.priceUzs)],
    ...(SITE.showAvailability
      ? [[t.spec.status, <StatusChip key="status" status={apartment.status} />] as [string, React.ReactNode]]
      : []),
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
  openId,
  onOpen,
}: {
  apartments: ApartmentUnit[];
  filters: Filters;
  onFilters: (next: Filters) => void;
  favorites: string[];
  onToggleFavorite: (id: string) => void;
  onView3d: (id: string) => void;
  openId: string | null;
  onOpen: (id: string | null) => void;
}) {
  const { t } = useI18n();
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
        {t.picker.title}
      </h2>

      <div className={s.filters}>
        <label className={s.filterBox}>
          <span>{t.picker.block}</span>
          <select value={filters.building} onChange={(e) => update({ building: Number(e.target.value) })}>
            <option value={0}>{t.picker.allBlocks}</option>
            {BUILDINGS.map((name, i) => (
              <option key={name} value={i + 1}>
                {t.block(i + 1)}
              </option>
            ))}
          </select>
        </label>

        <fieldset className={s.filterBox}>
          <legend>{t.picker.rooms}</legend>
          <div className={s.roomButtons}>
            {[1, 2, 3].map((n) => (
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
          <legend>{t.picker.floor}</legend>
          <div className={s.range}>
            <select
              aria-label={t.picker.floorFrom}
              value={filters.floorFrom}
              onChange={(e) => {
                const value = Number(e.target.value);
                update({ floorFrom: value, floorTo: Math.max(value, filters.floorTo) });
              }}
            >
              {FLOORS.map((f) => (
                <option key={f} value={f}>
                  {t.picker.from(f)}
                </option>
              ))}
            </select>
            <select
              aria-label={t.picker.floorTo}
              value={filters.floorTo}
              onChange={(e) => {
                const value = Number(e.target.value);
                update({ floorTo: value, floorFrom: Math.min(value, filters.floorFrom) });
              }}
            >
              {FLOORS.map((f) => (
                <option key={f} value={f}>
                  {t.picker.to(f)}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <fieldset className={s.filterBox}>
          <legend>{t.picker.area}</legend>
          <div className={s.range}>
            <input
              type="number"
              inputMode="numeric"
              aria-label={t.picker.areaFrom}
              placeholder={t.picker.fromShort}
              value={filters.areaFrom}
              onChange={(e) => update({ areaFrom: e.target.value })}
            />
            <input
              type="number"
              inputMode="numeric"
              aria-label={t.picker.areaTo}
              placeholder={t.picker.toShort}
              value={filters.areaTo}
              onChange={(e) => update({ areaTo: e.target.value })}
            />
          </div>
        </fieldset>

        <div className={s.filterFooter}>
          <div className={s.chips}>
            {(SITE.showAvailability ? (["all", "available", "reserved", "sold"] as const) : []).map((status) => (
              <button
                key={status}
                type="button"
                aria-pressed={filters.status === status}
                onClick={() => update({ status })}
              >
                {status === "all" ? t.picker.all : t.status[status]}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={filters.onlyFavorites}
              onClick={() => update({ onlyFavorites: !filters.onlyFavorites })}
            >
              ♥ {t.picker.saved}
            </button>
          </div>
          <button type="button" className={s.outlineButton} onClick={() => update(EMPTY_FILTERS)}>
            {t.picker.clear}
          </button>
          <p className={s.found} aria-live="polite">
            {t.picker.found(found.length)}
          </p>
        </div>
      </div>

      {found.length === 0 ? (
        <p className={s.empty}>{t.picker.empty}</p>
      ) : (
        <ul className={s.cards}>
          {found.slice(0, visible).map((a) => (
            <li key={a.id} className={s.card}>
              <button
                type="button"
                className={s.heart}
                aria-pressed={favorites.includes(a.id)}
                aria-label={t.picker.save(a.number)}
                onClick={() => onToggleFavorite(a.id)}
              >
                {favorites.includes(a.id) ? "♥" : "♡"}
              </button>
              <FloorPlan rooms={a.rooms} mirrored={Number(a.id.split("-").pop()) % 2 === 0} className={s.plan} />
              <Specs apartment={a} />
              <button type="button" className={s.outlineButton} onClick={() => onOpen(a.id)}>
                {t.picker.details}
                <span className={s.srOnly}> — №{a.number}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {found.length > visible && (
        <button type="button" className={s.moreButton} onClick={() => setVisible(visible + PAGE)}>
          {t.picker.more(found.length - visible)}
        </button>
      )}

      <dialog
        ref={dialogRef}
        className={s.dialog}
        aria-label={t.picker.dialog}
        onClose={() => onOpen(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
      >
        {opened && (
          <div className={s.dialogBody}>
            <header className={s.dialogHeader}>
              <h3>
                {t.picker.heading(t.block(opened.buildingIndex), opened.floor, opened.number)}
              </h3>
              <button type="button" className={s.outlineButton} onClick={() => dialogRef.current?.close()}>
                {t.picker.close}
              </button>
            </header>
            <div className={s.dialogGrid}>
              <div>
                <FloorPlan rooms={opened.rooms} mirrored={Number(opened.id.split("-").pop()) % 2 === 0} className={s.planLarge} />
                <p className={s.hint}>{t.picker.planNote}</p>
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
                  {t.picker.view3d}
                </button>
              </div>
              <div>
                {opened.status === "sold" ? (
                  <p className={s.empty}>{t.picker.sold}</p>
                ) : (
                  <>
                    <p className={s.hint}>{t.picker.request}</p>
                    <LeadForm key={opened.id} apartment={opened} stacked />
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
