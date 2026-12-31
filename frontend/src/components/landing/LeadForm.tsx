"use client";

import React, { useState } from "react";
import { ApiError, publicApi } from "../../shared/api/client";
import type { ApartmentUnit } from "../../shared/demo-apartments";
import { useI18n } from "./i18n";
import s from "./landing.module.css";

type FormText = ReturnType<typeof useI18n>["t"]["form"];
type Feedback = { ok: true; id: number } | { ok: false; key: keyof Omit<FormText, "done"> };

const failure = (status: number) =>
  status === 0 ? "offline" : status === 409 ? "unavailable" : status === 429 ? "tooMany" : "failed";

export function LeadForm({ apartment, stacked = false }: { apartment?: ApartmentUnit; stacked?: boolean }) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  // Matn emas, holat saqlanadi: til almashsa xabar ham almashadi.
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, " ");
    const cleanPhone = phone.replace(/[\s()-]/g, "");

    if (cleanName.length < 2) return setFeedback({ ok: false, key: "errName" });
    if (!/^\+998\d{9}$/.test(cleanPhone)) return setFeedback({ ok: false, key: "errPhone" });
    if (!consent) return setFeedback({ ok: false, key: "errConsent" });
    if (busy) return;
    // Xonadon serverdan yuklanmagan bo‘lsa, arizani qaysi xonadonga yozishni bilmaymiz.
    if (apartment && !apartment.serverId) return setFeedback({ ok: false, key: "offline" });

    setBusy(true);
    setFeedback(null);
    try {
      const receipt = await publicApi.submitLead({
        full_name: cleanName,
        phone: cleanPhone,
        apartment_id: apartment?.serverId,
      });
      setName("");
      setPhone("");
      setConsent(false);
      setFeedback({ ok: true, id: receipt.id });
    } catch (error) {
      setFeedback({ ok: false, key: failure(error instanceof ApiError ? error.status : -1) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={stacked ? s.formStacked : s.form}>
      <label className={s.field}>
        <span>{t.form.name}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
      </label>
      <label className={s.field}>
        <span>{t.form.phone}</span>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          autoComplete="tel"
          placeholder="+998 90 123 45 67"
          maxLength={20}
        />
      </label>
      <button type="submit" className={s.solidButton} disabled={busy}>
        {busy ? t.form.sending : t.form.send}
      </button>
      <label className={s.consent}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t.form.consent}</span>
      </label>
      {feedback && (
        <p role="status" className={feedback.ok ? s.feedbackOk : s.feedbackError}>
          {feedback.ok ? t.form.done(feedback.id) : t.form[feedback.key]}
        </p>
      )}
    </form>
  );
}
