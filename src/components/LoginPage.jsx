import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const GoogleIcon = () => (
  <svg className="w-[18px] h-[18px] flex-shrink-0" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

const Spinner = () => (
  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
  </svg>
);

const FieldError = ({ message }) => (
  <p className="mt-1.5 text-[13px] text-red-500 font-medium leading-tight">{message}</p>
);

const CheckIcon = () => (
  <svg className="w-2.5 h-2.5 text-blue-400" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="1.5,6 4.5,9 10.5,3" />
  </svg>
);

const BrandPanel = () => (
  <div className="hidden lg:flex w-[460px] xl:w-[520px] flex-col bg-[#0c1120] p-12 relative overflow-hidden flex-shrink-0">
    {/* Subtle dot-grid texture */}
    <div
      className="absolute inset-0 pointer-events-none"
      style={{
        backgroundImage: 'radial-gradient(circle, rgba(255,255,255,0.045) 1px, transparent 1px)',
        backgroundSize: '26px 26px',
      }}
    />
    {/* Top accent line */}
    <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-blue-500/50 to-transparent" />
    {/* Right edge separator */}
    <div className="absolute top-0 right-0 bottom-0 w-px bg-gradient-to-b from-white/5 via-white/10 to-white/5" />

    {/* Logo */}
    <div className="relative z-10 mb-auto">
      <img src="/NEWLOGO.png" alt="Thinklytics" className="h-8 w-auto brightness-0 invert opacity-85" />
    </div>

    {/* Central content */}
    <div className="relative z-10 my-auto py-10">
      <p className="text-blue-400 text-[11px] font-semibold tracking-[0.2em] uppercase mb-5">
        SAT Analytics Platform
      </p>
      <h2 className="text-white text-[30px] xl:text-[34px] font-bold leading-[1.22] mb-5 tracking-tight">
        Your SAT progress,<br />always within reach.
      </h2>
      <p className="text-slate-400 text-[14.5px] leading-relaxed mb-10">
        Log in to continue tracking your score improvements,
        practice performance, and personalized study insights.
      </p>

      <div className="space-y-3.5">
        {[
          'Detailed score analytics by section',
          'Practice test history and trends',
          'Personalized performance insights',
        ].map((feature) => (
          <div key={feature} className="flex items-center gap-3">
            <div className="w-5 h-5 rounded-full bg-blue-500/15 border border-blue-500/35 flex items-center justify-center flex-shrink-0">
              <CheckIcon />
            </div>
            <span className="text-slate-300 text-[13.5px]">{feature}</span>
          </div>
        ))}
      </div>

      {/* Score chart card */}
      <div className="mt-10 rounded-2xl border border-white/[0.07] bg-white/[0.04] p-5">
        <div className="flex items-center justify-between mb-1">
          <span className="text-slate-400 text-[11.5px] font-medium">Score progression</span>
          <span className="text-emerald-400 text-[11.5px] font-semibold">↑ 180 pts</span>
        </div>
        <div className="text-white text-2xl font-bold tracking-tight mb-4">1520</div>
        <div className="flex items-end gap-[3px] h-12">
          {[32, 40, 48, 44, 56, 65, 72, 80, 90, 100].map((h, i) => (
            <motion.div
              key={i}
              className="flex-1 rounded-[3px]"
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ duration: 0.5, delay: 0.15 + i * 0.04, ease: [0.22, 1, 0.36, 1] }}
              style={{
                transformOrigin: 'bottom',
                height: `${h}%`,
                background:
                  i === 9
                    ? 'linear-gradient(180deg, #60a5fa 0%, #1d4ed8 100%)'
                    : `rgba(59,130,246,${0.10 + i * 0.04})`,
              }}
            />
          ))}
        </div>
        <div className="flex justify-between mt-3">
          <span className="text-slate-600 text-[11px]">10 weeks ago</span>
          <span className="text-blue-400 text-[11px] font-medium">This week</span>
        </div>
      </div>
    </div>

    {/* Testimonial */}
    <div className="relative z-10 pt-7 border-t border-white/[0.07]">
      <p className="text-slate-400 text-[13.5px] leading-relaxed mb-4 italic">
        "Thinklytics gave me exactly what I needed when I was losing points."
      </p>
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-full bg-slate-500 flex items-center justify-center flex-shrink-0 border border-white/10">
          <span className="text-white text-[11px] font-bold tracking-wide">AK</span>
        </div>
        <div>
          <p className="text-white text-xs font-semibold leading-tight">Aisha K.</p>
          <p className="text-slate-500 text-[11px]">Scored 1540 · SAT Class of 2025</p>
        </div>
      </div>
    </div>
  </div>
);

