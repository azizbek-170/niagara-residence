// Bitta mehmon daqiqasiga nechta savol bera oladi. Hisob server xotirasida turadi;
// umumiy xarajat chegarasi backendda (chatbot/app/modules/faq/limit.py).
const MAX_PER_MINUTE = 8;
const hits = new Map<string, number[]>();

export function visitorAllowed(key: string, now = Date.now()): boolean {
  if (hits.size > 10_000) hits.clear();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < 60_000);
  const allowed = recent.length < MAX_PER_MINUTE;
  if (allowed) recent.push(now);
  hits.set(key, recent);
  return allowed;
}
