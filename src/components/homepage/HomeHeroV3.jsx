import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { PrimaryAction } from "./HomeEffects";
import { homepageAssets } from "./homepageAssets";

const TechText = lazy(() => import("./vendor/TechText"));

function AnimatedTerms({ ready }) {
  const word = useRef(null);
  const baseline = useRef(null);
  const [layout, setLayout] = useState(null);

  useEffect(() => {
    if (!ready) return undefined;
    const target = word.current;
    const brush = document.createElement("canvas").getContext("2d");
    if (!brush) return undefined;
    const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
    let alive = true;

    function measure() {
      if (!alive) return;
      if (!motion.matches) {
        setLayout(null);
        return;
      }
      const style = getComputedStyle(target);
      const size = parseFloat(style.fontSize);
      const tracking = parseFloat(style.letterSpacing) || 0;
      brush.font = style.fontWeight + " " + style.fontSize + " " + style.fontFamily;
      if ("letterSpacing" in brush) brush.letterSpacing = tracking + "px";
      const { actualBoundingBoxAscent: ascent, actualBoundingBoxDescent: descent,
        actualBoundingBoxLeft: inkLeft, actualBoundingBoxRight: inkRight } = brush.measureText("terms.");
      const bounds = target.getBoundingClientRect();
      // Leave room around the inline glyphs for the selection labels, particles, and drag.
      const width = Math.ceil(Math.max(bounds.width, (inkLeft + inkRight) / 0.9) + Math.max(64, size * 1.16));
      const height = Math.ceil(Math.max(bounds.height, (ascent + descent) / 0.66) + Math.max(48, size * 0.65));
      const baselineOffset = baseline.current.getBoundingClientRect().top - bounds.top;
      setLayout({
        size, tracking: tracking / size,
        fontFamily: style.fontFamily, fontWeight: Number(style.fontWeight),
        overlay: {
          width, height,
          left: (inkRight - inkLeft - width) / 2,
          top: baselineOffset - (height - ascent - descent) / 2 - ascent,
        },
      });
    }

    const resize = new ResizeObserver(measure);
    resize.observe(target);
    motion.addEventListener("change", measure);
    return () => {
      alive = false;
      motion.removeEventListener("change", measure);
      resize.disconnect();
    };
  }, [ready]);

  return (
    <span className="v7-tech-word" ref={word}>
      <span className="v7-tech-text">terms.</span><span className="v7-tech-baseline" ref={baseline} aria-hidden="true" />
      {layout && <span className="v7-tech-overlay" style={layout.overlay} aria-hidden="true">
        <Suspense fallback={null}><TechText text="terms." fontFamily={layout.fontFamily} fontWeight={layout.fontWeight} fontSize={layout.size}
          letterSpacing={layout.tracking} color="#f7f9ff" accentColor="#b4ceff" align="center" intro="assemble"
          introDuration={1.55} reveal="letter" reach={128} softness={0.7}
          lineStyle="dashed" dashLength={2} dashGap={2} strokeWidth={1} bounce={0.4}
          specks={18} selection labels draggable sweep speed={0.6} clickKick /></Suspense>
      </span>}
    </span>
  );
}

export default function HomeHeroV3({ onGetStarted }) {
  const photo = homepageAssets.hero;
  const imageRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const image = imageRef.current;
    let alive = true;
    let timer;
    let idle;
    function prepare() {
      // Paint the photograph and heading before starting the canvas animation.
      timer = window.setTimeout(() => {
        const activate = () => { if (alive) setReady(true); };
        if (window.requestIdleCallback) idle = window.requestIdleCallback(activate, { timeout: 1000 });
        else activate();
      }, 420);
    }
    if (image.complete) prepare();
    else {
      image.addEventListener("load", prepare, { once: true });
      image.addEventListener("error", prepare, { once: true });
    }
    return () => {
      alive = false;
      clearTimeout(timer);
      if (idle !== undefined) window.cancelIdleCallback(idle);
      image.removeEventListener("load", prepare);
      image.removeEventListener("error", prepare);
    };
  }, []);

  return (
    <section className="v7-hero v8-hero v10-hero" aria-labelledby="ti-title">
      <figure className="v8-hero-visual" style={{ "--hero-position": photo.position, "--hero-mobile-position": photo.mobile.position }}>
        <picture>
          <source type="image/avif" media="(max-width: 760px)" srcSet={photo.mobileAvif} sizes="100vw" width={840} height={1120} />
          <source media="(max-width: 760px)" srcSet={photo.mobile.src} width={photo.mobile.width} height={photo.mobile.height} />
          <source type="image/avif" srcSet={photo.avif} sizes="100vw" />
          <img ref={imageRef} src={photo.src} width={photo.width} height={photo.height} alt={photo.alt} fetchpriority="high" decoding="async" />
        </picture>
        <figcaption><a href={photo.source}>Photo by {photo.author}</a></figcaption>
      </figure>
      <div className="ti-wrap v8-hero-layout">
        <div className="v7-hero-copy">
          <h1 id="ti-title">SAT preparation,<br />on your <AnimatedTerms ready={ready} /></h1>
          <p>Build custom quizzes, review missed questions, and track your progress across Math and Reading &amp; Writing.</p>
          <PrimaryAction onClick={onGetStarted}>Start practicing</PrimaryAction>
        </div>
      </div>
      <a href="#study-loop" className="v10-hero-scroll">
        Scroll down
        <span aria-hidden="true"><ChevronDown size={15} /><ChevronDown size={15} /></span>
      </a>
    </section>
  );
}
