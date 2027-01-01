import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { ApiError, crmApi, tokenStorage } from "./client.ts";

const store = new Map<string, string>();
Object.assign(globalThis, {
  window: {},
  localStorage: {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  },
});
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

beforeEach(() => tokenStorage.set({ access_token: "old", refresh_token: "r1" }));

test("eskirgan token bir marta yangilanib, so‘rovlar qayta yuboriladi", async () => {
  let refreshes = 0;
  globalThis.fetch = async (url, init) => {
    if (String(url).endsWith("/auth/refresh")) {
      refreshes += 1;
      return json(200, { access_token: "new", refresh_token: "r2" });
    }
    const auth = new Headers(init?.headers).get("Authorization");
    return auth === "Bearer new" ? json(200, []) : json(401, { detail: "eski" });
  };

  await Promise.all([crmApi.leads(), crmApi.apartments()]);

  assert.equal(refreshes, 1);
  assert.equal(tokenStorage.getRefresh(), "r2");
});

test("yangilab bo‘lmasa, sessiya tozalanadi", async () => {
  globalThis.fetch = async () => json(401, { detail: "yaroqsiz" });

  await assert.rejects(crmApi.me(), (error) => error instanceof ApiError && error.status === 401);
  assert.equal(tokenStorage.getAccess(), null);
});
