import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useIsAdmin } from "../../hooks/useCatalogGlobal";
import { routes } from "../../app/routes";
import { getPageTopbarTitle } from "../../lib/pageTitles";
import { supabase } from "../../lib/supabaseClient";
import {
  PROFILE_AVATAR_UPDATED,
  resolveProfileAvatarUrl,
} from "../../lib/profileAvatarStorage";
import ChatAvatar from "../../features/chat/ChatAvatar";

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
const ReviewMistakesIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M4 19h16M6 16l3-8 4 5 3-4 4 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="9" cy="8" r="2" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);
const DrillsIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <circle cx="12" cy="13" r="8" stroke="currentColor" strokeWidth="1.4" />
    <path d="M12 9v4l2.5 1.5M12 5V3M16.2 6.8l1.4-1.4M19 13h2M7.8 6.8L6.4 5.4M5 13H3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);
const PracticeDrillsIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    {/* target / focus */}
    <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.4" />
    <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.4" />
    <path d="M12 4V2M20 12h2M12 20v2M4 12H2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M12 12l5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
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
const ChevronLeftIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const ChevronRightIcon = ({ className }) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <path d="M9 18l6-6-6-6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const SIDEBAR_COLLAPSED_KEY = 'satlog:sidebarCollapsed';

function readSidebarCollapsed() {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

/* ---- sidebar nav definitions -------------------------------------------- */

const STUDY_LINKS = [
  { label: "Question Bank", href: routes.selector,  icon: QuestionBankIcon },
  { label: "Practice Drills", href: routes.drills, icon: PracticeDrillsIcon },
];
const PROGRESS_LINKS = [
  { label: "Quiz History", href: routes.history,   icon: QuizHistoryIcon },
  { label: "Analytics",    href: routes.analytics, icon: AnalyticsIcon   },
  { label: "Calendar",     href: routes.calendar,  icon: CalendarIcon    },
];

const LOGGING_LINKS = [
  { label: "Review Mistakes", href: routes.reviewMistakes, icon: ReviewMistakesIcon },
  { label: "Log Mistakes", href: routes.questions, icon: LogMistakesIcon },
];

/* ---- helpers ------------------------------------------------------------ */

function NavLink({ link, active, onClick, collapsed }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`app-nav-link ${active ? 'app-nav-link--active' : ''}`}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? link.label : undefined}
    >
      <link.icon className="" />
      <span className="app-nav-link__text" style={{ flex: 1 }}>{link.label}</span>
    </button>
  );
}

