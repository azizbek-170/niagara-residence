"use client";

import { useEffect, useState } from "react";
import { publicApi } from "../../shared/api/client";
import { ApartmentUnit, buildDemoApartments, fromServer } from "../../shared/demo-apartments";

// Sahifa darhol namuna ma’lumot bilan chiziladi, server javob bersa haqiqiysiga almashadi.
export function useApartments(): ApartmentUnit[] {
  const [apartments, setApartments] = useState(buildDemoApartments);

  useEffect(() => {
    let cancelled = false;
    publicApi
      .apartments()
      .then((rows) => {
        const list = fromServer(rows);
        if (!cancelled && list.length > 0) setApartments(list);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return apartments;
}
