"use client";

import React from "react";
import { AuditRow, crmApi, Stage } from "../../shared/api/client";
import { formatDateTime, STAGE_LABEL } from "./format";
import { useLoad } from "./useLoad";
import s from "./crm.module.css";

const ACTIONS: Record<string, string> = {
  "lead.note": "Ichki eslatma qo‘shildi",
  "apartment.price_changed": "Xonadon narxi o‘zgartirildi",
  "apartment.status.available": "Xonadon bo‘shatildi",
  "apartment.status.reserved": "Xonadon bron qilindi",
  "apartment.status.sold": "Xonadon sotildi",
  "apartment.created": "Xonadon qo‘shildi",
  "apartment.updated": "Xonadon tahrirlandi",
  "apartment.deleted": "Xonadon o‘chirildi",
  "complex.created": "Majmua qo‘shildi",
  "complex.updated": "Majmua tahrirlandi",
  "complex.deleted": "Majmua o‘chirildi",
  "user.created": "Xodim qo‘shildi",
  "user.deactivated": "Xodim o‘chirildi",
};

function describe({ action }: AuditRow) {
  if (action.startsWith("lead.stage.")) {
    const stage = action.slice("lead.stage.".length) as Stage;
    return `Ariza bosqichi: ${STAGE_LABEL[stage] ?? stage}`;
  }
  return ACTIONS[action] ?? action;
}

export function AuditLog() {
  const { data, error, loading, reload } = useLoad(crmApi.audit);

  return (
    <section aria-labelledby="audit-title" className={s.stack}>
      <div className={s.toolbar}>
        <h1 id="audit-title">Audit jurnali</h1>
        <button type="button" className={s.button} onClick={reload} disabled={loading}>
          Yangilash
        </button>
      </div>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
      {!data ? (
        !error && <p className={s.muted}>Yuklanmoqda…</p>
      ) : data.length === 0 ? (
        <p className={s.muted}>Hali amal yozilmagan.</p>
      ) : (
        <div className={`${s.card} ${s.scroll}`}>
          <table className={s.table}>
            <thead>
              <tr>
                <th>Vaqt</th>
                <th>Xodim</th>
                <th>Amal</th>
                <th>Yozuv №</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr key={row.id}>
                  <td>{formatDateTime(row.created_at)}</td>
                  <td>{row.actor ?? "—"}</td>
                  <td>{describe(row)}</td>
                  <td>{row.resource_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
