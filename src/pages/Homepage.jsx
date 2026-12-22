import { lazy, Suspense, useLayoutEffect } from 'react';
import { keepLight } from '../app/theme';
import HomeFooter from '../components/homepage/HomeFooter';
import HomeHero from '../components/homepage/HomeHero';
import HomeNavigation from '../components/homepage/HomeNavigation';
import '../styles/system.css';
import '../styles/pages/home.css';

const HomeSections = lazy(() => import('../components/homepage/HomeSections'));

export default function Homepage({ onGetStarted, onLogin }) {
  useLayoutEffect(() => keepLight(), []);
  return <div className="home">
    <HomeNavigation onGetStarted={onGetStarted} onLogin={onLogin} />
    <main id="home-main" tabIndex={-1}><HomeHero onGetStarted={onGetStarted} /><Suspense fallback={<div className="home-placeholder" aria-hidden="true" />}><HomeSections /></Suspense></main>
    <HomeFooter onGetStarted={onGetStarted} />
  </div>;
}
