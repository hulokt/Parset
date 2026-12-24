import { lazy, Suspense, useLayoutEffect } from 'react';
import { afterFirstScreen } from '../app/prerendered';
import { keepLight } from '../app/theme';
import HomeHero from '../components/homepage/HomeHero';
import HomeNavigation from '../components/homepage/HomeNavigation';
import '../styles/system.css';
import '../styles/pages/home.css';

const HomeSections = lazy(() => afterFirstScreen(() => import('../components/homepage/HomeSections')));
const HomeFooter = lazy(() => afterFirstScreen(() => import('../components/homepage/HomeFooter')));

export default function Homepage({ onGetStarted, onLogin }) {
  useLayoutEffect(() => keepLight(), []);
  return <div className="home">
    <HomeNavigation onGetStarted={onGetStarted} onLogin={onLogin} />
    <main id="home-main" tabIndex={-1}><HomeHero onGetStarted={onGetStarted} /><Suspense fallback={<div className="home-placeholder" aria-hidden="true" />}><HomeSections onGetStarted={onGetStarted} /></Suspense></main>
    <Suspense fallback={null}><HomeFooter onGetStarted={onGetStarted} /></Suspense>
  </div>;
}
