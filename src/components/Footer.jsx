import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MapPin, Twitter, Linkedin, Instagram, Check } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';

// ─── FooterCTA ────────────────────────────────────────────────────────────────
const FooterCTA = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'submitting' | 'success'
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || status !== 'idle') return;

    setStatus('submitting');
    setError(null);

    const { error: insertError } = await supabase
      .from('newsletter_subscribers')
      .insert({ email: trimmed });

    if (insertError) {
      if (insertError.code === '23505') {
        setEmail('');
        setStatus('success');
        setTimeout(() => setStatus('idle'), 4000);
      } else {
        setStatus('idle');
        setError(insertError.message || 'Something went wrong. Try again.');
      }
      return;
    }

    setEmail('');
    setStatus('success');
    setTimeout(() => setStatus('idle'), 4000);
  };

  return (
    <div className="rounded-[20px] border border-[rgba(15,23,42,0.08)] bg-white px-8 py-8 shadow-[0_10px_30px_rgba(15,23,42,0.05)] md:px-12">
      <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
        {/* Copy */}
        <div className="max-w-sm">
          <h3 className="text-[1.1rem] font-semibold leading-snug text-slate-900">
            Weekly SAT insights, without the spam
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Study strategies and score-boosting tips, once a week. Nothing more.
          </p>
        </div>

        {/* Form / Success state */}
        <div className="md:flex-shrink-0">
          <div
            className="relative overflow-hidden"
            style={{ minHeight: '44px', minWidth: '320px' }}
          >
            {/* ── Idle / submitting form ── */}
            {error && (
              <p className="text-sm text-rose-600 mb-1" role="alert">{error}</p>
            )}
            <form
              onSubmit={handleSubmit}
              className={`flex flex-col gap-3 sm:flex-row sm:items-center transition-all duration-500 ${
                status === 'success'
                  ? 'opacity-0 translate-y-2 pointer-events-none absolute inset-0'
                  : 'opacity-100 translate-y-0'
              }`}
            >
              <input
                type="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(null); }}
                placeholder="Your email address"
                required
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-700 placeholder-slate-400 outline-none transition-colors duration-150 focus:border-slate-400 focus:ring-2 focus:ring-slate-900/8 sm:w-60"
              />
              <button
                type="submit"
                disabled={status === 'submitting'}
                className="group inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-[0_4px_16px_rgba(15,23,42,0.18)] transition-all duration-200 hover:bg-slate-800 hover:shadow-[0_8px_24px_rgba(15,23,42,0.22)] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {status === 'submitting' ? (
                  <>
                    <span
                      className="h-3.5 w-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin"
                    />
                    Sending…
                  </>
                ) : (
                  <>
                    Get Updates
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
            </form>

            {/* ── Success confirmation ── */}
            <div
              className={`flex items-center gap-3 transition-all duration-500 ${
                status === 'success'
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-2 pointer-events-none absolute inset-0'
              }`}
            >
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-emerald-50 ring-1 ring-emerald-200">
                <Check className="h-4 w-4 text-emerald-600" strokeWidth={2.5} />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">You're in.</p>
                <p className="text-xs text-slate-500">Check your inbox — first email is on its way.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-5 text-xs text-slate-400">No marketing noise. Unsubscribe any time.</p>
    </div>
  );
};

