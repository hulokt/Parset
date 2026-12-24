import { useEffect, useRef } from 'react';
import { FocusText, HomeButton } from './HomeEffects';
import { heroPhoto } from './homepageAssets';
import { brand } from '../../branding/brand';

export default function HomeHero({ onGetStarted }) {
  const hero = useRef(null);
  // The photograph drifts slower than the page and softens as it leaves.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let frame = 0;
    const update = () => { frame = 0; const gone = Math.min(1, window.scrollY / window.innerHeight); if (gone < 1 || hero.current.style.getPropertyValue('--gone') !== '1') hero.current.style.setProperty('--gone', gone); };
    const schedule = () => { frame ||= requestAnimationFrame(update); };
    if (window.scrollY) update();
    window.addEventListener('scroll', schedule, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); };
  }, []);
  return <section ref={hero} className="home-hero" id="home-hero" aria-labelledby="home-title">
    <picture>
      <source type="image/avif" media={heroPhoto.tallScreen} srcSet={heroPhoto.tallAvif} />
      <source type="image/avif" media="(max-width: 700px)" srcSet={heroPhoto.mobileAvif} sizes={heroPhoto.mobileSizes} />
      <source media="(max-width: 700px)" srcSet={heroPhoto.mobile} />
      <source type="image/avif" srcSet={heroPhoto.avif} sizes={heroPhoto.sizes} />
      <img src={heroPhoto.src} width={1920} height={1228} alt={heroPhoto.alt} fetchpriority="high" decoding="async" />
    </picture>
    <div className="home-wrap home-hero__copy">
      <FocusText as="h1" id="home-title" text="SAT preparation, on your terms." atOnce delay={250} step={90} />
      <div className="home-hero__side"><p>Choose an SAT skill, take a timed quiz, and see which questions to practice next.</p>
        <div className="home-hero__actions"><HomeButton className="home-btn--light" onGo={onGetStarted}>Start practicing</HomeButton><a href="#try-question">Try a question</a></div></div>
    </div>
    <div className="home-wrap">
      <img className="home-hero__name" src={brand.logos.white} srcSet={brand.wordmark.srcSet} sizes={brand.wordmark.sizes} width={2172} height={724} alt={brand.name} />
    </div>
    <a className="home-credit" href={heroPhoto.source}>Photo by {heroPhoto.author}</a>
  </section>;
}
