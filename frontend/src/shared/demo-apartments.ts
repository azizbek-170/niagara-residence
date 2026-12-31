// O‘quv (demo) ma’lumotlari: 4 blok, 7 qavat, har qavatda 2 xonadon.

export type ApartmentStatus = "available" | "reserved" | "sold";

export interface ApartmentUnit {
  id: string;
  buildingIndex: number;
  buildingName: string;
  floor: number;
  number: string;
  rooms: number;
  areaM2: number;
  priceUzs: number;
  status: ApartmentStatus;
  orientation: string;
  cutawaySummary: string;
  interiorSummary: string;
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

        list.push({
          id: `apt-${b + 1}-${floor}-${unitIdx}`,
          buildingIndex: b + 1,
          buildingName: BUILDINGS[b],
          floor,
          number: `${b + 1}${floor}0${unitIdx}`,
          rooms,
          areaM2: Number(areaM2.toFixed(1)),
          priceUzs: Math.round(areaM2 * (9_600_000 + b * 450_000 + floor * 140_000)),
          status,
          orientation:
            unitIdx === 1
              ? "Janub-Sharq (hovli va bog‘)"
              : "G‘arb-Janub (shahar manzarasi)",
          cutawaySummary:
            "Konsept render: tashqi qobiq shartli kesilgan holat — mehmonxona, oshxona va yotoq zonalari ajratilgan.",
          interiorSummary:
            "Konsept interyer tasviri: tabiiy yorug‘likka yo‘naltirilgan makon (yakuniy texnik chizma emas).",
        });
      }
    }
  }
  return list;
}
