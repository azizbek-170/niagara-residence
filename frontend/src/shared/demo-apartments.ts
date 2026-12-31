// Niagara Residence maketi: 2 blok (A, B), 5 qavat, xonadonlar 2–5-qavatlarda.
// Birinchi qavat — faqat ko‘chadan kiriladigan 5 ta do‘kon, shuning uchun FLOORS 2 dan boshlanadi.
// Rejalar, maydonlar va narxlar ochiq manbadan (urbo.uz, 2026-yil dekabr holatiga) olingan.
// Xonadonlarning bo‘sh/bron/sotilgan holati esa CRM API'dan kelmaguncha shartli: `fromServer`
// server ma’lumotini shu maketning o‘rniga qo‘yadi.

import type { ServerApartment } from "./api/client";

export type ApartmentStatus = "available" | "reserved" | "sold";

export interface ApartmentUnit {
  id: string;
  serverId?: number; // faqat serverdan kelgan xonadonda bor
  buildingIndex: number;
  buildingName: string;
  floor: number;
  number: string;
  rooms: number;
  areaM2: number;
  priceUzs: number;
  status: ApartmentStatus;
}

export const BUILDINGS = ["A blok", "B blok"];
/** Turar joy qavatlari. Bino 5 qavatli, 1-qavatda do‘konlar joylashgan. */
export const FLOORS = [2, 3, 4, 5];
/** Binodagi jami qavatlar (3D sahna shuni ishlatadi). */
export const BUILDING_FLOORS = 5;

export const STATUS_LABEL: Record<ApartmentStatus, string> = {
  available: "Bo‘sh",
  reserved: "Bron",
  sold: "Sotilgan",
};

export function formatUzs(amount: number): string {
  const formatted = String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} so‘m`;
}

/** Sotuvdagi 17 ta reja: maydon balkon bilan, narx — manbadagi to‘liq narx. */
interface Plan {
  rooms: number;
  areaM2: number;
  priceUzs: number;
}

// 67,5 m² rejaning narxi manbada faqat yaxlit ko‘rsatilgan (992 mln so‘m), qolgani aniq.
const PLANS_A: Plan[] = [
  { rooms: 1, areaM2: 39.6, priceUzs: 554_900_000 },
  { rooms: 1, areaM2: 39.8, priceUzs: 554_900_000 },
  { rooms: 1, areaM2: 41.5, priceUzs: 585_900_000 },
  { rooms: 1, areaM2: 46.8, priceUzs: 593_650_000 },
  { rooms: 2, areaM2: 51.5, priceUzs: 754_850_000 },
  { rooms: 2, areaM2: 56.5, priceUzs: 813_750_000 },
  { rooms: 2, areaM2: 58.1, priceUzs: 838_550_000 },
  { rooms: 2, areaM2: 64.4, priceUzs: 815_300_000 },
  { rooms: 3, areaM2: 74.5, priceUzs: 1_095_850_000 },
];

const PLANS_B: Plan[] = [
  { rooms: 1, areaM2: 39.7, priceUzs: 556_450_000 },
  { rooms: 1, areaM2: 41.3, priceUzs: 578_150_000 },
  { rooms: 1, areaM2: 44.6, priceUzs: 633_950_000 },
  { rooms: 1, areaM2: 46.8, priceUzs: 666_500_000 },
  { rooms: 2, areaM2: 56.3, priceUzs: 813_750_000 },
  { rooms: 2, areaM2: 57.3, priceUzs: 829_250_000 },
  { rooms: 2, areaM2: 60.8, priceUzs: 812_200_000 },
  { rooms: 2, areaM2: 67.5, priceUzs: 992_000_000 },
];

export const PLANS: readonly Plan[][] = [PLANS_A, PLANS_B];
/** Majmuadagi jami xonadonlar: 17 ta reja × 4 ta turar joy qavati = 68. */
export const TOTAL_UNITS = (PLANS_A.length + PLANS_B.length) * FLOORS.length;

function unit(
  block: number,
  floor: number,
  unitIdx: number,
  data: Pick<ApartmentUnit, "number" | "rooms" | "areaM2" | "priceUzs" | "status">,
): ApartmentUnit {
  return {
    ...data,
    id: `apt-${block}-${floor}-${unitIdx}`,
    buildingIndex: block,
    buildingName: BUILDINGS[block - 1],
    floor,
  };
}

const unitNumber = (block: number, floor: number, unitIdx: number) =>
  `${block}${floor}${String(unitIdx).padStart(2, "0")}`;

// Server xonadonlarini maketdagi o‘rniga qo‘yadi; o‘rni noma’lumlari tashlab ketiladi.
export function fromServer(rows: ServerApartment[]): ApartmentUnit[] {
  return rows.flatMap((row) => {
    const unitIdx = Number(row.number.slice(-2));
    const { block, floor, area_m2: areaM2 } = row;
    if (!block || block > BUILDINGS.length || !floor || !FLOORS.includes(floor) || !areaM2) return [];
    if (!Number.isInteger(unitIdx) || unitIdx < 1 || unitIdx > PLANS[block - 1].length) return [];
    // Maketdagi rejaga mos kelmaydigan yozuv (masalan, eski namuna baza) olinmaydi.
    const plan = PLANS[block - 1][unitIdx - 1];
    if (plan.rooms !== row.rooms || plan.areaM2 !== areaM2) return [];
    const data = { number: row.number, rooms: row.rooms, areaM2, priceUzs: row.price_uzs, status: row.availability };
    return [{ ...unit(block, floor, unitIdx, data), serverId: row.id }];
  });
}

export function buildDemoApartments(): ApartmentUnit[] {
  const list: ApartmentUnit[] = [];
  PLANS.forEach((plans, b) => {
    for (const floor of FLOORS) {
      plans.forEach((plan, i) => {
        const unitIdx = i + 1;
        let status: ApartmentStatus = "available";
        if ((b * 3 + floor + unitIdx) % 7 === 0) status = "sold";
        else if ((b * 2 + floor * 3 + unitIdx) % 5 === 0) status = "reserved";

        list.push(
          unit(b + 1, floor, unitIdx, {
            number: unitNumber(b + 1, floor, unitIdx),
            rooms: plan.rooms,
            areaM2: plan.areaM2,
            priceUzs: plan.priceUzs,
            status,
          }),
        );
      });
    }
  });
  return list;
}
