import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import {
  Calendar, ChartColumn, ChevronsUpDown, CircleHelp, Exam, FlaskConical, Home, Library, LogOut, Menu as MenuIcon, MessageCircle,
  NotePencil, PanelLeftClose, PanelLeftOpen, Path, PlayCircle, Repeat, Settings, ShieldCheck, Trophy, UsersThree, X, Zap,
} from '../ui/icons';
import { routes } from '../../app/routes';
import BrandLogo from '../../branding/BrandLogo';
import { useAuth } from '../../contexts/AuthContext';
import ChatAvatar from '../../features/chat/ChatAvatar';
import CallStage from '../../features/calls/CallStage';
import IncomingCall from '../../features/calls/IncomingCall';
import { useChat } from '../../features/chat/ChatProvider';
import { ImmersiveContext } from '../../features/rooms/immersive';
import InviteToast from '../../features/rooms/InviteToast';
import { useRoomConnection, useRooms, waitingRooms } from '../../features/rooms/roomsStore';
import { savePreferences, studySnapshot, watchStudy } from '../../features/study/studyStore';
import { followAccount } from '../../features/tutorials/progress';
import { useIsAdmin } from '../../hooks/useCatalogGlobal';
import { displayNameOf } from '../../lib/displayName';
import { useHandle } from '../../lib/identity';
import { PROFILE_AVATAR_UPDATED } from '../../lib/profileAvatarStorage';
import { getProviderAvatarUrl } from '../../lib/syncProviderProfile';
import CopyUsername from '../account/CopyUsername';
import { IconButton } from '../ui/controls';
import ThemeSwitch from '../ui/ThemeSwitch';
import { Menu, MenuItem, MenuSeparator, Tooltip } from '../ui/overlays';

const SIDEBAR_COLLAPSED_KEY = 'satlog:sidebarCollapsed';