function NavGroup({ label, links, current, onPick, collapsed }) {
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
          collapsed={collapsed}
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
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const [userData, setUserData] = useState({ name: 'User', email: '', avatarUrl: null });
  const [sidebarFitScale, setSidebarFitScale] = useState(1);
  const sidebarFitRef = useRef(null);

  const measureSidebarFit = useCallback(() => {
    const el = sidebarFitRef.current;
    if (!el || window.innerWidth <= 900) {
      setSidebarFitScale(1);
      return;
    }
    const available = window.visualViewport?.height ?? window.innerHeight;
    let scale = 1;
    for (let pass = 0; pass < 5; pass += 1) {
      el.style.setProperty('--sidebar-fit-scale', String(scale));
      const needed = el.scrollHeight;
      if (needed <= available + 1) break;
      scale = Math.max(0.42, Math.min(1, scale * (available / needed) * 0.97));
    }
    setSidebarFitScale(scale);
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, next ? '1' : '0');
      } catch {
        /* ignore */
      }
      return next;
    });
  };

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
    setUserData((prev) => ({ ...prev, name: displayName, email: user.email || '' }));
  }, [user]);

  useEffect(() => {
    if (!user?.id) return undefined;
    let cancelled = false;

    const loadAvatar = async () => {
      try {
        const { data: row } = await supabase
          .from('profiles')
          .select('avatar_url, updated_at')
          .eq('user_id', user.id)
          .maybeSingle();
        if (cancelled) return;
        const avatarUrl = row?.avatar_url
          ? resolveProfileAvatarUrl(row.avatar_url, row.updated_at ?? null)
          : null;
        setUserData((prev) => ({ ...prev, avatarUrl }));
      } catch {
        /* ignore */
      }
    };

    loadAvatar();

    const onAvatarUpdated = (e) => {
      if (e.detail?.userId && e.detail.userId !== user.id) return;
      const avatarUrl =
        e.detail?.avatarPreviewUrl ??
        resolveProfileAvatarUrl(e.detail?.avatarPath ?? null);
      setUserData((prev) => ({ ...prev, avatarUrl: avatarUrl || null }));
    };
    window.addEventListener(PROFILE_AVATAR_UPDATED, onAvatarUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(PROFILE_AVATAR_UPDATED, onAvatarUpdated);
    };
  }, [user?.id]);

  // close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  useLayoutEffect(() => {
    measureSidebarFit();
    const el = sidebarFitRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => measureSidebarFit());
    ro.observe(el);
    const onViewportChange = () => measureSidebarFit();
    window.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onViewportChange);
      window.visualViewport?.removeEventListener('resize', onViewportChange);
    };
  }, [measureSidebarFit, sidebarCollapsed, isAdmin, location.pathname]);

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

  const pageTopbarTitle = getPageTopbarTitle(location.pathname);

  return (
    <div className={`app-shell ${sidebarCollapsed ? 'app-shell--sidebar-collapsed' : ''}`}>
      {mobileOpen && (
        <div
          className="app-sidebar__backdrop"
          onClick={() => setMobileOpen(false)}
          role="presentation"
        />
      )}

      <nav
        className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''} ${sidebarCollapsed ? 'app-sidebar--collapsed' : ''}`}
        style={{ '--sidebar-fit-scale': sidebarFitScale }}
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
            <CloseIcon />
          </button>
        </div>

        <div
          ref={sidebarFitRef}
          className="app-sidebar__fit"
          style={{ '--sidebar-fit-scale': sidebarFitScale }}
        >
          <button
            type="button"
            onClick={handleHome}
            className="app-sidebar__brand"
            style={{ background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left' }}
            aria-label="Go to home"
          >
            {sidebarCollapsed ? (
              <span className="app-sidebar__brand-abbrev" aria-hidden="true">T</span>
            ) : (
              <>
                <span className="wordmark">Thinkly<em>tics</em></span>
                <span className="app-sidebar__brand-mark">Studio</span>
              </>
            )}
          </button>

          <div className="app-sidebar__nav-body">
            <NavGroup label="Study"    links={STUDY_LINKS}    current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed} />
            <NavGroup label="Progress" links={PROGRESS_LINKS} current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed} />
            <NavGroup label="Review"   links={LOGGING_LINKS}  current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed} />
            {adminLinks.length > 0 && (
              <NavGroup label="Admin" links={adminLinks} current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed} />
            )}
          </div>

          <div className="app-sidebar__footer">
          {!sidebarCollapsed && (
            <span
              className="app-nav-group__label"
              style={{ paddingLeft: 10, paddingTop: 2, paddingBottom: 10 }}
            >
              Identity
            </span>
          )}

          <button
            type="button"
            onClick={() => handlePick(routes.profile)}
            className={`app-nav-link ${location.pathname === routes.profile ? 'app-nav-link--active' : ''}`}
            title={sidebarCollapsed ? 'My Rank' : undefined}
          >
            <RankIcon />
            <span className="app-nav-link__text" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ fontSize: 13.5, lineHeight: 1.15 }}>My Rank</span>
              <span style={{ fontSize: 10.5, letterSpacing: '0.14em', textTransform: 'uppercase', color: 'var(--muted-soft)' }}>
                Points &amp; stats
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => handlePick(routes.accountSection())}
            className={`app-nav-link ${location.pathname === routes.account || location.pathname.startsWith(`${routes.account}/`) ? 'app-nav-link--active' : ''}`}
            style={{ alignItems: 'center' }}
            title={sidebarCollapsed ? userData.name : undefined}
          >
            <span className="app-sidebar__profile-avatar" aria-hidden="true">
              <ChatAvatar
                profile={{
                  display_name: userData.name,
                  avatar_url: userData.avatarUrl,
                }}
                size={30}
              />
            </span>
            <span className="app-nav-link__text" style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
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
            title={sidebarCollapsed ? 'Sign out' : undefined}
          >
            <LogoutIcon />
            <span className="app-nav-link__text" style={{ flex: 1 }}>Sign out</span>
          </button>
          </div>
        </div>
      </nav>

      <button
        type="button"
        className="app-sidebar__edge-toggle"
        onClick={toggleSidebarCollapsed}
        aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        {sidebarCollapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
      </button>

      <main className="app-main">
        {/* Mobile-only top bar: just the menu toggle and the current page
            label. The page-level search field has been removed per the
            redesign brief — every dashboard page already has its own hero,
            so a global search input was redundant and visually noisy. */}
        <header className="app-topbar app-topbar--mobile">
          {pageTopbarTitle ? (
            <span className="eyebrow app-topbar__title">{pageTopbarTitle}</span>
          ) : (
            <span className="app-topbar__title" aria-hidden="true" />
          )}
          <button
            type="button"
            className="icon-btn app-topbar__menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <CloseIcon /> : <MenuIcon />}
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
