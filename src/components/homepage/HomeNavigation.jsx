import { useEffect, useRef, useState } from 'react';
import { Menu, X } from '../ui/publicIcons';
import { routes } from '../../app/routes';
import { brand } from '../../branding/brand';
import BrandLogo from '../../branding/BrandLogo';
import { GoLink } from './HomeEffects';

const LINKS = [['Explore', 'study-loop'], ['Try a question', 'try-question'], ['Performance', 'performance'], ['Product', 'product-gallery'], ['Getting started', 'getting-started'], ['FAQ', 'faq']];
const BAR = 72;

/** Clear over the photograph, solid white after it. Text and background always change together. */
export default function HomeNavigation({ onGetStarted, onLogin }) {
  const dialog = useRef(null);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState('');
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let frame = 0;
    const check = () => {
      frame = 0;
      setSolid((document.getElementById('home-hero')?.getBoundingClientRect().bottom ?? 0) <= BAR);
      const gallery = document.getElementById('product-gallery')?.getBoundingClientRect();
      setDark(Boolean(gallery && gallery.top <= BAR / 2 && gallery.bottom >= BAR / 2));
      setActive(LINKS.filter(([, id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= BAR + 80).at(-1)?.[1] ?? '');
    };
    const schedule = () => { frame ||= requestAnimationFrame(check); };
    check();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const wide = window.matchMedia('(min-width: 901px)'), close = () => { if (wide.matches) dialog.current?.close(); };
    wide.addEventListener('change', close);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); wide.removeEventListener('change', close); };
  }, []);

  const links = onNavigate => LINKS.map(([label, id]) => <a key={id} href={`#${id}`} aria-current={active === id ? 'location' : undefined} onClick={onNavigate}>{label}</a>);
  const closeMenu = () => dialog.current.close();
  return <header className="home-nav" data-solid={solid || undefined} data-dark={(solid && dark) || undefined}>
    <a className="home-skip" href="#home-main">Skip to content</a>
    <div className="home-wrap home-nav__bar">
      <a href={routes.home} aria-label={brand.homeLabel}><BrandLogo variant={solid && !dark ? 'theme' : 'white'} decorative width={96} /></a>
      <nav aria-label="Main">{links()}</nav>
      <div className="home-nav__actions"><GoLink to={routes.login} className="home-nav__login" onGo={onLogin}>Sign in</GoLink><GoLink className="home-btn home-btn--small" onGo={onGetStarted}>Get started</GoLink></div>
      <button type="button" className="home-nav__menu" aria-label="Open menu" aria-haspopup="dialog" onClick={() => dialog.current.showModal()}><Menu aria-hidden="true" /></button>
    </div>
    <dialog ref={dialog} className="home-menu" aria-label="Menu">
      <div className="home-menu__top"><BrandLogo width={96} /><button type="button" aria-label="Close menu" onClick={closeMenu}><X aria-hidden="true" /></button></div>
      <nav aria-label="Main">{links(closeMenu)}</nav>
      <div className="home-menu__actions"><GoLink className="home-btn" onGo={onGetStarted}>Get started</GoLink><GoLink to={routes.login} className="home-btn home-btn--outline" onGo={onLogin}>Sign in</GoLink></div>
    </dialog>
  </header>;
}