function readSidebarCollapsed() {
  try { return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1'; } catch { return false; }
}

const HOME = { label: 'Home', href: routes.today, icon: Home };
const GROUPS = [
  { name: 'Practice', links: [
    { label: 'Question Bank', href: routes.selector, icon: Library },
    { label: 'Practice Drills', href: routes.drills, icon: Zap },
  ] },
  { name: 'Progress', links: [
    { label: 'Study Plan', href: routes.plan, icon: Path },
    { label: 'Quiz History', href: routes.history, icon: Exam },
    { label: 'Analytics', href: routes.analytics, icon: ChartColumn },
    { label: 'Calendar', href: routes.calendar, icon: Calendar },
  ] },
  { name: 'Mistakes', links: [
    { label: 'Review Mistakes', href: routes.reviewMistakes, icon: Repeat },
    { label: 'Log Mistakes', href: routes.questions, icon: NotePencil },
  ] },
  { name: 'Collaboration', links: [
    { label: 'Messages', href: routes.messages, icon: MessageCircle, count: 'unread' },
    { label: 'Study Together', href: routes.studyTogether, icon: UsersThree, count: 'waiting' },
  ] },
];
const ADMIN_GROUP = { name: 'Admin', links: [
  { label: 'Admin Logger', href: routes.admin, icon: ShieldCheck },
  { label: 'System Test Lab', href: routes.systemTestLab, icon: FlaskConical },
] };

function RailLink({ label, icon: Icon, active, collapsed, count, counts = 'unread', ...props }) {
  const reduceMotion = useReducedMotion();
  return <Tooltip label={label} side="right" disabled={!collapsed}>
    <Link className="rail-link" aria-current={active ? 'page' : undefined} aria-label={count ? `${label}, ${count} ${counts}` : label} {...props}>
      {active && <motion.span className="rail-link__pill" layoutId={reduceMotion ? undefined : 'rail-active'} transition={{ type: 'spring', stiffness: 420, damping: 36 }} aria-hidden="true" />}
      <span className="rail-link__icon"><Icon weight={active ? 'fill' : 'regular'} aria-hidden="true" /></span><span className="rail-link__text">{label}</span>
      {count > 0 && <span className="rail-link__count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </Link>
  </Tooltip>;
}

function AccountMenu({ user, name, avatarUrl, collapsed, onPick, onLogout }) {
  const { handle } = useHandle(), person = { display_name: name, avatar_url: avatarUrl };
  return <Menu align="start" side="top" className="account-menu"
    trigger={<button type="button" className="rail-account" aria-label="Account menu">
      <ChatAvatar profile={person} size={38} />{!collapsed && <><span className="rail-account__name"><span>{name}</span>{handle && <small>@{handle}</small>}</span><ChevronsUpDown aria-hidden="true" /></>}
    </button>}
    header={<div className="account-menu__head"><ChatAvatar profile={person} size={36} /><div><strong>{name}</strong>{user?.email && <span title={user.email}>{user.email}</span>}</div>{handle && <CopyUsername handle={handle} />}</div>}>
    <MenuSeparator />
    <MenuItem icon={Settings} onSelect={() => onPick(routes.accountSection())}>Account settings</MenuItem>
    <MenuItem icon={Trophy} onSelect={() => onPick(routes.profile)}>My rank</MenuItem>
    <MenuItem icon={PlayCircle} onSelect={() => onPick(routes.learn)}>Tutorials</MenuItem>
    <MenuItem icon={CircleHelp} onSelect={() => onPick(routes.help)}>Help</MenuItem>
    <MenuSeparator />
    <div className="account-menu__theme"><span>Appearance</span><ThemeSwitch size="sm" compact /></div>
    <MenuSeparator />
    <MenuItem icon={LogOut} onSelect={onLogout}>Sign out</MenuItem>
  </Menu>;
}

/** Which tutorials were watched is kept with the study settings, once those have loaded. The column is called "tour" from an earlier version. */
function useWatchedTutorials(userId) {
  useEffect(() => {
    if (!userId) return undefined;
    const follow = () => {
      const { userId: owner, status, preferences } = studySnapshot(), ready = owner === userId && status === 'ready' && preferences;
      followAccount(userId, ready ? preferences.tour?.watched : null, ready ? watched => savePreferences(userId, { tour: { ...studySnapshot().preferences?.tour, watched } }).catch(() => {}) : null);
    };
    follow();
    return watchStudy(follow);
  }, [userId]);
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

export function SidebarLayout({ children, onLogout }) {
  const { user, profile } = useAuth();
  const { isAdmin } = useIsAdmin();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { surface: messages, unreadTotal } = useChat();
  const { rooms } = useRooms();
  useRoomConnection(user?.id);
  useWatchedTutorials(user?.id);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [immersive, setImmersive] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(readSidebarCollapsed);
  const railRef = useRef(null);
  const menuButtonRef = useRef(null);
  const contentRef = useRef(null);
  const avatarUrl = useProfileAvatar(user, profile);
  const collapsed = railCollapsed && !mobileOpen;
  const onMessages = pathname === routes.messages;

  const page = pathname.startsWith(`${routes.learn}/`) ? routes.learn : pathname; // the tutorials are one page
  useLayoutEffect(() => { contentRef.current?.scrollTo({ top: 0 }); }, [page]);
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
  const isActive = href => pathname === href || pathname.startsWith(`${href}/`);
  const counts = { unread: unreadTotal, waiting: waitingRooms(rooms) };
  const railLink = link => <RailLink to={link.href} label={link.label} icon={link.icon} active={isActive(link.href)} count={counts[link.count]} counts={link.count} collapsed={collapsed} onClick={() => setMobileOpen(false)} />;

  return <ImmersiveContext.Provider value={setImmersive}><div className="app-shell parset-workspace" data-collapsed={collapsed || undefined} data-immersive={immersive || undefined}>
    {mobileOpen && <div className="rail-scrim" onClick={() => setMobileOpen(false)} role="presentation" />}
    <nav id="workspace-navigation" ref={railRef} className="rail" data-open={mobileOpen || undefined} aria-label="Primary navigation" role={mobileOpen ? 'dialog' : undefined} aria-modal={mobileOpen || undefined}>
      <div className="rail__brand">
        <Link to={routes.home} aria-label="Parset website" onClick={() => setMobileOpen(false)}>{collapsed ? <BrandLogo mark width={26} decorative /> : <BrandLogo width={84} decorative />}</Link>
        <Tooltip label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} side="right"><IconButton className="rail__toggle" icon={collapsed ? PanelLeftOpen : PanelLeftClose} label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} aria-controls="workspace-navigation" onClick={toggleRail} /></Tooltip>
        <IconButton className="rail__close" icon={X} label="Close menu" onClick={() => setMobileOpen(false)} />
      </div>
      <div className="rail__nav"><LayoutGroup id="rail">
        <ul className="rail__list rail__list--home"><li>{railLink(HOME)}</li></ul>
        {(isAdmin ? [...GROUPS, ADMIN_GROUP] : GROUPS).map(group => <section className="rail__group" key={group.name}><h2>{group.name}</h2>
          <ul className="rail__list" aria-label={group.name}>{group.links.map(link => <li key={link.href}>{railLink(link)}</li>)}</ul></section>)}
      </LayoutGroup></div>
      <div className="rail__foot"><AccountMenu user={user} name={displayNameOf(user, profile)} avatarUrl={avatarUrl} collapsed={collapsed} onPick={pick} onLogout={() => { onLogout?.(); setMobileOpen(false); }} /></div>
    </nav>

    <main className="app-main" inert={mobileOpen ? '' : undefined}>
      <header className="shell-bar">
        <button type="button" ref={menuButtonRef} className="ps-icon-btn" aria-controls="workspace-navigation" aria-expanded={mobileOpen} aria-label="Open menu" onClick={() => setMobileOpen(true)}><MenuIcon aria-hidden="true" /></button>
        <Link to={routes.home} aria-label="Parset website"><BrandLogo width={76} decorative /></Link>
        {onMessages ? <span className="shell-bar__space" /> : <Link className="ps-icon-btn shell-bar__messages" to={routes.messages} aria-label={unreadTotal ? `Messages, ${unreadTotal} unread` : 'Messages'}><MessageCircle aria-hidden="true" />{unreadTotal > 0 && <i aria-hidden="true" />}</Link>}
      </header>
      <div ref={contentRef} className={`app-content${onMessages ? ' app-content--messages' : ''}`}>{children}{messages}</div>
      <CallStage />
    </main>
    {!immersive && <><InviteToast /><IncomingCall /></>}
  </div></ImmersiveContext.Provider>;
}

export default SidebarLayout;
