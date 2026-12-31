"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AuditLogItem,
  CatalogItem,
  crmApi,
  DealItem,
  tokenStorage,
} from "../shared/api/client";
import Landing from "../components/landing/Landing";
import type { LandingInquiry, SubmitResult } from "../components/landing/LeadForm";
import { buildDemoApartments, formatUzs } from "../shared/demo-apartments";

type ViewMode = "landing" | "crm";
type DealStage = "lead" | "proposal" | "negotiation" | "won" | "lost";
type PeriodFilter = "7d" | "30d" | "90d";
type CrmTab = "dashboard" | "kanban" | "catalog" | "audit";

interface InquiryItem {
  id: string;
  idempotencyKey: string;
  companyId: string;
  apartmentId: string;
  apartmentLabel: string;
  customerName: string;
  phone: string;
  comment: string;
  createdAt: string;
  stage: DealStage;
  internalNotes: string[];
  contactHistory: { id: string; time: string; channel: string; summary: string }[];
}

const DEFAULT_COMPANY_ID = "qurilish-crm";

const DEAL_STAGES: { key: DealStage; label: string }[] = [
  { key: "lead", label: "Yangi murojaat" },
  { key: "proposal", label: "Taklif yuborildi" },
  { key: "negotiation", label: "Muzokara" },
  { key: "won", label: "Sotuv yakunlandi" },
  { key: "lost", label: "Bekor qilindi" },
];

const INITIAL_DEMO_INQUIRIES: InquiryItem[] = [
  {
    id: "INQ-101",
    idempotencyKey: "seed-inq-101",
    companyId: DEFAULT_COMPANY_ID,
    apartmentId: "apt-1-4-1",
    apartmentLabel: "A Blok · 4-qavat · №1401",
    customerName: "Azizbek Tursunov",
    phone: "+998 90 555 11 22",
    comment: "3-xonali xonadon bo‘yicha to‘lov grafigini bilmoqchiman.",
    createdAt: "2026-12-01 10:20",
    stage: "lead",
    internalNotes: ["Mijoz bilan 1-qo‘ng‘iroq rejalashtirildi."],
    contactHistory: [
      {
        id: "h1",
        time: "2026-12-01 10:20",
        channel: "Forma",
        summary: "Landing orqali murojaat qoldirdi",
      },
    ],
  },
  {
    id: "INQ-102",
    idempotencyKey: "seed-inq-102",
    companyId: DEFAULT_COMPANY_ID,
    apartmentId: "apt-2-6-2",
    apartmentLabel: "B Blok · 6-qavat · №2602",
    customerName: "Dilnoza Karimova",
    phone: "+998 91 777 33 44",
    comment: "Yuqori qavatdagi planirovka bo‘yicha taklif so‘raldi.",
    createdAt: "2026-12-02 15:05",
    stage: "proposal",
    internalNotes: ["Tijorat taklifi yuborildi."],
    contactHistory: [
      {
        id: "h2",
        time: "2026-12-02 15:05",
        channel: "Forma",
        summary: "Murojaat ro‘yxatga olindi",
      },
      {
        id: "h3",
        time: "2026-12-03 09:40",
        channel: "Telefon",
        summary: "Menejer bog‘landi, tafsilotlar tushuntirildi",
      },
    ],
  },
];

