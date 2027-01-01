import type { Metadata } from "next";
import CrmPage from "./crm-page";

export const metadata: Metadata = {
  title: "Niagara Residence CRM",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <CrmPage />;
}
