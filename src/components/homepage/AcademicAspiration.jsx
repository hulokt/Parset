import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Pause, Play } from "lucide-react";
import { admissionsPolicies } from "./academicAssets";
import { homepageAssets } from "./homepageAssets";
import { HomeReveal } from "./HomeEffects";

function AcademicPhoto({ photo, className, effect }) {
  return (
    <figure className={className} style={{ "--photo-ratio": photo.frameRatio, "--mobile-photo-ratio": photo.mobileFrameRatio }}>
      <HomeReveal effect={effect}>
        <img src={photo.src} alt={photo.alt} width={photo.width} height={photo.height} style={{ objectPosition: photo.position }}
          loading="lazy" decoding="async" />
      </HomeReveal>
      <figcaption><a href={photo.source}>Photo by {photo.author}</a></figcaption>
    </figure>
  );
}

function UniversityList({ duplicate = false, listRef }) {
  return (
    <ul ref={listRef} className="v5-university-list" aria-hidden={duplicate || undefined}>
      {admissionsPolicies.map(({ name, url }) => (
        <li key={name}>
          <a href={url} target="_blank" rel="noopener noreferrer" tabIndex={duplicate ? -1 : undefined}
            onMouseDown={duplicate ? (event) => event.preventDefault() : undefined}>
            {name}<ArrowUpRight size={15} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function UniversityMarquee() {
  const [stopped, setStopped] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [visible, setVisible] = useState(false);
  const [motion, setMotion] = useState(false);
  const viewport = useRef(null);
  const windowRef = useRef(null);
  const list = useRef(null);
  const staticLayout = stopped || keyboard || !motion;

  useEffect(() => {
    const node = viewport.current;
    const query = window.matchMedia("(prefers-reduced-motion: no-preference)");
    const update = () => setMotion(query.matches);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(node);
    update();
    query.addEventListener("change", update);
    return () => {
      observer.disconnect();
      query.removeEventListener("change", update);
    };
  }, []);

  useEffect(() => {
    if (staticLayout) return;
    const node = viewport.current;
    const ribbonWindow = windowRef.current;
    const row = list.current;
    if (!node || !ribbonWindow || !row) return undefined;
    const measure = () => {
      if (!node.isConnected) return;
      node.style.setProperty("--ribbon-width", `${ribbonWindow.clientWidth}px`);
      node.style.setProperty("--ribbon-duration", `${row.getBoundingClientRect().width / 32}s`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    observer.observe(row);
    measure();
    return () => observer.disconnect();
  }, [staticLayout]);

  return (
    <section className="v4-admissions v5-admissions" aria-labelledby="admissions-title">
      <div className="ti-wrap v4-admissions-heading">
        <h3 id="admissions-title">SAT scores in college admissions</h3>
        {motion && <button className="ti-motion-toggle" type="button"
          aria-label={stopped ? "Resume university marquee" : "Pause university marquee"}
          onClick={() => setStopped((value) => !value)}>
          {stopped ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}
        </button>}
      </div>
      <div className="v5-ribbon ti-wrap" ref={viewport} data-static={staticLayout} data-visible={visible}
        onFocusCapture={(event) => { if (event.target.matches(":focus-visible")) setKeyboard(true); }}
        onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setKeyboard(false); }}>
        <div className="v5-ribbon-window" ref={windowRef}>
          <div className="v5-ribbon-row">
            <UniversityList listRef={list} />
            {!staticLayout && <UniversityList duplicate />}
          </div>
        </div>
      </div>
      <div className="ti-wrap v4-admissions-note">
        <p>These universities consider SAT scores under their own admissions policies. Pesco is not affiliated with the listed universities.</p>
      </div>
    </section>
  );
}

export default function AcademicAspiration() {
  return (
    <section className="v4-academic v4-light" id="college-prep" aria-labelledby="academic-title">
      <div className="ti-wrap v4-academic-grid">
        <div className="v4-academic-copy">
          <HomeReveal><h2 id="academic-title">From practice to test day.</h2></HomeReveal>
          <p>Review missed questions after each quiz and return to the topics that need more practice.</p>
          <AcademicPhoto photo={homepageAssets.academic.library} className="v4-campus-photo" />
        </div>
        <AcademicPhoto photo={homepageAssets.academic.study} className="v4-study-photo" effect="mist" />
      </div>
      <UniversityMarquee />
    </section>
  );
}
