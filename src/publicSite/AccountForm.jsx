import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { routes } from "../app/routes";
import { useAuth } from "../contexts/AuthContext";
import { MIN_PASSWORD_LENGTH, validateNewPassword } from "../lib/passwordValidation";
import { AuthLayout, emailError, focusField, FormField, FormMessage, GoogleButton } from "./AuthLayout";

export default function AccountForm({ signup = false, submit }) {
  const { signInWithGoogle } = useAuth();
  const [values, setValues] = useState({ firstName: "", lastName: "", email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState("");
  const [confirmation, setConfirmation] = useState("");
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


  if (confirmation) return <AuthLayout title="Check your email" description="Follow the confirmation link to finish creating your account."
    >
    <FormMessage>{confirmation}</FormMessage>
    <div className="auth-actions">
      <Link className="auth-button" to={routes.login}>Go to sign in</Link>
      <button type="button" className="auth-button auth-button--outline" onClick={() => { setConfirmation(""); goTo("email"); }}>Use a different email</button>
    </div>
    <p className="auth-links">Check your spam folder if the email hasn’t arrived. <Link to={routes.contact}>Contact support</Link></p>
  </AuthLayout>;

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
