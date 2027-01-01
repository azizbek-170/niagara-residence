"use client";

import React, { useState } from "react";
import { ApiError, crmApi, Lead, Stage } from "../../shared/api/client";
import { apartmentLabel, errorText, formatDateTime, NEXT_STAGES, STAGE_LABEL, STAGES } from "./format";
import { LeadDrawer } from "./LeadDrawer";
import { useLoad } from "./useLoad";
import s from "./crm.module.css";

export function Kanban({ canWrite }: { canWrite: boolean }) {
  const { data: leads, setData: setLeads, error, loading, reload } = useLoad(crmApi.leads);
  const [query, setQuery] = useState("");
  const [dragged, setDragged] = useState<Lead | null>(null);
  const [over, setOver] = useState<Stage | null>(null);
  const [saving, setSaving] = useState<number[]>([]);
  const [notice, setNotice] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  // Yakuniy bosqich: tasdiqlash kutilayotgan ariza.
  const [closing, setClosing] = useState<{ lead: Lead; stage: "won" | "lost" } | null>(null);

  const replace = (next: Lead) => setLeads((list) => list?.map((l) => (l.id === next.id ? next : l)) ?? null);

  // Karta darhol ko‘chadi; server rad etsa joyiga qaytadi.
  const move = async (lead: Lead, stage: Stage, confirmed = false) => {
    if (lead.stage === stage || saving.includes(lead.id)) return;
    // Yakunlangan arizani qaytarib bo‘lmaydi, shuning uchun so‘raymiz.
    if ((stage === "won" || stage === "lost") && !confirmed && NEXT_STAGES[lead.stage].includes(stage)) {
      return setClosing({ lead, stage });
    }
    setNotice("");
    setSaving((ids) => [...ids, lead.id]);
    replace({ ...lead, stage });
    try {
      replace(await crmApi.moveLead(lead.id, stage, lead.version));
    } catch (reason) {
      replace(lead);
      setNotice(`${lead.full_name}: ${errorText(reason)}`);
      if (reason instanceof ApiError && reason.message.startsWith("Versiya")) reload();
    } finally {
      setSaving((ids) => ids.filter((id) => id !== lead.id));
    }
  };

  const needle = query.trim().toLowerCase();
  const shown = (leads ?? []).filter(
    (l) => !needle || l.full_name.toLowerCase().includes(needle) || l.phone.includes(needle),
  );
  const opened = leads?.find((l) => l.id === openId);

  return (
    <section aria-labelledby="leads-title" className={s.stack}>
      <div className={s.toolbar}>
        <h1 id="leads-title">Murojaatlar</h1>
        <input
          className={s.search}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ism yoki telefon"
          aria-label="Qidirish"
        />
        <button type="button" className={s.button} onClick={reload} disabled={loading}>
          Yangilash
        </button>
      </div>

      {(error || notice) && (
        <p role="alert" className={s.error}>
          {notice || error}
        </p>
      )}
      {closing && (
        <div className={s.confirm} role="alertdialog" aria-label="Arizani yakunlashni tasdiqlash">
          <p>
            {closing.stage === "won"
              ? `${closing.lead.full_name}: sotuv yakunlansinmi? Xonadon sotilgan deb belgilanadi.`
              : `${closing.lead.full_name} arizasi bekor qilinsinmi?`}{" "}
            Arizani keyin qaytarib bo‘lmaydi.
          </p>
          <button
            type="button"
            className={s.primary}
            onClick={() => {
              const { lead, stage } = closing;
              setClosing(null);
              void move(lead, stage, true);
            }}
          >
            Ha
          </button>
          <button type="button" className={s.button} onClick={() => setClosing(null)}>
            Yo‘q
          </button>
        </div>
      )}

      {!leads ? (
        !error && <p className={s.muted}>Yuklanmoqda…</p>
      ) : (
        <>
          <p className={s.muted}>
            {canWrite ? "Kartani sudrab yoki tugma bilan keyingi bosqichga o‘tkazing." : "Sizda faqat ko‘rish huquqi bor."}
            {leads.length === 100 && " Oxirgi 100 ta ariza ko‘rsatilmoqda."}
          </p>
          <div className={s.board}>
            {STAGES.map((stage) => {
              const items = shown.filter((l) => l.stage === stage);
              const target = dragged !== null && NEXT_STAGES[dragged.stage].includes(stage);
              return (
                <div
                  key={stage}
                  className={s.column}
                  data-target={target || undefined}
                  data-over={(dragged !== null && over === stage) || undefined}
                  onDragOver={(e) => {
                    if (!dragged) return;
                    e.preventDefault();
                    setOver(stage);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragged) void move(dragged, stage);
                    setDragged(null);
                    setOver(null);
                  }}
                >
                  <h2>
                    {STAGE_LABEL[stage]} <span>{items.length}</span>
                  </h2>
                  {stage === "won" && <p className={s.muted}>Avval xonadon bron qilingan bo‘lishi kerak.</p>}
                  {items.length === 0 && <p className={s.muted}>Bo‘sh</p>}
                  {items.map((lead) => (
                    <article
                      key={lead.id}
                      className={s.lead}
                      data-stage={lead.stage}
                      draggable={canWrite && NEXT_STAGES[lead.stage].length > 0}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", String(lead.id));
                        setDragged(lead);
                      }}
                      onDragEnd={() => {
                        setDragged(null);
                        setOver(null);
                      }}
                    >
                      <button
                        type="button"
                        className={s.leadName}
                        onClick={() => {
                          setNotice("");
                          setOpenId(lead.id);
                        }}
                      >
                        {lead.full_name}
                      </button>
                      <p>{apartmentLabel(lead.apartment)}</p>
                      <p className={s.muted}>
                        {formatDateTime(lead.created_at)}
                        {lead.source === "demo" && <span className={s.tag}>Demo</span>}
                      </p>
                      {canWrite && NEXT_STAGES[lead.stage].length > 0 && (
                        <div className={s.leadActions}>
                          {NEXT_STAGES[lead.stage].map((next) => (
                            <button
                              key={next}
                              type="button"
                              className={s.button}
                              disabled={saving.includes(lead.id)}
                              onClick={() => move(lead, next)}
                            >
                              {STAGE_LABEL[next]}
                            </button>
                          ))}
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}

      {opened && (
        <LeadDrawer
          lead={opened}
          canWrite={canWrite}
          busy={saving.includes(opened.id)}
          error={notice}
          onMove={(stage) => {
            if (stage === "won" || stage === "lost") {
              // Tasdiqlash oynasi karta ortida qolmasligi uchun avval kartani yopamiz.
              setOpenId(null);
            }
            void move(opened, stage);
          }}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}
