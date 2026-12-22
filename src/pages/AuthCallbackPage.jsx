import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { routes } from "../app/routes";
import { supabase } from "../lib/supabaseClient";
import { syncProviderProfile } from "../lib/syncProviderProfile";
import { AuthLayout, FormMessage } from "../publicSite/AuthLayout";

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { search, hash } = useLocation();
  const [state, setState] = useState("checking");

  useEffect(() => {
    const params = new URLSearchParams(search);
    const fragment = new URLSearchParams(hash.slice(1));
    const code = params.get("code");
    let active = true;
    let redirect;

    async function finish() {
      try {
        if ([params, fragment].some((part) => part.has("error") || part.has("error_code"))) {
          setState("error");
          return;
        }
        const initial = await supabase.auth.getSession();
        let user = initial.data?.session?.user;
        if (!user && code) {
          const exchange = await supabase.auth.exchangeCodeForSession(code);
          user = exchange.data?.user;
          if (!user) {
            const retry = await supabase.auth.getSession();
            user = retry.data?.session?.user;
          }
        }
        if (!active) return;
        if (!user) {
          setState("error");
          return;
        }
        await syncProviderProfile(user);
        if (!active) return;
        setState("complete");
        redirect = setTimeout(() => navigate(routes.selector, { replace: true }), 750);
      } catch {
        if (active) setState("error");
      }
    }

    void finish();
    return () => { active = false; clearTimeout(redirect); };
  }, [search, hash, navigate]);

  if (state === "error") return <AuthLayout title="We couldn’t complete sign-in"
    description="The link may be expired or the sign-in request may have been canceled.">
    <div className="auth-actions">
      <Link className="auth-button" to={routes.login}>Return to sign in</Link>
      <Link className="auth-button auth-button--outline" to={routes.help}>Get help</Link>
    </div>
  </AuthLayout>;
  return <AuthLayout title={state === "complete" ? "You’re signed in" : "Finishing sign-in"}>
    <FormMessage>{state === "complete" ? "Opening your Question Bank…" : "Checking your sign-in link…"}</FormMessage>
    {state === "complete" && <div className="auth-actions"><Link className="auth-button" to={routes.selector} replace>Open Question Bank</Link></div>}
  </AuthLayout>;
}
