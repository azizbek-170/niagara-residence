"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";

// CRM sessiyani brauzer xotirasidan o‘qiydi, shuning uchun faqat brauzerda chiziladi.
const CrmApp = dynamic(() => import("../../components/crm/CrmApp"), { ssr: false });

export default function CrmPage() {
  const router = useRouter();
  return <CrmApp onExit={() => router.push("/")} />;
}
