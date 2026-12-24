import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { routes } from "../app/routes";
import { useAuth } from "../contexts/AuthContext";
import { MIN_PASSWORD_LENGTH, validateNewPassword } from "../lib/passwordValidation";
import { authRedirectUrl } from "../lib/authRedirect";
import { supabase } from "../lib/supabaseClient";
import SetupSteps from "./SetupSteps";
import { AuthLayout, emailError, focusField, FormField, FormMessage, GoogleButton } from "./AuthLayout";

// Kept for this tab, so a reload while waiting for the email returns to the same place.
const WAITING = "parset:confirm-email";
const readWaiting = () => { try { return sessionStorage.getItem(WAITING) ?? ""; } catch { return ""; } };
const writeWaiting = (email) => { try { if (email) sessionStorage.setItem(WAITING, email); else sessionStorage.removeItem(WAITING); } catch { /* storage may be blocked */ } };

function ConfirmEmail({ email, onChange }) {
  const [wait, setWait] = useState(60);
  const [state, setState] = useState("");
  useEffect(() => {
    if (!wait) return undefined;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  async function resend() {
    setState("busy");
    const { error } = await supabase.auth.resend({ type: "signup", email, options: { emailRedirectTo: authRedirectUrl() } }).catch((cause) => ({ error: cause }));
    setState(error ? (/rate_limit/.test(error.code ?? "") ? "limit" : "error") : "sent");
    setWait(60);
  }
  return <AuthLayout title="Confirm your email">
    <SetupSteps label="Account setup" steps={[{ name: "Account created", state: "done" }, { name: "Open the link we sent", note: email, state: "waiting" }, { name: "Start studying" }]} />
    <FormMessage error={state === "error" || state === "limit"}>{{ sent: "We sent another email.", error: "We couldn’t send another email. Check your connection and try again.", limit: "Too many emails were sent. Wait a few minutes, then try again." }[state]}</FormMessage>
    <div className="auth-actions">
      <button type="button" className="auth-button" disabled={wait > 0 || state === "busy"} onClick={resend}>{state === "busy" ? "Sending…" : wait > 0 ? `Send again in ${wait} s` : "Send the email again"}</button>
      <button type="button" className="auth-button auth-button--outline" onClick={onChange}>Use a different email</button>
    </div>
    <p className="auth-links">Check your spam folder too. <Link to={routes.login}>Already confirmed? Sign in</Link></p>
  </AuthLayout>;
}

export default function AccountForm({ signup = false, submit }) {
  const { signInWithGoogle } = useAuth();
  const [values, setValues] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");
  const [confirmation, setConfirmation] = useState(() => signup ? readWaiting() : "");
  useEffect(() => { if (!signup) writeWaiting(""); }, [signup]);
  // Email first, then the rest. Both steps are one form, so password managers still see the pair.
  const [step, setStep] = useState("email");
  const form = useRef(null);
  const busy = useRef(false);
  const moved = useRef(false);

  useEffect(() => {
    if (!moved.current) return;
    form.current?.elements.namedItem(step === "email" ? "email" : signup ? "firstName" : "password")?.focus();
  }, [step, signup]);

  function goTo(next) {
    moved.current = true;
    setErrors({});
    setMessage("");
    if (next === "email") setValues((current) => ({ ...current, password: "" }));
    setStep(next);
  }

  function field(name) {
    return {
      name, id: `account-${name}`, error: errors[name], value: values[name], required: true, disabled: !!pending,
      onChange: (event) => {
        const { value } = event.target;
        setValues((current) => ({ ...current, [name]: value }));
        setErrors((current) => current[name] ? { ...current, [name]: "" } : current);
        if (message) setMessage("");
      },
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy.current) return;
    const firstName = values.firstName.trim();
    const lastName = values.lastName.trim();
    const email = values.email.trim();
    if (step === "email") {
      const error = emailError(email);
      if (error) { setErrors({ email: error }); focusField(event.currentTarget, { email: error }); }
      else goTo("details");
      return;
    }
    const invalid = signup ? {
      firstName: firstName ? "" : "Enter your first name.",
      lastName: lastName ? "" : "Enter your last name.",
    } : {};
    invalid.email = emailError(email);
    invalid.password = signup ? validateNewPassword(values.password).message : values.password ? "" : "Enter your password.";
    setErrors(invalid);
    setMessage("");
    if (Object.values(invalid).some(Boolean)) {
      focusField(event.currentTarget, invalid);
      return;
    }

    busy.current = true;
    setPending("email");
    try {
      const result = await submit({ ...values, email, firstName, lastName });
      if (signup && result?.requiresConfirmation) {
        setConfirmation(email);
        writeWaiting(email);
        setValues((current) => ({ ...current, password: "" }));
      }
    } catch (error) {
      const code = error?.code;
      if (!signup && code === "email_not_confirmed") setMessage("Check your inbox for the confirmation link before signing in.");
      else if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit") setMessage("Too many attempts. Wait a moment and try again.");
      else if (signup && (code === "user_already_exists" || code === "email_exists")) setMessage("Try signing in if you already have an account.");
      else setMessage(signup ? "We couldn’t create your account. Check your connection and try again."
        : "We couldn’t sign you in. Check your email address and password, then try again.");
    } finally {
      busy.current = false;
      setPending("");
    }
  }

  async function google() {
    if (busy.current) return;
    busy.current = true;
    setMessage("");
    setPending("google");
    try {
      const { error } = await signInWithGoogle();
      if (error) throw error;
    } catch {
      setMessage("We couldn’t open Google sign-in. Try again or use your email address.");
    } finally {
      busy.current = false;
      setPending("");
    }
  }


  if (confirmation) return <ConfirmEmail email={confirmation} onChange={() => { writeWaiting(""); setConfirmation(""); goTo("email"); }} />;
  if (signup && pending === "email") return <AuthLayout title="Setting up your account"><SetupSteps label="Account setup" steps={[{ name: "Creating your account", state: "now" }, { name: "Confirm your email" }, { name: "Start studying" }]} /></AuthLayout>;

  const details = step === "details";
  return <AuthLayout title={signup ? "Create your account" : "Welcome back"}>
    {!details && <><GoogleButton pending={pending === "google"} disabled={!!pending} onClick={google} /><div className="auth-divider">or</div></>}
    <form ref={form} className="auth-form" onSubmit={handleSubmit} noValidate aria-busy={pending === "email"}>
      <FormMessage error>{message}</FormMessage>
      <FormField {...field("email")} label="Email address" type="email" autoComplete="username" autoCapitalize="none" spellCheck={false} readOnly={details}
        action={details && <button type="button" className="auth-field__action" disabled={!!pending} onClick={() => goTo("email")}>Edit<span className="ps-sr"> email address</span></button>} />
      {details && <div className="auth-form__step">
        {signup && <div className="auth-form__pair">
          <FormField {...field("firstName")} label="First name" autoComplete="given-name" />
          <FormField {...field("lastName")} label="Last name" autoComplete="family-name" />
        </div>}
        <FormField {...field("password")} label="Password" password autoComplete={signup ? "new-password" : "current-password"}
          hint={signup ? `Use at least ${MIN_PASSWORD_LENGTH} characters.` : undefined} />
      </div>}
      <button type="submit" className="auth-button" disabled={!!pending}>
        {pending === "email" ? (signup ? "Creating your account…" : "Signing in…") : !details ? "Continue" : signup ? "Create account" : "Sign in"}
      </button>
    </form>
    {signup && <p className="auth-note">By creating an account, you agree to the <Link to={routes.terms} target="_blank" rel="noopener noreferrer">Terms of service</Link> and acknowledge the <Link to={routes.privacyPolicy} target="_blank" rel="noopener noreferrer">Privacy policy</Link>.</p>}
    <p className="auth-links">
      {signup ? <span>Already have an account? <Link to={routes.login}>Sign in</Link></span>
        : <><Link to={routes.forgotPassword} state={{ email: values.email }}>Forgot password?</Link><span>New to Parset? <Link to={routes.signup}>Create an account</Link></span></>}
    </p>
  </AuthLayout>;
}
