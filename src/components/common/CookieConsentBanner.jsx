import { useEffect, useState } from 'react';
import { X } from '../ui/publicIcons';
import { routes } from '../../app/routes';
import { Button, IconButton } from '../ui/controls';
import './CookieConsentBanner.css';

export const COOKIE_CONSENT_STORAGE_KEY = 'satlog:cookieConsent';

/** @returns {"accepted" | "dismissed" | null} */
export function getStoredCookieConsent() {
  try {
    const value = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (value === 'accepted' || value === 'dismissed') return value;
  } catch { /* storage may be blocked */ }
  return null;
}

export function CookieConsentBanner() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (getStoredCookieConsent()) return undefined;
    const timer = setTimeout(() => setOpen(true), 700);
    return () => clearTimeout(timer);
  }, []);
  // Reserves room below the page on small screens so the card never sits on a button.
  useEffect(() => {
    document.documentElement.toggleAttribute('data-cookie-card', open);
    return () => document.documentElement.removeAttribute('data-cookie-card');
  }, [open]);
  if (!open) return null;
  const finish = value => {
    try { localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, value); } catch { /* storage may be blocked */ }
    setOpen(false);
  };
  return <aside className="cookie-card" role="region" aria-label="Cookie notice">
    <p>We use cookies to keep you signed in and remember your preferences. <a href={routes.cookies}>Cookie Policy</a></p>
    <Button variant="primary" size="sm" onClick={() => finish('accepted')}>Accept</Button>
    <IconButton icon={X} label="Dismiss cookie notice" onClick={() => finish('dismissed')} />
  </aside>;
}
