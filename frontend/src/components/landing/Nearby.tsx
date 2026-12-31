"use client";

import React from "react";
import { useI18n } from "./i18n";
import { SITE } from "./site";
import s from "./landing.module.css";

export function Nearby() {
  const { lang, t } = useI18n();
  if (SITE.nearby.length === 0) return null;

  return (
    <section id="nearby" className={s.section} aria-labelledby="nearby-title">
      <h2 id="nearby-title" className={s.title}>
        {t.nearby.title}
      </h2>
      <div className={s.nearby}>
        <ul>
          {SITE.nearby.map((place) => (
            <li key={place.uz}>
              <span>{place[lang]}</span>
              <span>{t.nearby.minutes(place.minutes)}</span>
            </li>
          ))}
        </ul>
        {SITE.mapEmbedUrl && <iframe src={SITE.mapEmbedUrl} title={t.nearby.mapTitle} loading="lazy" />}
      </div>
    </section>
  );
}
