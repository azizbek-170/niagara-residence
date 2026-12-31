"use client";

import React, { useCallback, useState } from "react";
import Image from "next/image";
import { Manrope } from "next/font/google";
import type { ApartmentUnit } from "../../shared/demo-apartments";
import { ApartmentPicker, EMPTY_FILTERS, Filters } from "./ApartmentPicker";
import { ComplexScheme } from "./ComplexScheme";
import type { ViewMode3D } from "./complexStage";
import { LandingInquiry, LeadForm, SubmitResult } from "./LeadForm";
import { Viewer3D } from "./Viewer3D";
import { RENDER, SITE } from "./site";
import s from "./landing.module.css";

const manrope = Manrope({ subsets: ["latin", "latin-ext"] });

const LINKS = [
  ["#about", "Majmua haqida"],
  ["#architecture", "Arxitektura"],
  ["#yard", "Hovli"],
  ["#apartments", "Xonadonlar"],
  ["#contacts", "Aloqa"],
];

const ARCHITECTURE = [
  {
    title: "Fasad",
    text: "G‘isht rangli vertikal chiziqlar, och tusli panellar va katta derazalar.",
    position: "20% 45%",
    tone: s.featureDark,
  },
  {
    title: "Tom qavati",
    text: "Har bir blokning tepasida ichkariga surilgan qavat va ochiq ayvonlar.",
    position: "48% 22%",
    tone: s.featureLight,
  },
  {
    title: "Hovli",
    text: "Bloklar o‘rtasida yashil orollar, aylana yo‘laklar va o‘rindiqlar.",
    position: "55% 55%",
    tone: s.featureSoft,
  },
];

const SLIDES = [
  {
    title: "Markaziy hovli",
    text: "Daraxtlar, butazorlar va dam olish uchun o‘rindiqlar.",
    position: "52% 50%",
  },
  {
    title: "Kirish qismi",
    text: "Yo‘l bo‘yidagi kirish arkasi, pavilyonlar va mashina joylari.",
    position: "28% 78%",
  },
  {
    title: "Turar joy bloklari",
    text: "To‘rtta blok hovli atrofida joylashgan, oralari ochiq.",
    position: "65% 30%",
  },
];

// Logotip: to‘rt blokni eslatuvchi belgi.
function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M3 37V17h7v20M13 37V3h7v34M23 37V9h7v28M33 37V23h4v14M1 37h38" />
    </svg>
  );
}

