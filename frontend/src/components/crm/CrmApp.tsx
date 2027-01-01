"use client";

import React, { useCallback, useEffect, useState } from "react";
import { crmApi, Me, onSessionEnd, Role, tokenStorage } from "../../shared/api/client";
import { AuditLog } from "./AuditLog";
import { Dashboard } from "./Dashboard";
import { errorText } from "./format";
import { Inventory } from "./Inventory";
import { Kanban } from "./Kanban";
import { LoginForm } from "./LoginForm";
import s from "./crm.module.css";

type Tab = "dashboard" | "leads" | "apartments" | "audit";

const TABS: [Tab, string][] = [
  ["dashboard", "Ko‘rsatkichlar"],
  ["leads", "Murojaatlar"],
  ["apartments", "Xonadonlar"],
  ["audit", "Audit jurnali"],
];
const ROLE_LABEL: Record<Role, string> = { admin: "Administrator", seller: "Sotuvchi", viewer: "Kuzatuvchi" };
const THEME_KEY = "crm_theme";

export default function CrmApp({ onExit }: { onExit: () => void }) {
  const [me, setMe] = useState<Me | null>(null);
  // Brauzerda token borligi yetarli emas: avval server tasdiqlaydi.
  const [checking, setChecking] = useState(() => tokenStorage.getAccess() !== null);
  const [checkError, setCheckError] = useState("");
  const [tab, setTab] = useState<Tab>("dashboard");
  const [dark, setDark] = useState(() => localStorage.getItem(THEME_KEY) === "dark");

  const loadMe = useCallback(async () => setMe(await crmApi.me()), []);

  useEffect(() => {
    if (!tokenStorage.getAccess()) return;
    crmApi
      .me()
      .then(setMe)
      .catch((reason) => setCheckError(errorText(reason)))
      .finally(() => setChecking(false));
  }, []);

  useEffect(() => onSessionEnd(() => setMe(null)), []);

  const toggleTheme = () => {
    localStorage.setItem(THEME_KEY, dark ? "light" : "dark");
    setDark(!dark);
  };

  const logout = async () => {
    setMe(null);
    setTab("dashboard");
    setCheckError("");
    await crmApi.logout();
  };

  return (
    <div className={`${s.root} ${dark ? s.dark : ""}`}>
      <header className={s.header}>
        <div className={s.brand}>
          <strong>{me ? me.company.name : "Niagara Residence"} CRM</strong>
          {me && (
            <span>
              {me.username} · {ROLE_LABEL[me.role]}
            </span>
          )}
        </div>
        <div className={s.headerActions}>
          <button type="button" className={s.button} aria-pressed={dark} onClick={toggleTheme}>
            {dark ? "Yorug‘ rejim" : "Tungi rejim"}
          </button>
          <button type="button" className={s.button} onClick={onExit}>
            Saytga qaytish
          </button>
          {me && (
            <button type="button" className={s.button} onClick={logout}>
              Chiqish
            </button>
          )}
        </div>
      </header>

      {checking ? (
        <p className={s.center}>Sessiya tekshirilmoqda…</p>
      ) : !me ? (
        <main className={s.center}>
          {checkError && (
            <p role="alert" className={s.error}>
              {checkError}
            </p>
          )}
          <LoginForm onLogin={loadMe} />
        </main>
      ) : (
        <div className={s.layout}>
          <nav className={s.nav} aria-label="Bo‘limlar">
            {TABS.filter(([key]) => key !== "audit" || me.permissions.includes("audit:read")).map(([key, label]) => (
              <button key={key} type="button" aria-current={tab === key ? "page" : undefined} onClick={() => setTab(key)}>
                {label}
              </button>
            ))}
          </nav>
          <main className={s.main}>
            {tab === "dashboard" && <Dashboard />}
            {tab === "leads" && <Kanban canWrite={me.permissions.includes("leads:write")} />}
            {tab === "apartments" && <Inventory
                canEdit={me.permissions.includes("inventory:write")}
                canBook={me.permissions.includes("leads:write")}
              />}
            {tab === "audit" && <AuditLog />}
          </main>
        </div>
      )}
    </div>
  );
}
