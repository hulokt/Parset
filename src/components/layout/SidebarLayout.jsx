import React, { useState, useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useIsAdmin } from "../../hooks/useCatalogGlobal";
import { routes } from "../../app/routes";
import { brand } from "../../branding/brand";
import BrandLogo from "../../branding/BrandLogo";
import { BookOpen as QuestionBankIcon, Target as PracticeDrillsIcon, History as QuizHistoryIcon, ChartNoAxesColumn as AnalyticsIcon, CalendarDays as CalendarIcon, NotebookPen as LogMistakesIcon, RotateCcw as ReviewMistakesIcon, Shield as AdminIcon, FlaskConical as TestLabIcon, Trophy as RankIcon, LogOut as LogoutIcon, Menu as MenuIcon, X as CloseIcon, PanelLeftClose, PanelLeftOpen, ChevronsUpDown, MessageCircle } from "lucide-react";
import { useChat } from "../../features/chat/ChatProvider";
import { getPageTopbarTitle } from "../../lib/pageTitles";
import {
  PROFILE_AVATAR_UPDATED,
} from "../../lib/profileAvatarStorage";
import { getProviderAvatarUrl } from "../../lib/syncProviderProfile";
import ChatAvatar from "../../features/chat/ChatAvatar";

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
      aria-label={link.label}
      title={collapsed ? link.label : undefined}
    >
      <link.icon size={20} strokeWidth={2.15} aria-hidden="true" />
      <span className="app-nav-link__text" style={{ flex: 1 }}>{link.label}</span>
    </button>
  );
}

