"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { Manrope } from "next/font/google";
import { ChatWorkspace } from "@/features/chat/chat-workspace";
import { BUILDINGS, BUILDING_FLOORS } from "../../shared/demo-apartments";
import { ApartmentPicker, EMPTY_FILTERS, Filters } from "./ApartmentPicker";
import { ComplexScheme } from "./ComplexScheme";
import { setLang, useI18n } from "./i18n";
import { Installment } from "./Installment";
import { Nearby } from "./Nearby";
import type { ViewMode3D } from "./complexStage";
import { LeadForm } from "./LeadForm";
import { useApartments } from "./useApartments";
import { Viewer3D } from "./Viewer3D";
import { PHOTOS, SITE } from "./site";
import s from "./landing.module.css";

const manrope = Manrope({ subsets: ["latin", "latin-ext", "cyrillic"] });

// Matnlar i18n.ts da; bu yerda faqat rasm joylashuvi va ko‘rinishi.
const FEATURES = [
  { image: PHOTOS.facade, tone: s.featureDark },
  { image: PHOTOS.gazebos, tone: s.featureLight },
  { image: PHOTOS.playground, tone: s.featureSoft },
];
const SLIDES = [PHOTOS.gazebos, PHOTOS.facade, PHOTOS.aerial];

// Logotip: to‘rt blokni eslatuvchi belgi.
function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <path d="M3 37V17h7v20M13 37V3h7v34M23 37V9h7v28M33 37V23h4v14M1 37h38" />
    </svg>
  );
}

