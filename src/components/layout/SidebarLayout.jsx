import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useIsAdmin } from "../../hooks/useCatalogGlobal";
import { routes } from "../../app/routes";

/* ---------------------------------------------------------------------------
   Studenti-style app shell.
   - Sticky left sidebar (paper, right border), wordmark, grouped nav with
     active left rail, compact footer area.
   - Main column with sticky top bar (search) and the routed page content.
   - Square corners on every primitive; circular only for avatars.
   Behavior preserved: navigation hrefs and logout/account/profile callbacks
   match the previous SidebarLayout API.
   --------------------------------------------------------------------------- */

/* ---- icons (kept as inline SVG so colour follows currentColor) ---------- */

const QuestionBankIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="3" width="7" height="7" stroke="currentColor" strokeWidth="1.4" />
    <rect x="14" y="3" width="7" height="7" stroke="currentColor" strokeWidth="1.4" />
    <rect x="3" y="14" width="7" height="7" stroke="currentColor" strokeWidth="1.4" />
    <rect x="14" y="14" width="7" height="7" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);
const QuizHistoryIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.4" />
    <path d="M12 7v5l3 3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const AnalyticsIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M3 20h18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M5 20v-6M9 20v-10M13 20v-7M17 20v-12M21 20v-4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
const CalendarIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect x="3" y="5" width="18" height="16" stroke="currentColor" strokeWidth="1.4" />
    <path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const LogMistakesIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 4l4 4M8 4L4 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M12 6h8M12 10h6M12 14h8M12 18h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const AdminIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 3l8 4v6c0 4.4-3.2 8.5-8 10-4.8-1.5-8-5.6-8-10V7l8-4z" stroke="currentColor" strokeWidth="1.4" />
    <path d="M12 8v4M12 14h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);
const TestLabIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M9 3v6m0 0l3-3m-3 3L6 6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M15 21v-6m0 0l3 3m-3-3l3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);
const RankIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M12 2l2.4 7.4h7.6l-6 4.6 2.3 7-6.3-4.6-6.3 4.6 2.3-7-6-4.6h7.6L12 2z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);
const LogoutIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M16 17l5-5-5-5M21 12H9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const MenuIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
const CloseIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);

/* ---- sidebar nav definitions -------------------------------------------- */

const STUDY_LINKS = [
  { label: "Question Bank", href: routes.selector,  icon: QuestionBankIcon },
  { label: "Log Mistakes",  href: routes.questions, icon: LogMistakesIcon  },
];
const PROGRESS_LINKS = [
  { label: "Quiz History", href: routes.history,   icon: QuizHistoryIcon },
  { label: "Analytics",    href: routes.analytics, icon: AnalyticsIcon   },
  { label: "Calendar",     href: routes.calendar,  icon: CalendarIcon    },
];

/* ---- helpers ------------------------------------------------------------ */

function NavLink({ link, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`app-nav-link ${active ? 'app-nav-link--active' : ''}`}
      aria-current={active ? 'page' : undefined}
    >
      <link.icon className="" />
      <span style={{ flex: 1 }}>{link.label}</span>
    </button>
  );
}

function NavGroup({ label, links, current, onPick }) {
  if (!links || links.length === 0) return null;
  return (
    <div className="app-nav-group">
      <span className="app-nav-group__label">{label}</span>
      {links.map((link) => (
        <NavLink
          key={link.href}
          link={link}
          active={current === link.href || (link.href !== '/' && current.startsWith(`${link.href}/`))}
          onClick={() => onPick(link.href)}
        />
      ))}
    </div>
  );
}

/* ---- main shell --------------------------------------------------------- */

