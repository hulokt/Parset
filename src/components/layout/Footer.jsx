import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Mail, MapPin, Twitter, Linkedin, Instagram, Check } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { routes } from '../../app/routes';
import BrandLogo from '../../branding/BrandLogo';

// ─── Newsletter band ─────────────────────────────────────────────────────────
const FooterCTA = () => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState('idle'); // 'idle' | 'submitting' | 'success'
  const [error, setError] = useState(null);

  const COOLDOWN_MS = 30_000;
  const COOLDOWN_KEY = 'satlog:newsletter:last_submit_ms';

  const normalizeEmail = (raw) => String(raw || '').trim().toLowerCase();
  const isValidEmail = (e) => {
    // Basic sanity check (don’t overfit). Browser input type=email is the primary check.
    if (!e || e.length < 6 || e.length > 254) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = normalizeEmail(email);
    if (!trimmed || status !== 'idle') return;

    if (!isValidEmail(trimmed)) {
      setError('Please enter a valid email address.');
      return;
    }

    // Client-side cooldown (abuse friction; DB is still the source of truth).
    try {
      const last = Number(localStorage.getItem(COOLDOWN_KEY) || '0');
      if (Number.isFinite(last) && Date.now() - last < COOLDOWN_MS) {
        setError('Please wait a moment before trying again.');
        return;
      }
      localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
    } catch {
      // ignore
    }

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
        setError('Something went wrong. Try again.');
      }
      return;
    }

    setEmail('');
    setStatus('success');
    setTimeout(() => setStatus('idle'), 4000);
  };

  return (
    <div
      className="grid grid-cols-1 gap-10 border-y px-0 py-12 md:grid-cols-[1.2fr_1fr] md:items-center md:px-0 md:py-16"
      style={{ borderColor: 'var(--line)' }}
    >
      <div className="max-w-xl">
        <span className="eyebrow" style={{ color: 'var(--muted)' }}>The weekly brief</span>
        <h3
          className="mt-3"
          style={{
            fontFamily: "var(--font-display, 'Fraunces', serif)",
            fontWeight: 400,
            fontSize: 'clamp(1.6rem, 2.4vw, 2.1rem)',
            lineHeight: 1.15,
            letterSpacing: '-0.01em',
            color: 'var(--ink)'
          }}
        >
          One short email. <em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>Real</em> SAT insights.
        </h3>
        <p
          className="mt-3 text-sm leading-relaxed"
          style={{ color: 'var(--muted)', maxWidth: '46ch' }}
        >
          Score-boosting tactics, new question patterns, and product updates — once a week, no marketing fluff.
        </p>
      </div>

      <div className="md:justify-self-end md:w-full md:max-w-md">
        <div className="relative" style={{ minHeight: 56 }}>
          {error && (
            <p className="mb-2 text-xs" role="alert" style={{ color: 'var(--accent)' }}>
              {error}
            </p>
          )}

          {/* Idle / submitting form */}
          <form
            onSubmit={handleSubmit}
            className={`flex flex-col gap-3 transition-all duration-500 sm:flex-row sm:items-stretch ${
              status === 'success'
                ? 'pointer-events-none absolute inset-0 -translate-y-1 opacity-0'
                : 'translate-y-0 opacity-100'
            }`}
          >
            <input
              type="email"
              value={email}
              onChange={(e) => { setEmail(e.target.value); setError(null); }}
              placeholder="you@school.edu"
              required
              className="input flex-1"
              style={{ height: 48 }}
            />
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="btn whitespace-nowrap"
              style={{ height: 48 }}
            >
              {status === 'submitting' ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-3.5 w-3.5 animate-spin border-2"
                    style={{ borderColor: 'var(--cream) transparent var(--cream) var(--cream)', borderRadius: '50%' }}
                  />
                  Sending
                </>
              ) : (
                <>
                  Subscribe
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Success confirmation */}
          <div
            className={`flex items-center gap-3 transition-all duration-500 ${
              status === 'success'
                ? 'translate-y-0 opacity-100'
                : 'pointer-events-none absolute inset-0 translate-y-1 opacity-0'
            }`}
          >
            <span
              className="flex h-9 w-9 flex-shrink-0 items-center justify-center"
              style={{ background: 'var(--ink)', color: 'var(--cream)' }}
            >
              <Check className="h-4 w-4" strokeWidth={2.25} />
            </span>
            <div>
              <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>You're in.</p>
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                The first issue is on its way.
              </p>
            </div>
          </div>
        </div>

        <p className="mt-3 text-xs" style={{ color: 'var(--muted-soft)' }}>
          No marketing noise. Unsubscribe at any time.
        </p>
      </div>
    </div>
  );
};

