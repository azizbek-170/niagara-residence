"use client";

import React, { useCallback, useState } from "react";
import { Availability, crmApi, Stats } from "../../shared/api/client";
import { formatDateTime, formatDay, STAGE_LABEL, STAGES } from "./format";
import { useLoad } from "./useLoad";
import s from "./crm.module.css";

const PERIODS = [7, 30, 90];
const UNITS: [Availability, string, string][] = [
  ["available", "Bo‘sh", s.good],
  ["reserved", "Bron", s.warning],
  ["sold", "Sotilgan", s.critical],
];

function LeadsChart({ days }: { days: Stats["by_day"] }) {
  const [active, setActive] = useState<number | null>(null);
  const top = Math.max(4, Math.ceil(Math.max(...days.map((d) => d.count)) / 4) * 4);
  const point = active === null ? null : days[active];
  const position = active === null ? 0 : ((active + 0.5) / days.length) * 100;

  return (
    <>
      <div className={s.chart}>
        <div className={s.yAxis} aria-hidden="true">
          <span>{top}</span>
          <span>{top / 2}</span>
          <span>0</span>
        </div>
        <div className={s.plot}>
          <div className={s.columns} onPointerLeave={() => setActive(null)}>
            {days.map((day, i) => (
              <div
                key={day.date}
                className={s.slot}
                data-active={active === i || undefined}
                tabIndex={day.count > 0 ? 0 : -1}
                role="img"
                aria-label={`${formatDay(day.date)}: ${day.count} ta murojaat`}
                onPointerEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                {day.count > 0 && <span style={{ height: `${(day.count / top) * 100}%` }} />}
              </div>
            ))}
          </div>
          {point && (
            <div className={s.tooltip} style={{ left: `${position}%`, transform: `translateX(-${position}%)` }}>
              <strong>{point.count} ta</strong> {formatDay(point.date)}
            </div>
          )}
          <div className={s.xAxis} aria-hidden="true">
            <span>{formatDay(days[0].date)}</span>
            <span>{formatDay(days[Math.floor(days.length / 2)].date)}</span>
            <span>{formatDay(days[days.length - 1].date)}</span>
          </div>
        </div>
      </div>
      <details className={s.tableView}>
        <summary>Jadval ko‘rinishi</summary>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Sana</th>
              <th>Murojaatlar</th>
            </tr>
          </thead>
          <tbody>
            {days
              .filter((d) => d.count > 0)
              .map((d) => (
                <tr key={d.date}>
                  <td>{formatDay(d.date)}</td>
                  <td>{d.count}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </>
  );
}

export function Dashboard() {
  const [period, setPeriod] = useState(30);
  const load = useCallback(() => crmApi.stats(period), [period]);
  const { data, error, loading, reload } = useLoad(load);

  const stageMax = data ? Math.max(1, ...Object.values(data.stages)) : 1;
  const unitTotal = data ? Object.values(data.apartments).reduce((sum, n) => sum + n, 0) : 0;

  return (
    <section aria-labelledby="dashboard-title" className={s.stack}>
      <div className={s.toolbar}>
        <h1 id="dashboard-title">Ko‘rsatkichlar</h1>
        <div className={s.segmented} role="group" aria-label="Davr">
          {PERIODS.map((days) => (
            <button key={days} type="button" aria-pressed={period === days} onClick={() => setPeriod(days)}>
              {days} kun
            </button>
          ))}
        </div>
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
      ) : (
        <>
          <p className={s.muted}>
            Yangilangan: {formatDateTime(data.generated_at)}. Murojaatlar oxirgi {data.days} kun uchun, xonadonlar
            holati hozirgi.
          </p>
          {data.demo > 0 && (
            <p className={s.notice}>
              {data.total} ta murojaatdan {data.demo} tasi namuna (demo) ma’lumot.
            </p>
          )}

          <dl className={s.tiles}>
            <div>
              <dt>Murojaatlar, {data.days} kun</dt>
              <dd>{data.total}</dd>
            </div>
            {UNITS.map(([key, label]) => (
              <div key={key}>
                <dt>{label} xonadon</dt>
                <dd>{data.apartments[key]}</dd>
              </div>
            ))}
          </dl>

          <article className={s.card}>
            <h2>Murojaatlar dinamikasi, kunlik</h2>
            {data.total === 0 ? <p className={s.muted}>Bu davrda murojaat yo‘q.</p> : <LeadsChart days={data.by_day} />}
          </article>

          <div className={s.twoColumns}>
            <article className={s.card}>
              <h2>Murojaatlar hozirgi bosqichi bo‘yicha</h2>
              <ul className={s.bars}>
                {STAGES.map((stage) => (
                  <li key={stage}>
                    <span>{STAGE_LABEL[stage]}</span>
                    <span className={s.barTrack}>
                      <span style={{ width: `${(data.stages[stage] / stageMax) * 100}%` }} />
                    </span>
                    <strong>{data.stages[stage]}</strong>
                  </li>
                ))}
              </ul>
            </article>

            <article className={s.card}>
              <h2>Xonadonlar holati, {unitTotal} ta</h2>
              {unitTotal === 0 ? (
                <p className={s.muted}>Xonadon kiritilmagan.</p>
              ) : (
                <>
                  <div className={s.split} aria-hidden="true">
                    {UNITS.filter(([key]) => data.apartments[key] > 0).map(([key, , tone]) => (
                      <span key={key} className={tone} style={{ flexGrow: data.apartments[key] }}>
                        {Math.round((data.apartments[key] / unitTotal) * 100)}%
                      </span>
                    ))}
                  </div>
                  <ul className={s.legend}>
                    {UNITS.map(([key, label, tone]) => (
                      <li key={key}>
                        <span className={`${s.swatch} ${tone}`} />
                        {label}: <strong>{data.apartments[key]}</strong>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </article>
          </div>
        </>
      )}
    </section>
  );
}
