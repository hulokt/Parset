import React, { useEffect, useRef, useState } from "react";
import { Menu, Plus, X } from "lucide-react";
import { routes } from "../../app/routes";
import { brand } from "../../branding/brand";
import BrandLogo from "../../branding/BrandLogo";
import { Effect, HomeReveal, NeutralAction, Orb, useVisualStage } from "./HomeEffects";

const navigation = [["Explore", "#study-loop"], ["Product", "#product-gallery"], ["Getting started", "#getting-started"], ["FAQ", "#faq"]];
const footerLinks = [
  [["Features", routes.features], ["Practice tests", routes.practiceTests], ["Study plans", routes.studyPlans], ["Pricing", routes.pricing]],
  [["About", routes.about], ["Blog", routes.blog], ["Tutorials", routes.tutorials], ["Help", routes.help], ["Contact", routes.contact]],
  [["Privacy", routes.privacyPolicy], ["Terms", routes.terms], ["Cookies", routes.cookies], ["Status", routes.status]],
];
const questions = [
  ["Who is Pesco for?", "Students preparing for the SAT who want to practice specific skills, review missed questions, and keep track of their progress."],
  ["Can I build my own SAT quiz?", "Yes. Filter the question bank by section, domain, question type, or difficulty, then select the questions you want to practice."],
  ["How does mistake review work?", "Use the mistake log to record missed questions and your reasoning. Reopen them in review, then make a quiz from the questions you want to revisit."],
  ["What can I track over time?", "Quiz history records completed sessions. Analytics break down accuracy by section and domain, and the study calendar brings planned quizzes and daily notes together."],
  ["Is Pesco free?", <>Yes. See the <a href={routes.pricing}>pricing page</a> for details.</>],
];

function Brand({ switchForLight = false, light = false }) {
  return (
    <a href={routes.home} className="ti-brand" aria-label={brand.homeLabel}>
      <BrandLogo variant="white" alternate={switchForLight ? "black" : undefined} showAlternate={light} decorative width={104} />
    </a>
  );
}

function NavigationLinks({ onNavigate, active }) {
  return navigation.map(([label, target]) =>
    <a key={target} href={target} aria-current={active === target ? "location" : undefined} onClick={onNavigate}>{label}</a>);
}

