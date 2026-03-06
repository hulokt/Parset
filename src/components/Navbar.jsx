import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { ArrowRight, Menu, X } from "lucide-react";

const navItems = [
  { label: "Home", href: "#home", sectionId: null, scrollToTop: true },
  { label: "Features", href: "#features", sectionId: "features" },
  { label: "About", href: "#about", sectionId: "about" },
  { label: "How It Works", href: "#how-it-works", sectionId: "how-it-works" },
  { label: "Testimonials", href: "#testimonials", sectionId: "testimonials" },
  { label: "FAQ", href: "#faq", sectionId: "faq" },
  { label: "Contact", href: "#contact" },
];

export default function Navbar({ onGetStarted, onLogin }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleNavClick = (item) => {
    setOpen(false);
    
    // Handle scroll to top for Home
    if (item.scrollToTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    
    // If we're on the homepage and the link has a sectionId, scroll to that section
    if (location.pathname === "/home" && item.sectionId) {
      const element = document.getElementById(item.sectionId);
      if (element) {
        element.scrollIntoView({ 
          behavior: 'smooth',
          block: 'start'
        });
        return;
      }
    }
    
    // Otherwise, navigate to the href (for hash links, just scroll)
    if (item.href.startsWith('#')) {
      const element = document.getElementById(item.href.substring(1));
      if (element) {
        element.scrollIntoView({ 
          behavior: 'smooth',
          block: 'start'
        });
      }
    } else {
      navigate(item.href);
    }
  };

  const handleLogoClick = () => {
    navigate("/home");
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      <div className={[
        "mx-auto w-full transition-all",
        scrolled ? "px-4 sm:px-6 lg:px-10" : "px-0"
      ].join(" ")}>
        <div
          className={[
            "transition-all border",
            scrolled
              ? "mt-4 rounded-full border-slate-200 bg-white/90 shadow-sm backdrop-blur-xl"
              : "mt-0 rounded-none border-transparent bg-white/70 shadow-sm backdrop-blur",
          ].join(" ")}
        >
          <div className="flex items-center justify-between px-4 py-3.5 sm:px-6">
            <button onClick={handleLogoClick} className="flex items-center h-full">
              <div className="flex items-center" style={{ minWidth: '200px' }}>
                <img
                  src="/NEWLOGO.png"
                  alt="Thinklytics"
                  className="block h-12 w-auto sm:h-14 pt-1"
                  style={{ 
                    transform: 'scale(1.6)', 
                    transformOrigin: 'left center',
                    maxHeight: '100%'
                  }}
                />
              </div>
            </button>

            <nav className="hidden items-center gap-1 sm:flex">
              {navItems.map((item) => (
                <button
                  key={item.href}
                  onClick={() => handleNavClick(item)}
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  {item.label}
                </button>
              ))}
            </nav>

            <div className="hidden items-center gap-3 sm:flex">
              <button
                onClick={onLogin}
                className="text-sm font-medium text-slate-600 transition hover:text-slate-900"
              >
                Sign In
              </button>
              <button
                onClick={onGetStarted}
                className="group inline-flex items-center gap-2 rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(15,23,42,0.2)] transition-all hover:shadow-[0_12px_32px_rgba(15,23,42,0.25)] hover:scale-[1.02]"
              >
                Get Started
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </button>
            </div>

            <button
              onClick={() => setOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/90 text-slate-700 shadow-sm backdrop-blur sm:hidden"
              aria-label="Toggle menu"
            >
              {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {open && (
            <div className="sm:hidden">
              <div className="px-3 pb-3">
                <div className="rounded-2xl border border-slate-200 bg-white/90 p-2 backdrop-blur">
                  {navItems.map((item) => (
                    <button
                      key={item.href}
                      onClick={() => {
                        handleNavClick(item);
                        setOpen(false);
                      }}
                      className="block w-full text-left rounded-xl px-3 py-2.5 text-[13px] font-medium text-slate-700 transition hover:bg-slate-100"
                    >
                      {item.label}
                    </button>
                  ))}

                  <button
                    onClick={() => {
                      onLogin();
                      setOpen(false);
                    }}
                    className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-[13px] font-semibold text-slate-700 shadow-sm"
                  >
                    Sign In
                  </button>

                  <button
                    onClick={() => {
                      onGetStarted();
                      setOpen(false);
                    }}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-[13px] font-semibold text-white"
                  >
                    Get Started
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
} 