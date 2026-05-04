import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, ArrowLeft, AlertCircle, CheckCircle } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { supabase } from '../lib/supabaseClient';
import NewtonsCradle from '../components/ui/NewtonsCradle';
import { validatePasswordAndConfirm, MIN_PASSWORD_LENGTH } from '../lib/passwordValidation';

/* ---------------------------------------------------------------------------
   Studenti-style password reset page. Same behavior, redesigned shell.
   --------------------------------------------------------------------------- */

const Spinner = () => (
  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24" aria-hidden="true"
       style={{ color: 'var(--cream)' }}>
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
    <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

const BrandPanel = () => (
  <aside className="auth-brand">
    <div className="auth-brand__top">
      <span className="wordmark wordmark--paper">Thinkly<em>tics</em></span>
      <span className="eyebrow" style={{ color: 'var(--muted-soft)' }}>Account · Security</span>
    </div>

    <div className="auth-brand__mid">
      <span className="eyebrow" style={{ color: 'var(--muted-soft)' }}>Quietly secure</span>
      <h2>
        A new <em>key</em>,<br />
        the same study<br />journal.
      </h2>
      <p>
        Choose a new password to keep your SAT analytics and practice
        history private. Once it&apos;s set you&apos;ll be back to your
        dashboard in a click.
      </p>
    </div>

    <div className="auth-brand__quote">
      <blockquote>
        “Knowing my data was safe made it easy to come back and focus on
        actually <em>improving my score</em>.”
      </blockquote>
      <cite>Jordan M. — 1500, Class of 2025</cite>
    </div>

    <div className="auth-brand__footer">
      <Link to={routes.about} target="_blank" rel="noopener noreferrer" title="Opens in a new tab">
        About
      </Link>
      <Link to={routes.privacyPolicy} target="_blank" rel="noopener noreferrer" title="Opens in a new tab">
        Privacy
      </Link>
      <Link to={routes.terms} target="_blank" rel="noopener noreferrer" title="Opens in a new tab">
        Terms
      </Link>
    </div>
  </aside>
);

const ResetPasswordPage = () => {
  const navigate = useNavigate();
  const [status, setStatus] = useState('checking'); // checking | ready | submitting | success | error
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  useEffect(() => {
    const verifyRecoverySession = async () => {
      try {
        const { data, error: sessionError } = await supabase.auth.getSession();
        if (sessionError) { setError('Unable to validate reset link. Please try again.'); setStatus('error'); return; }
        const session = data?.session;
        if (!session) {
          setError('This reset link is invalid or has expired. Please request a new password reset email.');
          setStatus('error'); return;
        }
        setStatus('ready');
      } catch {
        setError('Unable to validate reset link. Please try again.');
        setStatus('error');
      }
    };
    void verifyRecoverySession();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status !== 'ready') return;

    const validation = validatePasswordAndConfirm(password, confirmPassword);
    if (!validation.valid) {
      setError(validation.message);
      setStatus('ready');
      return;
    }

    setStatus('submitting');
    setError('');

    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        let message = updateError.message || 'Failed to update password. Please try again.';
        if (message.includes('Password should be at least')) {
          message = `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.`;
        }
        setError(message);
        setStatus('ready');
        return;
      }
      setStatus('success');
    } catch {
      setError('Failed to update password. Please try again.');
      setStatus('ready');
    }
  };

  if (status === 'checking') {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--cream)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <NewtonsCradle size="lg" text="Validating reset link..." />
      </div>
    );
  }

  const showForm = status === 'ready' || status === 'submitting';

  return (
    <div className="auth-grid">
      <BrandPanel />

      <section className="auth-form">
        <div className="auth-form__top">
          <span className="wordmark" aria-hidden="true" style={{ visibility: 'hidden' }}>
            Thinkly<em>tics</em>
          </span>
          <button
            type="button"
            onClick={() => navigate(routes.login)}
            className="btn-ghost btn-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to login
          </button>
        </div>

        <div className="auth-form__body">
          <div className="auth-form__inner">
            {showForm && (
              <>
                <span className="eyebrow">Account · Security</span>
                <h1>Set a <em>new</em> password.</h1>
                <p>
                  Choose something strong to keep your Thinklytics account
                  safe. You&apos;ll use this to sign in going forward.
                </p>
              </>
            )}

            {status === 'error' && !showForm && (
              <>
                <span className="eyebrow">Reset link</span>
                <h1>Link <em>invalid</em>.</h1>
                <p>
                  {error ||
                    'This reset link is invalid or has expired. Request a new reset email from the login page and try again.'}
                </p>
              </>
            )}

            {status === 'success' && (
              <>
                <span className="eyebrow">All set</span>
                <h1>Password <em>updated</em>.</h1>
                <p>
                  Your password has been updated. You can now sign in with
                  your new password.
                </p>
              </>
            )}

            {showForm && (
              <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
                {error && (
                  <div role="alert" style={{
                    border: '1px solid var(--accent)',
                    background: 'rgba(177,86,31,0.06)',
                    padding: '12px 14px', fontSize: 13, color: 'var(--ink)',
                    display: 'flex', gap: 10, alignItems: 'flex-start',
                  }}>
                    <AlertCircle className="w-4 h-4" style={{ marginTop: 2, color: 'var(--accent)', flexShrink: 0 }} />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="rp-pw" className="field-label">New password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="rp-pw"
                      type={showPassword ? 'text' : 'password'}
                      className="input"
                      placeholder="Create a strong password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      disabled={status === 'submitting'}
                      style={{ paddingRight: 44 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      tabIndex={-1}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                        background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--muted)',
                        padding: 4, display: 'inline-flex',
                      }}
                    >
                      {showPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                    </button>
                  </div>
                  <p className="field-help">Must be at least {MIN_PASSWORD_LENGTH} characters.</p>
                </div>

                <div>
                  <label htmlFor="rp-pw2" className="field-label">Confirm new password</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="rp-pw2"
                      type={showConfirmPassword ? 'text' : 'password'}
                      className="input"
                      placeholder="Re-enter your new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      disabled={status === 'submitting'}
                      style={{ paddingRight: 44 }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((p) => !p)}
                      tabIndex={-1}
                      aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      style={{
                        position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                        background: 'transparent', border: 0, cursor: 'pointer', color: 'var(--muted)',
                        padding: 4, display: 'inline-flex',
                      }}
                    >
                      {showConfirmPassword ? <EyeOff className="w-[18px] h-[18px]" /> : <Eye className="w-[18px] h-[18px]" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className="btn btn-lg"
                  style={{ width: '100%', marginTop: 4 }}
                >
                  {status === 'submitting' ? (<><Spinner /> Updating password…</>) : 'Update password'}
                </button>
              </form>
            )}

            {status === 'error' && !showForm && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
                <button type="button" onClick={() => navigate(routes.login)} className="btn btn-lg" style={{ width: '100%' }}>
                  Back to login
                </button>
              </div>
            )}

            {status === 'success' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
                <div style={{
                  border: '1px solid var(--line)',
                  background: 'var(--paper)',
                  padding: '14px 16px',
                  display: 'flex', gap: 12, alignItems: 'flex-start',
                }}>
                  <CheckCircle className="w-4 h-4" style={{ marginTop: 2, color: '#2f7a3a', flexShrink: 0 }} />
                  <div style={{ fontSize: 13, color: 'var(--ink)' }}>
                    <strong style={{ display: 'block', marginBottom: 2 }}>All set.</strong>
                    For security, avoid reusing passwords from other sites.
                  </div>
                </div>
                <button type="button" onClick={() => navigate(routes.login)} className="btn btn-lg" style={{ width: '100%' }}>
                  Go to login
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="auth-form__bottom">
          <span>Remember your password?</span>
          <button type="button" onClick={() => navigate(routes.login)} className="btn-ghost btn-sm">
            Sign in
          </button>
        </div>
      </section>
    </div>
  );
};

export default ResetPasswordPage;

