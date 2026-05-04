import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { useAuth } from '../contexts/AuthContext';

/* ---------------------------------------------------------------------------
   Studenti-style two-column auth page.
   - Left dark panel: ink background, Fraunces headline w/ italic accent,
     editorial pull-quote, footer links.
   - Right light panel: cream background, square-cornered editorial form.
   No business logic was changed: signIn / signInWithGoogle / resetPassword
   are still wired through useAuth + the onLogin / onSwitchToSignup props.
   --------------------------------------------------------------------------- */

const GoogleGlyph = () => (
  <svg className="w-[18px] h-[18px] flex-shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const Spinner = ({ light = false }) => (
  <svg
    className="animate-spin w-4 h-4"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
    style={{ color: light ? 'var(--paper)' : 'var(--cream)' }}
  >
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
    <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

const BrandPanel = () => (
  <aside className="auth-brand" aria-hidden="false">
    <div className="auth-brand__top">
      <span className="wordmark wordmark--paper">
        Thinkly<em>tics</em>
      </span>
      <span className="eyebrow eyebrow--paper" style={{ color: 'var(--muted-soft)' }}>
        Est. Studio
      </span>
    </div>

    <div className="auth-brand__mid">
      <span className="eyebrow" style={{ color: 'var(--muted-soft)' }}>
        SAT analytics, by the page
      </span>
      <h2>
        A quieter way to <em>study</em>,<br />
        a sharper way to <em>improve</em>.
      </h2>
      <p>
        Log in to continue tracking your score progression, practice
        history, and the small habits that move the line.
      </p>
    </div>

    <div className="auth-brand__quote">
      <blockquote>
        “It felt less like an app and more like a <em>study journal</em> that
        finally understood what I was missing.”
      </blockquote>
      <cite>Aisha K. — 1540, Class of 2026</cite>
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

const LoginPage = ({ onLogin, onSwitchToSignup }) => {
  const { signInWithGoogle, resetPassword } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');

  const isEmailValid = (email) =>
    email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const validate = () => {
    const errs = {};
    if (!formData.email) errs.email = 'Email is required';
    else if (!isEmailValid(formData.email)) errs.email = 'Please enter a valid email address';
    if (!formData.password) errs.password = 'Password is required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (loginError) setLoginError('');
  };

  const handleForgotPasswordToggle = () => {
    setShowForgotPassword((prev) => !prev);
    setResetError('');
    setResetSuccess('');
    if (!showForgotPassword && formData.email && !resetEmail) {
      setResetEmail(formData.email);
    }
  };

  const handleForgotPasswordSubmit = async (e) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    if (!resetEmail) { setResetError('Email is required to reset your password.'); return; }
    if (!isEmailValid(resetEmail)) { setResetError('Please enter a valid email address.'); return; }
    setResetLoading(true);
    try {
      const { error } = await resetPassword(resetEmail);
      if (error) {
        let message = error.message || 'Could not send reset email. Please try again.';
        if (message.includes('Unable to validate email address')) {
          message = 'Please enter a valid email address.';
        }
        setResetError(message);
      } else {
        setResetSuccess(
          'If an account exists for this email, a password reset link has been sent. Please check your inbox.'
        );
      }
    } catch {
      setResetError('Could not send reset email. Please try again.');
    } finally {
      setResetLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setLoginError('');
    try {
      await onLogin(formData);
    } catch (error) {
      setLoginError(
        error.message || 'Login failed. Please check your credentials and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setLoginError('');
    try {
      const { error } = await signInWithGoogle();
      if (error) setLoginError(error.message || 'Google sign in failed. Please try again.');
    } catch {
      setLoginError('Google sign in failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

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
            onClick={() => navigate(routes.home)}
            className="btn-ghost btn-sm"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </button>
        </div>

        <div className="auth-form__body">
          <div className="auth-form__inner">
            <span className="eyebrow">Welcome back</span>
            <h1>
              Pick up <em>where</em><br />you left off.
            </h1>
            <p>
              Log in to continue tracking your score improvements,
              practice performance, and personalized study insights.
            </p>

            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div>
                <label htmlFor="login-email" className="field-label">Email</label>
                <input
                  id="login-email"
                  type="email"
                  placeholder="you@example.com"
                  className={`input ${errors.email ? 'input--error' : ''}`}
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value && !isEmailValid(e.target.value)) {
                      setErrors((prev) => ({ ...prev, email: 'Please enter a valid email address' }));
                    }
                  }}
                  autoComplete="email"
                />
                {errors.email && <p className="field-error">{errors.email}</p>}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <label htmlFor="login-password" className="field-label">Password</label>
                  <button
                    type="button"
                    onClick={handleForgotPasswordToggle}
                    style={{ background: 'transparent', border: 0, cursor: 'pointer', font: 'inherit', fontSize: 12, color: 'var(--accent)', textDecoration: 'underline', textUnderlineOffset: 3 }}
                  >
                    Forgot password?
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    className={`input ${errors.password ? 'input--error' : ''}`}
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    autoComplete="current-password"
                    style={{ paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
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
                {errors.password && <p className="field-error">{errors.password}</p>}
              </div>

              {loginError && (
                <div role="alert" style={{
                  border: '1px solid var(--accent)',
                  background: 'rgba(177,86,31,0.06)',
                  padding: '12px 14px',
                  fontSize: 13,
                  color: 'var(--ink)',
                }}>
                  {loginError}
                </div>
              )}

              {showForgotPassword && (
                <div style={{
                  border: '1px solid var(--line)',
                  background: 'var(--paper)',
                  padding: 18,
                }}>
                  <span className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>Reset password</span>
                  <p style={{ margin: '0 0 14px', color: 'var(--muted)', fontSize: 13.5 }}>
                    Enter the email linked to your account and we&apos;ll send you a reset link.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <input
                      type="email"
                      className={`input ${resetError ? 'input--error' : ''}`}
                      placeholder="you@example.com"
                      value={resetEmail}
                      onChange={(e) => {
                        setResetEmail(e.target.value);
                        if (resetError) setResetError('');
                        if (resetSuccess) setResetSuccess('');
                      }}
                      autoComplete="email"
                    />
                    {resetError && <p className="field-error">{resetError}</p>}
                    {resetSuccess && (
                      <p style={{ fontSize: 12.5, color: '#2f7a3a', margin: 0 }}>{resetSuccess}</p>
                    )}
                    <button
                      type="button"
                      onClick={handleForgotPasswordSubmit}
                      disabled={resetLoading}
                      className="btn btn-sm"
                      style={{ alignSelf: 'flex-start' }}
                    >
                      {resetLoading ? (<><Spinner /> Sending…</>) : 'Send reset link'}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="btn btn-lg"
                style={{ width: '100%', marginTop: 4 }}
              >
                {loading ? (<><Spinner /> Signing in…</>) : 'Sign in'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '6px 0' }}>
                <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
                <span className="eyebrow">or</span>
                <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="btn-ghost btn-lg"
                style={{ width: '100%' }}
              >
                {googleLoading ? (<><Spinner light /> Signing in with Google…</>) : (<><GoogleGlyph /> Continue with Google</>)}
              </button>

              <p style={{ margin: '6px 0 0', fontSize: 11.5, color: 'var(--muted)', textAlign: 'center', lineHeight: 1.6 }}>
                By signing in you agree to our{' '}
                <Link to={routes.terms} style={{ color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Terms</Link>{' '}
                and{' '}
                <Link to={routes.privacyPolicy} style={{ color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Privacy Policy</Link>.
              </p>
            </form>
          </div>
        </div>

        <div className="auth-form__bottom">
          <span>New to Thinklytics?</span>
          <button
            type="button"
            onClick={onSwitchToSignup}
            className="btn-ghost btn-sm"
          >
            Create an account
          </button>
        </div>
      </section>
    </div>
  );
};

export default LoginPage;