export default function Landing({
  apartments,
  onInquiry,
  onStaffLogin,
}: {
  apartments: ApartmentUnit[];
  onInquiry: (lead: LandingInquiry) => SubmitResult;
  onStaffLogin: () => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [slide, setSlide] = useState(0);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState("apt-1-4-1");
  const [view, setView] = useState<ViewMode3D>("complex");
  const [openId, setOpenId] = useState<string | null>(null);

  const select = useCallback((id: string) => setSelectedId(id), []);
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView();

  const free = apartments.filter((a) => a.status === "available").length;
  const areas = apartments.map((a) => a.areaM2);
  const phone = SITE.phone || "+998 __ ___ __ __";
  const current = SLIDES[slide];

  return (
    <div id="top" className={`${s.root} ${manrope.className}`}>
      <header className={s.header}>
        <a href="#top" className={s.brand}>
          <Mark className={s.mark} />
          <span>{SITE.name}</span>
        </a>
        <div className={s.pills}>
          <a href="#apartments" className={s.pill}>
            Xonadon tanlash
          </a>
          <a href="#maket" className={s.pill}>
            3D maket
          </a>
        </div>
        <nav className={`${s.nav} ${menuOpen ? s.navOpen : ""}`} aria-label="Asosiy">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setMenuOpen(false)}>
              {label}
            </a>
          ))}
          <button type="button" onClick={onStaffLogin}>
            Xodimlar kirishi
          </button>
        </nav>
        <div className={s.headerRight}>
          <button
            type="button"
            className={s.favButton}
            aria-label={`Saqlangan xonadonlar: ${favorites.length}`}
            onClick={() => {
              setFilters({ ...EMPTY_FILTERS, onlyFavorites: true });
              goTo("apartments");
            }}
          >
            ♡ {favorites.length > 0 && favorites.length}
          </button>
          {SITE.phone ? (
            <a href={`tel:${SITE.phone}`} className={s.phone}>
              {phone}
            </a>
          ) : (
            <span className={s.phone}>{phone}</span>
          )}
          <button
            type="button"
            className={s.burger}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? "Yopish" : "Menyu"}
          </button>
        </div>
      </header>

      <main>
        <section className={s.hero}>
          <Image
            src={RENDER}
            alt="To‘rt blokli turar joy majmuasining konsept renderi"
            fill
            preload
            sizes="100vw"
            className={s.heroImage}
          />
          <p className={s.badge}>Bo‘sh xonadonlar: {free} ta</p>
          <div className={s.heroTitle}>
            <Mark className={s.heroMark} />
            <h1>{SITE.name}</h1>
            <p>{SITE.tagline}</p>
            <a href="#apartments" className={s.goldButton}>
              Xonadon tanlash
            </a>
          </div>
          <p className={s.renderNote}>Konsept render</p>
        </section>

        <section id="about" className={s.about} aria-labelledby="about-title">
          <div>
            <h2 id="about-title" className={s.title}>
              Majmua haqida
            </h2>
            <p className={s.lead}>
              {SITE.name} — yashil hovli atrofida joylashgan to‘rt blokli turar joy majmuasi. 2, 3 va 4 xonali
              xonadonlar orasidan o‘zingizga mosini tanlang.
            </p>
            <dl className={s.stats}>
              <div>
                <dt>blok</dt>
                <dd>4</dd>
              </div>
              <div>
                <dt>xonadon</dt>
                <dd>{apartments.length}</dd>
              </div>
              <div>
                <dt>qavat</dt>
                <dd>7</dd>
              </div>
              <div>
                <dt>m², maydon</dt>
                <dd>
                  {Math.floor(Math.min(...areas))}–{Math.ceil(Math.max(...areas))}
                </dd>
              </div>
            </dl>
            <a href="#contacts" className={s.addressBar}>
              <span>{SITE.address || "Manzil hali kiritilmagan"}</span>
              <span>Qanday borish</span>
            </a>
          </div>
          <Image
            src={RENDER}
            alt="Majmuaning yuqoridan ko‘rinishi"
            width={1024}
            height={1024}
            sizes="(max-width: 900px) 100vw, 50vw"
            className={s.aboutImage}
          />
        </section>

        <ComplexScheme apartments={apartments} onPick={(building) => setFilters({ ...EMPTY_FILTERS, building })} />

        <section className={s.callback} aria-labelledby="callback-title">
          <h2 id="callback-title" className={s.title}>
            Savolingiz bormi?
          </h2>
          <p>Ism va telefon raqamingizni qoldiring.</p>
          <LeadForm onSubmit={onInquiry} />
        </section>

        <section id="architecture" className={s.section} aria-labelledby="architecture-title">
          <h2 id="architecture-title" className={s.title}>
            Arxitektura
          </h2>
          <div className={s.features}>
            {ARCHITECTURE.map((item) => (
              <article key={item.title} className={`${s.feature} ${item.tone}`}>
                <div
                  className={s.featureImage}
                  role="img"
                  aria-label={`${item.title}: konsept render bo‘lagi`}
                  style={{ backgroundImage: `url(${RENDER})`, backgroundPosition: item.position }}
                />
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="yard" className={s.gallery} aria-labelledby="yard-title">
          <h2 id="yard-title" className={s.titleLight}>
            Hovli va atrof
          </h2>
          <div className={s.galleryGrid}>
            <div className={s.galleryText} aria-live="polite">
              <h3>{current.title}</h3>
              <p>{current.text}</p>
              <div className={s.arrows}>
                <button
                  type="button"
                  aria-label="Oldingi rasm"
                  onClick={() => setSlide((slide + SLIDES.length - 1) % SLIDES.length)}
                >
                  ‹
                </button>
                <button type="button" aria-label="Keyingi rasm" onClick={() => setSlide((slide + 1) % SLIDES.length)}>
                  ›
                </button>
                <span>
                  {slide + 1} / {SLIDES.length}
                </span>
              </div>
            </div>
            <div
              className={s.slide}
              role="img"
              aria-label={`${current.title}: konsept render`}
              style={{ backgroundImage: `url(${RENDER})`, backgroundPosition: current.position }}
            />
          </div>
        </section>

        <ApartmentPicker
          apartments={apartments}
          filters={filters}
          onFilters={setFilters}
          favorites={favorites}
          onToggleFavorite={(id) =>
            setFavorites((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
          }
          openId={openId}
          onOpen={setOpenId}
          onView3d={(id) => {
            select(id);
            setView("block");
            goTo("maket");
          }}
          onSubmit={onInquiry}
        />

        <Viewer3D
          apartments={apartments}
          selectedId={selectedId}
          mode={view}
          onSelect={select}
          onMode={setView}
          onOpen={setOpenId}
        />
      </main>

      <footer id="contacts" className={s.footer}>
        <div className={s.footerInfo}>
          <h2>Savdo ofisi</h2>
          <p>Manzil: {SITE.address || "hali kiritilmagan"}</p>
          <p>Telefon: {SITE.phone || "hali kiritilmagan"}</p>
          <p>Ish vaqti: {SITE.hours || "hali kiritilmagan"}</p>
          {SITE.socials.length > 0 && (
            <p className={s.socials}>
              {SITE.socials.map((item) => (
                <a key={item.url} href={item.url} rel="noreferrer" target="_blank">
                  {item.label}
                </a>
              ))}
            </p>
          )}
          <div className={s.footerActions}>
            <button type="button" className={s.goldButton} onClick={onStaffLogin}>
              Xodimlar kirishi
            </button>
            <a href="#top" className={s.toTop}>
              Yuqoriga ↑
            </a>
          </div>
          <p className={s.copyright}>© {SITE.name}. Barcha huquqlar himoyalangan.</p>
        </div>
        <div className={s.footerMap}>
          {SITE.mapEmbedUrl ? (
            <iframe src={SITE.mapEmbedUrl} title="Savdo ofisi xaritada" loading="lazy" />
          ) : (
            <p>Xarita manzil kiritilgandan keyin shu yerda chiqadi.</p>
          )}
        </div>
      </footer>
    </div>
  );
}
