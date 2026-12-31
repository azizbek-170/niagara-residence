"use client";

import React, { useState } from "react";
import type { ApartmentUnit } from "../../shared/demo-apartments";
import s from "./landing.module.css";

export interface LandingInquiry {
  apartmentId: string;
  apartmentLabel: string;
  customerName: string;
  phone: string;
  comment: string;
}

export type SubmitResult = { ok: true; id: string } | { ok: false };

export function LeadForm({
  apartment,
  onSubmit,
  stacked = false,
}: {
  apartment?: ApartmentUnit;
  onSubmit: (lead: LandingInquiry) => SubmitResult;
  stacked?: boolean;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanName = name.trim().replace(/\s+/g, " ");
    const cleanPhone = phone.replace(/[\s()-]/g, "");

    if (cleanName.length < 2) {
      return setFeedback({ ok: false, text: "Ismingizni kiriting (kamida 2 ta harf)." });
    }
    if (!/^\+998\d{9}$/.test(cleanPhone)) {
      return setFeedback({ ok: false, text: "Telefonni +998 90 123 45 67 ko‘rinishida yozing." });
    }
    if (!consent) {
      return setFeedback({ ok: false, text: "Davom etish uchun rozilik belgisini qo‘ying." });
    }

    const result = onSubmit({
      apartmentId: apartment?.id ?? "",
      apartmentLabel: apartment
        ? `${apartment.buildingName} · ${apartment.floor}-qavat · №${apartment.number}`
        : "Umumiy savol",
      customerName: cleanName,
      phone: cleanPhone,
      comment: apartment ? "Xonadon bo‘yicha ma’lumot so‘raldi." : "Saytdan qo‘ng‘iroq so‘raldi.",
    });

    if (!result.ok) {
      return setFeedback({ ok: false, text: "Bu ariza allaqachon qabul qilingan." });
    }
    setName("");
    setPhone("");
    setConsent(false);
    setFeedback({ ok: true, text: `Ariza ${result.id} demo CRM ro‘yxatiga qo‘shildi.` });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={stacked ? s.formStacked : s.form}>
      <label className={s.field}>
        <span>Ismingiz</span>
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={80} />
      </label>
      <label className={s.field}>
        <span>Telefon</span>
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          autoComplete="tel"
          placeholder="+998 90 123 45 67"
          maxLength={20}
        />
      </label>
      <button type="submit" className={s.solidButton}>
        Ariza yuborish
      </button>
      <label className={s.consent}>
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>Shaxsiy ma’lumotlarimni qayta ishlashga roziman.</span>
      </label>
      <p className={s.demoNote}>
        Demo rejim: ariza hozircha serverga yuborilmaydi va sahifa yangilansa o‘chadi.
      </p>
      {feedback && (
        <p role="status" className={feedback.ok ? s.feedbackOk : s.feedbackError}>
          {feedback.text}
        </p>
      )}
    </form>
  );
}