export default function ConstructionCrmApp(): React.JSX.Element {
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<ViewMode>("landing");
  const [companyId, setCompanyId] = useState<string>(DEFAULT_COMPANY_ID);

  const apartments = useMemo(() => buildDemoApartments(), []);
  const [inquiries, setInquiries] =
    useState<InquiryItem[]>(INITIAL_DEMO_INQUIRIES);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [usernameInput, setUsernameInput] = useState<string>("demo.admin");
  const [passwordInput, setPasswordInput] = useState<string>(
    "Qurilish-Demo-2026!"
  );
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [crmTab, setCrmTab] = useState<CrmTab>("dashboard");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("30d");
  const [crmLoading, setCrmLoading] = useState<boolean>(false);
  const [crmError, setCrmError] = useState<string | null>(null);

  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [activeInquiryId, setActiveInquiryId] = useState<string>("INQ-101");
  const [noteDraft, setNoteDraft] = useState<string>("");
  const [wonConfirmStage, setWonConfirmStage] = useState<{
    inquiryId: string;
    targetStage: DealStage;
  } | null>(null);

  const [newSku, setNewSku] = useState<string>("");
  const [newName, setNewName] = useState<string>("");
  const [newUnit, setNewUnit] = useState<string>("qop");
  const [newPrice, setNewPrice] = useState<string>("58000");
  const [newStock, setNewStock] = useState<string>("100");

  const palette = useMemo(() => {
    if (darkMode) {
      return {
        pageBg: "#111317",
        headerBg: "rgba(21, 24, 30, 0.88)",
        surface: "#181C23",
        surfaceMuted: "#1E232C",
        border: "#2B3240",
        text: "#F3F5F8",
        textMuted: "#A6B0C0",
        textSubtle: "#7D8798",
        accent: "#D0AD6B",
        accentText: "#2A040F",
        accentSoftBg: "rgba(208, 173, 107, 0.16)",
        warmAccent: "#D89B5B",
        glassBg: "rgba(24, 28, 35, 0.72)",
        glassBorder: "rgba(148, 163, 184, 0.22)",
        glassShadow: "0 12px 32px rgba(0, 0, 0, 0.36)",
        focusRing: "#E3C690",
      };
    }
    return {
      pageBg: "#F7F6F2",
      headerBg: "rgba(247, 246, 242, 0.88)",
      surface: "#FFFFFF",
      surfaceMuted: "#F1EFEA",
      border: "#E2DDD5",
      text: "#16181D",
      textMuted: "#4B5262",
      textSubtle: "#666E7D",
      accent: "#3A0515",
      accentText: "#FFFFFF",
      accentSoftBg: "#F6ECEF",
      warmAccent: "#85652A",
      glassBg: "rgba(255, 255, 255, 0.78)",
      glassBorder: "rgba(226, 221, 213, 0.9)",
      glassShadow: "0 10px 28px rgba(22, 24, 29, 0.08)",
      focusRing: "#3A0515",
    };
  }, [darkMode]);

  useEffect(() => {
    if (tokenStorage.getAccess()) {
      setIsAuthenticated(true);
    }
  }, []);

  // Saytdan kelgan ariza demo CRM ro‘yxatiga qo‘shiladi (serverga yuborilmaydi).
  const addInquiry = (lead: LandingInquiry): SubmitResult => {
    const idempotencyKey = `${companyId}:${lead.apartmentId}:${lead.phone}:${lead.customerName}`;
    if (inquiries.some((item) => item.idempotencyKey === idempotencyKey)) {
      return { ok: false };
    }
    const time = new Date().toISOString().slice(0, 16).replace("T", " ");
    const id = `INQ-${Date.now().toString().slice(-6)}`;
    setInquiries((prev) => [
      {
        ...lead,
        id,
        idempotencyKey,
        companyId,
        createdAt: time,
        stage: "lead",
        internalNotes: [],
        contactHistory: [
          { id: `h-${id}`, time, channel: "Sayt formasi", summary: lead.apartmentLabel },
        ],
      },
      ...prev,
    ]);
    setActiveInquiryId(id);
    return { ok: true, id };
  };

  const loadCrmData = async () => {
    setCrmLoading(true);
    setCrmError(null);
    try {
      const [catRes, dealsRes, auditRes] = await Promise.allSettled([
        crmApi.listCatalog(),
        crmApi.listDeals(),
        crmApi.listAuditLogs(),
      ]);

      if (catRes.status === "fulfilled") setCatalogItems(catRes.value);
      if (dealsRes.status === "fulfilled") setDeals(dealsRes.value);
      if (auditRes.status === "fulfilled") setAuditLogs(auditRes.value);

      if (
        catRes.status === "rejected" &&
        dealsRes.status === "rejected" &&
        auditRes.status === "rejected"
      ) {
        setCrmError(
          "Backend API ma’lumotlarini yuklab bo‘lmadi. Server ishlayotganini va kompaniya/token holatini tekshiring."
        );
      }
    } catch {
      setCrmError("CRM ma’lumotlarini olishda xatolik yuz berdi.");
    } finally {
      setCrmLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && viewMode === "crm") {
      loadCrmData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, viewMode, companyId]);

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMessage(null);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("crm_company_id", companyId);
      }
      await crmApi.login(usernameInput.trim(), passwordInput);
      setIsAuthenticated(true);
      setViewMode("crm");
      setAuthMessage({ type: "success", text: "Xodim sessiyasi faollashdi." });
    } catch (err: unknown) {
      setAuthMessage({
        type: "error",
        text:
          err instanceof Error ? err.message : "Kirishda xatolik yuz berdi.",
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    tokenStorage.clear();
    setIsAuthenticated(false);
    setViewMode("landing");
  };

  const applyStageChange = (
    inquiryId: string,
    targetStage: DealStage,
    confirmedWon = false
  ) => {
    const current = inquiries.find((i) => i.id === inquiryId);
    if (!current || current.stage === targetStage) return;

    if (targetStage === "won" && !confirmedWon) {
      setWonConfirmStage({ inquiryId, targetStage });
      return;
    }

    const previousStage = current.stage;
    setInquiries((prev) =>
      prev.map((item) =>
        item.id === inquiryId
          ? {
              ...item,
              stage: targetStage,
              contactHistory: [
                ...item.contactHistory,
                {
                  id: `st-${Date.now()}`,
                  time: new Date().toISOString().slice(0, 16).replace("T", " "),
                  channel: "CRM Kanban",
                  summary: `Bosqich o‘zgardi: ${previousStage} → ${targetStage}`,
                },
              ],
            }
          : item
      )
    );

    if (current.comment.toUpperCase().includes("FAIL_STAGE")) {
      setInquiries((prev) =>
        prev.map((item) =>
          item.id === inquiryId ? { ...item, stage: previousStage } : item
        )
      );
      setCrmError(
        "Server bosqich o‘zgarishini rad etdi; kartochka avvalgi bosqichga qaytarildi."
      );
    }
  };

  const addInternalNote = () => {
    if (!noteDraft.trim()) return;
    setInquiries((prev) =>
      prev.map((item) =>
        item.id === activeInquiryId
          ? {
              ...item,
              internalNotes: [...item.internalNotes, noteDraft.trim()],
              contactHistory: [
                ...item.contactHistory,
                {
                  id: `nt-${Date.now()}`,
                  time: new Date().toISOString().slice(0, 16).replace("T", " "),
                  channel: "Ichki eslatma",
                  summary: noteDraft.trim(),
                },
              ],
            }
          : item
      )
    );
    setNoteDraft("");
  };

  const handleCreateCatalog = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) return;
    try {
      await crmApi.createCatalog({
        sku: newSku.trim(),
        name: newName.trim(),
        category: "Qurilish materiali",
        unit: newUnit.trim() || "dona",
        unit_price: Number(newPrice) || 0,
        stock_qty: Number(newStock) || 0,
        is_active: true,
      });
      setNewSku("");
      setNewName("");
      await loadCrmData();
    } catch (err: unknown) {
      setCrmError(
        err instanceof Error ? err.message : "Katalog qo‘shishda xato."
      );
    }
  };

  const companyInquiries = useMemo(
    () => inquiries.filter((i) => i.companyId === companyId),
    [inquiries, companyId]
  );

  const periodMultiplier =
    periodFilter === "7d" ? 1 : periodFilter === "30d" ? 2 : 3;
  const dashboardMetrics = useMemo(() => {
    const availableCount = apartments.filter(
      (a) => a.status === "available"
    ).length;
    const reservedCount = apartments.filter(
      (a) => a.status === "reserved"
    ).length;
    const soldCount = apartments.filter((a) => a.status === "sold").length;
    const leadCount = companyInquiries.length * periodMultiplier;
    const wonCount =
      companyInquiries.filter((i) => i.stage === "won").length +
      deals.filter((d) => d.stage === "won").length;
    return { availableCount, reservedCount, soldCount, leadCount, wonCount };
  }, [apartments, companyInquiries, deals, periodMultiplier]);

  const activeInquiry = useMemo(
    () =>
      companyInquiries.find((i) => i.id === activeInquiryId) ??
      companyInquiries[0] ??
      null,
    [companyInquiries, activeInquiryId]
  );

  const getAuditMeta = (log: AuditLogItem) => {
    const rec = log as unknown as Record<string, unknown>;
    const actor = String(rec.actor_username ?? rec.actor ?? "tizim");
    const createdAt = String(rec.created_at ?? rec.timestamp ?? "");
    return { actor, createdAt };
  };

  const sidebarItems: {
    key: string;
    label: string;
    hint: string;
    active: boolean;
    onSelect: () => void;
  }[] =
    [
          {
            key: "dashboard",
            label: "Dashboard",
            hint: "Asosiy ko‘rsatkichlar va voronka",
            active: crmTab === "dashboard",
            onSelect: () => {
              setCrmTab("dashboard");
              setSidebarOpenMobile(false);
            },
          },
          {
            key: "kanban",
            label: "Murojaatlar & Kanban",
            hint: "Bosqichlar va mijoz kartasi",
            active: crmTab === "kanban",
            onSelect: () => {
              setCrmTab("kanban");
              setSidebarOpenMobile(false);
            },
          },
          {
            key: "catalog",
            label: "Katalog (API)",
            hint: "Materiallar va qoldiqlar",
            active: crmTab === "catalog",
            onSelect: () => {
              setCrmTab("catalog");
              setSidebarOpenMobile(false);
            },
          },
          {
            key: "audit",
            label: "Audit jurnali (API)",
            hint: "Amallar tarixi",
            active: crmTab === "audit",
            onSelect: () => {
              setCrmTab("audit");
              setSidebarOpenMobile(false);
            },
          },
        ];

  if (viewMode === "landing") {
    return (
      <Landing
        apartments={apartments}
        onInquiry={addInquiry}
        onStaffLogin={() => {
          setViewMode("crm");
          window.scrollTo(0, 0);
        }}
      />
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: palette.pageBg,
        color: palette.text,
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        transition: "background-color 180ms ease, color 180ms ease",
      }}
    >
      <style>{`
        .crm-focus:focus-visible {
          outline: 2px solid ${palette.focusRing};
          outline-offset: 2px;
        }
        .touch-target {
          min-height: 44px;
          min-width: 44px;
        }
        .glass-panel {
          background: ${palette.glassBg};
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid ${palette.glassBorder};
          box-shadow: ${palette.glassShadow};
        }
        .app-shell {
          max-width: 1380px;
          margin: 0 auto;
          padding: 20px 16px 72px;
          display: grid;
          grid-template-columns: 260px minmax(0, 1fr);
          gap: 24px;
          align-items: start;
        }
        .desktop-sidebar {
          display: block;
          position: sticky;
          top: 72px;
        }
        .mobile-menu-toggle {
          display: none;
        }
        @media (max-width: 900px) {
          .app-shell {
            grid-template-columns: minmax(0, 1fr);
          }
          .desktop-sidebar {
            display: none;
          }
          .mobile-menu-toggle {
            display: inline-flex;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          backgroundColor: palette.headerBg,
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          borderBottom: `1px solid ${palette.border}`,
        }}
      >
        <div
          style={{
            maxWidth: 1380,
            margin: "0 auto",
            padding: "10px 16px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              aria-expanded={sidebarOpenMobile}
              aria-controls="mobile-sidebar-drawer"
              onClick={() => setSidebarOpenMobile((v) => !v)}
              className="crm-focus touch-target mobile-menu-toggle"
              style={{
                alignItems: "center",
                justifyContent: "center",
                padding: "8px 12px",
                borderRadius: 8,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {sidebarOpenMobile ? "✕ Menyuni yopish" : "☰ Bo‘limlar"}
            </button>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "5px 10px",
                borderRadius: 6,
                backgroundColor: palette.accent,
                color: palette.accentText,
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: "0.02em",
              }}
            >
              QURILISH CRM
            </span>
            <span style={{ fontSize: 13, color: palette.textMuted }}>
              Kompaniya: <strong>{companyId}</strong>
            </span>
          </div>

          <nav
            aria-label="Asosiy navigatsiya"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              aria-pressed={darkMode}
              onClick={() => setDarkMode((d) => !d)}
              className="crm-focus touch-target"
              style={{
                padding: "8px 12px",
                borderRadius: 6,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {darkMode ? "☀ Light rejim" : "☾ Dark rejim"}
            </button>

            <button
              type="button"
              onClick={() => {
                setViewMode("landing");
                setSidebarOpenMobile(false);
              }}
              className="crm-focus touch-target"
              style={{
                padding: "8px 14px",
                borderRadius: 6,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                fontSize: 14,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Ommaviy sahifaga qaytish
            </button>
          </nav>
        </div>
      </header>

      {sidebarOpenMobile && (
        <div
          id="mobile-sidebar-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Yon menyu"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 55,
            backgroundColor: "rgba(10, 12, 16, 0.56)",
            display: "flex",
          }}
        >
          <aside
            className="glass-panel"
            style={{
              width: "min(300px, 84vw)",
              height: "100%",
              padding: 18,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflowY: "auto",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    color: palette.textSubtle,
                  }}
                >
                  BO‘LIMLAR NAVIGATSIYASI
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpenMobile(false)}
                  className="crm-focus touch-target"
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: `1px solid ${palette.border}`,
                    backgroundColor: palette.surface,
                    color: palette.text,
                    fontSize: 12,
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {sidebarItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={item.active ? "page" : undefined}
                    onClick={item.onSelect}
                    className="crm-focus touch-target"
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${item.active ? palette.accent : palette.border}`,
                      backgroundColor: item.active
                        ? palette.accentSoftBg
                        : palette.surface,
                      color: palette.text,
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontSize: 14, fontWeight: 700 }}>
                      {item.label}
                    </div>
                    <div style={{ fontSize: 12, color: palette.textMuted }}>
                      {item.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>

          </aside>
          <div
            style={{ flex: 1 }}
            onClick={() => setSidebarOpenMobile(false)}
            aria-hidden="true"
          />
        </div>
      )}

      <div className="app-shell">
        <aside
          aria-label="Yon navigatsiya"
          className="desktop-sidebar glass-panel"
          style={{
            borderRadius: 12,
            padding: 16,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              letterSpacing: "0.06em",
              color: palette.textSubtle,
              marginBottom: 12,
            }}
          >
            BO‘LIMLAR NAVIGATSIYASI
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {sidebarItems.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-current={item.active ? "page" : undefined}
                onClick={item.onSelect}
                className="crm-focus touch-target"
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: 8,
                  border: `1px solid ${item.active ? palette.accent : palette.border}`,
                  backgroundColor: item.active
                    ? palette.accentSoftBg
                    : palette.surface,
                  color: palette.text,
                  cursor: "pointer",
                }}
              >
                <div style={{ fontSize: 13, fontWeight: 700 }}>{item.label}</div>
                <div style={{ fontSize: 11, color: palette.textMuted }}>
                  {item.hint}
                </div>
              </button>
            ))}
          </div>

        </aside>

        <main style={{ minWidth: 0 }}>
          {!isAuthenticated ? (
            <section
              aria-labelledby="login-heading"
              style={{
                maxWidth: 460,
                backgroundColor: palette.surface,
                border: `1px solid ${palette.border}`,
                borderRadius: 14,
                padding: 24,
              }}
            >
              <h1
                id="login-heading"
                style={{ fontSize: 22, fontWeight: 700, margin: "0 0 8px" }}
              >
                Xodimlar kirishi (CRM)
              </h1>
              <p
                style={{
                  fontSize: 13,
                  color: palette.textMuted,
                  margin: "0 0 16px",
                }}
              >
                Kompaniya va hisob ma’lumotlari orqali tizimga kiring.
              </p>
              <form
                onSubmit={handleLogin}
                style={{ display: "flex", flexDirection: "column", gap: 12 }}
              >
                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  Kompaniya ID
                  <input
                    type="text"
                    value={companyId}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setCompanyId(e.target.value)
                    }
                    className="crm-focus"
                    style={{
                      width: "100%",
                      marginTop: 4,
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.pageBg,
                      color: palette.text,
                    }}
                  />
                </label>
                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  Login
                  <input
                    type="text"
                    value={usernameInput}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setUsernameInput(e.target.value)
                    }
                    className="crm-focus"
                    style={{
                      width: "100%",
                      marginTop: 4,
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.pageBg,
                      color: palette.text,
                    }}
                  />
                </label>
                <label style={{ fontSize: 12, fontWeight: 600 }}>
                  Parol
                  <input
                    type="password"
                    value={passwordInput}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setPasswordInput(e.target.value)
                    }
                    className="crm-focus"
                    style={{
                      width: "100%",
                      marginTop: 4,
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.pageBg,
                      color: palette.text,
                    }}
                  />
                </label>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="crm-focus touch-target"
                  style={{
                    marginTop: 4,
                    padding: "10px 16px",
                    borderRadius: 8,
                    border: `1px solid ${palette.accent}`,
                    backgroundColor: palette.accent,
                    color: palette.accentText,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {authLoading ? "Kirilmoqda..." : "Kirish"}
                </button>
              </form>
              {authMessage && (
                <div
                  role="alert"
                  style={{
                    marginTop: 12,
                    fontSize: 13,
                    color:
                      authMessage.type === "error" ? "#DC2626" : palette.text,
                  }}
                >
                  {authMessage.text}
                </div>
              )}
            </section>
          ) : (
            <section aria-labelledby="crm-heading">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 18,
                }}
              >
                <div>
                  <h1
                    id="crm-heading"
                    style={{ fontSize: 24, fontWeight: 700, margin: 0 }}
                  >
                    CRM Paneli — {companyId}
                  </h1>
                  <div style={{ fontSize: 13, color: palette.textMuted }}>
                    Boshqaruv, murojaatlar voronkasi, katalog va audit
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {(["7d", "30d", "90d"] as PeriodFilter[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriodFilter(p)}
                      className="crm-focus"
                      style={{
                        padding: "6px 12px",
                        borderRadius: 6,
                        border: `1px solid ${periodFilter === p ? palette.accent : palette.border}`,
                        backgroundColor:
                          periodFilter === p
                            ? palette.accent
                            : palette.surface,
                        color:
                          periodFilter === p
                            ? palette.accentText
                            : palette.text,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="crm-focus"
                    style={{
                      padding: "6px 12px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Chiqish
                  </button>
                </div>
              </div>

              {crmError && (
                <div
                  role="alert"
                  style={{
                    marginBottom: 14,
                    padding: "10px 14px",
                    borderRadius: 8,
                    backgroundColor: "rgba(220, 38, 38, 0.12)",
                    color: "#DC2626",
                    fontSize: 13,
                  }}
                >
                  {crmError}
                </div>
              )}

              {crmLoading && (
                <div
                  style={{
                    marginBottom: 14,
                    fontSize: 13,
                    color: palette.textMuted,
                  }}
                >
                  Ma’lumotlar yuklanmoqda...
                </div>
              )}

              {crmTab === "dashboard" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: 12,
                  }}
                >
                  {[
                    {
                      label: "Bo‘sh xonadonlar",
                      val: dashboardMetrics.availableCount,
                    },
                    {
                      label: "Bron qilingan",
                      val: dashboardMetrics.reservedCount,
                    },
                    {
                      label: "Sotilgan",
                      val: dashboardMetrics.soldCount,
                    },
                    {
                      label: `Murojaatlar (${periodFilter})`,
                      val: dashboardMetrics.leadCount,
                    },
                    {
                      label: "Yakunlangan bitimlar",
                      val: dashboardMetrics.wonCount,
                    },
                  ].map((card) => (
                    <div
                      key={card.label}
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        borderRadius: 12,
                        padding: 16,
                      }}
                    >
                      <div style={{ fontSize: 12, color: palette.textMuted }}>
                        {card.label}
                      </div>
                      <div
                        style={{
                          fontSize: 24,
                          fontWeight: 700,
                          marginTop: 6,
                        }}
                      >
                        {card.val}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {crmTab === "kanban" && (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                  }}
                >
                  {DEAL_STAGES.map((st) => {
                    const items = companyInquiries.filter(
                      (i) => i.stage === st.key
                    );
                    return (
                      <div
                        key={st.key}
                        style={{
                          backgroundColor: palette.surface,
                          border: `1px solid ${palette.border}`,
                          borderRadius: 12,
                          padding: 12,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            marginBottom: 10,
                          }}
                        >
                          {st.label} ({items.length})
                        </div>
                        <div style={{ display: "grid", gap: 8 }}>
                          {items.map((inq) => (
                            <div
                              key={inq.id}
                              onClick={() => setActiveInquiryId(inq.id)}
                              style={{
                                padding: 10,
                                borderRadius: 8,
                                border: `1px solid ${activeInquiry?.id === inq.id ? palette.accent : palette.border}`,
                                backgroundColor: palette.surfaceMuted,
                                cursor: "pointer",
                              }}
                            >
                              <div style={{ fontSize: 13, fontWeight: 700 }}>
                                {inq.customerName}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: palette.textMuted,
                                }}
                              >
                                {inq.apartmentLabel}
                              </div>
                              <div style={{ marginTop: 8 }}>
                                <select
                                  aria-label={`${inq.customerName} bosqichi`}
                                  value={inq.stage}
                                  onChange={(
                                    e: React.ChangeEvent<HTMLSelectElement>
                                  ) =>
                                    applyStageChange(
                                      inq.id,
                                      e.target.value as DealStage
                                    )
                                  }
                                  style={{
                                    width: "100%",
                                    padding: "4px 6px",
                                    borderRadius: 6,
                                    border: `1px solid ${palette.border}`,
                                    backgroundColor: palette.surface,
                                    color: palette.text,
                                    fontSize: 12,
                                  }}
                                >
                                  {DEAL_STAGES.map((opt) => (
                                    <option key={opt.key} value={opt.key}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  {activeInquiry && (
                    <div
                      style={{
                        gridColumn: "1 / -1",
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        borderRadius: 12,
                        padding: 16,
                      }}
                    >
                      <div style={{ fontSize: 15, fontWeight: 700 }}>
                        Tanlangan murojaat: {activeInquiry.customerName} (
                        {activeInquiry.phone})
                      </div>
                      <div
                        style={{
                          fontSize: 13,
                          color: palette.textMuted,
                          margin: "4px 0 10px",
                        }}
                      >
                        {activeInquiry.apartmentLabel} — {activeInquiry.comment}
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <input
                          type="text"
                          placeholder="Ichki eslatma qo‘shish..."
                          value={noteDraft}
                          onChange={(
                            e: React.ChangeEvent<HTMLInputElement>
                          ) => setNoteDraft(e.target.value)}
                          className="crm-focus"
                          style={{
                            flex: 1,
                            padding: "8px 10px",
                            borderRadius: 8,
                            border: `1px solid ${palette.border}`,
                            backgroundColor: palette.pageBg,
                            color: palette.text,
                          }}
                        />
                        <button
                          type="button"
                          onClick={addInternalNote}
                          className="crm-focus"
                          style={{
                            padding: "8px 14px",
                            borderRadius: 8,
                            border: `1px solid ${palette.accent}`,
                            backgroundColor: palette.accent,
                            color: palette.accentText,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Saqlash
                        </button>
                      </div>
                    </div>
                  )}

                  {wonConfirmStage && (
                    <div
                      role="dialog"
                      aria-modal="true"
                      style={{
                        gridColumn: "1 / -1",
                        padding: 14,
                        borderRadius: 10,
                        border: `1px solid ${palette.accent}`,
                        backgroundColor: palette.accentSoftBg,
                      }}
                    >
                      <div style={{ fontWeight: 700, marginBottom: 8 }}>
                        Sotuv yakunlanganini tasdiqlaysizmi?
                      </div>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          onClick={() => {
                            const pending = wonConfirmStage;
                            setWonConfirmStage(null);
                            if (pending) {
                              applyStageChange(
                                pending.inquiryId,
                                pending.targetStage,
                                true
                              );
                            }
                          }}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: "none",
                            backgroundColor: palette.accent,
                            color: palette.accentText,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          Ha, tasdiqlash
                        </button>
                        <button
                          type="button"
                          onClick={() => setWonConfirmStage(null)}
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: `1px solid ${palette.border}`,
                            backgroundColor: palette.surface,
                            color: palette.text,
                            cursor: "pointer",
                          }}
                        >
                          Bekor qilish
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {crmTab === "catalog" && (
                <div style={{ display: "grid", gap: 16 }}>
                  <form
                    onSubmit={handleCreateCatalog}
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(150px, 1fr))",
                      gap: 10,
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      borderRadius: 12,
                      padding: 14,
                    }}
                  >
                    <input
                      type="text"
                      placeholder="SKU (mas: CEM-50)"
                      value={newSku}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewSku(e.target.value)
                      }
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.pageBg,
                        color: palette.text,
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Material nomi"
                      value={newName}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewName(e.target.value)
                      }
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.pageBg,
                        color: palette.text,
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Birlik (qop)"
                      value={newUnit}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewUnit(e.target.value)
                      }
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.pageBg,
                        color: palette.text,
                      }}
                    />
                    <input
                      type="number"
                      placeholder="Narxi"
                      value={newPrice}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewPrice(e.target.value)
                      }
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.pageBg,
                        color: palette.text,
                      }}
                    />
                    <input
                      type="number"
                      placeholder="Qoldiq"
                      value={newStock}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setNewStock(e.target.value)
                      }
                      style={{
                        padding: "8px 10px",
                        borderRadius: 8,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.pageBg,
                        color: palette.text,
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: `1px solid ${palette.accent}`,
                        backgroundColor: palette.accent,
                        color: palette.accentText,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Qo‘shish
                    </button>
                  </form>

                  <div style={{ display: "grid", gap: 8 }}>
                    {catalogItems.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          padding: 12,
                          borderRadius: 10,
                          backgroundColor: palette.surface,
                          border: `1px solid ${palette.border}`,
                        }}
                      >
                        <div>
                          <strong>{item.name}</strong> ({item.sku})
                          <div
                            style={{
                              fontSize: 12,
                              color: palette.textMuted,
                            }}
                          >
                            Qoldiq: {item.stock_qty} {item.unit}
                          </div>
                        </div>
                        <div style={{ fontWeight: 700 }}>
                          {formatUzs(item.unit_price)}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {crmTab === "audit" && (
                <div style={{ display: "grid", gap: 8 }}>
                  {auditLogs.map((log) => {
                    const meta = getAuditMeta(log);
                    return (
                      <div
                        key={log.id}
                        style={{
                          padding: 12,
                          borderRadius: 10,
                          backgroundColor: palette.surface,
                          border: `1px solid ${palette.border}`,
                          fontSize: 13,
                        }}
                      >
                        <strong>{log.action}</strong> — {log.entity_type} (
                        {log.entity_id})
                        <div
                          style={{ fontSize: 12, color: palette.textMuted }}
                        >
                          {meta.actor} · {meta.createdAt}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </main>
      </div>

    </div>
  );
}