"use client";

import React, { useState } from "react";
import { crmApi } from "../../shared/api/client";
import { errorText } from "./format";
import s from "./crm.module.css";

export function LoginForm({ onLogin }: { onLogin: () => Promise<void> }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await crmApi.login(username, password);
      await onLogin();
    } catch (reason) {
      setError(errorText(reason));
      setBusy(false);
    }
  };

  return (
    <form className={s.login} onSubmit={submit} aria-labelledby="login-title">
      <h1 id="login-title">Xodimlar kirishi</h1>
      <label className={s.field}>
        <span>Login</span>
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" required />
      </label>
      <label className={s.field}>
        <span>Parol</span>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </label>
      <button type="submit" className={s.primary} disabled={busy}>
        {busy ? "Kirilmoqda…" : "Kirish"}
      </button>
      {error && (
        <p role="alert" className={s.error}>
          {error}
        </p>
      )}
    </form>
  );
}
