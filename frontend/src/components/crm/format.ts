import { errorText, ServerApartment, Stage } from "../../shared/api/client";
import { BUILDINGS } from "../../shared/demo-apartments";

export { errorText };

export const STAGES: Stage[] = ["new", "contacted", "viewing", "won", "lost"];
export const STAGE_LABEL: Record<Stage, string> = {
  new: "Yangi",
  contacted: "Bog‘lanildi",
  viewing: "Ko‘rik",
  won: "Sotildi",
  lost: "Bekor qilindi",
};
// Qo‘lda bajarsa bo‘ladigan o‘tishlar; yakuniy qaror serverda. "Sotildi"ni server faqat
// xonadon bron qilingan bo‘lsa qabul qiladi va xonadonni ham sotilgan deb belgilaydi.
export const NEXT_STAGES: Record<Stage, Stage[]> = {
  new: ["contacted", "lost"],
  contacted: ["viewing", "lost"],
  viewing: ["won", "lost"],
  won: [],
  lost: [],
};

const MONTHS = ["yan", "fev", "mar", "apr", "may", "iyn", "iyl", "avg", "sen", "okt", "noy", "dek"];
const pad = (n: number) => String(n).padStart(2, "0");

// "2026-12-31" → "31-dek"
export function formatDay(date: string) {
  const [, month, day] = date.slice(0, 10).split("-");
  return `${Number(day)}-${MONTHS[Number(month) - 1]}`;
}

export function formatDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.getDate()}-${MONTHS[d.getMonth()]}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function apartmentLabel(a: ServerApartment | null) {
  if (!a) return "Umumiy savol";
  return [a.block ? BUILDINGS[a.block - 1] : null, a.floor ? `${a.floor}-qavat` : null, `№${a.number}`]
    .filter(Boolean)
    .join(" · ");
}
