"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { crmApi, Lead, LeadEvent, Stage } from "../../shared/api/client";
import { formatUzs } from "../../shared/demo-apartments";
import { apartmentLabel, errorText, formatDateTime, NEXT_STAGES, STAGE_LABEL } from "./format";
import { useLoad } from "./useLoad";
import s from "./crm.module.css";

function eventText(event: LeadEvent) {
  if (event.type === "note") return event.text;
  if (event.type === "stage") return `Bosqich: ${STAGE_LABEL[event.text as Stage] ?? event.text}`;
  return event.text === "demo" ? "Ariza qoldirildi (namuna)" : "Ariza saytdan qoldirildi";
}

function History({ leadId, canWrite }: { leadId: number; canWrite: boolean }) {
  const load = useCallback(() => crmApi.history(leadId), [leadId]);
  const { data: events, error, reload } = useLoad(load);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState("");

  const addNote = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!note.trim() || busy) return;
    setBusy(true);
    setSaveError("");
    try {
      await crmApi.addNote(leadId, note.trim());
      setNote("");
      reload();
    } catch (reason) {
      setSaveError(errorText(reason));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {canWrite && (
        <form onSubmit={addNote} className={s.noteForm}>
          <label className={s.field}>
            <span>Ichki eslatma (mijozga ko‘rinmaydi)</span>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={2} />
          </label>
          <button type="submit" className={s.primary} disabled={busy || !note.trim()}>
            Saqlash
          </button>
        </form>
      )}
      {(error || saveError) && (
        <p role="alert" className={s.error}>
          {saveError || error}
        </p>
      )}
      <h3>Aloqa tarixi</h3>
      {!events ? (
        !error && <p className={s.muted}>Yuklanmoqda…</p>
      ) : (
        <ol className={s.timeline}>
          {[...events].reverse().map((event, i) => (
            <li key={`${event.at}-${i}`} data-type={event.type}>
              <p>{eventText(event)}</p>
              <span className={s.muted}>
                {formatDateTime(event.at)}
                {event.author && ` · ${event.author}`}
                {event.type === "note" && " · ichki eslatma"}
              </span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

export function LeadDrawer({
  lead,
  canWrite,
  busy,
  error,
  onMove,
  onClose,
}: {
  lead: Lead;
  canWrite: boolean;
  busy: boolean;
  error: string;
  onMove: (stage: Stage) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      className={s.drawer}
      aria-labelledby="lead-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className={s.drawerBody}>
        <header className={s.drawerHeader}>
          <div>
            <h2 id="lead-title">{lead.full_name}</h2>
            <p className={s.muted}>
              Ariza №{lead.id} · {STAGE_LABEL[lead.stage]}
            </p>
          </div>
          <button type="button" className={s.button} onClick={() => ref.current?.close()}>
            Yopish
          </button>
        </header>

        <a className={s.call} href={`tel:${lead.phone}`}>
          Qo‘ng‘iroq qilish: {lead.phone}
        </a>

        <dl className={s.facts}>
          <div>
            <dt>Xonadon</dt>
            <dd>{apartmentLabel(lead.apartment)}</dd>
          </div>
          {lead.apartment && (
            <>
              <div>
                <dt>Xonalar, maydon</dt>
                <dd>
                  {lead.apartment.rooms} xona
                  {lead.apartment.area_m2 && `, ${lead.apartment.area_m2} m²`}
                </dd>
              </div>
              <div>
                <dt>Narxi</dt>
                <dd>{formatUzs(lead.apartment.price_uzs)}</dd>
              </div>
            </>
          )}
        </dl>

        {error && (
          <p role="alert" className={s.error}>
            {error}
          </p>
        )}
        {canWrite && NEXT_STAGES[lead.stage].length > 0 && (
          <div className={s.leadActions}>
            {NEXT_STAGES[lead.stage].map((stage) => (
              <button key={stage} type="button" className={s.button} disabled={busy} onClick={() => onMove(stage)}>
                {STAGE_LABEL[stage]}
              </button>
            ))}
          </div>
        )}

        {/* Bosqich serverda saqlangach versiya oshadi va tarix qayta o‘qiladi. */}
        <History key={`${lead.id}-${lead.version}`} leadId={lead.id} canWrite={canWrite} />
      </div>
    </dialog>
  );
}
