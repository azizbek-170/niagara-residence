"use client";

import React, { useState } from "react";
import type { ApartmentUnit } from "../../shared/demo-apartments";
import { useI18n } from "./i18n";
import { SITE } from "./site";
import s from "./landing.module.css";

export function Installment({ apartments, onApply }: { apartments: ApartmentUnit[]; onApply: (id: string) => void }) {
  const { t } = useI18n();
  const terms = SITE.installment;
  const [chosen, setChosen] = useState("");
  const [down, setDown] = useState(Math.max(30, terms.minDownPercent));
  const [months, setMonths] = useState(terms.months[1] ?? terms.months[0]);

  const free = apartments.filter((a) => a.status === "available");
  const apartment = free.find((a) => a.id === chosen) ?? free[0];
  if (!apartment) return null;

  const downSum = Math.round((apartment.priceUzs * down) / 100);
  const rest = apartment.priceUzs - downSum;
  const monthly = Math.ceil((rest * (1 + terms.markupPercent / 100)) / months);

  return (
    <section id="calculator" className={s.section} aria-labelledby="calc-title">
      <h2 id="calc-title" className={s.title}>
        {t.calc.title}
      </h2>
      <div className={s.calc}>
        <div className={s.calcInputs}>
          <label className={s.filterBox}>
            <span>{t.calc.apartment}</span>
            <select value={apartment.id} onChange={(e) => setChosen(e.target.value)}>
              {free.map((a) => (
                <option key={a.id} value={a.id}>
                  {t.calc.option(a.number, t.block(a.buildingIndex), a.rooms)} · {t.money(a.priceUzs)}
                </option>
              ))}
            </select>
          </label>
          <label className={s.filterBox}>
            <span>
              {t.calc.down}: <strong>{down}%</strong>
            </span>
            <input
              type="range"
              min={terms.minDownPercent}
              max={90}
              step={5}
              value={down}
              onChange={(e) => setDown(Number(e.target.value))}
            />
          </label>
          <fieldset className={s.filterBox}>
            <legend>{t.calc.months}</legend>
            <div className={s.chips}>
              {terms.months.map((m) => (
                <button key={m} type="button" aria-pressed={months === m} onClick={() => setMonths(m)}>
                  {t.calc.month(m)}
                </button>
              ))}
            </div>
          </fieldset>
        </div>

        <div className={s.calcResult} aria-live="polite">
          <p>{t.calc.monthly}</p>
          <strong>{t.money(monthly)}</strong>
          <dl>
            <div>
              <dt>{t.calc.downSum}</dt>
              <dd>{t.money(downSum)}</dd>
            </div>
            <div>
              <dt>{t.calc.rest}</dt>
              <dd>{t.money(rest)}</dd>
            </div>
          </dl>
          <p className={s.calcNote}>{terms.official ? t.calc.official(terms.markupPercent) : t.calc.estimate}</p>
          <button type="button" className={s.goldButton} onClick={() => onApply(apartment.id)}>
            {t.calc.apply}
          </button>
        </div>
      </div>
    </section>
  );
}
