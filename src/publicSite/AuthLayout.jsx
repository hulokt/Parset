import React, { useState } from "react";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Link } from "react-router-dom";
import { routes } from "../app/routes";
import { brand } from "../branding/brand";
import BrandLogo from "../branding/BrandLogo";
import AuthVisual from "./AuthVisual";
import { PageHeader } from "./PublicLayout";
import "./authLayout.css";

export function AuthLayout({ title, description, visualHeading = "Pick up where you left off.", children }) {
  return <div className="ps-site ps-auth">
    <AuthVisual heading={visualHeading} />
    <div className="ps-auth-area">
      <header className="ps-auth-header">
        <a className="ps-wordmark ps-auth-mobile-brand" href={routes.home} aria-label={brand.homeLabel}><BrandLogo decorative /></a>
        <a className="ps-auth-home" href={routes.home}><ArrowLeft size={15} aria-hidden="true" /> Back to home</a>
      </header>
      <main className="ps-auth-main">
        <PageHeader title={title} description={description} compact />
        {children}
      </main>
      <footer className="ps-auth-footer">
        <nav aria-label="Support and policies">
          <Link to={routes.privacyPolicy}>Privacy</Link><Link to={routes.terms}>Terms</Link><Link to={routes.help}>Help</Link>
        </nav>
      </footer>
    </div>
  </div>;
}

export function FormMessage({ error = false, children }) {
  return children ? <p className="ps-message" role={error ? "alert" : "status"}>{children}</p> : null;
}

export function FormField({ id, label, error, hint, password = false, ...input }) {
  const [visible, setVisible] = useState(false);
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const field = <input id={id} name={input.name ?? id} aria-invalid={error ? "true" : undefined}
    aria-describedby={describedBy} {...input} type={password ? (visible ? "text" : "password") : input.type ?? "text"} />;
  return <div className="ps-field">
    <label htmlFor={id}>{label}</label>
    {password ? <div className="ps-password">
      {field}
      <button type="button" disabled={input.disabled} aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        aria-controls={id} aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
      </button>
    </div> : field}
    {hint && <small id={`${id}-hint`}>{hint}</small>}
    {error && <small id={`${id}-error`} className="ps-field-error" role="alert">{error}</small>}
  </div>;
}

export function GoogleButton({ signup = false, pending, disabled, onClick }) {
  return <button type="button" className="ps-button ps-google" disabled={disabled} onClick={onClick}>
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
    </svg>
    {pending ? "Opening Google…" : signup ? "Sign up with Google" : "Sign in with Google"}
  </button>;
}

export const emailError = (value) => !value.trim() ? "Enter your email address."
  : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? "" : "Enter a valid email address.";

export function focusField(form, errors) {
  const first = Object.keys(errors).find((name) => errors[name]);
  if (first) form.elements.namedItem(first)?.focus();
}