export default function Landing({ onStaffLogin }: { onStaffLogin: () => void }) {
  const apartments = useApartments();
  const { lang, t } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);
  const [slide, setSlide] = useState(0);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState("apt-1-4-1");
  const [view, setView] = useState<ViewMode3D>("complex");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.lang = lang;
    return () => {
      document.documentElement.lang = "uz"; // CRM paneli o‘zbekcha
    };
  }, [lang]);

  const links = [
    ["#about", t.nav.about],
    ["#architecture", t.nav.architecture],
    ["#yard", t.nav.yard],
    ["#apartments", t.nav.apartments],
    ["#calculator", t.nav.calculator],
    ...(SITE.nearby.length > 0 ? [["#nearby", t.nav.nearby]] : []),
    ["#contacts", t.nav.contacts],
  ];
  const select = useCallback((id: string) => setSelectedId(id), []);
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView();

  const free = apartments.filter((a) => a.status === "available").length;
  const areas = apartments.map((a) => a.areaM2);
  const phone = SITE.phone || "+998 __ ___ __ __";
  const current = t.gallery.slides[slide];
  const slideCount = t.gallery.slides.length;

  return (
    <div id="top" className={`${s.root} ${manrope.className}`}>
      <header className={s.header}>
        <a href="#top" className={s.brand}>
          <Mark className={s.mark} />
          <span>{SITE.name}</span>
        </a>
        <div className={s.pills}>
          <a href="#apartments" className={s.pill}>
            {t.header.choose}
          </a>
          <a href="#maket" className={s.pill}>
            {t.header.model}
          </a>
        </div>
        <nav className={`${s.nav} ${menuOpen ? s.navOpen : ""}`} aria-label={t.header.navLabel}>
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setMenuOpen(false)}>
              {label}
            </a>
          ))}
          <button type="button" onClick={onStaffLogin}>
            {t.header.staff}
          </button>
        </nav>
        <div className={s.headerRight}>
          <div className={s.lang} role="group" aria-label={t.header.language}>
            {(["uz", "ru"] as const).map((code) => (
              <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={s.favButton}
            aria-label={t.header.saved(favorites.length)}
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
            {menuOpen ? t.header.close : t.header.menu}
          </button>
        </div>
      </header>

      <main>
        <section className={s.hero}>
          <Image
            src={PHOTOS.corner}
            alt={t.hero.alt}
            fill
            preload
            sizes="100vw"
            className={s.heroImage}
          />
          <p className={s.badge}>{t.hero.free(free)}</p>
          <div className={s.heroTitle}>
            <Mark className={s.heroMark} />
            <h1>{SITE.name}</h1>
            <p>{t.hero.tagline}</p>
            <a href="#apartments" className={s.goldButton}>
              {t.header.choose}
            </a>
          </div>
          <p className={s.renderNote}>{t.hero.render}</p>
        </section>

        <section id="about" className={s.about} aria-labelledby="about-title">
          <div>
            <h2 id="about-title" className={s.title}>
              {t.about.title}
            </h2>
            <p className={s.lead}>
              {t.about.text(SITE.name)}
            </p>
            <dl className={s.stats}>
              <div>
                <dt>{t.about.blocks}</dt>
                <dd>{BUILDINGS.length}</dd>
              </div>
              <div>
                <dt>{t.about.apartments}</dt>
                <dd>{apartments.length}</dd>
              </div>
              <div>
                <dt>{t.about.floors}</dt>
                <dd>{BUILDING_FLOORS}</dd>
              </div>
              <div>
                <dt>{t.about.area}</dt>
                <dd>
                  {Math.floor(Math.min(...areas))}–{Math.ceil(Math.max(...areas))}
                </dd>
              </div>
            </dl>
            <a href="#contacts" className={s.addressBar}>
              <span>{SITE.address || t.about.noAddress}</span>
              <span>{t.about.directions}</span>
            </a>
          </div>
          <Image
            src={PHOTOS.courtyardAerial}
            alt={t.about.alt}
            width={1024}
            height={1024}
            sizes="(max-width: 900px) 100vw, 50vw"
            className={s.aboutImage}
          />
        </section>

        <ComplexScheme apartments={apartments} onPick={(building) => setFilters({ ...EMPTY_FILTERS, building })} />

        <section className={s.callback} aria-labelledby="callback-title">
          <h2 id="callback-title" className={s.title}>
            {t.callback.title}
          </h2>
          <p>{t.callback.text}</p>
          <LeadForm />
        </section>

        <section id="architecture" className={s.section} aria-labelledby="architecture-title">
          <h2 id="architecture-title" className={s.title}>
            {t.architecture.title}
          </h2>
          <div className={s.features}>
            {t.architecture.items.map((item, i) => (
              <article key={item.title} className={`${s.feature} ${FEATURES[i].tone}`}>
                <div
                  className={s.featureImage}
                  role="img"
                  aria-label={t.architecture.imageAlt(item.title)}
                  style={{ backgroundImage: `url(${FEATURES[i].image})`, backgroundPosition: "center" }}
                />
                <h3>{item.title}</h3>
                <p>{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="yard" className={s.gallery} aria-labelledby="yard-title">
          <h2 id="yard-title" className={s.titleLight}>
            {t.gallery.title}
          </h2>
          <div className={s.galleryGrid}>
            <div className={s.galleryText} aria-live="polite">
              <h3>{current.title}</h3>
              <p>{current.text}</p>
              <div className={s.arrows}>
                <button
                  type="button"
                  aria-label={t.gallery.previous}
                  onClick={() => setSlide((slide + slideCount - 1) % slideCount)}
                >
                  ‹
                </button>
                <button type="button" aria-label={t.gallery.next} onClick={() => setSlide((slide + 1) % slideCount)}>
                  ›
                </button>
                <span>
                  {slide + 1} / {slideCount}
                </span>
              </div>
            </div>
            <div
              className={s.slide}
              role="img"
              aria-label={t.gallery.imageAlt(current.title)}
              style={{ backgroundImage: `url(${SLIDES[slide]})`, backgroundPosition: "center" }}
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
        />

        <Installment apartments={apartments} onApply={setOpenId} />

        <Viewer3D
          apartments={apartments}
          selectedId={selectedId}
          mode={view}
          onSelect={select}
          onMode={setView}
          onOpen={setOpenId}
        />

        <Nearby />
      </main>

      <footer id="contacts" className={s.footer}>
        <div className={s.footerInfo}>
          <h2>{t.footer.office}</h2>
          <p>
            {t.footer.address}: {SITE.address || t.footer.missing}
          </p>
          <p>
            {t.footer.phone}: {SITE.phone || t.footer.missing}
          </p>
          <p>
            {t.footer.hours}: {SITE.hours || t.footer.missing}
          </p>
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
              {t.header.staff}
            </button>
            <a href="#top" className={s.toTop}>
              {t.footer.top} ↑
            </a>
          </div>
          <p className={s.copyright}>
            © {SITE.name}. {t.footer.rights}
          </p>
        </div>
        <div className={s.footerMap}>
          {SITE.mapEmbedUrl ? (
            <iframe src={SITE.mapEmbedUrl} title={t.footer.mapTitle} loading="lazy" />
          ) : (
            <p>{t.footer.noMap}</p>
          )}
        </div>
      </footer>

      {/* AI yordamchi: alohida komponent, sahifa tuzilmasiga tegmaydi. */}
      <ChatWorkspace />
    </div>
  );
}
