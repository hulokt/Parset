import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowLeft, Eye, EyeOff } from "../components/ui/publicIcons";
import { Link } from "react-router-dom";
import { routes } from "../app/routes";
import { brand } from "../branding/brand";
import BrandLogo from "../branding/BrandLogo";
import "./authLayout.css";

const AuthVisual = lazy(() => import("./AuthVisual"));

/** The picture is only downloaded on screens wide enough to show it. */
function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia?.("(min-width: 900px)").matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.("(min-width: 900px)");
    const update = () => setWide(query.matches);
    query?.addEventListener("change", update);
    return () => query?.removeEventListener("change", update);
  }, []);
  return wide;
}

export function AuthLayout({ title, description, children }) {
  const wide = useWide();
  return <div className="auth">
    <div className="auth__side">
      <header><a className="auth__home" href={routes.home}><ArrowLeft aria-hidden="true" />Home</a></header>
      <main>
        <a className="auth__logo" href={routes.home} aria-label={brand.homeLabel}><BrandLogo decorative width={112} /></a>
        <h1>{title}</h1>
        {description && <p className="auth__intro">{description}</p>}
        {children}
      </main>
      <footer><nav aria-label="Support and policies"><Link to={routes.privacyPolicy}>Privacy</Link><Link to={routes.terms}>Terms</Link><Link to={routes.help}>Help</Link></nav></footer>
    </div>
    {wide && <Suspense fallback={<div />}><AuthVisual /></Suspense>}
  </div>;
}

export function FormMessage({ error = false, children }) {
  return children ? <p className="auth-message" data-error={error || undefined} role={error ? "alert" : "status"}>{children}</p> : null;
}

export function FormField({ id, label, error, hint, password = false, action, ...input }) {
  const [visible, setVisible] = useState(false);
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const field = <input id={id} name={input.name ?? id} aria-invalid={error ? "true" : undefined}
    aria-describedby={describedBy} {...input} type={password ? (visible ? "text" : "password") : input.type ?? "text"} />;
  return <div className="auth-field">
    <div className="auth-field__box" data-invalid={error ? "" : undefined} data-locked={input.readOnly || undefined}>
      <label htmlFor={id}>{label}</label>
      {field}
      {action}
      {password &&
      <button type="button" disabled={input.disabled} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        aria-controls={id} aria-pressed={visible} className="auth-field__action" onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>}
    </div>
    {hint && <small id={`${id}-hint`}>{hint}</small>}
    {error && <small id={`${id}-error`} data-error="" role="alert">{error}</small>}
  </div>;
}

export function GoogleButton({ pending, disabled, onClick }) {
  return <button type="button" className="auth-button auth-button--outline" disabled={disabled} onClick={onClick}>
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
    {pending ? "Opening Google…" : "Continue with Google"}
  </button>;
}

export const emailError = (value) => !value.trim() ? "Enter your email address."
  : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? "" : "Enter a valid email address.";

export function focusField(form, errors) {
  const first = Object.keys(errors).find((name) => errors[name]);
  if (first) form.elements.namedItem(first)?.focus();
}