const LoginPage = ({ onLogin, onSwitchToSignup }) => {
  const { signInWithGoogle } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const wasDark = document.documentElement.classList.contains('dark');
    if (wasDark) document.documentElement.classList.remove('dark');
    return () => {
      if (wasDark) document.documentElement.classList.add('dark');
    };
  }, []);

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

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

  const fieldClass = (hasError) =>
    [
      'w-full h-12 rounded-xl border px-4 text-[15px] text-gray-900 placeholder-gray-400 outline-none transition-all duration-150',
      hasError
        ? 'border-red-400 ring-2 ring-red-400/15 bg-red-50/40'
        : 'bg-gray-50/70 border-gray-200 hover:border-gray-300 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:bg-white',
    ].join(' ');

  return (
    <div className="min-h-screen flex">
      <BrandPanel />

      {/* ── Right panel ── */}
      <div className="flex-1 flex flex-col bg-white min-h-screen">
        {/* Minimal auth header */}
        <header className="flex items-center justify-between px-8 py-5 flex-shrink-0">
          <img src="/NEWLOGO.png" alt="Thinklytics" className="h-7 w-auto lg:hidden" />
          <div className="hidden lg:block" />
          <button
            onClick={() => navigate('/home')}
            className="flex items-center gap-1.5 text-[13px] text-gray-400 hover:text-gray-600 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </button>
        </header>

        {/* Form area */}
        <main className="flex-1 flex items-center justify-center px-8 pb-10">
          <div className="w-full max-w-[400px]">
            {/* Heading */}
            <div className="mb-8">
              <h1 className="text-gray-900 text-[26px] font-bold leading-tight tracking-tight mb-2">
                Welcome back
              </h1>
              <p className="text-gray-500 text-[14.5px] leading-relaxed">
                Log in to continue to your SAT dashboard and performance insights.
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-5">
              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Email address
                </label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  className={fieldClass(
                    errors.email || (formData.email && !isEmailValid(formData.email))
                  )}
                  value={formData.email}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  onBlur={(e) => {
                    if (e.target.value && !isEmailValid(e.target.value)) {
                      setErrors((prev) => ({
                        ...prev,
                        email: 'Please enter a valid email address',
                      }));
                    }
                  }}
                  autoComplete="email"
                />
                {errors.email && <FieldError message={errors.email} />}
              </div>

              {/* Password */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter your password"
                    className={fieldClass(errors.password) + ' pr-11'}
                    value={formData.password}
                    onChange={(e) => handleInputChange('password', e.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    {showPassword ? (
                      <EyeOff className="w-[18px] h-[18px]" />
                    ) : (
                      <Eye className="w-[18px] h-[18px]" />
                    )}
                  </button>
                </div>
                {errors.password && <FieldError message={errors.password} />}
              </div>

              {/* Auth error banner */}
              {loginError && (
                <div className="flex items-start gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200/70">
                  <svg
                    className="w-4 h-4 text-red-500 mt-0.5 flex-shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <p className="text-[13px] text-red-700 leading-relaxed">{loginError}</p>
                </div>
              )}

              {/* Primary button */}
              <button
                type="submit"
                disabled={loading || googleLoading}
                className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold text-[15px] tracking-[-0.01em] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-sm hover:shadow-md"
              >
                {loading ? (
                  <>
                    <Spinner />
                    Signing in…
                  </>
                ) : (
                  'Sign in'
                )}
              </button>

              {/* Divider */}
              <div className="flex items-center gap-3 py-0.5">
                <div className="flex-1 h-px bg-gray-200" />
                <span className="text-[12.5px] text-gray-400 font-medium">or</span>
                <div className="flex-1 h-px bg-gray-200" />
              </div>

              {/* Google button */}
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading || googleLoading}
                className="w-full h-12 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 active:bg-gray-100 text-gray-700 font-medium text-[14.5px] flex items-center justify-center gap-2.5 transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed shadow-sm hover:shadow-md hover:border-gray-300"
              >
                {googleLoading ? (
                  <>
                    <Spinner />
                    Signing in with Google…
                  </>
                ) : (
                  <>
                    <GoogleIcon />
                    Continue with Google
                  </>
                )}
              </button>

              {/* Legal */}
              <p className="text-center text-[11.5px] text-gray-400 leading-relaxed pt-1">
                By signing in you agree to our{' '}
                <a
                  href="#"
                  className="text-gray-500 hover:text-gray-700 underline underline-offset-2 transition-colors"
                >
                  Terms of Service
                </a>{' '}
                and{' '}
                <a
                  href="#"
                  className="text-gray-500 hover:text-gray-700 underline underline-offset-2 transition-colors"
                >
                  Privacy Policy
                </a>
              </p>
            </form>

            {/* Switch to signup */}
            <p className="mt-8 text-center text-[13.5px] text-gray-500">
              Don&apos;t have an account?{' '}
              <button
                onClick={onSwitchToSignup}
                className="text-blue-600 font-semibold hover:text-blue-700 transition-colors"
              >
                Create one
              </button>
            </p>
          </div>
        </main>
      </div>
    </div>
  );
};

export default LoginPage;
