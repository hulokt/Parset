import React, { lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { routes } from "../../app/routes";
import { Effect, HomeReveal, useVisualStage } from "./HomeEffects";
import { homepageAssets } from "./homepageAssets";

const FlexCarousel = lazy(() => import("./vendor/FlexCarousel"));
const gallery = [
  ["bank", "Question bank", "Filter by section, domain, question type, or difficulty."],
  ["review", "Mistake review", "Revisit missed questions and build a practice set from them."],
  ["explanations", "Answer explanations", "Review the reasoning after a quiz."],
  ["analytics", "Performance analytics", "Break down accuracy by section, domain, and question type."],
  ["calendar", "Study calendar", "Schedule practice and keep daily study notes."],
].map(([key, title, subtitle]) => ({ ...homepageAssets.productGallery[key], title, subtitle }));
const last = gallery.length - 1;
const pinQuery = "(min-width: 840px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)";
const clamp = (value, max) => Math.min(max, Math.max(0, value));

export default function ProductGallery() {
  const section = useRef(null);
  const panel = useRef(null);
  const controls = useRef(null);
  const scrollActive = useRef(false);
  const position = useRef(0);
  const presentation = useRef(null);
  const [stage, canAnimate] = useVisualStage();
  const [loadPreview, setLoadPreview] = useState(false);
  const [index, setIndex] = useState(0);
  const item = gallery[index];

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setLoadPreview(true);
    }, { rootMargin: "450px 0px" });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [stage]);

  useLayoutEffect(() => {
    const rail = section.current;
    const view = panel.current;
    const media = window.matchMedia(pinQuery);
    let state = "not-started";
    let scrollFrame = 0;
    let previous = 0;

    function setLifecycle(next) {
      state = next;
      rail.dataset.intro = next;
      view.dataset.intro = next;
      scrollActive.current = next === "playing";
    }

    function render(slide) {
      position.current = slide;
      controls.current?.seek(slide);
      setIndex(Math.round(slide));
      view.style.setProperty("--gallery-progress", String(slide / last));
    }

    function range() {
      return {
        start: rail.getBoundingClientRect().top + window.scrollY,
        travel: Math.max(0, rail.offsetHeight - view.offsetHeight),
      };
    }

    function complete(slide, preserveScroll) {
      if (state === "completed") return;
      const { start, travel } = range();
      const top = window.scrollY;
      const consumed = clamp(top - start, travel);
      setLifecycle("completed");
      render(slide);
      if (preserveScroll && consumed > 0) {
        // After removing the rail's extra height, keep the same content at the viewport edge.
        window.scrollTo({ top: top - consumed, behavior: "instant" });
      }
    }

    function update() {
      scrollFrame = 0;
      if (!media.matches || state === "completed") return;
      const top = window.scrollY;
      const descending = top >= previous;
      previous = top;
      if (top === 0 && state === "not-started") return;
      const { start, travel } = range();
      const distance = top - start;
      if (distance < -1 || travel === 0) {
        if (state === "playing") {
          setLifecycle("not-started");
          render(0);
        }
      } else if (state === "playing" || (descending && distance < travel)) {
        if (distance >= travel - 1) complete(last, true);
        else {
          if (state !== "playing") setLifecycle("playing");
          render(clamp(distance / travel, 1) * last);
        }
      }
    }

    function scheduleUpdate() {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(update);
    }

    function configure() {
      if (!media.matches && state === "playing") complete(Math.round(position.current), true);
      rail.dataset.pinning = String(media.matches);
      view.dataset.pinning = String(media.matches);
      scheduleUpdate();
    }

    presentation.current = {
      skip: () => complete(Math.round(position.current), false),
      seek(target) {
        const { start, travel } = range();
        window.scrollTo({ top: start + Math.min(travel - 3, target / last * travel), behavior: "instant" });
      },
    };
    configure();
    media.addEventListener("change", configure);
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      media.removeEventListener("change", configure);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      cancelAnimationFrame(scrollFrame);
      presentation.current = null;
      scrollActive.current = false;
    };
  }, []);

  function move(step) {
    if (scrollActive.current) {
      presentation.current?.seek(clamp(Math.round(position.current) + step, last));
      return;
    }
    const next = controls.current?.step(step);
    setIndex((current) => next ?? (current + step + gallery.length) % gallery.length);
  }

  function navigatePinned(key) {
    if (key === "Home" || key === "End") presentation.current?.seek(key === "Home" ? 0 : last);
    else move(key === "ArrowRight" ? 1 : -1);
  }

  return (
    <section ref={section} className="v9-gallery-rail" id="product-gallery" data-intro="not-started" aria-labelledby="gallery-title">
      <div ref={panel} className="v3-gallery v5-gallery v9-gallery-panel" data-intro="not-started">
        <HomeReveal>
          <header className="v3-gallery-heading ti-wrap">
            <h2 id="gallery-title">Inside Pesco</h2>
            <div className="v8-gallery-actions">
              <span className="v8-gallery-cue">Scroll to explore</span>
              <a href="#getting-started" className="v5-gallery-skip"
                onClick={(event) => { if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) presentation.current?.skip(); }}>
                Skip gallery <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
          </header>
        </HomeReveal>
        <div className="v3-gallery-stage" ref={stage}>
          <svg className="v3-gallery-fallback" viewBox={`0 0 ${item.backdrop.width} ${item.backdrop.height}`}
            role="img" aria-label={item.alt}>
            {loadPreview && <>
              <image href={item.backdrop.src} width={item.backdrop.width} height={item.backdrop.height} />
              <image href={item.src} {...item.frame} />
            </>}
          </svg>
          {canAnimate && <Effect>
            <FlexCarousel items={gallery} preset="liquid" cardHeight={0.86} fit="natural" intro="none"
              radius={7} gap={32} squeeze={0.055} bend={0.15} reach={0.29} dispersion={0.10}
              followCursor={false} focusOnClick={false} initialIndex={index} captions={false} controlsRef={controls}
              scrollActiveRef={scrollActive} onScrollNavigate={navigatePinned} onChange={setIndex} />
          </Effect>}
        </div>
        <div className="v3-gallery-caption ti-wrap">
          <div><h3>{item.title}</h3><p>{item.subtitle}</p></div>
          <div className="v3-pagination">
            <button type="button" aria-label="Previous product view" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
            <span aria-live="polite">{index + 1} / {gallery.length}<span className="v5-sr"> · {item.title}</span></span>
            <button type="button" aria-label="Next product view" onClick={() => move(1)}><ArrowRight size={19} /></button>
          </div>
          <a href={routes.features} className="v3-gallery-link">All features <ArrowUpRight size={16} aria-hidden="true" /></a>
        </div>
        <div className="v8-gallery-progress" aria-hidden="true"><span /></div>
      </div>
    </section>
  );
}
