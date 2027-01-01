"use client";

import React from "react";
import { useRouter } from "next/navigation";
import Landing from "../components/landing/Landing";

export default function Page(): React.JSX.Element {
  const router = useRouter();
  return <Landing onStaffLogin={() => router.push("/crm")} />;
}