// ─── FooterLinks ──────────────────────────────────────────────────────────────
const FooterLinks = () => {
  const columns = [
    {
      heading: 'Product',
      links: [
        { name: 'Dashboard', to: '/dashboard' },
        { name: 'Practice Tests', to: '/practice-tests' },
        { name: 'Study Plans', to: '/study-plans' },
        { name: 'Analytics', to: '/analytics' },
        { name: 'Mobile App', to: '/mobile' },
      ],
    },
    {
      heading: 'Company',
      links: [
        { name: 'About', to: '/about' },
        { name: 'Features', to: '/features' },
        { name: 'Pricing', to: '/pricing' },
        { name: 'Careers', to: '/careers' },
        { name: 'Contact', to: '/contact' },
      ],
    },
    {
      heading: 'Support',
      links: [
        { name: 'Help Center', to: '/help' },
        { name: 'Blog', to: '/blog' },
        { name: 'Tutorials', to: '/tutorials' },
        { name: 'Community', to: '/community' },
        { name: 'Status', to: '/status' },
      ],
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
      {/* ── Brand column ── */}
      <div className="space-y-5">
        <img
          src="/NEWLOGO.png"
          alt="Thinklytics"
          className="h-14 w-auto sm:h-16"
        />

        <p className="max-w-[260px] text-sm leading-relaxed text-slate-500">
          SAT analytics that show you exactly where you lose points — and what to fix next.
        </p>

        <div className="space-y-2.5 pt-1">
          <a
            href="mailto:support@thinklytics.com"
            className="group flex items-center gap-2.5 text-sm text-slate-500 transition-colors duration-150 hover:text-slate-900"
          >
            <Mail className="h-4 w-4 flex-shrink-0 text-slate-400 transition-colors duration-150 group-hover:text-slate-600" />
            support@thinklytics.com
          </a>
          <div className="flex items-center gap-2.5 text-sm text-slate-500">
            <MapPin className="h-4 w-4 flex-shrink-0 text-slate-400" />
            Tampa, Florida
          </div>
        </div>

        <p className="text-xs text-slate-400">Trusted by 1,000+ students</p>
      </div>

      {/* ── Link columns ── */}
      {columns.map((col) => (
        <div key={col.heading}>
          <h4 className="mb-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400">
            {col.heading}
          </h4>
          <ul className="space-y-3">
            {col.links.map((link) => (
              <li key={link.name}>
                <Link
                  to={link.to}
                  className="inline-block text-[14px] text-slate-600 transition-all duration-150 hover:translate-x-[2px] hover:text-slate-900"
                >
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};

// ─── FooterBottom ─────────────────────────────────────────────────────────────
const FooterBottom = () => {
  const year = new Date().getFullYear();

  const socials = [
    { Icon: Twitter, href: '#', label: 'Twitter' },
    { Icon: Linkedin, href: '#', label: 'LinkedIn' },
    { Icon: Instagram, href: '#', label: 'Instagram' },
  ];

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-400">
        © {year} Thinklytics. All rights reserved.
      </p>

      <div className="flex flex-wrap items-center gap-5">
        <Link
          to="/privacy-policy"
          className="text-xs text-slate-400 transition-colors duration-150 hover:text-slate-600"
        >
          Privacy
        </Link>
        <Link
          to="/terms"
          className="text-xs text-slate-400 transition-colors duration-150 hover:text-slate-600"
        >
          Terms
        </Link>
        <Link
          to="/cookies"
          className="text-xs text-slate-400 transition-colors duration-150 hover:text-slate-600"
        >
          Cookies
        </Link>
        <Link
          to="/gdpr"
          className="text-xs text-slate-400 transition-colors duration-150 hover:text-slate-600"
        >
          GDPR
        </Link>

        {/* Separator */}
        <span className="h-3 w-px bg-slate-200" aria-hidden="true" />

        {/* Social icons — small, monochrome */}
        <div className="flex items-center gap-3.5">
          {socials.map(({ Icon, href, label }) => (
            <a
              key={label}
              href={href}
              aria-label={label}
              className="text-slate-400 transition-colors duration-150 hover:text-slate-700"
            >
              <Icon className="h-[15px] w-[15px]" />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── Footer ───────────────────────────────────────────────────────────────────
const Footer = () => (
  <footer className="relative w-full border-t border-slate-100 bg-[#FCFDFF]">
    {/* Barely-visible ambient glow — echoes the hero's background atmosphere */}
    <div className="pointer-events-none absolute inset-x-0 top-0 overflow-hidden" aria-hidden="true">
      <div className="mx-auto h-[500px] w-[900px] -translate-y-1/2 rounded-full bg-blue-50/50 blur-[130px]" />
    </div>

    <div className="relative mx-auto max-w-7xl px-6 sm:px-8 lg:px-12">
      {/* CTA strip */}
      <div className="pt-20 pb-14">
        <FooterCTA />
      </div>

      {/* Main link grid */}
      <FooterLinks />

      {/* Divider */}
      <div className="mt-14 border-t border-slate-100" />

      {/* Bottom row */}
      <div className="py-7">
        <FooterBottom />
      </div>
    </div>
  </footer>
);

export default Footer;
