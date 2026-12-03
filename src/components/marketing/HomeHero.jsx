import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { HOME_HERO_ASSETS } from "./homeHeroAssets";
import "./HomeHero.css";

const NAV_LINKS = [
  { label: "Features", href: "#features", id: "features" },
  { label: "How it works", href: "#how-it-works", id: "how-it-works" },
  { label: "FAQ", href: "#faq", id: "faq" },
];

function scrollToSection(id) {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
}

export default function HomeHero({ onGetStarted, onLogin }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 900px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    if (isDesktop) setMenuOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleNav = (item) => {
    setMenuOpen(false);
    scrollToSection(item.id);
  };

  return (
    <section
      id="home"
      className={`home-hero${scrolled ? " is-scrolled" : ""}`}
      aria-labelledby="home-hero-title"
    >
      <nav className="home-hero-nav" aria-label="Primary">
        <div className="home-hero-nav__inner">
          <button
            type="button"
            className="home-hero-nav__brand"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            aria-label="Thinklytics home"
          >
            <span className="home-hero-nav__wordmark">
              Thinkly<em>tics</em>
            </span>
          </button>

          {isDesktop ? (
            <>
              <div className="home-hero-nav__links">
                {NAV_LINKS.map((item) => (
                  <button
                    key={item.href}
                    type="button"
                    className="home-hero-nav__link"
                    onClick={() => handleNav(item)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="home-hero-nav__actions">
                {onLogin && (
                  <button
                    type="button"
                    className="home-hero-nav__signin"
                    onClick={onLogin}
                  >
                    Sign in
                  </button>
                )}
                <button
                  type="button"
                  className="home-hero-nav__cta"
                  onClick={onGetStarted}
                >
                  Create account
                  <ArrowRight className="home-hero-nav__cta-icon" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <button
              type="button"
              className="home-hero-nav__menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>

        {menuOpen && !isDesktop && (
          <div className="home-hero-nav__drawer">
            {NAV_LINKS.map((item) => (
              <button
                key={item.href}
                type="button"
                className="home-hero-nav__drawer-link"
                onClick={() => handleNav(item)}
              >
                {item.label}
              </button>
            ))}
            {onLogin && (
              <button
                type="button"
                className="home-hero-nav__drawer-link"
                onClick={() => {
                  setMenuOpen(false);
                  onLogin();
                }}
              >
                Sign in
              </button>
            )}
            <button
              type="button"
              className="home-hero-nav__drawer-cta"
              onClick={() => {
                setMenuOpen(false);
                onGetStarted();
              }}
            >
              Create account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </nav>

      <div className="home-hero-main">
        <div className="home-hero-copy">
          <p className="home-hero-kicker">SAT practice and analytics</p>
          <h1 id="home-hero-title" className="home-hero-title">
            Find the SAT topics that are costing you points
          </h1>
          <p className="home-hero-lede">
            Thinklytics helps high school students log missed questions, practice
            weak areas, and track progress with clear analytics built from their
            own work.
          </p>
          <div className="home-hero-actions">
            <button type="button" className="home-hero-cta" onClick={onGetStarted}>
              Create free account
              <ArrowRight className="home-hero-cta__icon" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="home-hero-cta home-hero-cta--ghost"
              onClick={() => scrollToSection("features")}
            >
              See the product
            </button>
          </div>
        </div>

        <div className="home-hero-preview">
          <div className="home-hero-preview__frame">
            <picture>
              <source
                media="(max-width: 719px)"
                srcSet={HOME_HERO_ASSETS.analyticsMobile.src}
                width={HOME_HERO_ASSETS.analyticsMobile.width}
                height={HOME_HERO_ASSETS.analyticsMobile.height}
              />
              <img
                className="home-hero-preview__img"
                src={HOME_HERO_ASSETS.analyticsWide.src}
                width={HOME_HERO_ASSETS.analyticsWide.width}
                height={HOME_HERO_ASSETS.analyticsWide.height}
                alt="Thinklytics analytics dashboard showing section performance and weak topics"
                decoding="async"
                fetchPriority="high"
              />
            </picture>
          </div>
          <p className="home-hero-preview__caption">
            Real product view: accuracy by section and topic from your practice log
          </p>
        </div>
      </div>
    </section>
  );
}
