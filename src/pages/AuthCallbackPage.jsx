import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { clearReturnTo, returnTo } from "../app/returnTo";
import { routes } from "../app/routes";
import { loadStudy, savePreferences, studySnapshot } from "../features/study/studyStore";
import { supabase } from "../lib/supabaseClient";
import { syncProviderProfile } from "../lib/syncProviderProfile";
import { AuthLayout, FormMessage } from "../publicSite/AuthLayout";
import SetupSteps from "../publicSite/SetupSteps";

const STEPS = ["Checking your sign-in", "Setting up your profile", "Getting your study space ready"];

export default function AuthCallbackPage() {
  const navigate = useNavigate();
  const { search, hash } = useLocation();
  const [failed, setFailed] = useState(false);
  const [step, setStep] = useState(0);
  const [isNew, setIsNew] = useState(false);
  const target = useRef(null);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const fragment = new URLSearchParams(hash.slice(1));
    const code = params.get("code");
    let active = true;

    async function finish() {
      try {
        if ([params, fragment].some((part) => part.has("error") || part.has("error_code"))) {
          setFailed(true);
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
          setFailed(true);
          return;
        }
        target.current ??= returnTo();
        const fresh = Date.now() - new Date(user.created_at ?? 0).getTime() < 864e5;
        setIsNew(fresh);
        setStep(1);
        // Neither step below may keep someone out of their account. Both run again later if they fail here.
        await syncProviderProfile(user).catch(() => {});
        if (!active) return;
        if (fresh) {
          setStep(2);
          await loadStudy(user.id).catch(() => {});
          const study = studySnapshot();
          if (study.status === "ready" && !study.saved) await savePreferences(user.id, {}).catch(() => {});
          if (!active) return;
          setStep(3);
        }
        clearReturnTo();
        navigate(target.current, { replace: true });
      } catch {
        if (active) setFailed(true);
      }
    }

    void finish();
    return () => { active = false; };
  }, [search, hash, navigate]);

  if (failed) return <AuthLayout title="We couldn’t complete sign-in"
    description="The link may have expired, or the request was canceled. If you opened it on a different device, your email may already be confirmed, so try signing in.">
    <div className="auth-actions">
      <Link className="auth-button" to={routes.login}>Return to sign in</Link>
      <Link className="auth-button auth-button--outline" to={routes.help}>Get help</Link>
    </div>
  </AuthLayout>;
  if (!isNew) return <AuthLayout title="Finishing sign-in"><FormMessage>{step ? "Opening your account…" : "Checking your sign-in link…"}</FormMessage></AuthLayout>;
  return <AuthLayout title="Setting up your account">
    <SetupSteps label="Account setup" steps={STEPS.map((name, index) => ({ name, state: index < step ? "done" : index === step ? "now" : undefined }))} />
    <div className="auth-actions"><Link className="auth-button auth-button--outline" to={routes.today} replace>Open Home now</Link></div>
  </AuthLayout>;
}
