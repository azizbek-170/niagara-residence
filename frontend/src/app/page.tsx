"use client";

import React, { useState } from "react";
import CrmApp from "../components/crm/CrmApp";
import Landing from "../components/landing/Landing";

export default function Page(): React.JSX.Element {
  const [view, setView] = useState<"landing" | "crm">("landing");
  const open = (next: "landing" | "crm") => {
    setView(next);
    window.scrollTo(0, 0);
  };

  return view === "crm" ? (
    <CrmApp onExit={() => open("landing")} />
  ) : (
    <Landing onStaffLogin={() => open("crm")} />
  );
}
