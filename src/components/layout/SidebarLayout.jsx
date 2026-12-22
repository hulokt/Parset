import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  Calendar, ChartColumn, ChevronsUpDown, CircleHelp, Exam, FlaskConical, Library, LogOut, Menu as MenuIcon, MessageCircle,
  NotePencil, PanelLeftClose, PanelLeftOpen, Repeat, Settings, ShieldCheck, Trophy, X, Zap,
} from '../ui/icons';
import { routes } from '../../app/routes';
import { brand } from '../../branding/brand';
import BrandLogo from '../../branding/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';
import ChatAvatar from '../../features/chat/ChatAvatar';
import { useChat } from '../../features/chat/ChatProvider';
import { useIsAdmin } from '../../hooks/useCatalogGlobal';
import { PROFILE_AVATAR_UPDATED } from '../../lib/profileAvatarStorage';
import { getProviderAvatarUrl } from '../../lib/syncProviderProfile';
import { IconButton } from '../ui/controls';
import ThemeSwitch from '../ui/ThemeSwitch';
import { Menu, MenuItem, MenuSeparator, Tooltip } from '../ui/overlays';

const SIDEBAR_COLLAPSED_KEY = 'satlog:sidebarCollapsed';

function readSidebarCollapsed() {
  try { return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'; } catch { return false; }
}

const GROUPS = [
  { name: 'Practice', links: [
    { label: 'Question Bank', href: routes.selector, icon: Library },
    { label: 'Practice Drills', href: routes.drills, icon: Zap },
  ] },
  { name: 'Mistakes', links: [
    { label: 'Review Mistakes', href: routes.reviewMistakes, icon: Repeat },
    { label: 'Log Mistakes', href: routes.questions, icon: NotePencil },
  ] },
  { name: 'Progress', links: [
    { label: 'Quiz History', href: routes.history, icon: Exam },
    { label: 'Analytics', href: routes.analytics, icon: ChartColumn },
    { label: 'Calendar', href: routes.calendar, icon: Calendar },
  ] },
];
const ADMIN_GROUP = { name: 'Admin', links: [
  { label: 'Admin Logger', href: routes.admin, icon: ShieldCheck },
  { label: 'System Test Lab', href: routes.systemTestLab, icon: FlaskConical },
] };

function RailLink({ label, icon: Icon, active, collapsed, count, ...props }) {
  const reduceMotion = useReducedMotion();
  return <Tooltip label={label} side="right" disabled={!collapsed}>
    <Link className="rail-link" aria-current={active ? 'page' : undefined} aria-label={count ? `${label}, ${count} unread` : label} {...props}>
      {active && <motion.span className="rail-link__pill" layoutId={reduceMotion ? undefined : 'rail-active'} transition={{ type: 'spring', stiffness: 420, damping: 36 }} aria-hidden="true" />}
      <span className="rail-link__icon"><Icon weight={active ? 'fill' : 'regular'} aria-hidden="true" /></span><span className="rail-link__text">{label}</span>
      {count > 0 && <span className="rail-link__count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </Link>
  </Tooltip>;
}

function AccountMenu({ user, name, avatarUrl, collapsed, onPick, onLogout }) {
  const person = { display_name: name, avatar_url: avatarUrl };
  return <Menu align="start" side="top" className="account-menu"
    trigger={<button type="button" className="rail-account" aria-label="Account menu">
      <ChatAvatar profile={person} size={38} />{!collapsed && <><span className="rail-account__name">{name}</span><ChevronsUpDown aria-hidden="true" /></>}
    </button>}
    header={<div className="account-menu__head"><ChatAvatar profile={person} size={36} /><div><strong>{name}</strong>{user?.email && <span title={user.email}>{user.email}</span>}</div></div>}>
    <MenuSeparator />
    <MenuItem icon={Settings} onSelect={() => onPick(routes.accountSection())}>Account settings</MenuItem>
    <MenuItem icon={Trophy} onSelect={() => onPick(routes.profile)}>My rank</MenuItem>
    <MenuItem icon={CircleHelp} onSelect={() => onPick(routes.help)}>Help</MenuItem>
    <MenuSeparator />
    <div className="account-menu__theme"><span>Appearance</span><ThemeSwitch size="sm" compact /></div>
    <MenuSeparator />
    <MenuItem icon={LogOut} onSelect={onLogout}>Sign out</MenuItem>
  </Menu>;
}

function useProfileAvatar(user, profile) {
  const [override, setOverride] = useState(undefined);
  useEffect(() => { setOverride(undefined); }, [user?.id, profile?.updated_at]);
  useEffect(() => {
    if (!user?.id) return undefined;
    const onUpdate = event => {
      if (event.detail?.userId && event.detail.userId !== user.id) return;
      setOverride(event.detail?.avatarPreviewUrl ?? null);
    };
    window.addEventListener(PROFILE_AVATAR_UPDATED, onUpdate);
    return () => window.removeEventListener(PROFILE_AVATAR_UPDATED, onUpdate);
  }, [user?.id]);
  return override !== undefined ? override : profile?.avatarPreviewUrl || profile?.avatar_url || getProviderAvatarUrl(user);
}

function displayNameOf(user, profile) {
  const metadata = user?.user_metadata || {};
  const provided = [metadata.first_name || metadata.given_name, metadata.last_name || metadata.family_name].filter(Boolean).join(' ');
  return [profile?.display_name, metadata.name, metadata.full_name, metadata.display_name, provided, metadata.preferred_username, metadata.nickname]
    .find(value => typeof value === 'string' && value.trim() && !/^(new\s+)?user$/i.test(value.trim()))?.trim() || 'My account';
}

export function SidebarLayout({ children, onLogout, onHomeClick }) {
  const { user, profile } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { surface: messages, unreadTotal } = useChat();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(readSidebarCollapsed);
  const railRef = useRef(null);
  const menuButtonRef = useRef(null);
  const contentRef = useRef(null);
  const avatarUrl = useProfileAvatar(user, profile);
  const collapsed = railCollapsed && !mobileOpen;
  const onMessages = pathname === routes.messages;

  useLayoutEffect(() => { contentRef.current?.scrollTo({ top: 0 }); }, [pathname]);
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const toggleRail = () => setRailCollapsed(previous => {
    try { localStorage.setItem(SIDEBAR_COLLAPSED_KEY, previous ? '0' : '1'); } catch { /* storage may be blocked */ }
    return !previous;
  });

  // The drawer behaves as a modal dialog below 900px.
  useEffect(() => {
    if (!mobileOpen) return undefined;
    const drawer = railRef.current, trigger = menuButtonRef.current;
    const focusFrame = requestAnimationFrame(() => drawer.querySelector('.rail__close')?.focus());
    const onKey = event => {
      if (document.querySelector('.account-menu')) return;
      if (event.key === 'Escape') { setMobileOpen(false); return; }
      if (event.key !== 'Tab') return;
      const stops = [...drawer.querySelectorAll('button:not(:disabled), a[href]')].filter(element => element.getClientRects().length);
      const edge = event.shiftKey ? stops[0] : stops.at(-1);
      if (drawer.contains(document.activeElement) && document.activeElement !== edge) return;
      event.preventDefault();
      (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
    };
    const desktop = window.matchMedia('(min-width: 901px)');
    const onResize = () => { if (desktop.matches) setMobileOpen(false); };
    document.addEventListener('keydown', onKey);
    desktop.addEventListener('change', onResize);
    return () => {
      cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', onKey);
      desktop.removeEventListener('change', onResize);
      if (trigger?.getClientRects().length) trigger.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  const pick = href => { navigate(href); setMobileOpen(false); };
  const goHome = () => { if (onHomeClick) onHomeClick(); else navigate(routes.home); setMobileOpen(false); };
  const isActive = href => pathname === href || pathname.startsWith(`${href}/`);

  return <div className="app-shell parset-workspace" data-collapsed={collapsed || undefined}>
    {mobileOpen && <div className="rail-scrim" onClick={() => setMobileOpen(false)} role="presentation" />}
    <nav id="workspace-navigation" ref={railRef} className="rail" data-open={mobileOpen || undefined} aria-label="Primary navigation" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined}>
      <div className="rail__brand">
        <button type="button" onClick={goHome} aria-label={brand.homeLabel}>{collapsed ? <BrandLogo mark width={26} decorative /> : <BrandLogo width={84} decorative />}</button>
        <Tooltip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right"><IconButton className="rail__toggle" icon={collapsed ? PanelLeftOpen : PanelLeftClose} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="workspace-navigation" onClick={toggleRail} /></Tooltip>
        <IconButton className="rail__close" icon={X} label="Close menu" onClick={() => setMobileOpen(false)} />
      </div>
      <div className="rail__nav"><LayoutGroup id="rail">
        {(isAdmin ? [...GROUPS, ADMIN_GROUP] : GROUPS).map(group => <section className="rail__group" key={group.name}><h2>{group.name}</h2>
          <ul className="rail__list" aria-label={group.name}>{group.links.map(link => <li key={link.href}><RailLink to={link.href} label={link.label} icon={link.icon} active={isActive(link.href)} collapsed={collapsed} onClick={() => setMobileOpen(false)} /></li>)}</ul></section>)}
        <ul className="rail__list rail__list--end"><li><RailLink to={routes.messages} label="Messages" icon={MessageCircle} active={onMessages} count={unreadTotal} collapsed={collapsed} onClick={() => setMobileOpen(false)} /></li></ul>
      </LayoutGroup></div>
      <div className="rail__foot"><AccountMenu user={user} name={displayNameOf(user, profile)} avatarUrl={avatarUrl} collapsed={collapsed} onPick={pick} onLogout={() => { onLogout?.(); setMobileOpen(false); }} /></div>
    </nav>

    <main className="app-main" inert={mobileOpen ? '' : undefined}>
      <header className="shell-bar">
        <button type="button" ref={menuButtonRef} className="ps-icon-btn" aria-controls="workspace-navigation" aria-expanded={mobileOpen} aria-label="Open menu" onClick={() => setMobileOpen(true)}><MenuIcon aria-hidden="true" /></button>
        <Link to={routes.selector} aria-label={brand.name}><BrandLogo width={76} decorative /></Link>
        {onMessages ? <span className="shell-bar__space" /> : <Link className="ps-icon-btn shell-bar__messages" to={routes.messages} aria-label={unreadTotal ? `Messages, ${unreadTotal} unread` : 'Messages'}><MessageCircle aria-hidden="true" />{unreadTotal > 0 && <i aria-hidden="true" />}</Link>}
      </header>
      <div ref={contentRef} className={`app-content${onMessages ? ' app-content--messages' : ''}`}>{children}{messages}</div>
    </main>
  </div>;
}

export default SidebarLayout;
