"use client";

import React, { useState } from "react";
import { Availability, crmApi, ServerApartment } from "../../shared/api/client";
import { BUILDINGS, formatUzs, STATUS_LABEL } from "../../shared/demo-apartments";
import { errorText } from "./format";
import { useLoad } from "./useLoad";
import s from "./crm.module.css";

const TONE: Record<Availability, string> = { available: s.good, reserved: s.warning, sold: s.critical };

export function Inventory({ canEdit }: { canEdit: boolean }) {
  const { data, setData, error, loading, reload } = useLoad(crmApi.apartments);
  const [block, setBlock] = useState(0);
  const [status, setStatus] = useState<Availability | "all">("all");
  const [editing, setEditing] = useState<{ item: ServerApartment; price: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");

  const rows = (data ?? []).filter(
    (a) => (block === 0 || a.block === block) && (status === "all" || a.availability === status),
  );

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editing || busy) return;
    const price = Number(editing.price);
    if (!Number.isInteger(price) || price <= 0) return setSaveError("Narx musbat butun son bo‘lsin.");
    setBusy(true);
    setSaveError("");
    try {
      const next = await crmApi.changePrice(editing.item.id, price, editing.item.price_uzs);
      setData((list) => list?.map((a) => (a.id === next.id ? next : a)) ?? null);
      setEditing(null);
    } catch (reason) {
      setSaveError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="inventory-title" className={s.stack}>
      <div className={s.toolbar}>
        <h1 id="inventory-title">Xonadonlar</h1>
        <select className={s.select} aria-label="Blok" value={block} onChange={(e) => setBlock(Number(e.target.value))}>
          <option value={0}>Barcha bloklar</option>
          {BUILDINGS.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
        <select
          className={s.select}
          aria-label="Holati"
          value={status}
          onChange={(e) => setStatus(e.target.value as Availability | "all")}
        >
          <option value="all">Barcha holatlar</option>
          {(Object.keys(TONE) as Availability[]).map((key) => (
            <option key={key} value={key}>
              {STATUS_LABEL[key]}
            </option>
          ))}
        </select>
        <button type="button" className={s.button} onClick={reload} disabled={loading}>
          Yangilash
        </button>
      </div>

      {(error || saveError) && (
        <p role="alert" className={s.error}>
          {saveError || error}
        </p>
      )}
      {!data ? (
        !error && <p className={s.muted}>Yuklanmoqda…</p>
      ) : rows.length === 0 ? (
        <p className={s.muted}>Mos xonadon yo‘q.</p>
      ) : (
        <div className={`${s.card} ${s.scroll}`}>
          <p className={s.muted}>{rows.length} ta xonadon</p>
          <table className={s.table}>
            <thead>
              <tr>
                <th>№</th>
                <th>Blok, qavat</th>
                <th>Xona</th>
                <th>Maydon</th>
                <th>Narx</th>
                <th>Holati</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{a.number}</td>
                  <td>{a.block ? `${BUILDINGS[a.block - 1]}, ${a.floor}` : "—"}</td>
                  <td>{a.rooms}</td>
                  <td>{a.area_m2 ? `${a.area_m2} m²` : "—"}</td>
                  <td>
                    {editing?.item.id === a.id ? (
                      <form onSubmit={save} className={s.priceForm}>
                        <input
                          type="number"
                          aria-label={`№${a.number} yangi narxi, so‘m`}
                          value={editing.price}
                          onChange={(e) => setEditing({ item: editing.item, price: e.target.value })}
                          autoFocus
                        />
                        <button type="submit" className={s.primary} disabled={busy}>
                          Saqlash
                        </button>
                        <button type="button" className={s.button} onClick={() => setEditing(null)}>
                          Bekor
                        </button>
                      </form>
                    ) : (
                      <span className={s.price}>
                        {formatUzs(a.price_uzs)}
                        {canEdit && a.availability === "available" && (
                          <button
                            type="button"
                            className={s.link}
                            aria-label={`№${a.number} narxini o‘zgartirish`}
                            onClick={() => {
                              setSaveError("");
                              setEditing({ item: a, price: String(a.price_uzs) });
                            }}
                          >
                            O‘zgartirish
                          </button>
                        )}
                      </span>
                    )}
                  </td>
                  <td>
                    <span className={`${s.swatch} ${TONE[a.availability]}`} />
                    {STATUS_LABEL[a.availability]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