// ─── Brand + link grid ───────────────────────────────────────────────────────
const FooterGrid = () => {
  const columns = [
    {
      heading: 'Product',
      links: [
        { name: 'Dashboard', to: '/dashboard' },
        { name: 'Practice Tests', to: '/practice-tests' },
        { name: 'Study Plans', to: '/study-plans' },
        { name: 'Analytics', to: '/analytics' },
        { name: 'Mobile App', to: '/mobile' }
      ]
    },
    {
      heading: 'Company',
      links: [
        { name: 'About', to: '/about' },
        { name: 'Features', to: '/features' },
        { name: 'Pricing', to: '/pricing' },
        { name: 'Careers', to: '/careers' },
        { name: 'Contact', to: '/contact' }
      ]
    },
    {
      heading: 'Support',
      links: [
        { name: 'Help Center', to: '/help' },
        { name: 'Blog', to: '/blog' },
        { name: 'Tutorials', to: '/tutorials' },
        { name: 'Community', to: '/community' },
        { name: 'Status', to: '/status' }
      ]
    }
  ];

  return (
    <div className="grid grid-cols-1 gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-16">
      {/* Brand column */}
      <div className="space-y-6">
        <BrandLogo />

        <p
          className="text-[0.95rem] leading-relaxed"
          style={{ color: 'var(--muted)', maxWidth: '32ch' }}
        >
          SAT analytics that show you exactly where you lose points — and what to do about it next.
        </p>

        <div className="space-y-3 pt-2 text-sm">
          <a
            href={routes.contact}
            className="group inline-flex items-center gap-3 transition-colors duration-150"
            style={{ color: 'var(--muted)' }}
            onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--ink)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--muted)'; }}
          >
            <Mail className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
            Contact Pesco
          </a>
          <div className="flex items-center gap-3" style={{ color: 'var(--muted)' }}>
            <MapPin className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
            Tampa, Florida
          </div>
        </div>

        <div
          className="inline-flex items-center gap-3 border px-3 py-1.5"
          style={{ borderColor: 'var(--line)' }}
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ background: 'var(--accent)' }}
            aria-hidden="true"
          />
          <span className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
            Trusted by 1,000+ students
          </span>
        </div>
      </div>

      {/* Link columns */}
      {columns.map((col) => (
        <nav key={col.heading} aria-label={col.heading}>
          <h4 className="eyebrow mb-5" style={{ color: 'var(--muted-soft)' }}>
            {col.heading}
          </h4>
          <ul className="space-y-3.5">
            {col.links.map((link) => (
              <li key={link.name}>
                <Link
                  to={link.to}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Opens in a new tab"
                  className="group inline-flex items-center gap-2 text-[0.95rem] transition-colors duration-150"
                  style={{ color: 'var(--ink-soft)' }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--accent)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--ink-soft)'; }}
                >
                  <span
                    className="h-px w-0 transition-all duration-200 group-hover:w-3"
                    style={{ background: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                  {link.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ))}
    </div>
  );
};

// ─── Bottom row ──────────────────────────────────────────────────────────────
const FooterBottom = () => {
  const year = new Date().getFullYear();

  const socials = [
    { Icon: Twitter, href: '#', label: 'Twitter' },
    { Icon: Linkedin, href: '#', label: 'LinkedIn' },
    { Icon: Instagram, href: '#', label: 'Instagram' }
  ];

  const legal = [
    { name: 'Privacy', to: '/privacy-policy' },
    { name: 'Terms', to: '/terms' },
    { name: 'Cookies', to: '/cookies' },
    { name: 'GDPR', to: '/gdpr' }
  ];

  return (
    <div
      className="flex flex-col gap-5 border-t py-8 sm:flex-row sm:items-center sm:justify-between"
      style={{ borderColor: 'var(--line)' }}
    >
      <p className="text-xs tabular-nums" style={{ color: 'var(--muted-soft)', letterSpacing: '0.04em' }}>
        © {year} Pesco — Built for the digital SAT.
      </p>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {legal.map((item) => (
            <li key={item.name}>
              <Link
                to={item.to}
                target="_blank"
                rel="noopener noreferrer"
                title="Opens in a new tab"
                className="text-xs transition-colors duration-150"
                style={{ color: 'var(--muted-soft)' }}
                onMouseEnter={(e) => { e.currentTarget.style.color = 'var(--ink)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.color = 'var(--muted-soft)'; }}
              >
                {item.name}
              </Link>
            </li>
          ))}
        </ul>

        <span
          aria-hidden="true"
          className="hidden h-3 w-px sm:inline-block"
          style={{ background: 'var(--line)' }}
        />

        <ul className="flex items-center gap-1">
          {socials.map(({ Icon, href, label }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="flex h-8 w-8 items-center justify-center transition-colors duration-150"
                style={{ color: 'var(--muted)' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = 'var(--accent)';
                  e.currentTarget.style.background = 'var(--paper)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = 'var(--muted)';
                  e.currentTarget.style.background = 'transparent';
                }}
              >
                <Icon className="h-4 w-4" strokeWidth={1.5} />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

// ─── Footer ──────────────────────────────────────────────────────────────────
const Footer = () => (
  <footer
    className="relative w-full border-t"
    style={{ background: '#FFFFFF', borderColor: 'var(--line)' }}
  >
    <div className="relative mx-auto max-w-7xl px-6 sm:px-10 lg:px-14">
      <FooterCTA />
      <FooterGrid />
      <FooterBottom />
    </div>
  </footer>
);

export default Footer;
