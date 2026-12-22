import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { routes } from "../app/routes";
import { supabase } from "../lib/supabaseClient";
import { MIN_PASSWORD_LENGTH, validateNewPassword, validatePasswordAndConfirm } from "../lib/passwordValidation";
import { AuthLayout, focusField, FormField, FormMessage } from "../publicSite/AuthLayout";

export default function ResetPasswordPage() {
  const { search, hash } = useLocation();
  const [phase, setPhase] = useState("checking");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const busy = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const urlError = [search, hash.slice(1)].some((part) => {
      const params = new URLSearchParams(part);
      return params.has("error") || params.has("error_code");
    });
    async function check() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!cancelled) setPhase(!urlError && !error && data?.session ? "ready" : "invalid");
      } catch {
        if (!cancelled) setPhase("invalid");
      }
    }
    void check();
    return () => { cancelled = true; };
  }, [search, hash]);

  async function submit(event) {
    event.preventDefault();
    if (busy.current || phase !== "ready") return;
    const passwordError = validateNewPassword(password).message;
    const invalid = {
      password: passwordError,
      confirmation: passwordError ? "" : validatePasswordAndConfirm(password, confirmation).message,
    };
    setErrors(invalid);
    setMessage("");
    if (Object.values(invalid).some(Boolean)) {
      focusField(event.currentTarget, invalid);
      return;
    }
    busy.current = true;
    setPhase("submitting");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      setPhase("success");
      setPassword("");
      setConfirmation("");
    } catch {
      setMessage("We couldn’t update your password. Try again or request a new reset link.");
      setPhase("ready");
    } finally {
      busy.current = false;
    }
  }

  if (phase === "checking") return <AuthLayout title="Checking your reset link"><FormMessage>One moment…</FormMessage></AuthLayout>;
  if (phase === "invalid") return <AuthLayout title="This reset link is unavailable"
    description="The link may be invalid or expired. Request a new link to continue.">
    <Link className="auth-button" to={routes.forgotPassword}>Request a new reset link</Link>
  </AuthLayout>;
  if (phase === "success") return <AuthLayout title="Password updated" description="Your new password is ready.">
    <Link className="auth-button" to={routes.login}>Continue</Link>
  </AuthLayout>;

  const pending = phase === "submitting";
  return <AuthLayout title="Set a new password" description="Choose a new password for your Parset account.">
    <form className="auth-form" onSubmit={submit} noValidate aria-busy={pending}>
      <FormMessage error>{message}</FormMessage>
      <FormField id="new-password" name="password" label="New password" password autoComplete="new-password" required
        hint={`Use at least ${MIN_PASSWORD_LENGTH} characters.`} value={password} error={errors.password} disabled={pending}
        onChange={(event) => { setPassword(event.target.value); setErrors({}); setMessage(""); }} />
      <FormField id="confirm-password" name="confirmation" label="Confirm new password" password autoComplete="new-password" required
        value={confirmation} error={errors.confirmation} disabled={pending}
        onChange={(event) => { setConfirmation(event.target.value); setErrors({}); setMessage(""); }} />
      <button className="auth-button" type="submit" disabled={pending}>{pending ? "Updating password…" : "Update password"}</button>
    </form>
  </AuthLayout>;
}
