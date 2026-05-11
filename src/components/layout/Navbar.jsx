import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";
import { routes } from "../../app/routes";

const navItems = [
  { label: "Home", href: "#home", sectionId: null, scrollToTop: true },
  { label: "Features", href: "#features", sectionId: "features" },
  { label: "About", href: "#about", sectionId: "about" },
  { label: "How It Works", href: "#how-it-works", sectionId: "how-it-works" },
  { label: "Testimonials", href: "#testimonials", sectionId: "testimonials" },
  { label: "FAQ", href: "#faq", sectionId: "faq" },
  { label: "Contact", href: "#contact" }
];

/**
 * Top navigation.
 *
 * Props:
 *   - onGetStarted / onLogin: CTA handlers.
 *   - nonSticky: when true, the bar sits at the top of the page and scrolls
 *     away with content instead of following the viewport. Used on the
 *     homepage, where a floating back-to-top button takes over once the
 *     user has scrolled past the hero.
 */
export default function Navbar({ onGetStarted, onLogin, nonSticky = false }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Track viewport so we can reliably hide the hamburger on desktop even if
  // another rule in tokens.css (e.g. .icon-btn { display: inline-flex }) wins
  // over Tailwind's `md:hidden`. Breakpoint aligns with the nav links below.
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(min-width: 900px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener?.("change", update);
    return () => mq.removeEventListener?.("change", update);
  }, []);

  const handleNavClick = (item) => {
    setOpen(false);

    if (item.scrollToTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (location.pathname === routes.home && item.sectionId) {
      const element = document.getElementById(item.sectionId);
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }

    if (item.href.startsWith("#")) {
      const element = document.getElementById(item.href.substring(1));
      if (element) {
        element.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    } else {
      navigate(item.href);
    }
  };

  const handleLogoClick = () => {
    navigate(routes.home);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // When `nonSticky`, the header sits at the top of the document (absolute)
  // rather than following the viewport (fixed). We still keep a high z-index
  // so it paints above the dark hero panel.
  const headerPosition = nonSticky ? "absolute" : "fixed";

  return (
    <header
      className="inset-x-0 top-0 z-50"
      style={{ position: headerPosition, left: 0, right: 0, top: 0 }}
    >
      <div
        className="mx-auto w-full"
        style={{
          padding: !nonSticky && scrolled ? "12px clamp(16px, 4vw, 40px) 0" : 0,
          transition: "padding 200ms ease"
        }}
      >
        <div
          style={{
            background: nonSticky
              ? "transparent"
              : scrolled
                ? "rgba(250, 250, 247, 0.94)"
                : "rgba(250, 250, 247, 0.7)",
            borderBottom:
              nonSticky
                ? "none"
                : scrolled
                  ? "1px solid var(--line)"
                  : "1px solid transparent",
            backdropFilter: nonSticky ? "none" : "saturate(140%) blur(10px)",
            WebkitBackdropFilter: nonSticky ? "none" : "saturate(140%) blur(10px)",
            transition: "background 200ms ease, border-color 200ms ease"
          }}
        >
          <div
            className="flex items-center justify-between px-4 py-4 sm:px-6 lg:px-10"
            style={{ maxWidth: 1360, margin: "0 auto" }}
          >
            <button
              onClick={handleLogoClick}
              className="flex items-center"
              style={{ background: "transparent", border: 0, cursor: "pointer", padding: 0 }}
              aria-label="Thinklytics — Home"
            >
              <span className="wordmark">
                Thinkly<em>tics</em>
              </span>
            </button>

            {/* Desktop nav — shown >= 900px */}
            {isDesktop && (
              <nav className="items-center" style={{ display: "flex", gap: 2 }}>
                {navItems.map((item) => (
                  <button
                    key={item.href}
                    onClick={() => handleNavClick(item)}
                    style={{
                      background: "transparent",
                      border: 0,
                      color: "var(--ink-soft)",
                      fontSize: 13.5,
                      fontWeight: 500,
                      letterSpacing: "0.005em",
                      padding: "8px 12px",
                      cursor: "pointer",
                      transition: "color 150ms ease"
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = "var(--accent)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = "var(--ink-soft)";
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </nav>
            )}

            {/* Desktop CTAs */}
            {isDesktop && (
              <div className="items-center" style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={onLogin}
                  className="btn-ghost btn-sm"
                  style={{ borderColor: "transparent" }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = "var(--line)";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = "transparent";
                  }}
                >
                  Sign In
                </button>
                <button onClick={onGetStarted} className="btn btn-sm group">
                  Get Started
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </button>
              </div>
            )}

            {/* Mobile hamburger — hidden on desktop by JS guard (avoids any
                Tailwind/tokens.css display collision). */}
            {!isDesktop && (
              <button
                onClick={() => setOpen((v) => !v)}
                aria-label="Toggle menu"
                aria-expanded={open}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  width: 38,
                  height: 38,
                  border: "1px solid var(--line)",
                  background: "transparent",
                  color: "var(--ink)",
                  cursor: "pointer"
                }}
              >
                {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            )}
          </div>

          {open && !isDesktop && (
            <div>
              <div style={{ padding: "0 12px 12px" }}>
                <div className="card" style={{ padding: 8, background: "var(--paper)" }}>
                  {navItems.map((item) => (
                    <button
                      key={item.href}
                      onClick={() => {
                        handleNavClick(item);
                        setOpen(false);
                      }}
                      className="app-nav-link"
                      style={{ width: "100%" }}
                    >
                      <span style={{ flex: 1 }}>{item.label}</span>
                    </button>
                  ))}

                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                      marginTop: 10
                    }}
                  >
                    <button
                      onClick={() => {
                        onLogin();
                        setOpen(false);
                      }}
                      className="btn-ghost"
                      style={{ width: "100%" }}
                    >
                      Sign In
                    </button>

                    <button
                      onClick={() => {
                        onGetStarted();
                        setOpen(false);
                      }}
                      className="btn"
                      style={{ width: "100%" }}
                    >
                      Get Started
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