export function SidebarLayout({
  children,
  // older props (kept for compatibility):
  // currentPage, onPageChange, onAccountClick, onProfileClick,
  onLogout,
  onHomeClick,
}) {
  const { user } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userData, setUserData] = useState({ name: 'User', email: '' });

  useEffect(() => {
    if (!user) return;
    const md = user.user_metadata || {};
    let displayName = 'User';
    if (md.name && md.name.trim() && !/^new\s+user$/i.test(md.name)) {
      displayName = md.name.trim();
    } else {
      const constructed = [md.first_name || md.given_name || '', md.last_name || md.family_name || '']
        .filter(Boolean).join(' ').trim();
      if (constructed) displayName = constructed;
      else {
        const fallbacks = [md.full_name, md.preferred_username, md.nickname, md.user_name, md.username, md.display_name]
          .filter(Boolean);
        for (const raw of fallbacks) {
          const n = String(raw).trim();
          if (n && !/^new\s+user$/i.test(n)) { displayName = n; break; }
        }
      }
    }
    setUserData({ name: displayName, email: user.email || '' });
  }, [user]);

  // close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  const adminLinks = isAdmin ? [
    { label: "Admin Logger",   href: routes.admin,            icon: AdminIcon   },
    { label: "System Test Lab",href: routes.systemTestLab,  icon: TestLabIcon },
  ] : [];

  const handlePick = (href) => {
    navigate(href);
    setMobileOpen(false);
  };

  const handleHome = () => {
    if (onHomeClick) onHomeClick();
    else navigate(routes.home);
    setMobileOpen(false);
  };

  // Page title for the top bar (computed from the current pathname).
  const pageTitle = (() => {
    const pathname = location.pathname;
    if (pathname.startsWith(`${routes.quiz}/`)) return 'Quiz';
    if (pathname.startsWith(`${routes.history}/`)) return 'Quiz History';
    const map = {
      [routes.selector]: 'Question Bank',
      [routes.questions]: 'Log Mistakes',
      [routes.history]: 'Quiz History',
      [routes.analytics]: 'Analytics',
      [routes.calendar]: 'Calendar',
      [routes.quiz]: 'Quiz',
      [routes.profile]: 'Profile',
      [routes.account]: 'Account',
      [routes.admin]: 'Admin Logger',
      [routes.systemTestLab]: 'System Test Lab',
    };
    return map[pathname] || 'Dashboard';
  })();

  return (
    <div className="app-shell">
      {mobileOpen && (
        <div
          className="app-sidebar__backdrop"
          onClick={() => setMobileOpen(false)}
          role="presentation"
        />
      )}

      <nav
        className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="app-sidebar__mobile-header">
          <span className="app-sidebar__mobile-header-label">Menu</span>
          <button
            type="button"
            className="icon-btn app-sidebar__mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <CloseIcon className="" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleHome}
          className="app-sidebar__brand"
          style={{ background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left' }}
          aria-label="Go to home"
        >
          <span className="wordmark">Thinkly<em>tics</em></span>
          <span className="app-sidebar__brand-mark">Studio</span>
        </button>

        <NavGroup label="Study"    links={STUDY_LINKS}    current={location.pathname} onPick={handlePick} />
        <NavGroup label="Progress" links={PROGRESS_LINKS} current={location.pathname} onPick={handlePick} />
        {adminLinks.length > 0 && (
          <NavGroup label="Admin" links={adminLinks} current={location.pathname} onPick={handlePick} />
        )}

        <div className="app-sidebar__footer">
          <span
            className="app-nav-group__label"
            style={{ paddingLeft: 10, paddingTop: 2, paddingBottom: 10 }}
          >
            Identity
          </span>

          <button
            type="button"
            onClick={() => handlePick(routes.profile)}
            className={`app-nav-link ${location.pathname === routes.profile ? 'app-nav-link--active' : ''}`}
          >
            <RankIcon />
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontSize: 13.5, lineHeight: 1.15 }}>My Rank</span>
              <span style={{ fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted-soft)' }}>
                Points &amp; stats
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handlePick(routes.account)}
            className={`app-nav-link ${location.pathname === routes.account ? 'app-nav-link--active' : ''}`}
            style={{ alignItems: 'center' }}
          >
            <span
              className="avatar"
              style={{
                width: 30, height: 30, fontSize: 11, flex: '0 0 30px',
                background: 'var(--accent)', color: 'var(--paper)', borderColor: 'transparent',
                borderRadius: 999,
                fontFamily: 'var(--font-display)', fontWeight: 400,
              }}
              aria-hidden="true"
            >
              {(userData.name?.charAt(0) || 'U').toUpperCase()}
            </span>
            <span style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <span style={{
                fontSize: 13.5, fontWeight: 500, lineHeight: 1.15,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                maxWidth: 170, color: 'var(--paper)',
              }}>
                {userData.name}
              </span>
              <span style={{
                fontSize: 11, letterSpacing: '0.04em', color: 'var(--muted-soft)',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                maxWidth: 170,
              }}>
                {userData.email}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => { if (onLogout) onLogout(); setMobileOpen(false); }}
            className="app-nav-link"
            style={{ color: 'var(--accent)', marginTop: 4 }}
          >
            <LogoutIcon />
            <span style={{ flex: 1 }}>Sign out</span>
          </button>
        </div>
      </nav>

      <main className="app-main">
        {/* Mobile-only top bar: just the menu toggle and the current page
            label. The page-level search field has been removed per the
            redesign brief — every dashboard page already has its own hero,
            so a global search input was redundant and visually noisy. */}
        <header className="app-topbar app-topbar--mobile">
          <span className="eyebrow app-topbar__title">{pageTitle}</span>
          <button
            type="button"
            className="icon-btn app-topbar__menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <CloseIcon className="" /> : <MenuIcon className="" />}
          </button>
        </header>

        <div className="app-content">
          {children}
        </div>
      </main>
    </div>
  );
}

/* Compatibility re-exports — some other files import { Logo, LogoIcon }. */
export const Logo = ({ onHomeClick }) => (
  <button
    type="button"
    onClick={onHomeClick}
    style={{ background: 'transparent', border: 0, cursor: 'pointer', padding: 8 }}
    aria-label="Home"
  >
    <span className="wordmark">Thinkly<em>tics</em></span>
  </button>
);
export const LogoIcon = Logo;

export default SidebarLayout;
