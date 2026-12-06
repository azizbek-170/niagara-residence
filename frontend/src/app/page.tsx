"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AuditLogItem,
  CatalogItem,
  crmApi,
  DealItem,
  tokenStorage,
} from "../shared/api/client";
import {ResidenceThreeScene, SceneApartmentItem} from "../ResidenceThreeScene";

type ViewMode = "landing" | "crm";
type LandingSection = "majmua" | "xonadon-tanlash" | "aloqa";
type ApartmentStatus = "available" | "reserved" | "sold";
type DealStage = "lead" | "proposal" | "negotiation" | "won" | "lost";
type PeriodFilter = "7d" | "30d" | "90d";
type CrmTab = "dashboard" | "kanban" | "catalog" | "audit";

interface ApartmentUnit {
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

const STATUS_META: Record<
  ApartmentStatus,
  {
    label: string;
    badge: string;
    lightBg: string;
    lightFg: string;
    lightBorder: string;
    darkBg: string;
    darkFg: string;
    darkBorder: string;
  }
> = {
  available: {
    label: "Bo‘sh",
    badge: "● Bo‘sh",
    lightBg: "#E7F3EC",
    lightFg: "#14532D",
    lightBorder: "#A7D3B8",
    darkBg: "rgba(34, 197, 94, 0.16)",
    darkFg: "#86EFAC",
    darkBorder: "rgba(74, 222, 128, 0.35)",
  },
  reserved: {
    label: "Bron",
    badge: "◐ Bron",
    lightBg: "#FEF3C7",
    lightFg: "#78350F",
    lightBorder: "#F3C969",
    darkBg: "rgba(245, 158, 11, 0.16)",
    darkFg: "#FCD34D",
    darkBorder: "rgba(251, 191, 36, 0.35)",
  },
  sold: {
    label: "Sotilgan",
    badge: "■ Sotilgan",
    lightBg: "#FDE8E8",
    lightFg: "#7F1D1D",
    lightBorder: "#F3B4B4",
    darkBg: "rgba(239, 68, 68, 0.16)",
    darkFg: "#FCA5A5",
    darkBorder: "rgba(248, 113, 113, 0.35)",
  },
};

function formatUzs(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} so‘m`;
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("webgl2"))
    );
  } catch {
    return false;
  }
}

function buildDemoApartments(): ApartmentUnit[] {
  const buildings = ["A Blok", "B Blok", "C Blok", "D Blok"];
  const list: ApartmentUnit[] = [];
  for (let b = 0; b < 4; b++) {
    for (let floor = 1; floor <= 7; floor++) {
      for (let unitIdx = 1; unitIdx <= 2; unitIdx++) {
        const num = `${b + 1}${floor}0${unitIdx}`;
        const rooms =
          unitIdx === 1 ? (floor % 2 === 0 ? 3 : 2) : floor >= 6 ? 4 : 3;
        const areaM2 =
          rooms === 2
            ? 64 + floor * 1.5
            : rooms === 3
              ? 88 + floor * 2
              : 118 + floor * 2.5;
        const priceUzs = Math.round(
          areaM2 * (9_600_000 + b * 450_000 + floor * 140_000)
        );
        let status: ApartmentStatus = "available";
        if ((b + floor + unitIdx) % 5 === 0) status = "sold";
        else if ((b * 2 + floor + unitIdx) % 4 === 0) status = "reserved";

        list.push({
          id: `apt-${b + 1}-${floor}-${unitIdx}`,
          buildingIndex: b + 1,
          buildingName: buildings[b],
          floor,
          number: num,
          rooms,
          areaM2: Number(areaM2.toFixed(1)),
          priceUzs,
          status,
          orientation:
            unitIdx === 1
              ? "Janub-Sharq (hovli va bog‘)"
              : "G‘arb-Janub (shahar manzarasi)",
          cutawaySummary:
            "Konsept render: tashqi qobiq shartli kesilgan holat — mehmonxona, oshxona va yotoq zonalari ajratilgan.",
          interiorSummary:
            "Konsept interyer tasviri: tabiiy yorug‘likka yo‘naltirilgan oqshom/kunduzgi makon (yakuniy texnik chizma emas).",
        });
      }
    }
  }
  return list;
}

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
  const [activeLandingSection, setActiveLandingSection] =
    useState<LandingSection>("xonadon-tanlash");

  const [viewMode, setViewMode] = useState<ViewMode>("landing");
  const [companyId, setCompanyId] = useState<string>(DEFAULT_COMPANY_ID);

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [webglSupported, setWebglSupported] = useState<boolean>(true);
  const [useFallbackList, setUseFallbackList] = useState<boolean>(false);

  const apartments = useMemo<ApartmentUnit[]>(() => buildDemoApartments(), []);
  const [selectedBuilding, setSelectedBuilding] = useState<number>(1);
  const [selectedFloor, setSelectedFloor] = useState<number>(4);
  const [selectedAptId, setSelectedAptId] = useState<string>("apt-1-4-1");
  const [detailMode, setDetailMode] = useState<"plan" | "cutaway" | "interior">(
    "plan"
  );
  const [yawDeg, setYawDeg] = useState<number>(24);
  const [pitchDeg, setPitchDeg] = useState<number>(16);
  const [viewPreset, setViewPreset] = useState<"exterior" | "top" | "interior">(
    "exterior"
  );
  const [spinNonce, setSpinNonce] = useState<number>(0);
  const [resetNonce, setResetNonce] = useState<number>(0);

  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(false);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const closeSheetBtnRef = useRef<HTMLButtonElement | null>(null);

  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerComment, setCustomerComment] = useState<string>("");
  const [submittingInquiry, setSubmittingInquiry] = useState<boolean>(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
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
        accent: "#5B8EC9",
        accentText: "#FFFFFF",
        accentSoftBg: "rgba(91, 142, 201, 0.16)",
        warmAccent: "#D89B5B",
        glassBg: "rgba(24, 28, 35, 0.72)",
        glassBorder: "rgba(148, 163, 184, 0.22)",
        glassShadow: "0 12px 32px rgba(0, 0, 0, 0.36)",
        focusRing: "#7FB0E8",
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
      accent: "#1E3A5F",
      accentText: "#FFFFFF",
      accentSoftBg: "#EBF1F8",
      warmAccent: "#8C5A2B",
      glassBg: "rgba(255, 255, 255, 0.78)",
      glassBorder: "rgba(226, 221, 213, 0.9)",
      glassShadow: "0 10px 28px rgba(22, 24, 29, 0.08)",
      focusRing: "#1E3A5F",
    };
  }, [darkMode]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const hasGl = detectWebGLSupport();
    setWebglSupported(hasGl);
    if (!hasGl) {
      setUseFallbackList(true);
    }
    const handleChange = () => {
      setReducedMotion(mq.matches);
    };
    mq.addEventListener("change", handleChange);
    if (tokenStorage.getAccess()) {
      setIsAuthenticated(true);
    }
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (mobileDetailOpen) {
      closeSheetBtnRef.current?.focus();
    } else if (lastFocusedRef.current) {
      lastFocusedRef.current.focus();
      lastFocusedRef.current = null;
    }
  }, [mobileDetailOpen]);

  const floorApartments = useMemo(
    () =>
      apartments.filter(
        (a) => a.buildingIndex === selectedBuilding && a.floor === selectedFloor
      ),
    [apartments, selectedBuilding, selectedFloor]
  );

  const selectedApartment = useMemo(
    () => apartments.find((a) => a.id === selectedAptId) ?? apartments[0],
    [apartments, selectedAptId]
  );

  const jumpToLandingSection = (section: LandingSection) => {
    setViewMode("landing");
    setActiveLandingSection(section);
    setSidebarOpenMobile(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${section}`);
      const el = document.getElementById(section);
      el?.scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start",
      });
    }
  };

  const selectApartment = (
      apt: SceneApartmentItem,
      openMobile = false,
      triggerEl?: HTMLElement | null
  ) => {
    setSelectedBuilding(apt.buildingIndex);
    setSelectedFloor(apt.floor);
    setSelectedAptId(apt.id);
    setActiveLandingSection("xonadon-tanlash");
    setInquiryFeedback(null);
    if (openMobile && typeof window !== "undefined" && window.innerWidth < 768) {
      lastFocusedRef.current =
        triggerEl ?? (document.activeElement as HTMLElement | null);
      setMobileDetailOpen(true);
    }
  };

  const stepApartment = (delta: -1 | 1) => {
    const idx = apartments.findIndex((a) => a.id === selectedApartment.id);
    const nextIdx = (idx + delta + apartments.length) % apartments.length;
    selectApartment(apartments[nextIdx]);
  };

  const resetCameraAndSelection = () => {
    setSelectedBuilding(1);
    setSelectedFloor(4);
    setSelectedAptId("apt-1-4-1");
    setYawDeg(24);
    setPitchDeg(16);
    setDetailMode("plan");
    setViewPreset("exterior");
    setUseFallbackList(!webglSupported);
    setResetNonce((n) => n + 1);
  };

  const handleInquirySubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submittingInquiry) return;
    setInquiryFeedback(null);

    if (!customerName.trim() || customerPhone.trim().length < 7) {
      setInquiryFeedback({
        type: "error",
        text: "Iltimos, ismingizni va kamida 7 belgili telefon raqamingizni kiriting. Ma’lumotlaringiz saqlab qolindi.",
      });
      return;
    }

    setSubmittingInquiry(true);
    const idempotencyKey = `${companyId}:${selectedApartment.id}:${customerPhone.trim()}:${customerName.trim()}`;

    try {
      const duplicate = inquiries.some(
        (item) => item.idempotencyKey === idempotencyKey
      );
      if (duplicate) {
        setInquiryFeedback({
          type: "error",
          text: "Ushbu murojaat allaqachon yuborilgan (dublikat yaratilmadi).",
        });
        return;
      }

      const newInquiry: InquiryItem = {
        id: `INQ-${Math.floor(200 + Math.random() * 799)}`,
        idempotencyKey,
        companyId,
        apartmentId: selectedApartment.id,
        apartmentLabel: `${selectedApartment.buildingName} · ${selectedApartment.floor}-qavat · №${selectedApartment.number}`,
        customerName: customerName.trim(),
        phone: customerPhone.trim(),
        comment:
          customerComment.trim() ||
          "Xonadon bo‘yicha batafsil ma’lumot so‘raldi.",
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
        stage: "lead",
        internalNotes: [],
        contactHistory: [
          {
            id: `h-${Date.now()}`,
            time: new Date().toISOString().slice(0, 16).replace("T", " "),
            channel: "Landing forma",
            summary: `Xonadon tanlandi: ${selectedApartment.buildingName}, ${selectedApartment.floor}-qavat, №${selectedApartment.number}`,
          },
        ],
      };

      setInquiries((prev) => [newInquiry, ...prev]);
      setActiveInquiryId(newInquiry.id);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerComment("");
      setInquiryFeedback({
        type: "success",
        text: `Murojaatingiz (${newInquiry.id}) "${companyId}" kompaniyasi uchun qabul qilindi.`,
      });
    } catch {
      setInquiryFeedback({
        type: "error",
        text: "Murojaat yuborishda xatolik yuz berdi. Kiritilgan maydonlar o‘chirilmadi — qayta urinib ko‘ring.",
      });
    } finally {
      setSubmittingInquiry(false);
    }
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

  const getStatusBadgeStyle = (
    status: ApartmentStatus
  ): React.CSSProperties => {
    const st = STATUS_META[status];
    return {
      padding: "3px 9px",
      borderRadius: 9999,
      fontSize: 12,
      fontWeight: 700,
      backgroundColor: darkMode ? st.darkBg : st.lightBg,
      color: darkMode ? st.darkFg : st.lightFg,
      border: `1px solid ${darkMode ? st.darkBorder : st.lightBorder}`,
    };
  };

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
    viewMode === "landing"
      ? [
          {
            key: "majmua",
            label: "01 · Majmua",
            hint: "Arxitektura va ko‘rsatkichlar",
            active: activeLandingSection === "majmua",
            onSelect: () => jumpToLandingSection("majmua"),
          },
          {
            key: "xonadon-tanlash",
            label: "02 · Xonadon tanlash",
            hint: "4 bino · 7 qavat · 56 xonadon",
            active: activeLandingSection === "xonadon-tanlash",
            onSelect: () => jumpToLandingSection("xonadon-tanlash"),
          },
          {
            key: "aloqa",
            label: "03 · Aloqa & Forma",
            hint: "Savdo ofisi va tezkor so‘rov",
            active: activeLandingSection === "aloqa",
            onSelect: () => jumpToLandingSection("aloqa"),
          },
        ]
      : [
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

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: palette.pageBg,
        color: palette.text,
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        transition: reducedMotion
          ? "none"
          : "background-color 180ms ease, color 180ms ease",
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
        .split-hero {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 32px;
          align-items: center;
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
          .split-hero {
            grid-template-columns: minmax(0, 1fr);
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

            {viewMode === "landing" ? (
              <button
                type="button"
                onClick={() => {
                  setViewMode("crm");
                  setSidebarOpenMobile(false);
                }}
                className="crm-focus touch-target"
                style={{
                  padding: "8px 14px",
                  borderRadius: 6,
                  border: `1px solid ${palette.accent}`,
                  backgroundColor: palette.accent,
                  color: palette.accentText,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Xodimlar kirishi
              </button>
            ) : (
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
            )}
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

            <div
              style={{
                borderTop: `1px solid ${palette.border}`,
                paddingTop: 12,
                fontSize: 12,
                color: palette.textMuted,
              }}
            >
              <div>Tanlangan xonadon:</div>
              <strong style={{ color: palette.text }}>
                {selectedApartment.buildingName} · {selectedApartment.floor}-q · №
                {selectedApartment.number}
              </strong>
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

          <div
            style={{
              marginTop: 16,
              paddingTop: 12,
              borderTop: `1px solid ${palette.border}`,
              fontSize: 12,
              color: palette.textMuted,
            }}
          >
            <div>Tanlangan xonadon:</div>
            <strong style={{ color: palette.text }}>
              {selectedApartment.buildingName} · {selectedApartment.floor}-q · №
              {selectedApartment.number}
            </strong>
          </div>
        </aside>

        <main style={{ minWidth: 0 }}>
          {viewMode === "landing" ? (
            <>
              <section
                id="majmua"
                aria-labelledby="majmua-heading"
                style={{ marginBottom: 48 }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                    marginBottom: 24,
                  }}
                >
                  {[
                    { k: "4 ta bino", v: "A, B, C va D korpuslar" },
                    { k: "7 qavat", v: "Har qavatda 2 ta xonadon" },
                    { k: "56 xonadon", v: "2, 3 va 4 xonali variantlar" },
                    { k: "Yashil hovli", v: "Funksional zonalashgan" },
                  ].map((item) => (
                    <div
                      key={item.k}
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        borderRadius: 10,
                        padding: "12px 14px",
                      }}
                    >
                      <div
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: palette.text,
                        }}
                      >
                        {item.k}
                      </div>
                      <div style={{ fontSize: 12, color: palette.textMuted }}>
                        {item.v}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="split-hero">
                  <div>
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        color: palette.warmAccent,
                        marginBottom: 8,
                      }}
                    >
                      ZAMONAVIY TURAR JOY MAJMUASI
                    </div>
                    <h1
                      id="majmua-heading"
                      style={{
                        fontSize: "clamp(28px, 4vw, 44px)",
                        lineHeight: 1.15,
                        fontWeight: 700,
                        margin: "0 0 14px",
                        letterSpacing: "-0.02em",
                      }}
                    >
                      Bino, qavat va xonadonni 3D maketda tanlang
                    </h1>
                    <p
                      style={{
                        fontSize: 15,
                        lineHeight: 1.6,
                        color: palette.textMuted,
                        margin: "0 0 20px",
                      }}
                    >
                      Majmuadagi barcha 56 ta xonadon holati, maydoni va
                      yo‘nalishi bilan tanishing, qulay xonadonni belgilang va
                      savdo ofisiga murojaat qoldiring.
                    </p>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                      <button
                        type="button"
                        onClick={() => jumpToLandingSection("xonadon-tanlash")}
                        className="crm-focus touch-target"
                        style={{
                          padding: "10px 18px",
                          borderRadius: 8,
                          border: `1px solid ${palette.accent}`,
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                          fontWeight: 600,
                          fontSize: 14,
                          cursor: "pointer",
                        }}
                      >
                        Xonadon tanlashga o‘tish
                      </button>
                      <button
                        type="button"
                        onClick={() => jumpToLandingSection("aloqa")}
                        className="crm-focus touch-target"
                        style={{
                          padding: "10px 18px",
                          borderRadius: 8,
                          border: `1px solid ${palette.border}`,
                          backgroundColor: palette.surface,
                          color: palette.text,
                          fontWeight: 600,
                          fontSize: 14,
                          cursor: "pointer",
                        }}
                      >
                        Murojaat qoldirish
                      </button>
                    </div>
                  </div>

                  <div
                    className="glass-panel"
                    style={{
                      borderRadius: 16,
                      padding: 14,
                    }}
                  >
                    <img
                      src="/image_61af8ec2.jpg"
                      alt="4 blokli turar joy majmuasining 3D maket rasmi"
                      style={{
                        width: "100%",
                        height: 300,
                        objectFit: "cover",
                        borderRadius: 12,
                        display: "block",
                      }}
                    />
                  </div>
                </div>
              </section>

              <section
                id="xonadon-tanlash"
                aria-labelledby="xonadon-heading"
                style={{ marginBottom: 48 }}
              >
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <h2
                      id="xonadon-heading"
                      style={{
                        fontSize: 24,
                        fontWeight: 700,
                        margin: "0 0 4px",
                      }}
                    >
                      Xonadon tanlash
                    </h2>
                    <div style={{ fontSize: 13, color: palette.textMuted }}>
                      Yo‘l: Majmua — {selectedApartment.buildingName} —{" "}
                      {selectedApartment.floor}-qavat — №
                      {selectedApartment.number}
                    </div>
                  </div>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => stepApartment(-1)}
                      className="crm-focus touch-target"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 6,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.surface,
                        color: palette.text,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      ← Oldingi
                    </button>
                    <button
                      type="button"
                      onClick={() => stepApartment(1)}
                      className="crm-focus touch-target"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 6,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.surface,
                        color: palette.text,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      Keyingi →
                    </button>
                    <button
                      type="button"
                      onClick={resetCameraAndSelection}
                      className="crm-focus touch-target"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 6,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.surface,
                        color: palette.text,
                        fontSize: 13,
                        cursor: "pointer",
                      }}
                    >
                      Reset
                    </button>
                    <button
                      type="button"
                      aria-pressed={useFallbackList}
                      onClick={() => setUseFallbackList((v) => !v)}
                      className="crm-focus touch-target"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 6,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: useFallbackList
                          ? palette.accentSoftBg
                          : palette.surface,
                        color: palette.text,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      {useFallbackList
                        ? "3D maketga qaytish"
                        : "Ro‘yxat va rasm fallback"}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                    gap: 16,
                    marginBottom: 20,
                  }}
                >
                  <div
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      borderRadius: 12,
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        marginBottom: 10,
                        color: palette.textMuted,
                      }}
                    >
                      1. Bino tanlang (4 bino)
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                      {[1, 2, 3, 4].map((b) => {
                        const bName = ["A Blok", "B Blok", "C Blok", "D Blok"][
                          b - 1
                        ];
                        const active = selectedBuilding === b;
                        return (
                          <button
                            key={b}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setSelectedBuilding(b);
                              const firstApt = apartments.find(
                                (a) =>
                                  a.buildingIndex === b &&
                                  a.floor === selectedFloor
                              );
                              if (firstApt) setSelectedAptId(firstApt.id);
                            }}
                            className="crm-focus touch-target"
                            style={{
                              padding: "8px 14px",
                              borderRadius: 8,
                              border: `1px solid ${active ? palette.accent : palette.border}`,
                              backgroundColor: active
                                ? palette.accent
                                : palette.surfaceMuted,
                              color: active ? palette.accentText : palette.text,
                              fontWeight: 600,
                              fontSize: 13,
                              cursor: "pointer",
                            }}
                          >
                            {bName}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      borderRadius: 12,
                      padding: 14,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        marginBottom: 10,
                        color: palette.textMuted,
                      }}
                    >
                      2. Qavat tanlang (7 qavat)
                    </div>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                      {[1, 2, 3, 4, 5, 6, 7].map((fl) => {
                        const active = selectedFloor === fl;
                        return (
                          <button
                            key={fl}
                            type="button"
                            aria-pressed={active}
                            onClick={() => {
                              setSelectedFloor(fl);
                              const firstApt = apartments.find(
                                (a) =>
                                  a.buildingIndex === selectedBuilding &&
                                  a.floor === fl
                              );
                              if (firstApt) setSelectedAptId(firstApt.id);
                            }}
                            className="crm-focus touch-target"
                            style={{
                              padding: "8px 12px",
                              borderRadius: 8,
                              border: `1px solid ${active ? palette.accent : palette.border}`,
                              backgroundColor: active
                                ? palette.accent
                                : palette.surfaceMuted,
                              color: active ? palette.accentText : palette.text,
                              fontWeight: 600,
                              fontSize: 13,
                              cursor: "pointer",
                            }}
                          >
                            {fl}-q
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                    gap: 20,
                    alignItems: "start",
                  }}
                >
                  <div
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      borderRadius: 14,
                      padding: 16,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        marginBottom: 10,
                      }}
                    >
                      3D Sahna ({selectedApartment.buildingName},{" "}
                      {selectedFloor}-qavat)
                    </div>

                    {useFallbackList || !webglSupported ? (
                      <div style={{ display: "grid", gap: 12 }}>
                        <img
                          src="/image_61af8ec2.jpg"
                          alt="4 blokli turar joy majmuasi maketi"
                          style={{
                            width: "100%",
                            height: 210,
                            objectFit: "cover",
                            borderRadius: 10,
                          }}
                        />
                        <div style={{ display: "grid", gap: 6 }}>
                          {[7, 6, 5, 4, 3, 2, 1].map((fl) => {
                            const isCurrent = fl === selectedFloor;
                            return (
                              <button
                                key={fl}
                                type="button"
                                onClick={() => setSelectedFloor(fl)}
                                className="crm-focus"
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  padding: "10px 12px",
                                  borderRadius: 8,
                                  border: `1px solid ${isCurrent ? palette.accent : palette.border}`,
                                  backgroundColor: isCurrent
                                    ? palette.accentSoftBg
                                    : palette.surfaceMuted,
                                  color: palette.text,
                                  fontSize: 13,
                                  fontWeight: isCurrent ? 700 : 500,
                                  cursor: "pointer",
                                }}
                              >
                                <span>
                                  {selectedApartment.buildingName} · {fl}-qavat
                                </span>
                                <span>
                                  {isCurrent ? "Tanlangan qavat" : "Tanlash"}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ) : (
                      <ResidenceThreeScene
                        apartments={apartments}
                        selectedBuilding={selectedBuilding}
                        selectedFloor={selectedFloor}
                        selectedApartment={selectedApartment}
                        onSelectApartment={(apt) => selectApartment(apt, true)}
                        darkMode={darkMode}
                        reducedMotion={reducedMotion}
                        yawDeg={yawDeg}
                        pitchDeg={pitchDeg}
                        viewPreset={viewPreset}
                        spinNonce={spinNonce}
                        resetNonce={resetNonce}
                        onStepFloorNext={() => {
                          const nextFl =
                            selectedFloor >= 7 ? 1 : selectedFloor + 1;
                          setSelectedFloor(nextFl);
                          const nextApt = apartments.find(
                            (a) =>
                              a.buildingIndex === selectedBuilding &&
                              a.floor === nextFl
                          );
                          if (nextApt) setSelectedAptId(nextApt.id);
                        }}
                        onOppositeSide={() => {
                          setYawDeg((y) => (y + 180) % 360);
                          setSpinNonce((n) => n + 1);
                        }}
                        onResetView={resetCameraAndSelection}
                      />
                    )}
                  </div>

                  <div
                    style={{
                      backgroundColor: palette.surface,
                      border: `1px solid ${palette.border}`,
                      borderRadius: 14,
                      padding: 18,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 14,
                      }}
                    >
                      <h3
                        style={{ fontSize: 18, fontWeight: 700, margin: 0 }}
                      >
                        {selectedApartment.buildingName} ·{" "}
                        {selectedApartment.floor}-qavat · №
                        {selectedApartment.number}
                      </h3>
                      <span style={getStatusBadgeStyle(selectedApartment.status)}>
                        {STATUS_META[selectedApartment.status].badge}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                        gap: 12,
                        marginBottom: 16,
                      }}
                    >
                      <div>
                        <div style={{ fontSize: 12, color: palette.textMuted }}>
                          Xona soni
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>
                          {selectedApartment.rooms} xonali
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: palette.textMuted }}>
                          Maydoni
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>
                          {selectedApartment.areaM2} m²
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: palette.textMuted }}>
                          Narxi (demo)
                        </div>
                        <div style={{ fontSize: 15, fontWeight: 700 }}>
                          {formatUzs(selectedApartment.priceUzs)}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: 12, color: palette.textMuted }}>
                          Yo‘nalish
                        </div>
                        <div style={{ fontSize: 14, fontWeight: 600 }}>
                          {selectedApartment.orientation}
                        </div>
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 8,
                        marginBottom: 12,
                      }}
                    >
                      {(
                        [
                          ["plan", "Planirovka"],
                          ["cutaway", "Cutaway (ichki)"],
                          ["interior", "Interyer (konsept)"],
                        ] as const
                      ).map(([modeKey, modeLabel]) => (
                        <button
                          key={modeKey}
                          type="button"
                          onClick={() => setDetailMode(modeKey)}
                          className="crm-focus"
                          style={{
                            padding: "6px 12px",
                            borderRadius: 6,
                            border: `1px solid ${detailMode === modeKey ? palette.accent : palette.border}`,
                            backgroundColor:
                              detailMode === modeKey
                                ? palette.accent
                                : palette.surfaceMuted,
                            color:
                              detailMode === modeKey
                                ? palette.accentText
                                : palette.text,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {modeLabel}
                        </button>
                      ))}
                    </div>

                    <div
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        backgroundColor: palette.surfaceMuted,
                        fontSize: 13,
                        lineHeight: 1.5,
                        color: palette.textMuted,
                        marginBottom: 16,
                      }}
                    >
                      {detailMode === "plan" &&
                        `Konsept planirovka: ${selectedApartment.rooms} xonali sxema (${selectedApartment.areaM2} m²). Eslatma: bu tasvir namuna/konsept ko‘rinish bo‘lib, rasmiy texnik muhandislik rejasi emas.`}
                      {detailMode === "cutaway" &&
                        selectedApartment.cutawaySummary}
                      {detailMode === "interior" &&
                        selectedApartment.interiorSummary}
                    </div>

                    <button
                      type="button"
                      onClick={() => jumpToLandingSection("aloqa")}
                      className="crm-focus touch-target"
                      style={{
                        width: "100%",
                        padding: "10px 16px",
                        borderRadius: 8,
                        border: `1px solid ${palette.accent}`,
                        backgroundColor: palette.accent,
                        color: palette.accentText,
                        fontWeight: 600,
                        fontSize: 14,
                        cursor: "pointer",
                      }}
                    >
                      Shu xonadon bo‘yicha murojaatga o‘tish
                    </button>
                  </div>
                </div>

                <div style={{ marginTop: 20 }}>
                  <div
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      marginBottom: 10,
                    }}
                  >
                    {selectedApartment.buildingName}, {selectedFloor}-qavat
                    xonadonlari:
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fill, minmax(220px, 1fr))",
                      gap: 10,
                    }}
                  >
                    {floorApartments.map((apt) => {
                      const isSelected = apt.id === selectedApartment.id;
                      return (
                        <button
                          key={apt.id}
                          type="button"
                          onClick={(e) =>
                            selectApartment(apt, true, e.currentTarget)
                          }
                          className="crm-focus"
                          style={{
                            textAlign: "left",
                            padding: 12,
                            borderRadius: 10,
                            border: `1.5px solid ${isSelected ? palette.accent : palette.border}`,
                            backgroundColor: isSelected
                              ? palette.accentSoftBg
                              : palette.surface,
                            color: palette.text,
                            cursor: "pointer",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              gap: 6,
                              marginBottom: 6,
                            }}
                          >
                            <strong>№{apt.number}</strong>
                            <span style={getStatusBadgeStyle(apt.status)}>
                              {STATUS_META[apt.status].badge}
                            </span>
                          </div>
                          <div
                            style={{
                              fontSize: 12,
                              color: palette.textMuted,
                              marginBottom: 4,
                            }}
                          >
                            {apt.rooms} xona · {apt.areaM2} m²
                          </div>
                          <div style={{ fontSize: 13, fontWeight: 700 }}>
                            {formatUzs(apt.priceUzs)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              <section
                id="aloqa"
                aria-labelledby="aloqa-heading"
                style={{
                  backgroundColor: palette.surface,
                  border: `1px solid ${palette.border}`,
                  borderRadius: 14,
                  padding: 20,
                }}
              >
                <h2
                  id="aloqa-heading"
                  style={{ fontSize: 22, fontWeight: 700, margin: "0 0 6px" }}
                >
                  Aloqa va tezkor murojaat
                </h2>
                <p
                  style={{
                    fontSize: 13,
                    color: palette.textMuted,
                    margin: "0 0 16px",
                  }}
                >
                  Tanlangan xonadon:{" "}
                  <strong>
                    {selectedApartment.buildingName} ·{" "}
                    {selectedApartment.floor}-qavat · №
                    {selectedApartment.number}
                  </strong>
                </p>

                <form
                  onSubmit={handleInquirySubmit}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                  }}
                >
                  <input
                    type="text"
                    placeholder="Ismingiz"
                    value={customerName}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setCustomerName(e.target.value)
                    }
                    className="crm-focus"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.pageBg,
                      color: palette.text,
                      fontSize: 14,
                    }}
                  />
                  <input
                    type="tel"
                    placeholder="Telefon (+998 90 ...)"
                    value={customerPhone}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setCustomerPhone(e.target.value)
                    }
                    className="crm-focus"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.pageBg,
                      color: palette.text,
                      fontSize: 14,
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Izoh (ixtiyoriy)"
                    value={customerComment}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setCustomerComment(e.target.value)
                    }
                    className="crm-focus"
                    style={{
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.pageBg,
                      color: palette.text,
                      fontSize: 14,
                    }}
                  />
                  <button
                    type="submit"
                    disabled={submittingInquiry}
                    className="crm-focus touch-target"
                    style={{
                      padding: "10px 16px",
                      borderRadius: 8,
                      border: `1px solid ${palette.accent}`,
                      backgroundColor: palette.accent,
                      color: palette.accentText,
                      fontWeight: 600,
                      fontSize: 14,
                      cursor: submittingInquiry ? "not-allowed" : "pointer",
                    }}
                  >
                    {submittingInquiry
                      ? "Yuborilmoqda..."
                      : "Murojaat yuborish"}
                  </button>
                </form>

                {inquiryFeedback && (
                  <div
                    role="status"
                    style={{
                      marginTop: 12,
                      padding: "10px 14px",
                      borderRadius: 8,
                      fontSize: 13,
                      backgroundColor:
                        inquiryFeedback.type === "success"
                          ? palette.accentSoftBg
                          : "rgba(220, 38, 38, 0.12)",
                      color:
                        inquiryFeedback.type === "success"
                          ? palette.text
                          : "#DC2626",
                    }}
                  >
                    {inquiryFeedback.text}
                  </div>
                )}
              </section>
            </>
          ) : !isAuthenticated ? (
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

      {mobileDetailOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tanlangan xonadon tafsilotlari"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 60,
            backgroundColor: "rgba(10, 12, 16, 0.56)",
            display: "flex",
            alignItems: "flex-end",
          }}
        >
          <div
            style={{
              width: "100%",
              maxHeight: "82vh",
              overflowY: "auto",
              backgroundColor: palette.surface,
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              padding: 18,
              borderTop: `1px solid ${palette.border}`,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <strong style={{ fontSize: 16 }}>
                {selectedApartment.buildingName} · {selectedApartment.floor}-q ·
                №{selectedApartment.number}
              </strong>
              <button
                ref={closeSheetBtnRef}
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="crm-focus touch-target"
                style={{
                  padding: "6px 12px",
                  borderRadius: 8,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.surfaceMuted,
                  color: palette.text,
                  cursor: "pointer",
                }}
              >
                Yopish
              </button>
            </div>
            <div
              style={{
                fontSize: 13,
                color: palette.textMuted,
                marginBottom: 12,
              }}
            >
              {selectedApartment.rooms} xona · {selectedApartment.areaM2} m² ·{" "}
              {formatUzs(selectedApartment.priceUzs)}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileDetailOpen(false);
                jumpToLandingSection("aloqa");
              }}
              className="crm-focus touch-target"
              style={{
                width: "100%",
                padding: "10px 14px",
                borderRadius: 8,
                border: `1px solid ${palette.accent}`,
                backgroundColor: palette.accent,
                color: palette.accentText,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Murojaat formasiga o‘tish
            </button>
          </div>
        </div>
      )}
    </div>
  );
}