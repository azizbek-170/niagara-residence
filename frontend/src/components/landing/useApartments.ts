"use client";

import { useEffect, useState } from "react";
import { publicApi } from "../../shared/api/client";
import { ApartmentUnit, buildDemoApartments, fromServer } from "../../shared/demo-apartments";
import { SITE } from "./site";

// Holatlar yashirilgan bo'lsa, hamma xonadon bir xil ko'rinadi va ariza qabul qiladi.
const visible = (list: ApartmentUnit[]) =>
  SITE.showAvailability ? list : list.map((a) => ({ ...a, status: "available" as const }));

// Sahifa darhol namuna ma’lumot bilan chiziladi, server javob bersa haqiqiysiga almashadi.
export function useApartments(): ApartmentUnit[] {
  const [apartments, setApartments] = useState(() => visible(buildDemoApartments()));

  useEffect(() => {
    let cancelled = false;
    publicApi
      .apartments()
      .then((rows) => {
        const list = fromServer(rows);
        if (!cancelled && list.length > 0) setApartments(visible(list));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return apartments;
}
