import React, { useCallback, useEffect, useRef, useState } from "react";
import { routes } from "../../app/routes";
import "./CookieConsentBanner.css";

export const COOKIE_CONSENT_STORAGE_KEY = "satlog:cookieConsent";

/** @returns {"accepted" | "dismissed" | null} */
export function getStoredCookieConsent() {
  try {
    const v = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (v === "accepted" || v === "dismissed") return v;
  } catch {
    /* ignore */
  }
  return null;
}

export function CookieConsentBanner() {
  const [phase, setPhase] = useState("idle");
  const [panelEntered, setPanelEntered] = useState(false);
  const openTimerRef = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    if (getStoredCookieConsent()) {
      setPhase("done");
      return;
    }
    openTimerRef.current = window.setTimeout(() => {
      setPhase("open");
    }, 700);
    return () => {
      if (openTimerRef.current != null) window.clearTimeout(openTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (phase !== "open") return;
    let cancelled = false;
    const id = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        if (!cancelled) setPanelEntered(true);
      });
    });
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(id);
    };
  }, [phase]);

  const finish = useCallback((value) => {
    try {
      localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, value);
    } catch {
      /* ignore */
    }
    setPhase("leaving");
  }, []);

  const onPanelTransitionEnd = useCallback(
    (e) => {
      if (phase !== "leaving") return;
      if (e.target !== panelRef.current) return;
      if (e.propertyName !== "opacity" && e.propertyName !== "transform") return;
      setPhase("done");
    },
    [phase]
  );

  useEffect(() => {
    if (phase !== "leaving") return;
    const t = window.setTimeout(() => setPhase("done"), 720);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "idle" || phase === "done") return null;

  const leaving = phase === "leaving";
  const showOpen = (phase === "open" && panelEntered) || leaving;

  return (
    <div
      className={`cookie-consent${showOpen ? " cookie-consent--open" : ""}${
        leaving ? " cookie-consent--leaving" : ""
      }`}
      role="dialog"
      aria-modal="false"
      aria-labelledby="cookie-consent-title"
      aria-describedby="cookie-consent-desc"
    >
      <div
        ref={panelRef}
        className="cookie-consent__panel"
        onTransitionEnd={onPanelTransitionEnd}
      >
        <span className="cookie-consent__accent" aria-hidden="true" />
        <span className="cookie-consent__accent-line" aria-hidden="true" />
        <span className="cookie-consent__panel-glow" aria-hidden="true" />
        <button
          type="button"
          className="cookie-consent__close"
          onClick={() => finish("dismissed")}
          aria-label="Dismiss cookie notice"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        <div className="cookie-consent__inner">
          <div className="cookie-consent__copy">
            <p className="cookie-consent__eyebrow">Privacy</p>
            <h2 id="cookie-consent-title" className="cookie-consent__title">
              Cookies &amp; <em>your experience</em>
            </h2>
            <p id="cookie-consent-desc" className="cookie-consent__text">
              We use cookies to keep you signed in, remember preferences, and improve the product. By continuing, you agree
              to our use of cookies as described in our{" "}
              <a href={routes.cookies}>Cookie Policy</a>.
            </p>
          </div>
          <div className="cookie-consent__rail">
            <button type="button" className="cookie-consent__btn" onClick={() => finish("accepted")}>
              Accept cookies
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
