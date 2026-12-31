// O‘quv (demo) ma’lumotlari: 4 blok, 7 qavat, har qavatda 2 xonadon.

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

export const BUILDINGS = ["A Blok", "B Blok", "C Blok", "D Blok"];
export const FLOORS = [1, 2, 3, 4, 5, 6, 7];

export const STATUS_LABEL: Record<ApartmentStatus, string> = {
  available: "Bo‘sh",
  reserved: "Bron",
  sold: "Sotilgan",
};

export function formatUzs(amount: number): string {
  const formatted = String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} so‘m`;
}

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

// Server xonadonlarini maketdagi o‘rniga qo‘yadi; o‘rni noma’lumlari tashlab ketiladi.
export function fromServer(rows: ServerApartment[]): ApartmentUnit[] {
  return rows.flatMap((row) => {
    const unitIdx = Number(row.number.slice(-2));
    const { block, floor, area_m2: areaM2 } = row;
    if (!block || block > BUILDINGS.length || !floor || floor > FLOORS.length || !areaM2) return [];
    if (unitIdx !== 1 && unitIdx !== 2) return [];
    const data = { number: row.number, rooms: row.rooms, areaM2, priceUzs: row.price_uzs, status: row.availability };
    return [{ ...unit(block, floor, unitIdx, data), serverId: row.id }];
  });
}

export function buildDemoApartments(): ApartmentUnit[] {
  const list: ApartmentUnit[] = [];
  for (let b = 0; b < 4; b++) {
    for (const floor of FLOORS) {
      for (let unitIdx = 1; unitIdx <= 2; unitIdx++) {
        const rooms =
          unitIdx === 1 ? (floor % 2 === 0 ? 3 : 2) : floor >= 6 ? 4 : 3;
        const areaM2 =
          rooms === 2
            ? 64 + floor * 1.5
            : rooms === 3
              ? 88 + floor * 2
              : 118 + floor * 2.5;
        let status: ApartmentStatus = "available";
        if ((b + floor + unitIdx) % 5 === 0) status = "sold";
        else if ((b * 2 + floor + unitIdx) % 4 === 0) status = "reserved";

        list.push(
          unit(b + 1, floor, unitIdx, {
            number: `${b + 1}${floor}0${unitIdx}`,
            rooms,
            areaM2: Number(areaM2.toFixed(1)),
            priceUzs: Math.round(areaM2 * (9_600_000 + b * 450_000 + floor * 140_000)),
            status,
          }),
        );
      }
    }
  }
  return list;
}
