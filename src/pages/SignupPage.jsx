import React, { useState, useEffect } from 'react';
import { Eye, EyeOff, ArrowLeft, CheckCircle, Mail } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { routes } from '../app/routes';
import { useAuth } from '../contexts/AuthContext';
import { validateNewPassword } from '../lib/passwordValidation';

/* ---------------------------------------------------------------------------
   Studenti-style two-column signup. Mirrors LoginPage layout.
   Behavior preserved: onSignup / signInWithGoogle / email-confirmation flow.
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
  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24" aria-hidden="true"
       style={{ color: light ? 'var(--paper)' : 'var(--cream)' }}>
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
    <path className="opacity-90" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

const BrandPanel = () => (
  <aside className="auth-brand">
    <div className="auth-brand__top">
      <span className="wordmark wordmark--paper">Thinkly<em>tics</em></span>
      <span className="eyebrow" style={{ color: 'var(--muted-soft)' }}>Est. Studio</span>
    </div>

    <div className="auth-brand__mid">
      <span className="eyebrow" style={{ color: 'var(--muted-soft)' }}>For students who study with intent</span>
      <h2>
        Begin a <em>quieter</em><br />way to study.
      </h2>
      <p>
        A study journal disguised as an analytics platform. Track every
        mistake, every retake, every score — and see exactly which habits
        are moving the needle.
      </p>
    </div>

    <div className="auth-brand__quote">
      <blockquote>
        “The first product that made <em>practice tests</em> feel like
        actual research instead of homework.”
      </blockquote>
      <cite>Marcus T. — 1510, Class of 2026</cite>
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

const SignupPage = ({ onSignup, onSwitchToLogin, onBack }) => {
  const { signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    document.documentElement.classList.remove('dark');
  }, []);

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [emailSent, setEmailSent] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const isEmailValid = (email) => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const validate = () => {
    const errs = {};
    if (!formData.firstName) errs.firstName = 'First name is required';
    if (!formData.lastName) errs.lastName = 'Last name is required';
    if (!formData.email) errs.email = 'Email is required';
    else if (!isEmailValid(formData.email)) errs.email = 'Please enter a valid email address';
    if (!formData.password) {
      errs.password = 'Password is required';
    } else {
      const result = validateNewPassword(formData.password);
      if (!result.valid) errs.password = result.message;
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (signupError) setSignupError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);
    setSignupError('');
    try {
      const result = await onSignup(formData);
      if (result && result.success) {
        setUserEmail(formData.email);
        setEmailSent(true);
      }
    } catch (error) {
      if (error.message && error.message.includes('confirmation link')) {
        setUserEmail(formData.email);
        setEmailSent(true);
      } else {
        setSignupError(error.message || 'Signup failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    setSignupError('');
    try {
      const { error } = await signInWithGoogle();
      if (error) setSignupError(error.message || 'Google sign up failed. Please try again.');
    } catch {
      setSignupError('Google sign up failed. Please try again.');
    } finally {
      setGoogleLoading(false);
    }
  };

  if (emailSent) {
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
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to home
            </button>
          </div>

          <div className="auth-form__body">
            <div className="auth-form__inner">
              <span className="eyebrow">Almost there</span>
              <h1>Check your <em>email</em>.</h1>
              <p>
                We sent a confirmation link to the address below. Click it to
                finish creating your account.
              </p>

              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                border: '1px solid var(--line)', background: 'var(--paper)',
                padding: '14px 16px', marginBottom: 20,
              }}>
                <Mail className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <span style={{ fontSize: 14, color: 'var(--ink)', wordBreak: 'break-all' }}>
                  {userEmail}
                </span>
              </div>

              <div className="card card--cream" style={{ padding: 20, marginBottom: 24 }}>
                <span className="eyebrow" style={{ display: 'block', marginBottom: 10 }}>Next steps</span>
                <ol style={{ margin: 0, paddingLeft: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {[
                    'Check your inbox (and spam folder).',
                    'Click the confirmation link inside the email.',
                    'Return here to sign in to your account.',
                  ].map((step, i) => (
                    <li key={i} style={{ display: 'flex', gap: 12, fontSize: 13.5, color: 'var(--ink-soft)' }}>
                      <span style={{ font: 'inherit', fontFamily: 'var(--font-display)', fontStyle: 'italic', color: 'var(--accent)', minWidth: 18 }}>
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button onClick={onSwitchToLogin} className="btn btn-lg" style={{ width: '100%' }}>
                  Go to sign in
                </button>
                <button
                  onClick={() => { setEmailSent(false); setSignupError(''); setErrors({}); }}
                  className="btn-ghost btn-lg"
                  style={{ width: '100%' }}
                >
                  Try a different email
                </button>
              </div>

              <p style={{ marginTop: 18, fontSize: 12, color: 'var(--muted)', textAlign: 'center' }}>
                Didn&apos;t receive the email? Check spam or contact{' '}
                <Link to={routes.contact} style={{ color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>support</Link>.
              </p>
            </div>
          </div>
        </section>
      </div>
    );
  }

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
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to home
          </button>
        </div>

        <div className="auth-form__body">
          <div className="auth-form__inner">
            <span className="eyebrow">Create account</span>
            <h1>Begin your <em>study</em> log.</h1>
            <p>
              Track every section, every mistake, every retake. We&apos;ll
              do the math — you focus on the practice.
            </p>

            <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label htmlFor="signup-fn" className="field-label">First name</label>
                  <input
                    id="signup-fn"
                    type="text"
                    placeholder="Jane"
                    className={`input ${errors.firstName ? 'input--error' : ''}`}
                    value={formData.firstName}
                    onChange={(e) => handleInputChange('firstName', e.target.value)}
                    autoComplete="given-name"
                  />
                  {errors.firstName && <p className="field-error">{errors.firstName}</p>}
                </div>
                <div>
                  <label htmlFor="signup-ln" className="field-label">Last name</label>
                  <input
                    id="signup-ln"
                    type="text"
                    placeholder="Smith"
                    className={`input ${errors.lastName ? 'input--error' : ''}`}
                    value={formData.lastName}
                    onChange={(e) => handleInputChange('lastName', e.target.value)}
                    autoComplete="family-name"
                  />
                  {errors.lastName && <p className="field-error">{errors.lastName}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="signup-email" className="field-label">Email</label>
                <input
                  id="signup-email"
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
                <label htmlFor="signup-pw" className="field-label">Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="signup-pw"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a strong password"
                    className={`input ${errors.password ? 'input--error' : ''}`}
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    autoComplete="new-password"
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

              {signupError && (
                <div role="alert" style={{
                  border: '1px solid var(--accent)',
                  background: 'rgba(177,86,31,0.06)',
                  padding: '12px 14px', fontSize: 13, color: 'var(--ink)',
                }}>
                  {signupError}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="btn btn-lg"
                style={{ width: '100%', marginTop: 4 }}
              >
                {loading ? (<><Spinner /> Creating account…</>) : 'Create account'}
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '6px 0' }}>
                <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
                <span className="eyebrow">or</span>
                <span style={{ flex: 1, height: 1, background: 'var(--line)' }} />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignup}
                disabled={loading || googleLoading}
                className="btn-ghost btn-lg"
                style={{ width: '100%' }}
              >
                {googleLoading ? (<><Spinner light /> Signing up with Google…</>) : (<><GoogleGlyph /> Continue with Google</>)}
              </button>

              <p style={{ margin: '6px 0 0', fontSize: 11.5, color: 'var(--muted)', textAlign: 'center', lineHeight: 1.6 }}>
                By creating an account you agree to our{' '}
                <Link to={routes.terms} style={{ color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Terms</Link>{' '}
                and{' '}
                <Link to={routes.privacyPolicy} style={{ color: 'var(--ink)', textDecoration: 'underline', textUnderlineOffset: 3 }}>Privacy Policy</Link>.
              </p>
            </form>
          </div>
        </div>

        <div className="auth-form__bottom">
          <span>Already have an account?</span>
          <button type="button" onClick={onSwitchToLogin} className="btn-ghost btn-sm">
            Log in
          </button>
        </div>
      </section>
    </div>
  );
};

export default SignupPage;