export function HomeNavigation({ onGetStarted, onLogin }) {
  const dialog = useRef(null);
  const menu = useRef(null);
  const desktopNav = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ active: "", light: false, scrolled: false });

  useEffect(() => {
    const header = desktopNav.current?.closest(".ti-nav-inner");
    if (!header) return undefined;
    let frame = 0;
    function check() {
      frame = 0;
      if (!header.isConnected) return;
      if (window.scrollY <= 0) {
        setPosition((current) => current.scrolled ? { active: "", light: false, scrolled: false } : current);
        return;
      }
      const bounds = header.getBoundingClientRect();
      let active = "";
      for (const [, target] of navigation) {
        const section = document.querySelector(target);
        if (section && section.getBoundingClientRect().top <= bounds.bottom + 56) active = target;
      }
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const lightAt = (height) => {
        const region = document.elementsFromPoint(x, height).find((element) =>
          element.matches(".think-instrument main > section, .v6-start-surface, .ti-footer-panel, .v4-footer"));
        return Boolean(region?.matches(".v6-start-surface, .v4-light:not(.v6-start)"));
      };
      const above = lightAt(y - 6);
      const below = lightAt(y + 6);
      setPosition((current) => {
        const light = above === below ? above : current.light;
        return current.active === active && current.light === light && current.scrolled
          ? current : { active, light, scrolled: true };
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(check);
    }
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    const nav = desktopNav.current;
    function update(link = nav.querySelector("[aria-current]")) {
      nav.style.setProperty("--nav-indicator-width", `${link?.offsetWidth ?? 0}px`);
      nav.toggleAttribute("data-indicator", !!link);
      if (link) nav.style.setProperty("--nav-indicator-x", `${link.offsetLeft}px`);
    }
    function highlight(event) {
      const link = event.target.closest("a");
      if (link && (event.type === "focusin" || event.pointerType === "mouse")) update(link);
    }
    const clear = () => update();
    update();
    const observer = new ResizeObserver(clear);
    observer.observe(nav);
    nav.addEventListener("pointerover", highlight);
    nav.addEventListener("pointerleave", clear);
    nav.addEventListener("focusin", highlight);
    nav.addEventListener("focusout", clear);
    return () => {
      observer.disconnect();
      nav.removeEventListener("pointerover", highlight);
      nav.removeEventListener("pointerleave", clear);
      nav.removeEventListener("focusin", highlight);
      nav.removeEventListener("focusout", clear);
    };
  }, [position.active]);

  useEffect(() => {
    const query = window.matchMedia("(min-width: 801px)");
    const closeOnResize = ({ matches }) => { if (matches && dialog.current?.open) dialog.current.close(); };
    query.addEventListener("change", closeOnResize);
    return () => query.removeEventListener("change", closeOnResize);
  }, []);

  function closeMenu() {
    dialog.current.close();
  }

  function openMenu() {
    dialog.current.showModal();
    setOpen(true);
  }

  function navigate(action) {
    closeMenu();
    action();
  }

  return (
    <header className="ti-nav v3-nav v4-nav v9-nav" data-light={position.light} data-scrolled={position.scrolled}>
      <a className="ti-skip" href="#ti-main">Skip to content</a>
      <div className="ti-nav-inner ti-wrap">
        <Brand switchForLight light={position.light} />
        <nav aria-label="Primary navigation" className="ti-nav-links" ref={desktopNav}><NavigationLinks active={position.active} /></nav>
        <div className="ti-nav-actions">
          <button type="button" className="ti-text-button" onClick={onLogin}>Sign in</button>
          <NeutralAction variant="nav" onClick={onGetStarted}>Get started</NeutralAction>
        </div>
        <button ref={menu} className="ti-menu-button" type="button" aria-label="Open navigation menu" aria-haspopup="dialog"
          aria-expanded={open} aria-controls="ti-mobile-nav" onClick={openMenu}><Menu size={22} /></button>
      </div>
      <dialog ref={dialog} id="ti-mobile-nav" className="ti-mobile-dialog" aria-labelledby="ti-menu-title"
        onClose={() => { setOpen(false); if (menu.current?.getClientRects().length) menu.current.focus({ preventScroll: true }); }}>
        <div className="ti-dialog-top">
          <h2 id="ti-menu-title"><BrandLogo variant="white" width={110} /></h2>
          <button type="button" className="ti-menu-button" aria-label="Close navigation menu" onClick={closeMenu}><X size={22} /></button>
        </div>
        <nav aria-label="Mobile navigation"><NavigationLinks onNavigate={closeMenu} active={position.active} /></nav>
        <div className="ti-dialog-actions">
          <button type="button" className="ti-button ti-button-outline" onClick={() => navigate(onLogin)}>Sign in</button>
          <NeutralAction variant="nav" onClick={() => navigate(onGetStarted)}>Get started</NeutralAction>
        </div>
      </dialog>
    </header>
  );
}

export function HomeFAQ() {
  const [open, setOpen] = useState(null);
  return (
    <section className="ti-faq v4-faq v4-light" id="faq" aria-labelledby="ti-faq-title">
      <div className="ti-wrap ti-faq-inner">
        <header>
          <HomeReveal>
            <h2 id="ti-faq-title">Questions about Pesco</h2>
          </HomeReveal>
        </header>
        <div className="ti-faq-list">
          {questions.map(([question, answer], index) => {
            const expanded = open === index;
            return (
              <div className="v4-faq-row" data-open={expanded} key={question}>
                <h3><button type="button" id={`faq-control-${index}`} aria-controls={`faq-answer-${index}`}
                  aria-expanded={expanded} onClick={() => setOpen(expanded ? null : index)}>
                  {question}<span><Plus size={18} aria-hidden="true" /></span>
                </button></h3>
                <div className="v4-faq-tray" id={`faq-answer-${index}`} aria-hidden={!expanded} inert={expanded ? undefined : ""}>
                  <div><p>{answer}</p></div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const cooldownKey = "satlog:newsletter:last_submit_ms";

function Newsletter() {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const lastAttempt = useRef(0);

  async function subscribe(event) {
    event.preventDefault();
    if (status === "pending") return;
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email")).trim().toLowerCase();
    let last = lastAttempt.current;
    try {
      last = Number(localStorage.getItem(cooldownKey)) || last;
    } catch {
      // Keep the current page's cooldown when browser storage is unavailable.
    }
    if (Date.now() - last < 30_000) {
      setMessage("Please wait a moment before trying again.");
      return;
    }
    lastAttempt.current = Date.now();
    try {
      localStorage.setItem(cooldownKey, String(lastAttempt.current));
    } catch {
      // The in-memory cooldown still covers this visit.
    }
    setStatus("pending");
    setMessage("");
    try {
      const { supabase } = await import("../../lib/supabaseClient");
      const { error } = await supabase.from("newsletter_subscribers").insert({ email });
      if (error?.code === "23505") {
        setMessage("This email is already subscribed.");
      } else if (error) {
        setMessage("Subscription failed. Please try again.");
      } else {
        form.reset();
        setMessage("You’re subscribed.");
      }
    } catch {
      setMessage("Subscription failed. Please try again.");
    } finally {
      setStatus("idle");
    }
  }

  return (
    <div className="ti-newsletter">
      <form onSubmit={subscribe}>
        <label htmlFor="ti-email">Get SAT tips and product updates</label>
        <div>
          <input id="ti-email" name="email" autoComplete="email" type="email" placeholder="Email address" required maxLength={254} />
          <button type="submit" className="ti-button ti-button-outline" disabled={status === "pending"}>
            {status === "pending" ? "Subscribing…" : "Subscribe"}
          </button>
        </div>
      </form>
      <p aria-live="polite">{message}</p>
    </div>
  );
}

export function HomeFooter({ onGetStarted }) {
  const [stage, animate] = useVisualStage({ desktop: true });
  return (
    <footer className="ti-footer v4-footer v4-light">
      <div className="ti-footer-panel" ref={stage}>
        <div className="v4-footer-environment" aria-hidden="true">
          {animate && <Effect>
            <Orb colors={["#747782", "#41434b", "#26262c"]} backgroundColor="#161619" size={1.65}
              glow={0.39} bleed={0.62} trail={0.28} wobble={0.36} speed={0.36} hoverIntensity={0}
              followCursor={false} clickPulse={false} dpr={1.1} />
          </Effect>}
        </div>
        <div className="v4-footer-content">
          <div className="ti-close v3-close">
            <HomeReveal><h2>Ready for your next SAT?</h2></HomeReveal>
            <NeutralAction variant="final" onClick={onGetStarted}>Start practicing</NeutralAction>
          </div>
          <div className="ti-footer-main">
            <div><Brand /><p>SAT practice, review, and progress tracking.</p></div>
            <nav aria-label="Footer links">
              {footerLinks.map((group) => <ul key={group[0][0]}>{group.map(([label, path]) => <li key={path}><a href={path}>{label}</a></li>)}</ul>)}
            </nav>
            <Newsletter />
          </div>
          <small className="ti-copyright">&copy; {new Date().getFullYear()} {brand.name}</small>
        </div>
      </div>
    </footer>
  );
}