function NavGroup({ label, links, current, onPick, collapsed }) {
  if (!links || links.length === 0) return null;
  return (
    <div className={`app-nav-group${label === "Admin" ? " study-admin-nav" : ""}`}>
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
  const { user, profile } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readSidebarCollapsed);
  const [avatarOverride, setAvatarOverride] = useState(undefined);
  const sidebarRef = useRef(null);
  const menuButtonRef = useRef(null);
  const contentRef = useRef(null);

  useLayoutEffect(() => {
    contentRef.current?.scrollTo({ top: 0 });
  }, [location.pathname]);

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

  const metadata = user?.user_metadata || {};
  const providedName = [metadata.first_name || metadata.given_name, metadata.last_name || metadata.family_name].filter(Boolean).join(' ');
  const displayName = [profile?.display_name, metadata.name, metadata.full_name, metadata.display_name,
    providedName, metadata.preferred_username, metadata.nickname].find(value =>
      typeof value === 'string' && value.trim() && !/^(new\s+)?user$/i.test(value.trim())
    )?.trim() || 'My account';
  const avatarUrl = avatarOverride !== undefined ? avatarOverride : profile?.avatarPreviewUrl || profile?.avatar_url || getProviderAvatarUrl(user);
  const accountEmail = user?.email;
  useEffect(() => { setAvatarOverride(undefined); }, [user?.id, profile?.updated_at]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const onAvatarUpdated = (e) => {
      if (e.detail?.userId && e.detail.userId !== user.id) return;
      const avatarUrl = e.detail?.avatarPreviewUrl ?? null;
      setAvatarOverride(avatarUrl);
    };
    window.addEventListener(PROFILE_AVATAR_UPDATED, onAvatarUpdated);
    return () => window.removeEventListener(PROFILE_AVATAR_UPDATED, onAvatarUpdated);
  }, [user?.id]);

  // close mobile drawer on route change
  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const drawer = sidebarRef.current;
    const trigger = menuButtonRef.current;
    drawer.querySelector("button").focus();
    function handleKeys(event) {
      if (event.key === "Escape") setMobileOpen(false);
      if (event.key !== "Tab") return;
      const buttons = [...drawer.querySelectorAll("button:not(:disabled), summary")].filter(el => el.getClientRects().length);
      const edge = event.shiftKey ? buttons[0] : buttons.at(-1);
      if (document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
    }
    const desktop = window.matchMedia("(min-width: 901px)");
    const onResize = () => { if (desktop.matches) setMobileOpen(false); };
    drawer.addEventListener("keydown", handleKeys);
    desktop.addEventListener("change", onResize);
    return () => {
      drawer.removeEventListener("keydown", handleKeys);
      desktop.removeEventListener("change", onResize);
      if (trigger?.getClientRects().length) trigger.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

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
  const showStudyWordmark = [routes.selector, routes.drills, routes.history].includes(location.pathname)
    || location.pathname.startsWith(`${routes.history}/`);
  const studyLocation = location.pathname === routes.selector || location.pathname === routes.drills
    ? 'Study'
    : location.pathname === routes.history || location.pathname.startsWith(`${routes.history}/`)
      ? 'Progress'
      : null;

  return (
    <div className={`app-shell pesco-workspace ${sidebarCollapsed ? 'app-shell--sidebar-collapsed' : ''}`}>
      {mobileOpen && (
        <div
          className="app-sidebar__backdrop"
          onClick={() => setMobileOpen(false)}
          role="presentation"
        />
      )}

      <nav
        id="workspace-navigation" ref={sidebarRef}
        role={mobileOpen ? "dialog" : undefined} aria-modal={mobileOpen || undefined}
        className={`app-sidebar ${mobileOpen ? 'app-sidebar--open' : ''} ${sidebarCollapsed && !mobileOpen ? 'app-sidebar--collapsed' : ''}`}
        aria-label="Primary navigation"
      >
        <div className="app-sidebar__mobile-header">
          <BrandLogo variant="white" width={108} />
          <button
            type="button"
            className="icon-btn app-sidebar__mobile-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="app-sidebar__fit">
          <div className="study-rail-brand">
          <button
            type="button"
            onClick={handleHome}
            className="app-sidebar__brand"
            style={{ background: 'transparent', border: 0, cursor: 'pointer', textAlign: 'left' }}
            aria-label={brand.homeLabel}
          >
            {sidebarCollapsed && !mobileOpen
              ? <BrandLogo mark width={32} decorative />
              : <BrandLogo variant="white" width={117} decorative />}
          </button>
          <button type="button" className="study-rail-toggle" onClick={toggleSidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>
            {sidebarCollapsed ? <PanelLeftOpen aria-hidden="true" /> : <PanelLeftClose aria-hidden="true" />}
          </button>
          </div>

          <div className="app-sidebar__nav-body">
            <NavGroup label="Study"    links={STUDY_LINKS}    current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed && !mobileOpen} />
            <NavGroup label="Progress" links={PROGRESS_LINKS} current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed && !mobileOpen} />
            <NavGroup label="Review"   links={LOGGING_LINKS}  current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed && !mobileOpen} />
            {adminLinks.length > 0 && (
              <NavGroup label="Admin" links={adminLinks} current={location.pathname} onPick={handlePick} collapsed={sidebarCollapsed && !mobileOpen} />
            )}
          </div>

          <div className="app-sidebar__footer">
          {studyLocation && <WorkspaceMessages inSidebar />}
          <details className="study-account" onKeyDown={(event) => {
            if (event.key === 'Escape' && event.currentTarget.open) {
              event.stopPropagation();
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary').focus();
            }
          }}>
            <summary className="study-account-trigger" title="Account menu" aria-label="Account menu">
              <span className="app-sidebar__profile-avatar" aria-hidden="true">
                <ChatAvatar profile={{ display_name: displayName, avatar_url: avatarUrl }} size={31} />
              </span>
              <span className="app-nav-link__text study-account-copy">
                <strong>{displayName}</strong>
              </span>
              <ChevronsUpDown className="study-account-chevron" size={15} aria-hidden="true" />
            </summary>
            <div className="study-account-actions" onClick={event => {
              if (event.target.closest('button')) event.currentTarget.parentElement.open = false;
            }}>
              {accountEmail && <p className="study-account-email">{accountEmail}</p>}
              <button type="button" className="app-nav-link" onClick={() => handlePick(routes.accountSection())}>Account settings</button>
              <button type="button" className="app-nav-link" onClick={() => handlePick(routes.profile)}><RankIcon /> My Rank</button>
              <button type="button" className="app-nav-link" onClick={() => { onLogout?.(); setMobileOpen(false); }}><LogoutIcon /> Sign out</button>
            </div>
          </details>
          </div>
        </div>
      </nav>

      <main className="app-main" inert={mobileOpen ? "" : undefined}>
        {/* Mobile-only top bar: just the menu toggle and the current page
            label. The page-level search field has been removed per the
            redesign brief — every dashboard page already has its own hero,
            so a global search input was redundant and visually noisy. */}
        <header className="app-topbar app-topbar--mobile">
          {showStudyWordmark ? (
            <BrandLogo variant="blue" width={75} />
          ) : pageTopbarTitle ? (
            <span className="eyebrow app-topbar__title">{pageTopbarTitle}</span>
          ) : (
            <span className="app-topbar__title" aria-hidden="true" />
          )}
          {studyLocation && <WorkspaceMessages />}
          <button
            type="button"
            ref={menuButtonRef} aria-controls="workspace-navigation" aria-expanded={mobileOpen}
            className="icon-btn app-topbar__menu-btn"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileOpen ? <CloseIcon /> : <MenuIcon />}
          </button>
        </header>

        <div ref={contentRef} className="app-content">
          {children}
        </div>
      </main>
    </div>
  );
}

function WorkspaceMessages({ inSidebar = false }) {
  const { openChat, unreadTotal } = useChat();
  return <button type="button" className={inSidebar ? "app-nav-link study-messages study-sidebar-messages" : "study-icon-button study-messages"} onClick={openChat}
    title="Messages" aria-label={unreadTotal ? `Open messages, ${unreadTotal} unread` : 'Open messages'}>
    <MessageCircle size={17} aria-hidden="true" />{inSidebar && <span className="app-nav-link__text">Messages</span>}{unreadTotal > 0 && <i aria-hidden="true" />}
  </button>;
}

/* Compatibility re-exports — some other files import { Logo, LogoIcon }. */
export const Logo = ({ onHomeClick }) => (
  <button
    type="button"
    onClick={onHomeClick}
    style={{ background: 'transparent', border: 0, cursor: 'pointer', padding: 8 }}
    aria-label={brand.homeLabel}
  >
    <BrandLogo decorative />
  </button>
);
export const LogoIcon = Logo;

export default SidebarLayout;
