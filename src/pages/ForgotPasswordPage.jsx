import React, { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { routes } from "../app/routes";
import { useAuth } from "../contexts/AuthContext";
import { AuthLayout, emailError, focusField, FormField, FormMessage } from "../publicSite/AuthLayout";

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth();
  const { state } = useLocation();
  const [email, setEmail] = useState(typeof state?.email === "string" ? state.email : "");
  const [invalid, setInvalid] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const busy = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (busy.current) return;
    const error = emailError(email);
    setInvalid(error);
    setMessage("");
    if (error) {
      focusField(event.currentTarget, { email: error });
      return;
    }
    busy.current = true;
    setPending(true);
    try {
      const result = await resetPassword(email.trim());
      const code = result.error?.code;
      if (!result.error || code === "user_not_found" || code === "email_not_confirmed") setSent(true);
      else setMessage("We couldn’t process the request. Wait a moment and try again.");
    } catch {
      setMessage("We couldn’t process the request. Check your connection and try again.");
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return <AuthLayout title="Reset your password" description={sent ? undefined : "Enter the email address you use for Pesco."}>
    {sent ? <FormMessage>If the address is eligible, a reset link will arrive by email. Check your inbox and spam folder.</FormMessage>
      : <form className="ps-auth-form" onSubmit={submit} noValidate aria-busy={pending}>
        <FormMessage error>{message}</FormMessage>
        <FormField id="recovery-email" name="email" type="email" label="Email address" value={email} error={invalid}
          required disabled={pending} autoComplete="username" autoCapitalize="none" onChange={(event) => {
            setEmail(event.target.value); setInvalid(""); setMessage("");
          }} />
        <button className="ps-button" type="submit" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</button>
      </form>}
    <p className="ps-auth-switch"><Link to={routes.login}>Return to sign in</Link></p>
  </AuthLayout>;
}
